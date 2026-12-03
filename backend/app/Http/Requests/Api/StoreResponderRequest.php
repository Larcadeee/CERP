<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use App\Enums\ResponderStatus;
use App\Enums\ResponderType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreResponderRequest extends FormRequest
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
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:180', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'string', Password::min(8)],
            'unit_code' => ['required', 'string', 'max:40', 'unique:responder_profiles,unit_code'],
            'agency' => ['nullable', 'string', 'max:120'],
            'responder_type' => ['required', Rule::enum(ResponderType::class)],
            'duty_status' => ['nullable', Rule::enum(ResponderStatus::class)],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
