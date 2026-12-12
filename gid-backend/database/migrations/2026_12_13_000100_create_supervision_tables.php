<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Supervision terrain & pipeline (assistant 2, écrans 57 à 63) :
 * zones de prospection, objectifs mensuels des commerciaux, et auteur des événements prospect.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('zones', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('name');
            $table->foreignId('commercial_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('color', 20)->default('action');
            $table->json('districts')->nullable()->comment('Quartiers couverts par la zone');
            $table->timestamps();
        });

        Schema::create('sales_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('commercial_id')->constrained('users')->cascadeOnDelete();
            $table->char('country', 2);
            $table->char('period', 7)->comment('AAAA-MM');
            $table->unsignedInteger('prospects_target')->default(0);
            $table->unsignedInteger('conversions_target')->default(0);
            $table->unsignedBigInteger('amount_target')->default(0);
            $table->timestamps();
            $table->unique(['commercial_id', 'period']);
        });

        // Auteur de chaque événement prospect (visite, appel, changement d'étape, réaffectation).
        Schema::table('prospect_events', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('prospect_id')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prospect_events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('user_id');
        });
        Schema::dropIfExists('sales_targets');
        Schema::dropIfExists('zones');
    }
};
