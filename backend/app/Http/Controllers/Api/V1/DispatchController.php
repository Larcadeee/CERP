<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\AssignmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\AcknowledgeAssignmentRequest;
use App\Http\Requests\Api\AssignResponderRequest;
use App\Http\Requests\Api\UpdateAssignmentStatusRequest;
use App\Http\Resources\AssignmentResource;
use App\Models\DispatchAssignment;
use App\Models\Incident;
use App\Models\User;
use App\Services\DispatchService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DispatchController extends Controller
{
    private const OPEN = ['pending', 'accepted', 'en_route', 'arrived'];

    public function __construct(private readonly DispatchService $dispatch)
    {
    }

    /**
     * Dispatcher assigns a responder to an incident.
     */
    public function store(AssignResponderRequest $request, Incident $incident): JsonResponse
    {
        $responder = User::query()->responders()->whereKey($request->integer('responder_id'))->firstOrFail();

        $assignment = $this->dispatch->assign(
            incident: $incident,
            responder: $responder,
            dispatcher: $request->user(),
            notes: $request->validated()['notes'] ?? null,
        );

        return ApiResponse::success(
            new AssignmentResource($assignment),
            'Responder dispatched. Awaiting acknowledgement.',
            201
        );
    }

    public function cancel(Request $request, DispatchAssignment $assignment): JsonResponse
    {
        $assignment = $this->dispatch->cancel($assignment, $request->user(), $request->input('reason'));

        return ApiResponse::success(new AssignmentResource($assignment), 'Dispatch recalled.');
    }

    public function cancelForIncident(Request $request, Incident $incident, DispatchAssignment $assignment): JsonResponse
    {
        abort_unless($assignment->incident_id === $incident->id, 404, 'That assignment is not part of this incident.');

        return $this->cancel($request, $assignment);
    }

    /**
     * Responder accepts or declines a dispatch (responder app, phase two).
     */
    public function acknowledge(AcknowledgeAssignmentRequest $request, DispatchAssignment $assignment): JsonResponse
    {
        $accepted = $request->validated()['action'] === 'accept';

        $assignment = $this->dispatch->acknowledge(
            assignment: $assignment,
            responder: $request->user(),
            accepted: $accepted,
            reason: $request->validated()['reason'] ?? null,
        );

        return ApiResponse::success(
            new AssignmentResource($assignment),
            $accepted ? 'Assignment accepted.' : 'Assignment declined.'
        );
    }

    public function updateStatus(UpdateAssignmentStatusRequest $request, DispatchAssignment $assignment): JsonResponse
    {
        abort_unless($assignment->responder_id === $request->user()->id, 403, 'That assignment is not yours.');

        $assignment = $this->dispatch->updateStatus(
            assignment: $assignment,
            target: AssignmentStatus::from($request->validated()['status']),
            actor: $request->user(),
            notes: $request->validated()['notes'] ?? null,
        );

        return ApiResponse::success(new AssignmentResource($assignment), 'Response status updated.');
    }

    /**
     * The responder's own list: open assignments first, then recent history.
     */
    public function responderAssignments(Request $request): JsonResponse
    {
        $query = $request->user()->assignments()
            ->with(['incident', 'responder.responderProfile']);

        if (! $request->boolean('history')) {
            $query->whereIn('status', self::OPEN);
        }

        $perPage = min(max((int) $request->query('per_page', 25), 1), 100);

        $assignments = $query
            ->orderByRaw("CASE status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 WHEN 'en_route' THEN 2 WHEN 'arrived' THEN 3 ELSE 4 END")
            ->latest('assigned_at')
            ->paginate($perPage);

        return ApiResponse::paginated($assignments, AssignmentResource::class, 'Your assignments are loaded.');
    }
}
