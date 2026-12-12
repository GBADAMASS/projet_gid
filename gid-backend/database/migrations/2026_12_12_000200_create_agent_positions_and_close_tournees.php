<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Traçabilité des commerciaux (module K3) :
 * - trace GPS envoyée par l'application pendant la tournée pointée (jamais en dehors, règle K4) ;
 * - clôture de tournée avec commentaire et bilan figé au moment de la clôture.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agent_positions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tournee_id')->nullable()->constrained('tournees')->nullOnDelete();
            $table->char('country', 2)->index();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->float('accuracy')->nullable()->comment('Précision en mètres');
            $table->dateTime('recorded_at')->comment('Heure du relevé sur le téléphone');
            $table->timestamps();
            $table->index(['user_id', 'recorded_at']);
        });

        Schema::table('tournees', function (Blueprint $table) {
            $table->text('comment')->nullable()->after('selfie');
            $table->json('summary')->nullable()->after('comment')->comment('Bilan figé à la clôture');
        });
    }

    public function down(): void
    {
        Schema::table('tournees', function (Blueprint $table) {
            $table->dropColumn(['comment', 'summary']);
        });
        Schema::dropIfExists('agent_positions');
    }
};
