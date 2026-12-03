<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Guards routes by role (admin, dispatcher, citizen, responder).
 *
 * Usage: Route::middleware('role:dispatcher,admin')
 */
class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if ($user === null) {
            return ApiResponse::error('Unauthenticated. Sign in to continue.', [], 401);
        }

        if (! $user->is_active) {
            return ApiResponse::error('This account has been deactivated.', [], 403);
        }

        if ($roles !== [] && ! in_array($user->role->value, $roles, true)) {
            return ApiResponse::error(
                'Your role does not have access to this resource.',
                [],
                403
            );
        }

        return $next($request);
    }
}
