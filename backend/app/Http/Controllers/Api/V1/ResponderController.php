<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ResponderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreResponderRequest;
use App\Http\Requests\Api\UpdateDutyStatusRequest;
use App\Http\Requests\Api\UpdateResponderRequest;
use App\Http\Resources\AssignmentResource;
use App\Http\Resources\ResponderResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class ResponderController extends Controller
{
    private const OPEN = ['pending', 'accepted', 'en_route', 'arrived'];

    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->responders()
            ->with('responderProfile')
            ->withCount(['assignments as active_assignments_count' => function (Builder $assignment): void {
                $assignment->whereIn('status', self::OPEN);
            }]);

        if (is_string($status = $request->query('duty_status')) && $status !== '') {
            $query->whereHas('responderProfile', fn (Builder $profile) => $profile->where('duty_status', $status));
        }

        if ($request->boolean('available')) {
            $query->whereHas('responderProfile', fn (Builder $profile) => $profile->where('duty_status', ResponderStatus::Available->value));
        }

        if (is_string($type = $request->query('type')) && $type !== '') {
            $query->whereHas('responderProfile', fn (Builder $profile) => $profile->where('responder_type', $type));
        }

        if (is_string($search = $request->query('search')) && trim($search) !== '') {
            $term = '%'.trim($search).'%';

            $query->where(function (Builder $inner) use ($term): void {
                $inner->where('name', 'ilike', $term)
                    ->orWhere('email', 'ilike', $term)
                    ->orWhereHas('responderProfile', function (Builder $profile) use ($term): void {
                        $profile->where('unit_code', 'ilike', $term)
                            ->orWhere('agency', 'ilike', $term);
                    });
            });
        }

        $perPage = min(max((int) $request->query('per_page', 50), 1), 100);

        return ApiResponse::paginated($query->orderBy('name')->paginate($perPage), ResponderResource::class, 'Responders loaded.');
    }

    public function show(User $responder): JsonResponse
    {
        abort_unless($responder->isResponder(), 404, 'Responder not found.');

        $responder->load(['responderProfile', 'assignments.incident']);

        return ApiResponse::success([
            'responder' => new ResponderResource($responder),
            'assignments' => AssignmentResource::collection(
                $responder->assignments->sortByDesc('assigned_at')->take(10)->values()
            ),
        ], 'Responder loaded.');
    }

    /**
     * Admin registers a responder account (phase two onboarding helper).
     */
    public function store(StoreResponderRequest $request): JsonResponse
    {
        $data = $request->validated();

        $responder = DB::transaction(function () use ($data): User {
            $responder = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => $data['password'],
                'role' => \App\Enums\UserRole::Responder,
                'is_active' => true,
            ]);

            $responder->responderProfile()->create([
                'unit_code' => $data['unit_code'],
                'agency' => $data['agency'] ?? null,
                'responder_type' => $data['responder_type'],
                'duty_status' => $data['duty_status'] ?? ResponderStatus::Offline,
                'notes' => $data['notes'] ?? null,
            ]);

            return $responder;
        });

        $responder->load('responderProfile');

        return ApiResponse::success(new ResponderResource($responder), 'Responder account created.', 201);
    }

    public function update(UpdateResponderRequest $request, User $responder): JsonResponse
    {
        abort_unless($responder->isResponder(), 404, 'Responder not found.');

        $data = $request->validated();

        DB::transaction(function () use ($responder, $data): void {
            $responder->fill(Arr::only($data, ['name', 'phone', 'is_active']))->save();

            $profileData = Arr::only($data, ['unit_code', 'agency', 'responder_type', 'notes']);

            if ($profileData !== []) {
                $responder->responderProfile()->updateOrCreate([], $profileData);
            }
        });

        $responder->load('responderProfile');

        return ApiResponse::success(new ResponderResource($responder), 'Responder updated.');
    }

    /**
     * Responder toggles their own availability.
     */
    public function updateDutyStatus(UpdateDutyStatusRequest $request): JsonResponse
    {
        $user = $request->user();
        $profile = $user->responderProfile()->firstOrFail();

        $profile->update([
            'duty_status' => ResponderStatus::from($request->validated()['duty_status']),
        ]);

        return ApiResponse::success(
            new ResponderResource($user->load('responderProfile')),
            'Duty status updated.'
        );
    }
}
