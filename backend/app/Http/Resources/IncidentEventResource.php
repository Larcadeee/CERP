<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class IncidentEventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => [
                'value' => $this->type->value,
                'label' => $this->type->label(),
            ],
            'message' => $this->message,
            'from_status' => $this->from_status,
            'to_status' => $this->to_status,
            'meta' => $this->meta,
            'actor' => new UserResource($this->whenLoaded('actor')),
            'incident' => new IncidentBriefResource($this->whenLoaded('incident')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
