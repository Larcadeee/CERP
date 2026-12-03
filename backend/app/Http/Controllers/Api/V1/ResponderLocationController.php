<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreResponderLocationRequest;
use App\Services\LocationService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class ResponderLocationController extends Controller
{
    public function __construct(private readonly LocationService $locations)
    {
    }

    public function store(StoreResponderLocationRequest $request): JsonResponse
    {
        $location = $this->locations->record($request->user(), $request->validated());

        return ApiResponse::success([
            'id' => $location->id,
            'latitude' => $location->latitude,
            'longitude' => $location->longitude,
            'accuracy' => $location->accuracy,
            'recorded_at' => $location->recorded_at?->toIso8601String(),
        ], 'Location recorded.', 201);
    }
}
