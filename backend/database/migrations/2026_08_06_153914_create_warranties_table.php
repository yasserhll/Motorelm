<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('warranties', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('client_name');
            $table->string('client_phone')->nullable();
            $table->string('reference');       // matricule / référence pièce
            $table->string('chassis_number');  // N° châssis
            $table->date('warranty_start_date');
            $table->date('warranty_end_date');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('client_name');
            $table->index('reference');
            $table->index('chassis_number');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('warranties');
    }
};
