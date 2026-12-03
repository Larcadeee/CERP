<?php

declare(strict_types=1);

namespace App\Enums;

enum AssignmentStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case EnRoute = 'en_route';
    case Arrived = 'arrived';
    case Completed = 'completed';
    case Declined = 'declined';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Awaiting acknowledgement',
            self::Accepted => 'Accepted',
            self::EnRoute => 'En route',
            self::Arrived => 'On scene',
            self::Completed => 'Completed',
            self::Declined => 'Declined',
            self::Cancelled => 'Cancelled',
        };
    }

    public function isOpen(): bool
    {
        return in_array($this, [self::Pending, self::Accepted, self::EnRoute, self::Arrived], true);
    }

    /**
     * The incident status this assignment status pushes the incident towards.
     */
    public function incidentStatus(): ?IncidentStatus
    {
        return match ($this) {
            self::Pending, self::Accepted => IncidentStatus::Dispatched,
            self::EnRoute => IncidentStatus::EnRoute,
            self::Arrived => IncidentStatus::OnScene,
            self::Completed => IncidentStatus::Resolved,
            self::Declined, self::Cancelled => null,
        };
    }

    /**
     * The duty status the responder profile should report.
     */
    public function responderStatus(): ResponderStatus
    {
        return match ($this) {
            self::Pending, self::Accepted => ResponderStatus::Assigned,
            self::EnRoute => ResponderStatus::EnRoute,
            self::Arrived => ResponderStatus::OnScene,
            self::Completed, self::Declined, self::Cancelled => ResponderStatus::Available,
        };
    }

    /**
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Pending => [self::Accepted, self::Declined, self::Cancelled],
            self::Accepted => [self::EnRoute, self::Declined, self::Cancelled],
            self::EnRoute => [self::Arrived, self::Cancelled],
            self::Arrived => [self::Completed, self::Cancelled],
            self::Completed, self::Declined, self::Cancelled => [],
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
}
