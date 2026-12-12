<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkDay extends Model
{
    protected $table = 'work_days';

    protected $fillable = [
        'country', 'agent_id', 'date', 'started_at', 'ended_at',
        'start_lat', 'start_lng', 'start_accuracy', 'selfie_path',
    ];

    protected function casts(): array
    {
        return ['date' => 'date', 'started_at' => 'datetime', 'ended_at' => 'datetime'];
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }
}
