<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module prospection mobile (écrans 50 à 56) : prospects avant conversion en clients,
 * chronologie des échanges et tournée du commercial.
 * Comme les autres tables « terrain », `country` porte l'isolation par pays.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prospects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commercial_id')->constrained('users')->cascadeOnDelete();
            $table->char('country', 2)->index();
            $table->string('full_name');
            $table->string('phone')->comment('Numéro normalisé +indicatif');
            $table->string('district');
            $table->string('etape', 20)->default('nouveau')->index();
            $table->string('score', 20)->default('froid');
            $table->string('source', 20);
            $table->string('category')->nullable();
            $table->string('product_interest')->nullable();
            $table->unsignedBigInteger('budget')->nullable();
            $table->string('payment', 20)->nullable();
            $table->string('next_action_label')->nullable();
            $table->date('next_action_at')->nullable();
            $table->dateTime('last_contact_at')->nullable();
            $table->string('lost_reason')->nullable();
            $table->dateTime('consent_at')->nullable();
            $table->json('position')->nullable()->comment('lat, lng, accuracy, label');
            $table->text('photo')->nullable()->comment('Data URL ou chemin de la photo du point de vente');
            $table->string('sync', 20)->default('synchronise');
            $table->timestamps();
            // Un numéro par pays, comme pour les clients (section C).
            $table->unique(['country', 'phone']);
        });

        Schema::create('prospect_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prospect_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            $table->string('label');
            $table->text('detail')->nullable();
            $table->dateTime('at')->index();
            $table->timestamps();
        });

        Schema::create('tournees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->char('country', 2);
            $table->dateTime('started_at');
            $table->dateTime('ended_at')->nullable();
            $table->json('position')->nullable();
            $table->text('selfie')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tournees');
        Schema::dropIfExists('prospect_events');
        Schema::dropIfExists('prospects');
    }
};
