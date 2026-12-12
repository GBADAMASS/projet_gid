<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Objectifs mensuels d'un commercial (écran 61). `period` au format AAAA-MM. */
class SalesTarget extends Model
{
    protected $fillable = ['commercial_id', 'country', 'period', 'prospects_target', 'conversions_target', 'amount_target'];

    protected function casts(): array
    {
        return [
            'prospects_target' => 'integer',
            'conversions_target' => 'integer',
            'amount_target' => 'integer',
        ];
    }

    public function commercial(): BelongsTo
    {
        return $this->belongsTo(User::class, 'commercial_id');
    }
}
