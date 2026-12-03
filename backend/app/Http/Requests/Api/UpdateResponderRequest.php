<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use App\Enums\ResponderType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateResponderRequest extends FormRequest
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
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'unit_code' => [
                'sometimes',
                'string',
                'max:40',
                Rule::unique('responder_profiles', 'unit_code')->ignore(
                    $this->route('responder')?->responderProfile?->id
                ),
            ],
            'agency' => ['sometimes', 'nullable', 'string', 'max:120'],
            'responder_type' => ['sometimes', Rule::enum(ResponderType::class)],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
    }
}
