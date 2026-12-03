<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast channels
|--------------------------------------------------------------------------
|
| The dispatch board is a private channel for dispatchers and admins only.
| Citizens and responders each get their own private user channel so that
| assignments and status changes reach the right device.
|
*/

Broadcast::channel('dispatch.ops', function (User $user): array|bool {
    if (! $user->is_active || ! $user->role->isOperations()) {
        return false;
    }

    return [
        'id' => $user->id,
        'name' => $user->name,
        'role' => $user->role->value,
    ];
}, ['guards' => ['sanctum', 'web']]);

Broadcast::channel('users.{userId}', function (User $user, int|string $userId): array|bool {
    if ((int) $user->id !== (int) $userId) {
        return false;
    }

    return [
        'id' => $user->id,
        'name' => $user->name,
        'role' => $user->role->value,
    ];
}, ['guards' => ['sanctum', 'web']]);
