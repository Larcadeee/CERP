<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\AssignmentStatus;
use App\Enums\IncidentSeverity;
use App\Enums\IncidentStatus;
use App\Enums\ResponderStatus;
use App\Models\DispatchAssignment;
use App\Models\Incident;
use App\Models\ResponderProfile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Aggregates that feed the dashboard counters and the operational reports.
 */
class ReportService
{
    private const OPEN_ASSIGNMENT_STATUSES = ['pending', 'accepted', 'en_route', 'arrived'];

    /**
     * Live board numbers: what is burning right now.
     *
     * @return array<string, mixed>
     */
    public function summary(): array
    {
        $byStatus = Incident::query()->active()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->all();

        $bySeverity = Incident::query()->active()
            ->selectRaw('severity, count(*) as total')
            ->groupBy('severity')
            ->pluck('total', 'severity')
            ->all();

        $unassigned = Incident::query()->active()
            ->whereNotExists(function ($query): void {
                $query->select(DB::raw(1))
                    ->from('dispatch_assignments')
                    ->whereColumn('dispatch_assignments.incident_id', 'incidents.id')
                    ->whereIn('dispatch_assignments.status', self::OPEN_ASSIGNMENT_STATUSES);
            })
            ->count();

        $overdue = 0;
        foreach (IncidentSeverity::cases() as $severity) {
            $overdue += Incident::query()->active()
                ->where('severity', $severity->value)
                ->where('reported_at', '<', now()->subMinutes($severity->responseTargetMinutes()))
                ->count();
        }

        $todayResolved = Incident::query()
            ->whereBetween('resolved_at', [now()->startOfDay(), now()->endOfDay()])
            ->get(['reported_at', 'acknowledged_at', 'resolved_at']);

        $avgResponse = $todayResolved
            ->filter(fn (Incident $incident) => $incident->acknowledged_at !== null)
            ->avg(fn (Incident $incident) => $incident->reported_at->diffInMinutes($incident->acknowledged_at));

        $avgResolution = $todayResolved
            ->avg(fn (Incident $incident) => $incident->reported_at->diffInMinutes($incident->resolved_at));

        $duty = ResponderProfile::query()
            ->selectRaw('duty_status, count(*) as total')
            ->groupBy('duty_status')
            ->pluck('total', 'duty_status')
            ->all();

        $deployed = 0;
        foreach ([ResponderStatus::Assigned, ResponderStatus::EnRoute, ResponderStatus::OnScene] as $status) {
            $deployed += (int) ($duty[$status->value] ?? 0);
        }

        return [
            'generated_at' => now()->toIso8601String(),
            'incidents' => [
                'active' => Incident::query()->active()->count(),
                'unassigned' => $unassigned,
                'overdue' => $overdue,
                'reported_today' => Incident::query()
                    ->whereBetween('reported_at', [now()->startOfDay(), now()->endOfDay()])
                    ->count(),
                'resolved_today' => $todayResolved->count(),
                'by_status' => $this->fillEnumCounts($byStatus, IncidentStatus::class),
                'by_severity' => $this->fillEnumCounts($bySeverity, IncidentSeverity::class),
            ],
            'response' => [
                'avg_first_response_minutes' => $avgResponse === null ? null : round((float) $avgResponse, 1),
                'avg_resolution_minutes' => $avgResolution === null ? null : round((float) $avgResolution, 1),
            ],
            'responders' => [
                'total' => array_sum(array_map('intval', $duty)),
                'available' => (int) ($duty[ResponderStatus::Available->value] ?? 0),
                'deployed' => $deployed,
                'offline' => (int) ($duty[ResponderStatus::Offline->value] ?? 0)
                    + (int) ($duty[ResponderStatus::Unavailable->value] ?? 0),
                'by_status' => $this->fillEnumCounts($duty, ResponderStatus::class),
            ],
            'assignments' => [
                'open' => DispatchAssignment::query()
                    ->whereIn('status', self::OPEN_ASSIGNMENT_STATUSES)
                    ->count(),
                'awaiting_acknowledgement' => DispatchAssignment::query()
                    ->where('status', AssignmentStatus::Pending->value)
                    ->count(),
            ],
        ];
    }

    /**
     * Report for the requested reporting window.
     *
     * @return array<string, mixed>
     */
    public function overview(Carbon $from, Carbon $to): array
    {
        $incidents = Incident::query()->whereBetween('reported_at', [$from, $to]);
        $total = (clone $incidents)->count();

        $byType = (clone $incidents)->selectRaw('type, count(*) as total')->groupBy('type')->pluck('total', 'type')->all();
        $bySeverity = (clone $incidents)->selectRaw('severity, count(*) as total')->groupBy('severity')->pluck('total', 'severity')->all();
        $byStatus = (clone $incidents)->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status')->all();

        $resolved = (clone $incidents)->whereNotNull('resolved_at')->get(['reported_at', 'acknowledged_at', 'resolved_at', 'severity']);

        $withinTarget = $resolved->filter(function (Incident $incident): bool {
            if ($incident->acknowledged_at === null) {
                return false;
            }

            return $incident->reported_at->diffInMinutes($incident->acknowledged_at)
                <= $incident->severity->responseTargetMinutes();
        })->count();

        $assignments = DispatchAssignment::query()->whereBetween('assigned_at', [$from, $to]);

        return [
            'range' => [
                'from' => $from->toIso8601String(),
                'to' => $to->toIso8601String(),
            ],
            'totals' => [
                'reported' => $total,
                'resolved' => (clone $incidents)->whereNotNull('resolved_at')->count(),
                'cancelled' => (clone $incidents)->where('status', IncidentStatus::Cancelled->value)->count(),
                'still_open' => (clone $incidents)->whereIn('status', IncidentStatus::activeValues())->count(),
            ],
            'by_type' => $this->fillEnumCounts($byType, \App\Enums\IncidentType::class),
            'by_severity' => $this->fillEnumCounts($bySeverity, IncidentSeverity::class),
            'by_status' => $this->fillEnumCounts($byStatus, IncidentStatus::class),
            'response' => [
                'avg_first_response_minutes' => $this->average($resolved, 'acknowledged_at'),
                'avg_resolution_minutes' => $this->average($resolved, 'resolved_at'),
                'within_target_rate' => $resolved->isEmpty()
                    ? null
                    : round($withinTarget / $resolved->count() * 100, 1),
            ],
            'assignments' => [
                'created' => (clone $assignments)->count(),
                'completed' => (clone $assignments)->whereNotNull('completed_at')->count(),
                'declined' => (clone $assignments)->where('status', AssignmentStatus::Declined->value)->count(),
            ],
        ];
    }

    /**
     * Daily incident volume for the last N days.
     *
     * @return array<int, array<string, mixed>>
     */
    public function trends(int $days = 14): array
    {
        $start = now()->subDays($days - 1)->startOfDay();

        $reported = Incident::query()
            ->selectRaw('reported_at::date as day, count(*) as total')
            ->where('reported_at', '>=', $start)
            ->groupBy('day')
            ->pluck('total', 'day')
            ->all();

        $resolved = Incident::query()
            ->selectRaw('resolved_at::date as day, count(*) as total')
            ->where('resolved_at', '>=', $start)
            ->groupBy('day')
            ->pluck('total', 'day')
            ->all();

        $series = [];

        for ($offset = 0; $offset < $days; $offset++) {
            $day = $start->copy()->addDays($offset);
            $key = $day->toDateString();

            $series[] = [
                'date' => $key,
                'reported' => (int) ($reported[$key] ?? 0),
                'resolved' => (int) ($resolved[$key] ?? 0),
            ];
        }

        return $series;
    }

    /**
     * @param  array<string, int|string>  $counts
     * @param  class-string<\BackedEnum>  $enum
     * @return array<int, array<string, mixed>>
     */
    private function fillEnumCounts(array $counts, string $enum): array
    {
        $rows = [];

        foreach ($enum::cases() as $case) {
            $label = method_exists($case, 'label') ? $case->label() : ucfirst((string) $case->value);

            $rows[] = [
                'value' => $case->value,
                'label' => $label,
                'count' => (int) ($counts[$case->value] ?? 0),
            ];
        }

        return $rows;
    }

    private function average($incidents, string $field): ?float
    {
        $values = $incidents
            ->filter(fn (Incident $incident) => $incident->{$field} !== null)
            ->map(fn (Incident $incident) => $incident->reported_at->diffInMinutes($incident->{$field}));

        return $values->isEmpty() ? null : round((float) $values->avg(), 1);
    }
}
