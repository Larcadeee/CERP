<?php

declare(strict_types=1);

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();

        // A resource built for the signed-in account itself (login, /auth/me) has
        // no viewer on the request; anything else is someone else's record.
        $isSelf = $viewer === null || (int) $viewer->id === (int) $this->id;
        $isOperations = $viewer?->isOperations() ?? false;
        $isResponder = $viewer?->isResponder() ?? false;

        $showEmail = $isSelf || $isOperations;
        $showPhone = $isSelf || $isOperations || $isResponder;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->when($showEmail, fn () => $this->email),
            'phone' => $this->when($showPhone, fn () => $this->phone),
            'role' => [
                'value' => $this->role->value,
                'label' => $this->role->label(),
            ],
            'is_active' => (bool) $this->is_active,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
