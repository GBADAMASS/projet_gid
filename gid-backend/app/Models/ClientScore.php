<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClientScore extends Model
{
    protected $fillable = [
        'client_id', 'country_code', 'created_by', 'score', 'on_time_installments',
        'late_installments', 'missed_installments', 'computed_at',
    ];

    protected $casts = [
        'score' => 'integer',
        'on_time_installments' => 'integer',
        'late_installments' => 'integer',
        'missed_installments' => 'integer',
        'computed_at' => 'datetime',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
