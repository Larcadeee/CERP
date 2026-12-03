<?php

declare(strict_types=1);

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Dispatcher = 'dispatcher';
    case Citizen = 'citizen';
    case Responder = 'responder';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrator',
            self::Dispatcher => 'Dispatcher',
            self::Citizen => 'Citizen',
            self::Responder => 'Responder',
        };
    }

    /**
     * Roles allowed into the dispatch dashboard / command APIs.
     */
    public function isOperations(): bool
    {
        return $this === self::Admin || $this === self::Dispatcher;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
