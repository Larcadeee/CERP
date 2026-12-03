<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class IncidentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'title' => $this->title,
            'description' => $this->description,
            'type' => [
                'value' => $this->type->value,
                'label' => $this->type->label(),
                'suggested_responders' => $this->type->suggestedResponderTypes(),
            ],
            'severity' => [
                'value' => $this->severity->value,
                'label' => $this->severity->label(),
                'response_target_minutes' => $this->severity->responseTargetMinutes(),
            ],
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
                'is_active' => $this->status->isActive(),
                'is_terminal' => $this->status->isTerminal(),
            ],
            'address' => $this->address,
            'barangay' => $this->barangay,
            'location' => [
                'latitude' => $this->latitude,
                'longitude' => $this->longitude,
                'accuracy' => $this->location_accuracy,
                'source' => $this->location_source,
            ],
            'responders_needed' => $this->responders_needed,
            'age_minutes' => $this->ageMinutes(),
            'minutes_until_target' => $this->minutesUntilTarget(),
            'is_overdue' => $this->isOverdue(),
            'reported_at' => $this->reported_at?->toIso8601String(),
            'acknowledged_at' => $this->acknowledged_at?->toIso8601String(),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'resolution_notes' => $this->resolution_notes,
            'citizen' => new UserResource($this->whenLoaded('citizen')),
            'assignments' => AssignmentResource::collection($this->whenLoaded('assignments')),
            'events' => IncidentEventResource::collection($this->whenLoaded('events')),
            'open_assignments_count' => $this->whenCounted('openAssignments'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
