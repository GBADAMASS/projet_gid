<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Codes à usage unique envoyés par SMS (inscription client, mot de passe oublié).
 * Le code et le jeton de vérification ne sont jamais stockés en clair.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone')->index();
            $table->char('country', 2);
            $table->string('purpose', 20)->comment('register | reset');
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0)->comment('Codes erronés saisis');
            $table->dateTime('expires_at');
            $table->dateTime('verified_at')->nullable();
            // Après vérification : jeton (haché) qui autorise les étapes suivantes.
            $table->string('token_hash', 64)->nullable()->unique();
            // Inscription : dossier terrain rattaché après contrôle d'identité.
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedTinyInteger('link_attempts')->default(0);
            $table->dateTime('consumed_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('otp_codes');
    }
};
