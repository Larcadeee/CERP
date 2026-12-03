<?php

declare(strict_types=1);

namespace App\Enums;

enum IncidentEventType: string
{
    case Reported = 'reported';
    case StatusChanged = 'status_changed';
    case AssignmentCreated = 'assignment_created';
    case AssignmentUpdated = 'assignment_updated';
    case Note = 'note';

    public function label(): string
    {
        return match ($this) {
            self::Reported => 'Reported',
            self::StatusChanged => 'Status changed',
            self::AssignmentCreated => 'Responder dispatched',
            self::AssignmentUpdated => 'Dispatch updated',
            self::Note => 'Note',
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
