<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OtpCode extends Model
{
    protected $fillable = [
        'phone', 'country', 'purpose', 'code_hash', 'attempts', 'expires_at', 'verified_at',
        'token_hash', 'client_id', 'link_attempts', 'consumed_at', 'ip',
    ];

    protected $hidden = ['code_hash', 'token_hash'];

    protected $casts = [
        'expires_at' => 'datetime',
        'verified_at' => 'datetime',
        'consumed_at' => 'datetime',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }
}
