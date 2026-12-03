<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Compact incident shape embedded in assignments and notifications.
 */
class IncidentBriefResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'title' => $this->title,
            'type' => [
                'value' => $this->type->value,
                'label' => $this->type->label(),
            ],
            'severity' => [
                'value' => $this->severity->value,
                'label' => $this->severity->label(),
            ],
            'status' => [
                'value' => $this->status->value,
                'label' => $this->status->label(),
            ],
            'address' => $this->address,
            'barangay' => $this->barangay,
            'location' => [
                'latitude' => $this->latitude,
                'longitude' => $this->longitude,
                'source' => $this->location_source,
            ],
            'reported_at' => $this->reported_at?->toIso8601String(),
        ];
    }
}
