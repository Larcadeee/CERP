<?php

declare(strict_types=1);

namespace App\Events;

use App\Http\Resources\IncidentResource;
use App\Models\Incident;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class IncidentUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public Incident $incident,
        public string $action = 'updated',
    ) {
    }

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('dispatch.ops'),
            new PrivateChannel('users.'.$this->incident->citizen_id),
        ];

        foreach ($this->incident->assignments as $assignment) {
            if ($assignment->isOpen()) {
                $channels[] = new PrivateChannel('users.'.$assignment->responder_id);
            }
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'incident.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'action' => $this->action,
            'incident' => (new IncidentResource($this->incident->loadMissing(['citizen', 'assignments.responder'])))->resolve(),
            'occurred_at' => now()->toIso8601String(),
        ];
    }
}
