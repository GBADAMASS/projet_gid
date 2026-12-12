<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Signatures et photos (preuve de remise, avaries) arrivent en data URL de plusieurs kilo-octets :
 * un varchar(255) les tronquait ou les refusait sous MySQL.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            $table->longText('signature')->nullable()->change();
            $table->longText('photo')->nullable()->change();
        });
        Schema::table('reception_lines', function (Blueprint $table) {
            $table->longText('damage_photo')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            $table->string('signature')->nullable()->change();
            $table->string('photo')->nullable()->change();
        });
        Schema::table('reception_lines', function (Blueprint $table) {
            $table->string('damage_photo')->nullable()->change();
        });
    }
};
