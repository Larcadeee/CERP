<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\IncidentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\AddIncidentNoteRequest;
use App\Http\Requests\Api\CancelIncidentRequest;
use App\Http\Requests\Api\StoreIncidentRequest;
use App\Http\Requests\Api\UpdateIncidentStatusRequest;
use App\Http\Resources\IncidentResource;
use App\Models\Incident;
use App\Services\IncidentService;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IncidentController extends Controller
{
    private const EAGER = [
        'citizen',
        'assignments.responder.responderProfile',
    ];

    public function __construct(private readonly IncidentService $incidents)
    {
    }

    /**
     * Dispatch board queue (operations only).
     */
    public function index(Request $request): JsonResponse
    {
        $query = Incident::query()
            ->with(self::EAGER)
            ->withCount('openAssignments');

        $this->applyFilters($query, $request);

        match ((string) $request->query('sort', 'priority')) {
            'newest' => $query->latest('reported_at'),
            'oldest' => $query->oldest('reported_at'),
            default => $query
                ->orderByRaw("CASE severity WHEN 'critical' THEN 4 WHEN 'high' THEN 3 WHEN 'moderate' THEN 2 ELSE 1 END DESC")
                ->orderBy('reported_at'),
        };

        $perPage = min(max((int) $request->query('per_page', 25), 1), 100);

        return ApiResponse::paginated($query->paginate($perPage), IncidentResource::class, 'Incidents loaded.');
    }

    /**
     * The signed-in citizen's own reports.
     */
    public function mine(Request $request): JsonResponse
    {
        $query = $request->user()->incidents()
            ->with(self::EAGER)
            ->withCount('openAssignments');

        if ($request->query('status') === 'active') {
            $query->active();
        } elseif ($request->filled('status')) {
            $query->where('status', (string) $request->query('status'));
        }

        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);

        return ApiResponse::paginated($query->latest('reported_at')->paginate($perPage), IncidentResource::class, 'Your reports are loaded.');
    }

    public function show(Request $request, Incident $incident): JsonResponse
    {
        $this->authorizeView($request, $incident);

        $incident->load([...self::EAGER, 'events.actor', 'resolvedBy'])->loadCount('openAssignments');

        return ApiResponse::success(new IncidentResource($incident), 'Incident loaded.');
    }

    public function store(StoreIncidentRequest $request): JsonResponse
    {
        $incident = $this->incidents->report($request->user(), $request->validated());

        $incident->load(self::EAGER)->loadCount('openAssignments');

        return ApiResponse::success(
            new IncidentResource($incident),
            'Report received. Dispatchers have been alerted.',
            201
        );
    }

    public function updateStatus(UpdateIncidentStatusRequest $request, Incident $incident): JsonResponse
    {
        $data = $request->validated();

        $incident = $this->incidents->transition(
            incident: $incident,
            target: IncidentStatus::from($data['status']),
            actor: $request->user(),
            meta: ['updated_by' => $request->user()->id],
            message: $data['notes'] ?? null,
        );

        $incident->load([...self::EAGER, 'events.actor'])->loadCount('openAssignments');

        return ApiResponse::success(new IncidentResource($incident), 'Incident status updated.');
    }

    public function addNote(AddIncidentNoteRequest $request, Incident $incident): JsonResponse
    {
        $this->incidents->addNote($incident, $request->user(), (string) $request->validated()['note']);

        $incident->load([...self::EAGER, 'events.actor'])->loadCount('openAssignments');

        return ApiResponse::success(new IncidentResource($incident), 'Note added to the incident log.');
    }

    public function cancel(CancelIncidentRequest $request, Incident $incident): JsonResponse
    {
        $user = $request->user();
        $reason = $request->validated()['reason'] ?? null;

        $incident = $user->isOperations()
            ? $this->incidents->transition(
                incident: $incident,
                target: IncidentStatus::Cancelled,
                actor: $user,
                meta: ['cancelled_by' => 'dispatch'],
                message: $reason !== null && $reason !== ''
                    ? 'Cancelled by dispatch: '.$reason
                    : 'Cancelled by dispatch.',
            )
            : $this->incidents->cancelByCitizen($incident, $user, $reason);

        $incident->load(self::EAGER)->loadCount('openAssignments');

        return ApiResponse::success(new IncidentResource($incident), 'Incident cancelled.');
    }

    private function applyFilters(Builder $query, Request $request): void
    {
        $status = $request->query('status');

        if ($status === 'active') {
            $query->active();
        } elseif (is_string($status) && $status !== '') {
            $query->where('status', $status);
        }

        if (is_string($severity = $request->query('severity')) && $severity !== '') {
            $query->where('severity', $severity);
        }

        if (is_string($type = $request->query('type')) && $type !== '') {
            $query->where('type', $type);
        }

        if ($request->boolean('unassigned')) {
            $query->whereDoesntHave('assignments', function (Builder $assignment): void {
                $assignment->whereIn('status', ['pending', 'accepted', 'en_route', 'arrived']);
            });
        }

        if (is_string($search = $request->query('search')) && trim($search) !== '') {
            $query->search(trim($search));
        }

        if ($request->filled('from')) {
            $query->where('reported_at', '>=', $request->date('from'));
        }

        if ($request->filled('to')) {
            $query->where('reported_at', '<=', $request->date('to')?->endOfDay());
        }
    }

    private function authorizeView(Request $request, Incident $incident): void
    {
        $user = $request->user();

        $allowed = $user->isOperations()
            || $incident->citizen_id === $user->id
            || $incident->assignments()->where('responder_id', $user->id)->exists();

        abort_unless($allowed, 403, 'You do not have access to this incident.');
    }
}
