<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Zone de prospection (écran 63) : découpage des quartiers par commercial. */
class Zone extends Model
{
    protected $fillable = ['country', 'name', 'commercial_id', 'color', 'districts'];

    protected function casts(): array
    {
        return ['districts' => 'array'];
    }

    public function commercial(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commercial_id');
    }
}
