<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Purchase extends Model
{
    protected $fillable = ['client_id', 'product_id', 'price', 'paid_validated', 'pending', 'started_at'];

    protected $casts = ['started_at' => 'date'];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** Reste à payer, en ne comptant que les montants validés ET ceux déjà déclarés. */
    public function remainingAfterPending(): int
    {
        return max(0, $this->price - $this->paid_validated - $this->pending);
    }
}
