<?php

declare(strict_types=1);

namespace App\Events;

use App\Http\Resources\ResponderResource;
use App\Models\User;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ResponderLocationUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public User $responder)
    {
    }

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel('dispatch.ops')];
    }

    public function broadcastAs(): string
    {
        return 'responder.location';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'responder' => (new ResponderResource($this->responder->loadMissing('responderProfile')))->resolve(),
            'occurred_at' => now()->toIso8601String(),
        ];
    }
}
