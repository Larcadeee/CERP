<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A responder user plus its responder profile (unit, service type, live GPS).
 */
class ResponderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $this->resource;
        $profile = $user->relationLoaded('responderProfile') ? $user->responderProfile : null;

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'is_active' => (bool) $user->is_active,
            'unit_code' => $profile?->unit_code,
            'agency' => $profile?->agency,
            'responder_type' => $profile === null ? null : [
                'value' => $profile->responder_type->value,
                'label' => $profile->responder_type->label(),
            ],
            'duty_status' => $profile === null ? null : [
                'value' => $profile->duty_status->value,
                'label' => $profile->duty_status->label(),
                'is_deployable' => $profile->duty_status->isDeployable(),
            ],
            'location' => $profile === null || ! $profile->hasLocation() ? null : [
                'latitude' => $profile->current_latitude,
                'longitude' => $profile->current_longitude,
                'accuracy' => $profile->location_accuracy,
                'last_ping_at' => $profile->last_ping_at?->toIso8601String(),
            ],
            'active_assignments_count' => $this->when(
                isset($user->active_assignments_count),
                fn () => (int) $user->active_assignments_count
            ),
            'created_at' => $user->created_at?->toIso8601String(),
        ];
    }
}
