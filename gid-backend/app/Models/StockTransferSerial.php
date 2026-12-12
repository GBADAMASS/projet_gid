<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockTransferSerial extends Model
{
    protected $fillable = ['transfer_line_id', 'serial_number_id'];

    public function transferLine(): BelongsTo
    {
        return $this->belongsTo(StockTransferLine::class, 'transfer_line_id');
    }

    public function serialNumber(): BelongsTo
    {
        return $this->belongsTo(SerialNumber::class);
    }
}
