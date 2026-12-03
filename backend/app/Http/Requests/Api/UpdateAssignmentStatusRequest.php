<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use App\Enums\AssignmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAssignmentStatusRequest extends FormRequest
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
            'status' => [
                'required',
                Rule::in([
                    AssignmentStatus::EnRoute->value,
                    AssignmentStatus::Arrived->value,
                    AssignmentStatus::Completed->value,
                ]),
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
