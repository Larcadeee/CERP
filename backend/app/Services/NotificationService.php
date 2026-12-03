<?php

declare(strict_types=1);

namespace App\Services;

use App\Events\UserNotificationCreated;
use App\Models\Incident;
use App\Models\User;
use App\Models\UserNotification;
use App\Support\Concerns\BroadcastsEvents;

class NotificationService
{
    use BroadcastsEvents;

    /**
     * In-app notification (the mobile clients show these in their alerts feed;
     * push delivery can be layered on top later without touching call sites).
     */
    public function notify(
        User $recipient,
        string $type,
        string $title,
        string $body,
        ?Incident $incident = null,
        array $data = [],
    ): UserNotification {
        $notification = UserNotification::create([
            'user_id' => $recipient->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'data' => $data === [] ? null : $data,
            'incident_id' => $incident?->id,
        ]);

        $this->broadcast(new UserNotificationCreated($notification));

        return $notification;
    }

    /**
     * @param  iterable<int, User>  $recipients
     */
    public function notifyMany(
        iterable $recipients,
        string $type,
        string $title,
        string $body,
        ?Incident $incident = null,
        array $data = [],
    ): void {
        foreach ($recipients as $recipient) {
            $this->notify($recipient, $type, $title, $body, $incident, $data);
        }
    }
}
