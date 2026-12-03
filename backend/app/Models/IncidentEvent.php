<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\IncidentEventType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IncidentEvent extends Model
{
    use HasFactory;

    protected $fillable = [
        'incident_id',
        'actor_id',
        'type',
        'message',
        'from_status',
        'to_status',
        'meta',
    ];

    protected function casts(): array
    {
        return [
            'type' => IncidentEventType::class,
            'meta' => 'array',
        ];
    }

    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
