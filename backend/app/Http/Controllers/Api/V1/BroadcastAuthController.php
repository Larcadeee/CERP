<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;

/**
 * Token-authenticated WebSocket channel authorisation.
 *
 * Echo posts the socket auth request with the API bearer token, so private
 * channels work for the dashboard and both mobile apps without cookies.
 * Broadcast::auth() returns either a Response or the raw Pusher auth payload,
 * so the value is passed straight through and Laravel serialises it.
 */
class BroadcastAuthController extends Controller
{
    public function __invoke(Request $request)
    {
        return Broadcast::auth($request);
    }
}
