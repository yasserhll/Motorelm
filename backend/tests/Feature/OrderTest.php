<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderTest extends TestCase
{
    use RefreshDatabase;

    private function product(array $attrs = []): Product
    {
        $category = Category::firstOrCreate(['slug' => 'motos'], ['name' => 'Motos', 'type' => 'regular_motor', 'is_active' => true, 'order' => 1]);

        return Product::create(array_merge([
            'category_id' => $category->id, 'name' => 'Moto Test', 'slug' => 'moto-test-' . uniqid(),
            'price' => 1000, 'stock' => 5, 'is_available' => true,
        ], $attrs));
    }

    private function customer(array $items): array
    {
        return [
            'customer_name' => 'Client Test', 'customer_phone' => '0612345678',
            'customer_email' => 'client@example.com', 'customer_address' => '12 rue Test, Ben Guerir',
            'items' => $items,
        ];
    }

    public function test_order_uses_server_prices_not_client_ones(): void
    {
        $p = $this->product(['price' => 1500]);

        $res = $this->postJson('/api/v1/orders', $this->customer([
            ['product_id' => $p->id, 'quantity' => 2, 'price' => 1],
        ]));

        $res->assertCreated()->assertJsonPath('total', '3000.00');
        $this->assertStringStartsWith('CMD-', $res->json('reference'));
        $this->assertDatabaseHas('order_items', ['product_id' => $p->id, 'quantity' => 2, 'unit_price' => 1500]);
        $this->assertSame(5, $p->fresh()->stock, 'Stock only moves on confirmation');
    }

    public function test_required_fields_and_stock_are_validated(): void
    {
        $p = $this->product(['stock' => 1]);

        $this->postJson('/api/v1/orders', ['items' => [['product_id' => $p->id, 'quantity' => 1]]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['customer_name', 'customer_phone', 'customer_email', 'customer_address']);

        $this->postJson('/api/v1/orders', $this->customer([['product_id' => $p->id, 'quantity' => 3]]))
            ->assertStatus(422)->assertJsonValidationErrors('items');

        $unavailable = $this->product(['is_available' => false]);
        $this->postJson('/api/v1/orders', $this->customer([['product_id' => $unavailable->id, 'quantity' => 1]]))
            ->assertStatus(422)->assertJsonValidationErrors('items');

        $this->assertSame(0, Order::count());
    }

    public function test_same_idempotency_key_creates_only_one_order(): void
    {
        $p = $this->product();
        $headers = ['Idempotency-Key' => 'checkout-test-key-1234567890'];

        $first = $this->postJson('/api/v1/orders', $this->customer([['product_id' => $p->id, 'quantity' => 1]]), $headers);
        $second = $this->postJson('/api/v1/orders', $this->customer([['product_id' => $p->id, 'quantity' => 1]]), $headers);

        $this->assertSame($first->json('reference'), $second->json('reference'));
        $this->assertSame(1, Order::count());
    }

    public function test_status_changes_move_stock_exactly_once(): void
    {
        $p = $this->product(['stock' => 5]);
        $ref = $this->postJson('/api/v1/orders', $this->customer([['product_id' => $p->id, 'quantity' => 2]]))->json('reference');
        $order = Order::where('reference', $ref)->firstOrFail();

        Sanctum::actingAs(User::factory()->create(['role' => 'employee', 'is_active' => true]));

        $this->putJson("/api/admin/orders/{$order->id}", ['status' => 'confirmed'])->assertOk();
        $this->assertSame(3, $p->fresh()->stock);

        $this->putJson("/api/admin/orders/{$order->id}", ['status' => 'shipped', 'admin_notes' => 'Livreur Ahmed'])
            ->assertOk()->assertJsonPath('admin_notes', 'Livreur Ahmed');
        $this->assertSame(3, $p->fresh()->stock, 'No second decrement');

        $this->putJson("/api/admin/orders/{$order->id}", ['status' => 'cancelled'])->assertOk();
        $this->assertSame(5, $p->fresh()->stock, 'Cancellation gives stock back');

        $this->putJson("/api/admin/orders/{$order->id}", ['status' => 'delivered'])->assertOk();
        $this->assertSame(3, $p->fresh()->stock);

        $this->deleteJson("/api/admin/orders/{$order->id}")->assertOk();
        $this->assertSame(5, $p->fresh()->stock, 'Deleting a confirmed order gives stock back');
        $this->assertDatabaseCount('order_items', 0);
    }

    public function test_admin_list_filters_and_requires_auth(): void
    {
        $this->getJson('/api/admin/orders')->assertUnauthorized();

        $p = $this->product();
        $this->postJson('/api/v1/orders', $this->customer([['product_id' => $p->id, 'quantity' => 1]]));
        Sanctum::actingAs(User::factory()->create(['role' => 'employee', 'is_active' => true]));

        $this->getJson('/api/admin/orders?status=pending')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/admin/orders?status=delivered')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/admin/orders?search=0612345678')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/admin/dashboard/stats')->assertOk()->assertJsonPath('orders_pending', 1);
    }
}
