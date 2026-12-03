<?php

declare(strict_types=1);

namespace App\Support\Concerns;

use Illuminate\Support\Facades\Log;

/**
 * Broadcasting is best-effort: a Reverb outage must never lose an incident.
 * Every service fires its events through here so a failed socket broadcast is
 * logged and the HTTP request still succeeds. The clients poll as a fallback.
 */
trait BroadcastsEvents
{
    protected function broadcast(object $event): void
    {
        try {
            broadcast($event);
        } catch (\Throwable $exception) {
            Log::warning('Broadcast failed', [
                'event' => $event::class,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
