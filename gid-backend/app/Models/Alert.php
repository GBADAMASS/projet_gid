<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Alert extends Model
{
    protected $fillable = ['level', 'title', 'detail', 'country', 'at'];

    protected $casts = ['at' => 'datetime'];
}
