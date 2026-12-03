<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\UserNotification;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->appNotifications()->latest();

        if ($request->boolean('unread')) {
            $query->unread();
        }

        $perPage = min(max((int) $request->query('per_page', 30), 1), 100);
        $notifications = $query->paginate($perPage);

        return ApiResponse::success(
            NotificationResource::collection($notifications->items())->toArray($request),
            'Notifications loaded.',
            200,
            [
                'current_page' => $notifications->currentPage(),
                'per_page' => $notifications->perPage(),
                'total' => $notifications->total(),
                'last_page' => $notifications->lastPage(),
                'unread' => $request->user()->appNotifications()->unread()->count(),
            ]
        );
    }

    public function markRead(Request $request, UserNotification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 403, 'That notification belongs to another account.');

        if ($notification->read_at === null) {
            $notification->update(['read_at' => now()]);
        }

        return ApiResponse::success(new NotificationResource($notification), 'Notification marked as read.');
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $updated = $request->user()->appNotifications()->unread()->update(['read_at' => now()]);

        return ApiResponse::success(['updated' => $updated], 'All notifications marked as read.');
    }
}
