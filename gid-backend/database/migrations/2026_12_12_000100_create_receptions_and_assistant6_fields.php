<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Assistant 6 — réceptions marchandise (écran 88) et champs complémentaires
 * pour la livraison / le SAV. Le socle stock (assistant 5) est dans
 * 2026_12_11_000200_create_stock_tables.php.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Réception d'un bon de commande fournisseur (parcours magasinier)
        Schema::create('receptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained();
            $table->string('status', 20)->default('en_cours')->comment('en_cours, valide, rejete');
            $table->foreignId('received_by')->constrained('users');
            $table->dateTime('received_at')->nullable();
            $table->json('damage_photos')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('reception_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reception_id')->constrained()->cascadeOnDelete();
            $table->foreignId('purchase_order_line_id')->constrained()->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained();
            $table->string('item_name');
            $table->unsignedInteger('qty_expected');
            $table->unsignedInteger('qty_received');
            $table->json('serial_numbers')->nullable();
            $table->string('lot_number')->nullable();
            $table->date('expiry_date')->nullable();
            $table->string('condition', 20)->default('ok')->comment('ok, endommage, rejete');
            $table->string('damage_photo')->nullable();
            $table->text('damage_note')->nullable();
            $table->timestamps();
        });

        // Comptage à l'aveugle : qui a compté et quand (qty_counted=0 peut être un vrai zéro)
        Schema::table('inventory_count_lines', function (Blueprint $table) {
            $table->foreignId('counted_by')->nullable()->constrained('users')->after('variance');
            $table->dateTime('counted_at')->nullable()->after('counted_by');
        });

        Schema::table('inventory_counts', function (Blueprint $table) {
            $table->dateTime('completed_at')->nullable()->after('validated_at');
        });

        // Champs complémentaires livraison / SAV
        Schema::table('deliveries', function (Blueprint $table) {
            $table->text('failure_note')->nullable()->after('failure_reason');
        });

        Schema::table('sav_tickets', function (Blueprint $table) {
            $table->string('priority', 20)->default('normale')->after('category');
            $table->dateTime('sla_deadline')->nullable()->after('priority');
        });

        Schema::table('sav_actions', function (Blueprint $table) {
            $table->boolean('is_internal')->default(false)->after('note');
        });
    }

    public function down(): void
    {
        Schema::table('sav_actions', function (Blueprint $table) {
            $table->dropColumn('is_internal');
        });
        Schema::table('sav_tickets', function (Blueprint $table) {
            $table->dropColumn(['priority', 'sla_deadline']);
        });
        Schema::table('deliveries', function (Blueprint $table) {
            $table->dropColumn('failure_note');
        });
        Schema::table('inventory_counts', function (Blueprint $table) {
            $table->dropColumn('completed_at');
        });
        Schema::table('inventory_count_lines', function (Blueprint $table) {
            $table->dropColumn(['counted_by', 'counted_at']);
        });
        Schema::dropIfExists('reception_lines');
        Schema::dropIfExists('receptions');
    }
};
