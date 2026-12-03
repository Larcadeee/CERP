<?php

declare(strict_types=1);

namespace App\Http\Requests\Api;

use App\Enums\IncidentSeverity;
use App\Enums\IncidentType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreIncidentRequest extends FormRequest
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
            'type' => ['required', Rule::enum(IncidentType::class)],
            'severity' => ['required', Rule::enum(IncidentSeverity::class)],
            'description' => ['required', 'string', 'min:10', 'max:2000'],
            'title' => ['nullable', 'string', 'max:160'],
            'address' => ['nullable', 'string', 'max:240'],
            'barangay' => ['nullable', 'string', 'max:120'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'location_accuracy' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'location_source' => ['nullable', Rule::in(['gps', 'manual'])],
            'responders_needed' => ['nullable', 'integer', 'min:1', 'max:20'],
            'reported_at' => ['nullable', 'date', 'before_or_equal:now'],
        ];
    }
}
