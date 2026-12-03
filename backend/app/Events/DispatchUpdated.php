<?php

declare(strict_types=1);

namespace App\Events;

use App\Http\Resources\AssignmentResource;
use App\Models\DispatchAssignment;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DispatchUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public DispatchAssignment $assignment,
        public string $action = 'updated',
    ) {
    }

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('dispatch.ops'),
            new PrivateChannel('users.'.$this->assignment->responder_id),
            new PrivateChannel('users.'.$this->assignment->incident->citizen_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'dispatch.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        $assignment = $this->assignment->loadMissing(['incident', 'responder', 'responder.responderProfile']);

        return [
            'action' => $this->action,
            'assignment' => (new AssignmentResource($assignment))->resolve(),
            'occurred_at' => now()->toIso8601String(),
        ];
    }
}
