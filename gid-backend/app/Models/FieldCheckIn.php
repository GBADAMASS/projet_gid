<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldCheckIn extends Model
{
    protected $table = 'field_check_ins';

    protected $fillable = [
        'country', 'agent_id', 'prospect_id', 'client_id', 'kind',
        'lat', 'lng', 'accuracy', 'gap_m', 'note', 'at', 'sync',
    ];

    protected function casts(): array
    {
        return ['at' => 'datetime', 'lat' => 'float', 'lng' => 'float'];
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'agent_id');
    }

    public function prospect(): BelongsTo
    {
        return $this->belongsTo(Prospect::class);
    }
}
