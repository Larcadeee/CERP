<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Duty status of a responder, mirrored on the dispatch board.
 */
enum ResponderStatus: string
{
    case Available = 'available';
    case Assigned = 'assigned';
    case EnRoute = 'en_route';
    case OnScene = 'on_scene';
    case Unavailable = 'unavailable';
    case Offline = 'offline';

    public function label(): string
    {
        return match ($this) {
            self::Available => 'Available',
            self::Assigned => 'Assigned',
            self::EnRoute => 'En route',
            self::OnScene => 'On scene',
            self::Unavailable => 'Unavailable',
            self::Offline => 'Offline',
        };
    }

    public function isDeployable(): bool
    {
        return $this === self::Available;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
