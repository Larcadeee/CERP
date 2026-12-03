<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\AssignmentStatus;
use App\Enums\IncidentEventType;
use App\Enums\IncidentStatus;
use App\Enums\ResponderStatus;
use App\Events\DispatchAssigned;
use App\Events\DispatchUpdated;
use App\Models\DispatchAssignment;
use App\Models\Incident;
use App\Models\User;
use App\Support\Concerns\BroadcastsEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Turns an incident and a responder into a dispatch assignment and keeps the
 * incident, the responder's duty status and the dashboard in step with it.
 */
class DispatchService
{
    use BroadcastsEvents;

    public function __construct(
        private readonly IncidentService $incidents,
        private readonly NotificationService $notifications,
    ) {
    }

    public function assign(
        Incident $incident,
        User $responder,
        ?User $dispatcher = null,
        ?string $notes = null,
    ): DispatchAssignment {
        if (! $responder->isResponder() || ! $responder->is_active) {
            throw ValidationException::withMessages([
                'responder_id' => 'Select an active responder account.',
            ]);
        }

        if ($incident->status->isTerminal()) {
            throw ValidationException::withMessages([
                'incident' => 'This incident is already closed.',
            ]);
        }

        $alreadyAssigned = $incident->assignments()
            ->where('responder_id', $responder->id)
            ->whereIn('status', ['pending', 'accepted', 'en_route', 'arrived'])
            ->exists();

        if ($alreadyAssigned) {
            throw ValidationException::withMessages([
                'responder_id' => 'That responder is already working this incident.',
            ]);
        }

        $assignment = DB::transaction(function () use ($incident, $responder, $dispatcher, $notes): DispatchAssignment {
            $assignment = DispatchAssignment::create([
                'incident_id' => $incident->id,
                'responder_id' => $responder->id,
                'assigned_by' => $dispatcher?->id,
                'status' => AssignmentStatus::Pending,
                'notes' => $notes,
                'assigned_at' => now(),
            ]);

            $responder->responderProfile()->first()?->update([
                'duty_status' => ResponderStatus::Assigned,
            ]);

            $unit = $responder->responderProfile()->first()?->unit_code ?? $responder->name;

            $this->incidents->logEvent(
                incident: $incident,
                type: IncidentEventType::AssignmentCreated,
                message: "{$unit} dispatched by ".($dispatcher?->name ?? 'the system').'.',
                actor: $dispatcher,
                meta: ['assignment_id' => $assignment->id, 'responder_id' => $responder->id],
            );

            $this->incidents->transition(
                incident: $incident,
                target: IncidentStatus::Dispatched,
                actor: $dispatcher,
                meta: ['assignment_id' => $assignment->id],
                message: "{$unit} dispatched to the scene.",
            );

            return $assignment;
        });

        $assignment = $assignment->fresh(['incident', 'responder.responderProfile']);

        $this->broadcast(new DispatchAssigned($assignment));

        $this->notifications->notify(
            recipient: $responder,
            type: 'dispatch_assigned',
            title: 'New dispatch · '.$assignment->incident->reference,
            body: $assignment->incident->title ?? $assignment->incident->type->label(),
            incident: $assignment->incident,
            data: [
                'assignment_id' => $assignment->id,
                'incident_id' => $assignment->incident_id,
            ],
        );

        return $assignment;
    }

    public function acknowledge(
        DispatchAssignment $assignment,
        User $responder,
        bool $accepted,
        ?string $reason = null,
    ): DispatchAssignment {
        if ($assignment->responder_id !== $responder->id) {
            throw ValidationException::withMessages([
                'assignment' => 'This assignment was sent to another responder.',
            ]);
        }

        if ($assignment->status !== AssignmentStatus::Pending) {
            throw ValidationException::withMessages([
                'assignment' => 'This assignment has already been answered.',
            ]);
        }

        return $accepted
            ? $this->applyStatus($assignment, AssignmentStatus::Accepted, $responder, 'Assignment acknowledged.')
            : $this->applyStatus(
                $assignment,
                AssignmentStatus::Declined,
                $responder,
                'Assignment declined'.($reason !== null && $reason !== '' ? ': '.$reason : '.'),
                $reason
            );
    }

    public function updateStatus(
        DispatchAssignment $assignment,
        AssignmentStatus $target,
        ?User $actor = null,
        ?string $notes = null,
    ): DispatchAssignment {
        if (! $assignment->status->canTransitionTo($target)) {
            throw ValidationException::withMessages([
                'status' => "An assignment that is {$assignment->status->label()} cannot move to {$target->label()}.",
            ]);
        }

        return $this->applyStatus($assignment, $target, $actor, null, null, $notes);
    }

    public function cancel(DispatchAssignment $assignment, ?User $actor = null, ?string $reason = null): DispatchAssignment
    {
        if (! $assignment->isOpen()) {
            throw ValidationException::withMessages([
                'assignment' => 'This assignment is already closed.',
            ]);
        }

        return $this->applyStatus(
            $assignment,
            AssignmentStatus::Cancelled,
            $actor,
            'Dispatch recalled from '.$this->responderLabel($assignment).'.',
            $reason
        );
    }

    private function applyStatus(
        DispatchAssignment $assignment,
        AssignmentStatus $target,
        ?User $actor = null,
        ?string $eventMessage = null,
        ?string $reason = null,
        ?string $notes = null,
    ): DispatchAssignment {
        $previous = $assignment->status;

        DB::transaction(function () use ($assignment, $target, $actor, $previous, $eventMessage, $reason, $notes): void {
            $attributes = ['status' => $target];

            if ($target === AssignmentStatus::Accepted) {
                $attributes['acknowledged_at'] = now();
            }

            if ($target === AssignmentStatus::EnRoute) {
                $attributes['acknowledged_at'] = $assignment->acknowledged_at ?? now();
            }

            if ($target === AssignmentStatus::Arrived) {
                $attributes['arrived_at'] = now();
            }

            if ($target === AssignmentStatus::Completed) {
                $attributes['completed_at'] = now();
            }

            if (in_array($target, [AssignmentStatus::Cancelled, AssignmentStatus::Declined], true)) {
                $attributes['cancelled_at'] = now();
            }

            if ($reason !== null && $reason !== '') {
                $attributes['decline_reason'] = $reason;
            }

            if ($notes !== null && $notes !== '') {
                $attributes['notes'] = $notes;
            }

            $assignment->fill($attributes)->save();

            $assignment->responder?->responderProfile?->update([
                'duty_status' => $target->responderStatus(),
            ]);

            $this->incidents->logEvent(
                incident: $assignment->incident,
                type: IncidentEventType::AssignmentUpdated,
                message: $eventMessage ?? $this->responderLabel($assignment).' · '.$target->label(),
                actor: $actor,
                from: $previous->incidentStatus(),
                to: $target->incidentStatus(),
                meta: ['assignment_id' => $assignment->id, 'status' => $target->value],
            );

            $this->syncIncident($assignment, $target, $actor);
        });

        $assignment = $assignment->fresh(['incident', 'responder.responderProfile']);

        $this->broadcast(new DispatchUpdated($assignment, 'assignment_'.$target->value));

        return $assignment;
    }

    /**
     * Push the incident forward (or back) to match its open assignments.
     */
    private function syncIncident(DispatchAssignment $assignment, AssignmentStatus $target, ?User $actor): void
    {
        $incident = $assignment->incident->fresh();

        if ($incident === null || $incident->status->isTerminal()) {
            return;
        }

        $desired = $target->incidentStatus();

        if ($desired !== null && $desired !== $incident->status && $incident->status->canTransitionTo($desired)) {
            $this->incidents->transition(
                incident: $incident,
                target: $desired,
                actor: $actor,
                meta: ['assignment_id' => $assignment->id],
                message: $this->responderLabel($assignment).' · '.$target->label(),
            );

            return;
        }

        // Nothing left on scene: send the incident back for re-dispatch.
        if (in_array($target, [AssignmentStatus::Declined, AssignmentStatus::Cancelled], true)
            && ! $incident->openAssignments()->exists()
            && in_array($incident->status, [IncidentStatus::Dispatched, IncidentStatus::EnRoute], true)
        ) {
            $this->incidents->transition(
                incident: $incident,
                target: IncidentStatus::Verified,
                actor: $actor,
                meta: ['assignment_id' => $assignment->id],
                message: 'No responders left assigned. Awaiting re-dispatch.',
            );
        }
    }

    private function responderLabel(DispatchAssignment $assignment): string
    {
        $profile = $assignment->responder?->responderProfile;

        return $profile?->unit_code ?? $assignment->responder?->name ?? 'Responder';
    }
}
