<?php

declare(strict_types=1);

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing
|--------------------------------------------------------------------------
|
| The dispatch dashboard (Vite dev server / static build) and the Expo
| mobile clients call this API from a different origin. Allowed origins are
| configured per environment through CORS_ALLOWED_ORIGINS so nothing is
| hardcoded in the source.
|
*/

return [

    'paths' => ['api/*', 'broadcasting/auth', 'up'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173'))
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
