<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_plans', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->unsignedTinyInteger('installment_count');
            $table->decimal('fee_percent', 5, 2)->default(0);
            $table->string('frequency', 20);
            $table->boolean('is_active')->default(true);
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->unique(['country_code', 'name']);
        });

        Schema::create('installment_contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_plan_id')->constrained()->restrictOnDelete();
            $table->foreignId('client_id')->constrained()->restrictOnDelete();
            $table->foreignId('purchase_id')->constrained()->restrictOnDelete();
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('principal_amount');
            $table->unsignedBigInteger('fee_amount')->default(0);
            $table->unsignedBigInteger('total_amount');
            $table->unsignedBigInteger('paid_amount')->default(0);
            $table->decimal('fee_percent', 5, 2)->default(0);
            $table->unsignedTinyInteger('installment_count');
            $table->string('frequency', 20);
            $table->string('status', 20)->default('actif')->index();
            $table->foreignId('rescheduled_from_id')->nullable()->constrained('installment_contracts')->nullOnDelete();
            $table->foreignId('superseded_by_id')->nullable()->constrained('installment_contracts')->nullOnDelete();
            $table->text('reschedule_reason')->nullable();
            $table->dateTime('archived_at')->nullable();
            $table->timestamps();
            $table->index(['country_code', 'status']);
        });

        Schema::create('installments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('installment_contract_id')->constrained()->restrictOnDelete();
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->unsignedTinyInteger('installment_number');
            $table->date('due_date')->index();
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('paid_amount')->default(0);
            $table->string('status', 24)->default('a_venir')->index();
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();
            $table->unique(['installment_contract_id', 'installment_number'], 'installments_contract_number_unique');
            $table->index(['country_code', 'due_date', 'status']);
        });

        Schema::create('client_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->restrictOnDelete();
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->unsignedTinyInteger('score')->default(0);
            $table->unsignedInteger('on_time_installments')->default(0);
            $table->unsignedInteger('late_installments')->default(0);
            $table->unsignedInteger('missed_installments')->default(0);
            $table->dateTime('computed_at');
            $table->timestamps();
            $table->unique(['country_code', 'client_id']);
        });

        Schema::create('collection_cases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('installment_contract_id')->constrained()->restrictOnDelete();
            $table->foreignId('client_id')->constrained()->restrictOnDelete();
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->string('status', 24)->default('a_traiter')->index();
            $table->date('promise_date')->nullable();
            $table->unsignedBigInteger('promise_amount')->nullable();
            $table->dateTime('last_contact_at')->nullable();
            $table->text('notes')->nullable();
            $table->dateTime('closed_at')->nullable();
            $table->timestamps();
            $table->unique('installment_contract_id');
            $table->index(['country_code', 'status']);
        });

        Schema::create('commissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agent_id')->constrained('users')->restrictOnDelete();
            $table->char('country_code', 2)->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedBigInteger('conversion_amount')->default(0);
            $table->unsignedBigInteger('collection_amount')->default(0);
            $table->unsignedBigInteger('eligible_sales')->default(0);
            $table->decimal('commission_rate_percent', 5, 2);
            $table->unsignedBigInteger('commission_amount')->default(0);
            $table->string('status', 20)->default('brouillon')->index();
            $table->foreignId('validated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('validated_at')->nullable();
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();
            $table->unique(['agent_id', 'country_code', 'period_start', 'period_end'], 'commissions_agent_period_unique');
            $table->index(['country_code', 'period_start', 'period_end']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commissions');
        Schema::dropIfExists('collection_cases');
        Schema::dropIfExists('client_scores');
        Schema::dropIfExists('installments');
        Schema::dropIfExists('installment_contracts');
        Schema::dropIfExists('payment_plans');
    }
};
