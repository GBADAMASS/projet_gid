<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commission_rates', function (Blueprint $table) {
            $table->id();
            $table->char('country_code', 2)->unique();
            $table->unsignedBigInteger('per_conversion');
            $table->decimal('rate_on_collected', 5, 2);
            $table->boolean('actif')->default(false);
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });

        Schema::table('commissions', function (Blueprint $table) {
            $table->unsignedInteger('conversion_count')->default(0);
            $table->unsignedBigInteger('per_conversion_amount')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('commissions', function (Blueprint $table) {
            $table->dropColumn(['conversion_count', 'per_conversion_amount']);
        });
        Schema::dropIfExists('commission_rates');
    }
};
