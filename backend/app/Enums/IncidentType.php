<?php

declare(strict_types=1);

namespace App\Enums;

enum IncidentType: string
{
    case Fire = 'fire';
    case Medical = 'medical';
    case Crime = 'crime';
    case VehicularAccident = 'vehicular_accident';
    case Flood = 'flood';
    case Landslide = 'landslide';
    case Earthquake = 'earthquake';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Fire => 'Fire',
            self::Medical => 'Medical emergency',
            self::Crime => 'Crime in progress',
            self::VehicularAccident => 'Vehicular accident',
            self::Flood => 'Flooding',
            self::Landslide => 'Landslide',
            self::Earthquake => 'Earthquake',
            self::Other => 'Other',
        };
    }

    /**
     * Responder services normally expected for this kind of incident.
     *
     * @return list<string>
     */
    public function suggestedResponderTypes(): array
    {
        return match ($this) {
            self::Fire => ['fire', 'rescue'],
            self::Medical => ['medical', 'rescue'],
            self::Crime => ['police'],
            self::VehicularAccident => ['medical', 'rescue', 'police'],
            self::Flood, self::Landslide, self::Earthquake => ['rescue', 'medical', 'fire'],
            self::Other => [],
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
