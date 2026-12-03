<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use App\Enums\ResponderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDutyStatusRequest extends FormRequest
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
            // Dispatch-driven statuses (assigned / en route / on scene) are set
            // by the system, so a responder can only toggle these three.
            'duty_status' => [
                'required',
                Rule::in([
                    ResponderStatus::Available->value,
                    ResponderStatus::Unavailable->value,
                    ResponderStatus::Offline->value,
                ]),
            ],
        ];
    }
}
