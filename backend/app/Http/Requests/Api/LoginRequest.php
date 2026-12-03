<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:80'],
            // Which client is signing in: the dashboard rejects citizens and the
            // citizen app rejects responders, keeping the two apps separate.
            'client' => ['nullable', Rule::in(['dashboard', 'citizen', 'responder'])],
        ];
    }
}
