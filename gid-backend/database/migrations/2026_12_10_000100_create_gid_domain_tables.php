<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Modèle métier GID (cahier de corrections, sections A à J).
 * Toutes les tables « terrain » portent une colonne `country` : l'isolation par pays se fait sur cette colonne.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('icon', 20);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained();
            $table->string('name');
            $table->text('description');
            $table->boolean('active')->default(true);
            $table->unsignedInteger('interest_count')->default(0);
            $table->timestamps();
        });

        // Prix propre à chaque pays (sections A / I). Pas de ligne = article non vendu dans ce pays.
        Schema::create('product_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->char('country', 2);
            $table->unsignedBigInteger('price');
            $table->timestamps();
            $table->unique(['product_id', 'country']);
        });

        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->string('dossier')->unique()->comment('Ex. GID-TG-0142');
            $table->string('full_name');
            $table->string('phone');
            $table->string('phone2')->nullable();
            $table->string('district');
            $table->string('id_type', 20)->nullable();
            $table->string('id_number')->nullable();
            $table->char('country', 2)->index();
            $table->foreignId('agency_id')->constrained();
            $table->foreignId('agent_id')->constrained('users');
            // Compte de l'application client, une fois le dossier rattaché (section D).
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->string('visit_status', 20)->default('a_visiter');
            $table->timestamps();
            // Détection des doublons : un numéro par pays (section C).
            $table->unique(['country', 'phone']);
        });

        Schema::create('purchases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained();
            $table->unsignedBigInteger('price')->comment('Prix du pays, figé à la date de l\'achat');
            $table->unsignedBigInteger('paid_validated')->default(0)->comment('Payé ET validé par la comptabilité');
            $table->unsignedBigInteger('pending')->default(0)->comment('Déclaré par l\'agent, en attente de validation');
            $table->date('started_at');
            $table->timestamps();
        });

        // Paiements déclarés par les agents (sections C, E, F).
        Schema::create('operations', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->nullable()->unique()->comment('Généré par l\'appareil : rend la synchronisation idempotente');
            $table->string('receipt_number', 30);
            $table->foreignId('client_id')->constrained();
            $table->foreignId('purchase_id')->constrained();
            $table->foreignId('agent_id')->constrained('users');
            $table->foreignId('agency_id')->constrained();
            $table->char('country', 2)->index();
            $table->unsignedBigInteger('amount');
            $table->string('method', 20);
            $table->dateTime('captured_at')->index();
            $table->dateTime('synced_at')->nullable();
            $table->string('sync', 20)->default('synchronise');
            $table->string('validation', 20)->default('en_attente')->index();
            $table->foreignId('validated_by')->nullable()->constrained('users');
            $table->dateTime('validated_at')->nullable();
            $table->string('reject_reason')->nullable();
            $table->text('comment')->nullable();
            $table->timestamps();
            $table->index(['country', 'receipt_number']);
        });

        Schema::create('visits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('agent_id')->constrained('users');
            $table->date('date')->index();
            $table->boolean('done')->default(false);
            $table->string('reason')->nullable();
            $table->timestamps();
        });

        Schema::create('alerts', function (Blueprint $table) {
            $table->id();
            $table->string('level', 20);
            $table->string('title');
            $table->string('detail');
            $table->char('country', 2)->index();
            $table->dateTime('at');
            $table->timestamps();
        });

        // Journal d'audit (section J) : écrit par l'application, jamais modifié.
        Schema::create('audit_entries', function (Blueprint $table) {
            $table->id();
            $table->dateTime('at')->index();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('actor');
            $table->string('role', 20);
            $table->string('action');
            $table->string('target');
            $table->char('country', 2)->index();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
        });

        Schema::create('client_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('title');
            $table->text('body');
            $table->dateTime('at');
            $table->dateTime('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['client_notifications', 'audit_entries', 'alerts', 'visits', 'operations', 'purchases', 'clients', 'product_prices', 'products', 'categories'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
