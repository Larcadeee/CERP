<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\AssignmentStatus;
use App\Enums\IncidentEventType;
use App\Enums\IncidentSeverity;
use App\Enums\IncidentStatus;
use App\Enums\IncidentType;
use App\Enums\ResponderStatus;
use App\Events\IncidentReported;
use App\Events\IncidentUpdated;
use App\Models\Incident;
use App\Models\IncidentEvent;
use App\Models\User;
use App\Support\Concerns\BroadcastsEvents;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Owns the incident lifecycle: creation by citizens, status transitions by
 * dispatchers, the activity trail, and the corresponding broadcasts.
 */
class IncidentService
{
    use BroadcastsEvents;

    public function __construct(private readonly NotificationService $notifications)
    {
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function report(User $citizen, array $attributes): Incident
    {
        $type = IncidentType::from((string) $attributes['type']);
        $severity = IncidentSeverity::from((string) $attributes['severity']);
        $reportedAt = isset($attributes['reported_at'])
            ? Carbon::parse((string) $attributes['reported_at'])
            : now();

        $incident = DB::transaction(function () use ($citizen, $attributes, $type, $severity, $reportedAt): Incident {
            $incident = Incident::create([
                'reference' => Incident::newReference($reportedAt),
                'citizen_id' => $citizen->id,
                'type' => $type,
                'severity' => $severity,
                'status' => IncidentStatus::Reported,
                'title' => $attributes['title'] ?? $this->defaultTitle($type, (string) $attributes['description']),
                'description' => $attributes['description'],
                'address' => $attributes['address'] ?? null,
                'barangay' => $attributes['barangay'] ?? null,
                'latitude' => $attributes['latitude'],
                'longitude' => $attributes['longitude'],
                'location_accuracy' => $attributes['location_accuracy'] ?? null,
                'location_source' => $attributes['location_source'] ?? 'gps',
                'responders_needed' => (int) ($attributes['responders_needed'] ?? 1),
                'reported_at' => $reportedAt,
            ]);

            $this->logEvent(
                incident: $incident,
                type: IncidentEventType::Reported,
                message: 'Incident reported by citizen.',
                actor: $citizen,
                to: IncidentStatus::Reported,
                meta: ['location_source' => $incident->location_source],
            );

            return $incident;
        });

        $this->broadcast(new IncidentReported($incident->fresh(['citizen'])));

        $this->notifications->notify(
            recipient: $citizen,
            type: 'incident_reported',
            title: 'Report received · '.$incident->reference,
            body: 'Dispatchers have your report. You will be notified as it progresses.',
            incident: $incident,
            data: ['status' => IncidentStatus::Reported->value, 'incident_id' => $incident->id],
        );

        return $incident;
    }

    /**
     * Move an incident to a new status, recording who did it and why.
     *
     * @param  array<string, mixed>  $meta
     */
    public function transition(
        Incident $incident,
        IncidentStatus $target,
        ?User $actor = null,
        array $meta = [],
        ?string $message = null,
    ): Incident {
        $incident->refresh();
        $from = $incident->status;

        if ($from === $target) {
            return $incident;
        }

        if (! $from->canTransitionTo($target)) {
            throw ValidationException::withMessages([
                'status' => "An incident that is {$from->label()} cannot be moved to {$target->label()}.",
            ]);
        }

        DB::transaction(function () use ($incident, $from, $target, $actor, $meta, $message): void {
            $attributes = ['status' => $target];

            if ($target === IncidentStatus::Dispatched && $incident->acknowledged_at === null) {
                $attributes['acknowledged_at'] = now();
            }

            if ($target === IncidentStatus::Resolved) {
                $attributes['resolved_at'] = now();
                $attributes['resolved_by'] = $actor?->id;
            }

            if ($target === IncidentStatus::Cancelled) {
                $attributes['cancelled_at'] = now();
            }

            $incident->fill($attributes)->save();

            $this->logEvent(
                incident: $incident,
                type: IncidentEventType::StatusChanged,
                message: $message ?? "Status changed from {$from->label()} to {$target->label()}.",
                actor: $actor,
                from: $from,
                to: $target,
                meta: $meta,
            );

            if ($target->isTerminal()) {
                $this->closeOpenAssignments($incident, $target === IncidentStatus::Resolved);
            }
        });

        $incident = $incident->fresh(['citizen', 'assignments.responder']);

        $this->broadcast(new IncidentUpdated($incident, 'status_changed'));

        if ($incident->citizen instanceof User) {
            $this->notifications->notify(
                recipient: $incident->citizen,
                type: 'incident_status',
                title: $incident->reference.' · '.$target->label(),
                body: $message ?? "Your report is now marked as {$target->label()}.",
                incident: $incident,
                data: ['status' => $target->value, 'incident_id' => $incident->id],
            );
        }

        return $incident;
    }

    public function addNote(Incident $incident, User $actor, string $note): IncidentEvent
    {
        $event = $this->logEvent(
            incident: $incident,
            type: IncidentEventType::Note,
            message: Str::limit($note, 235, '…'),
            actor: $actor,
        );

        $this->broadcast(new IncidentUpdated($incident->fresh(['citizen', 'assignments']), 'note_added'));

        return $event;
    }

    public function cancelByCitizen(Incident $incident, User $citizen, ?string $reason = null): Incident
    {
        if ($incident->citizen_id !== $citizen->id) {
            throw ValidationException::withMessages([
                'incident' => 'You can only cancel your own reports.',
            ]);
        }

        if (in_array($incident->status, [IncidentStatus::OnScene, IncidentStatus::Resolved], true)) {
            throw ValidationException::withMessages([
                'incident' => 'Responders are already on scene. Call the hotline to withdraw this report.',
            ]);
        }

        return $this->transition(
            incident: $incident,
            target: IncidentStatus::Cancelled,
            actor: $citizen,
            meta: ['cancelled_by' => 'citizen'],
            message: $reason !== null && $reason !== ''
                ? 'Cancelled by the citizen: '.$reason
                : 'Cancelled by the citizen.',
        );
    }

    /**
     * @param  array<string, mixed>  $meta
     */
    public function logEvent(
        Incident $incident,
        IncidentEventType $type,
        string $message,
        ?User $actor = null,
        ?IncidentStatus $from = null,
        ?IncidentStatus $to = null,
        array $meta = [],
    ): IncidentEvent {
        return IncidentEvent::create([
            'incident_id' => $incident->id,
            'actor_id' => $actor?->id,
            'type' => $type,
            'message' => $message,
            'from_status' => $from?->value,
            'to_status' => $to?->value,
            'meta' => $meta === [] ? null : $meta,
        ]);
    }

    private function closeOpenAssignments(Incident $incident, bool $completed): void
    {
        $assignments = $incident->openAssignments()->with('responder.responderProfile')->get();

        foreach ($assignments as $assignment) {
            $assignment->update([
                'status' => $completed ? AssignmentStatus::Completed : AssignmentStatus::Cancelled,
                'completed_at' => $completed ? now() : null,
                'cancelled_at' => $completed ? null : now(),
            ]);

            $assignment->responder?->responderProfile?->update([
                'duty_status' => ResponderStatus::Available,
            ]);
        }
    }

    private function defaultTitle(IncidentType $type, string $description): string
    {
        $summary = Str::limit(trim($description), 90, '…');

        return $summary === '' ? $type->label() : $type->label().': '.$summary;
    }
}
