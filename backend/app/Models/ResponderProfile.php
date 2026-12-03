<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ResponderStatus;
use App\Enums\ResponderType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ResponderProfile extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'unit_code',
        'agency',
        'responder_type',
        'duty_status',
        'current_latitude',
        'current_longitude',
        'location_accuracy',
        'last_ping_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'responder_type' => ResponderType::class,
            'duty_status' => ResponderStatus::class,
            'current_latitude' => 'float',
            'current_longitude' => 'float',
            'location_accuracy' => 'float',
            'last_ping_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(ResponderLocation::class, 'responder_id', 'user_id');
    }

    public function hasLocation(): bool
    {
        return $this->current_latitude !== null && $this->current_longitude !== null;
    }
}
