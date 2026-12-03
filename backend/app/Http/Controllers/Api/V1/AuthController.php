<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\LoginRequest;
use App\Http\Requests\Api\RegisterRequest;
use App\Http\Requests\Api\UpdatePasswordRequest;
use App\Http\Requests\Api\UpdateProfileRequest;
use App\Http\Resources\ResponderResource;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => $data['password'],
            'role' => UserRole::Citizen,
            'is_active' => true,
        ]);

        $token = $user->createToken($data['device_name'] ?? 'citizen-app')->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Your account is ready.', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();

        $user = User::query()->where('email', $data['email'])->first();

        if ($user === null || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => 'These credentials do not match our records.',
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => 'This account has been deactivated. Contact the dispatch office.',
            ]);
        }

        $this->assertClientMatchesRole($user, $data['client'] ?? null);

        $token = $user->createToken($data['device_name'] ?? ($data['client'] ?? 'api'))->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'responder' => $user->isResponder()
                ? new ResponderResource($user->loadMissing('responderProfile'))
                : null,
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Signed in.');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('responderProfile');

        return ApiResponse::success([
            'user' => new UserResource($user),
            'responder' => $user->isResponder() ? new ResponderResource($user) : null,
        ], 'Authenticated user loaded.');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return ApiResponse::success(null, 'Signed out.');
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $user->fill($request->validated())->save();

        return ApiResponse::success(new UserResource($user), 'Profile updated.');
    }

    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'That password does not match our records.',
            ]);
        }

        $user->update(['password' => $data['password']]);

        $currentTokenId = $user->currentAccessToken()?->id;

        if ($currentTokenId !== null) {
            $user->tokens()->whereKeyNot($currentTokenId)->delete();
        }

        return ApiResponse::success(null, 'Password updated. Other devices were signed out.');
    }

    private function assertClientMatchesRole(User $user, ?string $client): void
    {
        $message = match (true) {
            $client === 'dashboard' && ! $user->isOperations() => 'That account cannot sign in to the dispatch dashboard.',
            $client === 'citizen' && ! $user->isCitizen() => 'That account is not a citizen account. Use the right app.',
            $client === 'responder' && ! $user->isResponder() => 'That account is not a responder account.',
            default => null,
        };

        if ($message !== null) {
            throw ValidationException::withMessages(['email' => $message]);
        }
    }
}
