<?php

declare(strict_types=1);

namespace App\Enums;

enum ResponderType: string
{
    case Fire = 'fire';
    case Medical = 'medical';
    case Police = 'police';
    case Rescue = 'rescue';
    case Hazmat = 'hazmat';

    public function label(): string
    {
        return match ($this) {
            self::Fire => 'Fire',
            self::Medical => 'Medical',
            self::Police => 'Police',
            self::Rescue => 'Rescue',
            self::Hazmat => 'Hazmat',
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
