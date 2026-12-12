<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module M — Gestion de stock avancée (assistant 5).
 * Isolation par pays via colonne country sur toutes les tables terrain.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Entrepôts : central par pays, dépôts d'agence, véhicules mobiles
        Schema::create('warehouses', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('name');
            $table->string('kind', 20)->default('central')->comment('central, agence, vehicule');
            $table->foreignId('agency_id')->nullable()->constrained()->comment('Pour dépôts d\'agence');
            $table->string('address')->nullable();
            $table->unsignedInteger('capacity')->nullable()->comment('Capacité en unités');
            $table->boolean('is_mobile')->default(false)->comment('Véhicule mobile');
            $table->timestamps();
        });

        // Emplacements : allée, rayon, case (ex: A-01-03)
        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('code')->unique()->comment('Ex: A-01-03');
            $table->string('label')->nullable()->comment('Libellé lisible');
            $table->timestamps();
        });

        // Articles de stock (plus détaillés que products)
        Schema::create('stock_items', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('sku')->unique()->comment('Référence interne');
            $table->string('barcode')->nullable()->unique()->comment('Code-barres EAN');
            $table->foreignId('category_id')->nullable()->constrained();
            $table->string('name');
            $table->string('unit', 20)->default('unité');
            $table->unsignedBigInteger('cost_price')->comment('Prix d\'achat moyen');
            $table->unsignedBigInteger('sale_price')->comment('Prix de vente');
            $table->unsignedInteger('threshold')->default(10)->comment('Seuil d\'alerte');
            $table->unsignedInteger('safety_stock')->default(5)->comment('Stock de sécurité');
            $table->boolean('has_serial')->default(false)->comment('Numéros de série / IMEI');
            $table->boolean('has_lots')->default(false)->comment('Lots et dates');
            $table->boolean('track_expiry')->default(false)->comment('Péritable avec FEFO');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        // Niveaux de stock par entrepôt (physique, réservé)
        Schema::create('stock_levels', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('physical')->default(0)->comment('Quantité physique');
            $table->unsignedInteger('reserved')->default(0)->comment('Quantité réservée');
            $table->unsignedInteger('safety')->nullable()->comment('Stock sécurité par entrepôt');
            $table->timestamps();
            $table->unique(['stock_item_id', 'warehouse_id']);
        });

        // Numéros de série / IMEI (articles de valeur)
        Schema::create('serial_numbers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('value')->unique()->comment('Numéro de série ou IMEI');
            $table->string('status', 20)->default('en_stock')->comment('en_stock, reserve, vendu, sav');
            $table->foreignId('client_id')->nullable()->constrained()->comment('Client si vendu');
            $table->timestamps();
        });

        // Lots et dates d'expiration (articles périssables)
        Schema::create('lots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->string('code')->comment('Code du lot');
            $table->date('expiry')->nullable()->comment('Date de péremption');
            $table->json('qty')->nullable()->comment('Quantités par entrepôt : {wh_id: qty}');
            $table->timestamps();
        });

        // Transferts inter-entrepôts
        Schema::create('stock_transfers', function (Blueprint $table) {
            $table->id();
            $table->string('ref')->unique()->comment('Référence du transfert');
            $table->foreignId('from_warehouse_id')->constrained('warehouses');
            $table->foreignId('to_warehouse_id')->constrained('warehouses');
            $table->string('status', 20)->default('demande')->comment('demande, en_transit, recu, ecart');
            $table->foreignId('requested_by')->constrained('users');
            $table->foreignId('received_by')->nullable()->constrained('users');
            $table->dateTime('requested_at');
            $table->dateTime('shipped_at')->nullable();
            $table->dateTime('received_at')->nullable();
            $table->string('reject_reason')->nullable()->comment('En cas d\'écart');
            $table->timestamps();
        });

        // Lignes de transfert (articles et quantités)
        Schema::create('stock_transfer_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transfer_id')->constrained('stock_transfers')->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('qty_requested');
            $table->unsignedInteger('qty_sent')->default(0);
            $table->unsignedInteger('qty_received')->default(0);
            $table->timestamps();
        });

        // Numéros de série transférés
        Schema::create('stock_transfer_serials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transfer_line_id')->constrained('stock_transfer_lines')->cascadeOnDelete();
            $table->foreignId('serial_number_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
        });

        // Bons de commande fournisseur
        Schema::create('purchase_orders', function (Blueprint $table) {
            $table->id();
            $table->string('ref')->unique()->comment('Référence du bon');
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('supplier')->comment('Nom du fournisseur');
            $table->string('status', 20)->default('brouillon')->comment('brouillon, envoye, recu_partiel, recu, cloture');
            $table->date('expected_at')->nullable()->comment('Date de réception attendue');
            $table->foreignId('created_by')->constrained('users');
            $table->foreignId('validated_by')->nullable()->constrained('users');
            $table->timestamps();
        });

        // Lignes de commande fournisseur
        Schema::create('purchase_order_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('qty_ordered');
            $table->unsignedInteger('qty_received')->default(0);
            $table->unsignedBigInteger('unit_cost')->comment('Coût unitaire négocié');
            $table->timestamps();
        });

        // Mouvements de stock — créés après les transferts et les bons de commande qu'ils référencent (MySQL vérifie les clés étrangères) (réception, réservation, livraison, transfert, retour, ajustement, perte)
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 30)->index()->comment('reception, reservation, livraison, transfert_depart, transfert_arrivee, retour, ajustement, perte');
            $table->integer('qty')->comment('Positif = entrée, négatif = sortie');
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete()->comment('Opérateur');
            $table->string('motive')->nullable()->comment('Motif obligatoire pour ajustement/perte');
            $table->string('condition', 20)->nullable()->comment('État : neuf, bon, usage, rebut');
            $table->string('attachment')->nullable()->comment('Pièce jointe');
            $table->foreignId('transfer_id')->nullable()->constrained('stock_transfers')->comment('Lien si transfert');
            $table->foreignId('purchase_order_id')->nullable()->constrained('purchase_orders')->comment('Lien si réception');
            $table->timestamps();
        });

        // Campagnes d'inventaire
        Schema::create('inventory_counts', function (Blueprint $table) {
            $table->id();
            $table->string('ref')->unique()->comment('Référence de l\'inventaire');
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20)->default('complet')->comment('complet, tournant');
            $table->string('status', 20)->default('en_cours')->comment('en_cours, valide, cloture');
            $table->foreignId('created_by')->constrained('users');
            $table->foreignId('validated_by')->nullable()->constrained('users');
            $table->dateTime('started_at');
            $table->dateTime('validated_at')->nullable();
            $table->timestamps();
        });

        // Lignes d'inventaire (comptage à l'aveugle)
        Schema::create('inventory_count_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inventory_count_id')->constrained()->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('location_id')->nullable()->constrained();
            $table->unsignedInteger('qty_expected')->nullable()->comment('Quantité attendue (masquée en comptage aveugle)');
            $table->unsignedInteger('qty_counted')->default(0)->comment('Quantité comptée');
            $table->integer('variance')->nullable()->comment('Écart = counted - expected');
            $table->string('motive')->nullable()->comment('Motif de l\'écart');
            $table->timestamps();
        });

        // Réservations (liées aux échéanciers de paiement)
        Schema::create('reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('warehouse_id')->constrained()->cascadeOnDelete();
            $table->string('contract_ref')->comment('Référence du contrat échéancier');
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('qty');
            $table->dateTime('expires_at')->comment('Libération automatique si non suivie de versement');
            $table->string('status', 20)->default('active')->comment('active, libere, soldé');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        $tables = [
            'reservations', 'stock_movements', 'inventory_count_lines', 'inventory_counts',
            'purchase_order_lines', 'purchase_orders',
            'stock_transfer_serials', 'stock_transfer_lines', 'stock_transfers',
            'lots', 'serial_numbers', 'stock_levels', 'stock_items',
            'locations', 'warehouses',
        ];
        foreach ($tables as $t) {
            Schema::dropIfExists($t);
        }
    }
};
