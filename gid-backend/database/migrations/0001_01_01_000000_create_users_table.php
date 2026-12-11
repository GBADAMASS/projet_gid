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
        // Agences GID : chaque agence appartient à un seul pays.
        Schema::create('agencies', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('city');
            $table->char('country', 2)->index();
            $table->string('manager_name');
            $table->timestamps();
        });

        // Comptes de tous les profils (client, agent, comptable, superviseur, direction, admin).
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('phone')->unique()->comment('Format international sans espace, ex. +22890123456');
            $table->string('email')->nullable()->unique();
            $table->string('password');
            $table->string('role', 20)->index();
            $table->char('country', 2)->index();
            $table->foreignId('agency_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('active')->default(true);
            $table->boolean('online')->default(false);
            $table->timestamp('last_seen_at')->nullable();
            $table->unsignedTinyInteger('failed_logins')->default(0);
            $table->timestamp('locked_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('agencies');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
