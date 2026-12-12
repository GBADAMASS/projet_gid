<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('deliveries', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('ref')->unique();
            $table->foreignId('warehouse_id')->constrained();
            $table->foreignId('client_id')->constrained();
            $table->foreignId('serial_number_id')->constrained();
            $table->foreignId('purchase_id')->nullable()->constrained();
            $table->foreignId('driver_id')->nullable()->constrained('users');
            $table->string('status', 20)->default('a_livrer');
            $table->string('address');
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('signature')->nullable();
            $table->string('photo')->nullable();
            $table->text('failure_reason')->nullable();
            $table->dateTime('scheduled_at');
            $table->dateTime('started_at')->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('sav_tickets', function (Blueprint $table) {
            $table->id();
            $table->char('country', 2)->index();
            $table->string('ref')->unique();
            $table->foreignId('client_id')->constrained();
            $table->foreignId('serial_number_id')->constrained();
            $table->foreignId('purchase_id')->nullable()->constrained();
            $table->string('status', 20)->default('ouvert');
            $table->string('category');
            $table->text('description');
            $table->json('photos')->nullable();
            $table->text('diagnosis')->nullable();
            $table->text('resolution')->nullable();
            $table->foreignId('assigned_to')->nullable()->constrained('users');
            $table->dateTime('opened_at');
            $table->dateTime('diagnosed_at')->nullable();
            $table->dateTime('resolved_at')->nullable();
            $table->dateTime('closed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('sav_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained('sav_tickets')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained();
            $table->string('action');
            $table->text('note')->nullable();
            $table->json('attachments')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sav_actions');
        Schema::dropIfExists('sav_tickets');
        Schema::dropIfExists('deliveries');
    }
};
