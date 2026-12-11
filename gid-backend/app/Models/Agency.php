<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Agency extends Model
{
    protected $fillable = ['name', 'city', 'country', 'manager_name'];

    public function agents(): HasMany
    {
        return $this->hasMany(User::class)->where('role', 'agent');
    }
}
