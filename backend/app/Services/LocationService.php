<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\ResponderStatus;
use App\Events\ResponderLocationUpdated;
use App\Models\ResponderLocation;
use App\Models\User;
use App\Support\Concerns\BroadcastsEvents;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LocationService
{
    use BroadcastsEvents;

    /**
     * Persist a responder GPS ping and fan it out to the dispatch board.
     * Broadcasts are throttled to one every few seconds per responder so a
     * 5 second ping interval does not flood the socket.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function record(User $responder, array $attributes): ResponderLocation
    {
        $profile = $responder->responderProfile()->first();

        if ($profile === null) {
            throw ValidationException::withMessages([
                'responder' => 'This account has no responder profile yet.',
            ]);
        }

        $recordedAt = isset($attributes['recorded_at'])
            ? Carbon::parse((string) $attributes['recorded_at'])
            : now();

        $location = DB::transaction(function () use ($responder, $profile, $attributes, $recordedAt): ResponderLocation {
            $location = ResponderLocation::create([
                'responder_id' => $responder->id,
                'latitude' => $attributes['latitude'],
                'longitude' => $attributes['longitude'],
                'accuracy' => $attributes['accuracy'] ?? null,
                'speed' => $attributes['speed'] ?? null,
                'heading' => $attributes['heading'] ?? null,
                'recorded_at' => $recordedAt,
            ]);

            $profile->update([
                'current_latitude' => $attributes['latitude'],
                'current_longitude' => $attributes['longitude'],
                'location_accuracy' => $attributes['accuracy'] ?? null,
                'last_ping_at' => $recordedAt,
                'duty_status' => $profile->duty_status === ResponderStatus::Offline
                    ? ResponderStatus::Available
                    : $profile->duty_status,
            ]);

            return $location;
        });

        $shouldBroadcast = Cache::add(
            'responder:location:broadcast:'.$responder->id,
            true,
            now()->addSeconds(5)
        );

        if ($shouldBroadcast) {
            $this->broadcast(new ResponderLocationUpdated($responder->fresh('responderProfile')));
        }

        return $location;
    }
}
