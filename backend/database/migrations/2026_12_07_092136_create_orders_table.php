<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();          // e.g. CMD-20261207-4F2K
            $table->string('customer_name');
            $table->string('customer_phone', 30);
            $table->string('customer_email');
            $table->string('customer_address', 500);
            $table->string('customer_city', 100)->nullable();
            $table->text('notes')->nullable();               // written by the customer
            $table->text('admin_notes')->nullable();         // internal, admin only
            $table->string('status', 20)->default('pending')->index();
            $table->decimal('total', 12, 2);
            // True once the ordered quantities were removed from product stock
            // (on confirmation) — lets a cancellation put them back exactly once.
            $table->boolean('stock_applied')->default(false);
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            // Kept nullable: deleting a product must not erase order history
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('product_name');                  // snapshot at order time
            $table->decimal('unit_price', 10, 2);            // snapshot at order time
            $table->unsignedInteger('quantity');
            $table->decimal('line_total', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
