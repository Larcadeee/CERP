<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Dispatch domain settings
|--------------------------------------------------------------------------
|
| Operational defaults shared by the dashboard and the mobile clients, all
| overridable per environment so nothing operational is hardcoded in the UI.
|
*/

return [

    // Seconds between background refreshes when the WebSocket is unavailable.
    'poll_interval' => (int) env('DISPATCH_POLL_INTERVAL', 8),

    // Default map viewport used by the dashboard and the citizen report screen.
    'map' => [
        'latitude' => (float) env('DISPATCH_MAP_LATITUDE', 14.5995),
        'longitude' => (float) env('DISPATCH_MAP_LONGITUDE', 120.9842),
        'zoom' => (int) env('DISPATCH_MAP_ZOOM', 13),
    ],

    // How long (seconds) the dashboard keeps a responder position fresh.
    'responder_offline_after' => (int) env('DISPATCH_RESPONDER_OFFLINE_AFTER', 300),

];
