<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Module K — Prospection et suivi des commerciaux (assistant 2, écrans 57 à 63).
 * Toutes les tables portent `country` : isolation par pays via App\Support\Visibility.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Zones de prospection : quartiers découpés par commercial (écran 63).
        Schema::create('zones', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('name');
            $table->foreignId('agent_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('color', 20)->default('action');
            $table->unsignedInteger('coverage')->default(0)->comment('Taux de couverture en %');
            $table->timestamps();
        });

        // Objectifs mensuels par commercial (écran 61).
        Schema::create('sales_targets', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->foreignId('agent_id')->constrained('users')->cascadeOnDelete();
            $table->char('period', 7)->comment('AAAA-MM');
            $table->unsignedInteger('prospects_target')->default(0);
            $table->unsignedInteger('conversions_target')->default(0);
            $table->unsignedBigInteger('amount_target')->default(0);
            $table->timestamps();
            $table->unique(['agent_id', 'period']);
        });

        // Pointage de journée et check-ins géolocalisés (écrans 57, 58).
        Schema::create('work_days', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->foreignId('agent_id')->constrained('users')->cascadeOnDelete();
            $table->date('date')->index();
            $table->dateTime('started_at')->nullable();
            $table->dateTime('ended_at')->nullable();
            $table->decimal('start_lat', 10, 7)->nullable();
            $table->decimal('start_lng', 10, 7)->nullable();
            $table->unsignedSmallInteger('start_accuracy')->nullable();
            $table->string('selfie_path')->nullable();
            $table->timestamps();
            $table->unique(['agent_id', 'date']);
        });

        Schema::create('field_check_ins', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->foreignId('agent_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('prospect_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 30)->comment('pointage_debut, pointage_fin, visite_prospect, visite_client');
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->unsignedSmallInteger('accuracy')->nullable();
            $table->unsignedSmallInteger('gap_m')->nullable()->comment('Écart avec la position connue, en mètres');
            $table->string('note')->nullable();
            $table->dateTime('at');
            $table->string('sync', 20)->default('synchronise');
            $table->timestamps();
        });

        // Fiches prospects (écrans 59, 60).
        Schema::create('prospects', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->foreignId('agent_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('agency_id')->constrained()->cascadeOnDelete();
            $table->foreignId('zone_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('converted_client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->string('full_name');
            $table->string('phone');
            $table->string('district');
            $table->string('city');
            $table->string('photo_path')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedSmallInteger('gps_accuracy')->nullable();
            $table->string('source', 30)->comment('porte_a_porte, recommandation, marche, evenement, appel');
            $table->string('product_interest')->nullable();
            $table->unsignedBigInteger('estimated_amount')->default(0);
            $table->string('payment_mode', 20)->nullable()->comment('comptant, echelonne');
            $table->string('heat', 10)->default('froid')->comment('froid, tiede, chaud');
            $table->string('stage', 20)->default('nouveau')->index()
                ->comment('nouveau, contacte, interesse, negociation, converti, perdu');
            $table->string('lost_reason')->nullable();
            $table->string('next_action')->nullable();
            $table->date('next_action_at')->nullable();
            $table->dateTime('consent_at')->nullable();
            $table->foreignId('created_by')->constrained('users');
            $table->timestamps();
            $table->unique(['country', 'phone']);
        });

        // Chronologie des échanges et modifications (écrans 58, 60).
        Schema::create('prospect_activities', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->foreignId('prospect_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('kind', 30)->comment('creation, visite, appel, whatsapp, relation, etape, reaffectation, perdu');
            $table->text('note')->nullable();
            $table->string('stage_to', 20)->nullable();
            $table->dateTime('at');
            $table->string('sync', 20)->default('synchronise');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['prospect_activities', 'prospects', 'field_check_ins', 'work_days', 'sales_targets', 'zones'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
