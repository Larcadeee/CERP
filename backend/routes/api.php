<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\ActivityController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BroadcastAuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DispatchController;
use App\Http\Controllers\Api\V1\IncidentController;
use App\Http\Controllers\Api\V1\MetaController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\ResponderController;
use App\Http\Controllers\Api\V1\ResponderLocationController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API routes (v1)
|--------------------------------------------------------------------------
|
| Everything the web dashboard and the two mobile applications talk to.
| The mobile clients never touch the database or each other directly: all
| business rules live behind these endpoints.
|
*/

Route::prefix('v1')->group(function (): void {

    // --- Public ------------------------------------------------------------
    Route::post('auth/register', [AuthController::class, 'register'])->middleware('throttle:12,1');
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:12,1');
    Route::get('meta', [MetaController::class, 'index']);

    // --- Authenticated (any role) ------------------------------------------
    Route::middleware('auth:sanctum')->group(function (): void {

        Route::post('broadcasting/auth', BroadcastAuthController::class);

        Route::get('auth/me', [AuthController::class, 'me']);
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::put('auth/profile', [AuthController::class, 'updateProfile']);
        Route::put('auth/password', [AuthController::class, 'updatePassword']);

        // Incidents: citizens see their own, operations see everything.
        Route::get('incidents/mine', [IncidentController::class, 'mine']);
        Route::get('incidents/{incident}', [IncidentController::class, 'show']);
        Route::post('incidents/{incident}/cancel', [IncidentController::class, 'cancel']);

        Route::post('incidents', [IncidentController::class, 'store'])->middleware('role:citizen');

        // Notifications for citizens and responders.
        Route::get('notifications', [NotificationController::class, 'index']);
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
        Route::post('notifications/{notification}/read', [NotificationController::class, 'markRead']);

        // --- Dispatch operations (dispatcher / admin) ----------------------
        Route::middleware('role:dispatcher,admin')->group(function (): void {

            Route::get('dashboard/summary', [DashboardController::class, 'summary']);

            Route::get('incidents', [IncidentController::class, 'index']);
            Route::patch('incidents/{incident}/status', [IncidentController::class, 'updateStatus']);
            Route::post('incidents/{incident}/notes', [IncidentController::class, 'addNote']);
            Route::post('incidents/{incident}/assign', [DispatchController::class, 'store']);
            Route::post('incidents/{incident}/responders/{assignment}/cancel', [DispatchController::class, 'cancelForIncident']);

            Route::post('assignments/{assignment}/cancel', [DispatchController::class, 'cancel']);

            Route::get('responders', [ResponderController::class, 'index']);
            Route::get('responders/{responder}', [ResponderController::class, 'show']);
            Route::post('responders', [ResponderController::class, 'store'])->middleware('role:admin');
            Route::patch('responders/{responder}', [ResponderController::class, 'update'])->middleware('role:admin');

            Route::get('activity', [ActivityController::class, 'index']);

            Route::get('reports/overview', [ReportController::class, 'overview']);
            Route::get('reports/trends', [ReportController::class, 'trends']);
        });

        // --- Responder application (phase two) -----------------------------
        Route::middleware('role:responder')->prefix('responder')->group(function (): void {
            Route::get('assignments', [DispatchController::class, 'responderAssignments']);
            Route::post('location', [ResponderLocationController::class, 'store']);
            Route::patch('duty-status', [ResponderController::class, 'updateDutyStatus']);
        });

        Route::middleware('role:responder')->group(function (): void {
            Route::post('assignments/{assignment}/acknowledge', [DispatchController::class, 'acknowledge']);
            Route::patch('assignments/{assignment}/status', [DispatchController::class, 'updateStatus']);
        });
    });
});
