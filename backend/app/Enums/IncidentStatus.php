<?php

declare(strict_types=1);

namespace App\Enums;

enum IncidentStatus: string
{
    case Reported = 'reported';
    case Verified = 'verified';
    case Dispatched = 'dispatched';
    case EnRoute = 'en_route';
    case OnScene = 'on_scene';
    case Resolved = 'resolved';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Reported => 'Reported',
            self::Verified => 'Verified',
            self::Dispatched => 'Dispatched',
            self::EnRoute => 'En route',
            self::OnScene => 'On scene',
            self::Resolved => 'Resolved',
            self::Cancelled => 'Cancelled',
        };
    }

    public function isTerminal(): bool
    {
        return $this === self::Resolved || $this === self::Cancelled;
    }

    /**
     * Whether the incident still needs attention on the live board.
     */
    public function isActive(): bool
    {
        return ! $this->isTerminal();
    }

    /**
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Reported => [self::Verified, self::Dispatched, self::Cancelled],
            self::Verified => [self::Dispatched, self::Cancelled],
            self::Dispatched => [self::EnRoute, self::Resolved, self::Cancelled],
            self::EnRoute => [self::OnScene, self::Resolved, self::Cancelled],
            self::OnScene => [self::Resolved, self::Cancelled],
            self::Resolved, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $target): bool
    {
        return in_array($target, $this->allowedTransitions(), true);
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * @return list<string>
     */
    public static function activeValues(): array
    {
        return array_values(array_map(
            fn (self $status) => $status->value,
            array_filter(self::cases(), fn (self $status) => $status->isActive())
        ));
    }
}
