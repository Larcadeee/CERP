<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssignmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
                'is_open' => $this->status->isOpen(),
            ],
            'notes' => $this->notes,
            'decline_reason' => $this->decline_reason,
            'assigned_at' => $this->assigned_at?->toIso8601String(),
            'acknowledged_at' => $this->acknowledged_at?->toIso8601String(),
            'arrived_at' => $this->arrived_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'incident' => new IncidentBriefResource($this->whenLoaded('incident')),
            'responder' => new ResponderResource($this->whenLoaded('responder')),
        ];
    }
}
