<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\IncidentEventResource;
use App\Models\IncidentEvent;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = IncidentEvent::query()->with(['actor', 'incident']);

        if ($request->filled('incident_id')) {
            $query->where('incident_id', $request->integer('incident_id'));
        }

        $perPage = min(max((int) $request->query('per_page', 40), 1), 100);

        return ApiResponse::paginated($query->latest()->paginate($perPage), IncidentEventResource::class, 'Activity log loaded.');
    }
}
