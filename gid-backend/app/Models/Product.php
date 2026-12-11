<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $fillable = ['category_id', 'name', 'description', 'active', 'interest_count'];

    protected $casts = ['active' => 'boolean'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function prices(): HasMany
    {
        return $this->hasMany(ProductPrice::class);
    }

    /** Prix dans un pays, ou null si l'article n'y est pas vendu. */
    public function priceIn(string $country): ?int
    {
        return $this->prices->firstWhere('country', $country)?->price;
    }
}
