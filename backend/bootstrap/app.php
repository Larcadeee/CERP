<?php

declare(strict_types=1);

use App\Http\Middleware\EnsureUserHasRole;
use App\Support\ApiResponse;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => EnsureUserHasRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $wantsJson = fn (Request $request): bool => $request->is('api/*') || $request->expectsJson();

        $exceptions->shouldRenderJsonWhen($wantsJson);

        $exceptions->render(function (AuthenticationException $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? ApiResponse::error('Unauthenticated. Sign in to continue.', [], 401)
                : null;
        });

        $exceptions->render(function (AuthorizationException $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? ApiResponse::error($e->getMessage() ?: 'You are not allowed to perform this action.', [], 403)
                : null;
        });

        $exceptions->render(function (ValidationException $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? ApiResponse::error($e->getMessage() ?: 'The submitted data is invalid.', $e->errors(), 422)
                : null;
        });

        $exceptions->render(function (ModelNotFoundException|NotFoundHttpException $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? ApiResponse::error('The requested resource was not found.', [], 404)
                : null;
        });

        $exceptions->render(function (HttpExceptionInterface $e, Request $request) use ($wantsJson) {
            return $wantsJson($request)
                ? ApiResponse::error($e->getMessage() ?: 'The request could not be completed.', [], $e->getStatusCode())
                : null;
        });
    })->create();
