<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SavTicket extends Model
{
    protected $fillable = [
        'country', 'ref', 'client_id', 'serial_number_id', 'purchase_id',
        'status', 'category', 'priority', 'sla_deadline', 'description', 'photos', 'diagnosis', 'resolution',
        'assigned_to', 'opened_at', 'diagnosed_at', 'resolved_at', 'closed_at',
    ];

    protected $casts = [
        'photos' => 'array',
        'opened_at' => 'datetime',
        'sla_deadline' => 'datetime',
        'diagnosed_at' => 'datetime',
        'resolved_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function serialNumber(): BelongsTo
    {
        return $this->belongsTo(SerialNumber::class);
    }

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }

    public function assignedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function actions(): HasMany
    {
        return $this->hasMany(SavAction::class, 'ticket_id');
    }

    public function scopeForCountry($query, string $country)
    {
        return $query->where('country', $country);
    }

    public function scopeOpen($query)
    {
        return $query->whereIn('status', ['ouvert', 'diagnostic', 'en_reparation']);
    }
}
