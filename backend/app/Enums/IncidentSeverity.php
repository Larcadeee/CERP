<?php

declare(strict_types=1);

namespace App\Enums;

enum IncidentSeverity: string
{
    case Low = 'low';
    case Moderate = 'moderate';
    case High = 'high';
    case Critical = 'critical';

    public function label(): string
    {
        return ucfirst($this->value);
    }

    /**
     * Queue weighting used when ranking incidents for the dashboard.
     */
    public function weight(): int
    {
        return match ($this) {
            self::Critical => 4,
            self::High => 3,
            self::Moderate => 2,
            self::Low => 1,
        };
    }

    /**
     * Minutes a dispatcher has to act before the incident is considered late.
     */
    public function responseTargetMinutes(): int
    {
        return match ($this) {
            self::Critical => 5,
            self::High => 10,
            self::Moderate => 20,
            self::Low => 45,
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
