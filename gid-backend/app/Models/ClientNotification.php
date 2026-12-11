<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Notification affichée dans l'application client (validation, rappel, catalogue, récapitulatif). */
class ClientNotification extends Model
{
    protected $fillable = ['user_id', 'kind', 'title', 'body', 'at', 'read_at'];

    protected $casts = ['at' => 'datetime', 'read_at' => 'datetime'];
}
