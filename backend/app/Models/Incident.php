<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\IncidentSeverity;
use App\Enums\IncidentStatus;
use App\Enums\IncidentType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Incident extends Model
{
    use HasFactory;

    protected $fillable = [
        'reference',
        'citizen_id',
        'type',
        'severity',
        'status',
        'title',
        'description',
        'address',
        'barangay',
        'latitude',
        'longitude',
        'location_accuracy',
        'location_source',
        'responders_needed',
        'reported_at',
        'acknowledged_at',
        'resolved_at',
        'cancelled_at',
        'resolved_by',
        'resolution_notes',
    ];

    protected function casts(): array
    {
        return [
            'type' => IncidentType::class,
            'severity' => IncidentSeverity::class,
            'status' => IncidentStatus::class,
            'latitude' => 'float',
            'longitude' => 'float',
            'location_accuracy' => 'float',
            'responders_needed' => 'integer',
            'reported_at' => 'datetime',
            'acknowledged_at' => 'datetime',
            'resolved_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function citizen(): BelongsTo
    {
        return $this->belongsTo(User::class, 'citizen_id');
    }

    public function resolvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    public function events(): HasMany
    {
        return $this->hasMany(IncidentEvent::class);
    }

    public function assignments(): HasMany
    {
        return $this->hasMany(DispatchAssignment::class);
    }

    /**
     * Assignments that are still in play (pending, accepted, en route, on scene).
     */
    public function openAssignments(): HasMany
    {
        return $this->hasMany(DispatchAssignment::class)
            ->whereIn('status', ['pending', 'accepted', 'en_route', 'arrived']);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereIn('status', IncidentStatus::activeValues());
    }

    public function scopeWithStatus(Builder $query, string $status): Builder
    {
        return $query->where('status', $status);
    }

    public function scopeWithSeverity(Builder $query, string $severity): Builder
    {
        return $query->where('severity', $severity);
    }

    public function scopeWithType(Builder $query, string $type): Builder
    {
        return $query->where('type', $type);
    }

    public function scopeSearch(Builder $query, string $term): Builder
    {
        $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $term).'%';

        return $query->where(function (Builder $inner) use ($like): void {
            $inner->where('reference', 'ilike', $like)
                ->orWhere('title', 'ilike', $like)
                ->orWhere('description', 'ilike', $like)
                ->orWhere('address', 'ilike', $like)
                ->orWhere('barangay', 'ilike', $like);
        });
    }

    /**
     * Minutes since the citizen reported the incident.
     */
    public function ageMinutes(): int
    {
        return (int) $this->reported_at->diffInMinutes(now());
    }

    /**
     * True when a live incident has been open longer than its response target.
     */
    public function isOverdue(): bool
    {
        if (! $this->status->isActive()) {
            return false;
        }

        return $this->ageMinutes() > $this->severity->responseTargetMinutes();
    }

    /**
     * Minutes left before the response target is missed (negative when late).
     */
    public function minutesUntilTarget(): int
    {
        return $this->severity->responseTargetMinutes() - $this->ageMinutes();
    }

    public function hasPendingAcknowledged(): bool
    {
        return $this->assignments()->where('status', 'pending')->exists();
    }

    public function recommendedTypes(): array
    {
        return $this->type->suggestedResponderTypes();
    }

    public function reportedAtIso(): string
    {
        return $this->reported_at->toIso8601String();
    }

    public static function newReference(?Carbon $reportedAt = null): string
    {
        $reportedAt ??= now();
        $prefix = 'INC-'.$reportedAt->format('ymd').'-';

        $countToday = self::query()
            ->where('reference', 'like', $prefix.'%')
            ->count();

        return $prefix.str_pad((string) ($countToday + 1), 4, '0', STR_PAD_LEFT);
    }
}
