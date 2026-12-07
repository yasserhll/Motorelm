<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Models\Warranty;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CatalogSafetyTest extends TestCase
{
    use RefreshDatabase;

    private function category(array $attrs = []): Category
    {
        static $n = 0;
        $n++;
        return Category::create(array_merge(['name' => "Cat $n", 'slug' => "cat-$n", 'type' => 'accessory', 'is_active' => true, 'order' => $n], $attrs));
    }

    private function product(Category $c, array $attrs = []): Product
    {
        return Product::create(array_merge([
            'category_id' => $c->id, 'name' => 'Produit', 'slug' => 'p-' . uniqid(), 'price' => 100, 'stock' => 3, 'is_available' => true,
        ], $attrs));
    }

    private function actingAsStaff(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'is_active' => true]));
    }

    public function test_product_with_warranties_cannot_be_deleted(): void
    {
        $this->actingAsStaff();
        $p = $this->product($this->category());
        Warranty::create(['product_id' => $p->id, 'client_name' => 'Client', 'reference' => 'R1', 'chassis_number' => 'C1',
            'warranty_start_date' => now(), 'warranty_end_date' => now()->addYear()]);

        $this->deleteJson("/api/admin/products/{$p->id}")->assertStatus(422);
        $this->assertDatabaseHas('products', ['id' => $p->id]);
        $this->assertDatabaseCount('warranties', 1);
    }

    public function test_category_with_products_cannot_be_deleted(): void
    {
        $this->actingAsStaff();
        $c = $this->category();
        $this->product($c);

        $this->deleteJson("/api/admin/categories/{$c->id}")->assertStatus(422);
        $this->assertDatabaseHas('categories', ['id' => $c->id]);

        $empty = $this->category();
        $this->deleteJson("/api/admin/categories/{$empty->id}")->assertOk();
    }

    public function test_categories_with_the_same_name_get_distinct_slugs(): void
    {
        $this->actingAsStaff();
        $a = $this->postJson('/api/admin/categories', ['name' => 'Casques', 'type' => 'accessory'])->assertCreated()->json('slug');
        $b = $this->postJson('/api/admin/categories', ['name' => 'Casques', 'type' => 'accessory'])->assertCreated()->json('slug');

        $this->assertSame('casques', $a);
        $this->assertSame('casques-2', $b);
    }

    public function test_gallery_removal_only_touches_the_products_own_images(): void
    {
        Storage::fake('public');
        $this->actingAsStaff();
        $c = $this->category();
        Storage::disk('public')->put('products/mine.jpg', 'x');
        Storage::disk('public')->put('products/other.jpg', 'x');
        $mine = $this->product($c, ['images' => ['products/mine.jpg']]);
        $this->product($c, ['images' => ['products/other.jpg']]);

        $this->post("/api/admin/products/{$mine->id}", [
            '_method' => 'PUT', 'remove_images' => ['products/mine.jpg', 'products/other.jpg'],
        ], ['Accept' => 'application/json'])->assertOk();

        Storage::disk('public')->assertMissing('products/mine.jpg');
        Storage::disk('public')->assertExists('products/other.jpg');
        $this->assertSame([], $mine->fresh()->images);
    }

    public function test_specifications_can_be_cleared(): void
    {
        $this->actingAsStaff();
        $p = $this->product($this->category(), ['specifications' => ['Puissance' => '3000W']]);

        $this->post("/api/admin/products/{$p->id}", ['_method' => 'PUT', 'clear_specifications' => '1'], ['Accept' => 'application/json'])
            ->assertOk();

        $this->assertNull($p->fresh()->specifications);
    }

    public function test_image_over_2mb_is_rejected_with_a_french_message(): void
    {
        Storage::fake('public');
        $this->actingAsStaff();
        $p = $this->product($this->category());

        $res = $this->post("/api/admin/products/{$p->id}", [
            '_method' => 'PUT', 'image' => UploadedFile::fake()->create('photo.jpg', 3000, 'image/jpeg'),
        ], ['Accept' => 'application/json']);

        $res->assertStatus(422);
        $this->assertStringContainsString('ne doit pas dépasser', $res->json('errors.image.0'));
    }

    public function test_public_catalogue_hides_inactive_categories_and_caps_page_size(): void
    {
        $visible = $this->product($this->category(), ['name' => 'Visible']);
        $hidden = $this->product($this->category(['is_active' => false]), ['name' => 'Cachée']);

        $this->getJson('/api/v1/products')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $visible->id);
        $this->getJson("/api/v1/products/{$hidden->slug}")->assertNotFound();
        $this->getJson('/api/v1/products?per_page=100000')->assertStatus(422);
        $this->getJson('/api/v1/products?search[]=x')->assertStatus(422);
    }

    public function test_hidden_product_cannot_be_ordered(): void
    {
        $hidden = $this->product($this->category(['is_active' => false]));

        $this->postJson('/api/v1/orders', [
            'customer_name' => 'Client', 'customer_phone' => '0612345678', 'customer_email' => 'c@example.com',
            'customer_address' => '1 rue Test', 'items' => [['product_id' => $hidden->id, 'quantity' => 1]],
        ])->assertStatus(422)->assertJsonValidationErrors('items');
    }

    public function test_password_change_logs_the_user_out_everywhere(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $employee = User::factory()->create(['role' => 'employee', 'is_active' => true]);
        $employee->createToken('phone');
        $employee->createToken('pc');
        Sanctum::actingAs($admin);

        $this->putJson("/api/admin/users/{$employee->id}", ['password' => 'nouveau-mot-de-passe'])->assertOk();

        $this->assertSame(0, $employee->tokens()->count());
    }
}
