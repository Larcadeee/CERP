<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\AssignmentStatus;
use App\Enums\IncidentSeverity;
use App\Enums\IncidentStatus;
use App\Enums\IncidentType;
use App\Enums\ResponderStatus;
use App\Enums\ResponderType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

/**
 * Reference data so no client hardcodes the vocabulary of the system.
 */
class MetaController extends Controller
{
    public function index(): JsonResponse
    {
        return ApiResponse::success([
            'poll_interval_seconds' => (int) config('dispatch.poll_interval'),
            'map' => config('dispatch.map'),
            'incident_types' => array_map(
                fn (IncidentType $type) => [
                    'value' => $type->value,
                    'label' => $type->label(),
                    'suggested_responders' => $type->suggestedResponderTypes(),
                ],
                IncidentType::cases()
            ),
            'incident_severities' => array_map(
                fn (IncidentSeverity $severity) => [
                    'value' => $severity->value,
                    'label' => $severity->label(),
                    'response_target_minutes' => $severity->responseTargetMinutes(),
                ],
                IncidentSeverity::cases()
            ),
            'incident_statuses' => array_map(
                fn (IncidentStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                    'is_terminal' => $status->isTerminal(),
                ],
                IncidentStatus::cases()
            ),
            'assignment_statuses' => array_map(
                fn (AssignmentStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ],
                AssignmentStatus::cases()
            ),
            'responder_types' => array_map(
                fn (ResponderType $type) => ['value' => $type->value, 'label' => $type->label()],
                ResponderType::cases()
            ),
            'responder_statuses' => array_map(
                fn (ResponderStatus $status) => ['value' => $status->value, 'label' => $status->label()],
                ResponderStatus::cases()
            ),
            'roles' => array_map(
                fn (UserRole $role) => ['value' => $role->value, 'label' => $role->label()],
                UserRole::cases()
            ),
        ], 'System reference data.');
    }
}
