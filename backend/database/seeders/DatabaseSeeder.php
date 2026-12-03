<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\AssignmentStatus;
use App\Enums\IncidentEventType;
use App\Enums\IncidentSeverity;
use App\Enums\IncidentStatus;
use App\Enums\IncidentType;
use App\Enums\ResponderStatus;
use App\Enums\ResponderType;
use App\Enums\UserRole;
use App\Models\DispatchAssignment;
use App\Models\Incident;
use App\Models\IncidentEvent;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Demo data so the dashboard, the citizen app and the future responder app
 * all have something realistic to talk to on a fresh database.
 *
 * Sign in with password: password
 *   admin@dispatch.test      (administrator)
 *   dispatch@dispatch.test   (dispatcher)
 *   citizen@dispatch.test    (citizen app)
 *   alpha.unit@dispatch.test (responder app)
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $admin = $this->user('Dana Reyes', 'admin@dispatch.test', UserRole::Admin, '0917 100 0001');
            $dispatcher = $this->user('Marco Villanueva', 'dispatch@dispatch.test', UserRole::Dispatcher, '0917 100 0002');

            $maria = $this->user('Maria Santos', 'citizen@dispatch.test', UserRole::Citizen, '0917 200 0001');
            $jose = $this->user('Jose Cruz', 'jose.cruz@dispatch.test', UserRole::Citizen, '0917 200 0002');
            $ana = $this->user('Ana Lim', 'ana.lim@dispatch.test', UserRole::Citizen, '0917 200 0003');

            $alpha = $this->responder('Reyes, A.', 'alpha.unit@dispatch.test', 'FD-Alpha-1', 'City Fire District 1', ResponderType::Fire, ResponderStatus::Assigned, 14.6062, 120.9885);
            $bravo = $this->responder('Dizon, B.', 'bravo.unit@dispatch.test', 'EMS-Bravo-2', 'City EMS', ResponderType::Medical, ResponderStatus::EnRoute, 14.5941, 120.9772);
            $charlie = $this->responder('Ocampo, C.', 'charlie.unit@dispatch.test', 'PNP-Charlie-3', 'Police District 2', ResponderType::Police, ResponderStatus::OnScene, 14.6013, 120.9811);
            $delta = $this->responder('Lopez, D.', 'delta.unit@dispatch.test', 'RSC-Delta-4', 'Rescue Volunteers', ResponderType::Rescue, ResponderStatus::Available, 14.6108, 121.0012);
            $this->responder('Tan, E.', 'echo.unit@dispatch.test', 'HAZ-Echo-5', 'Hazmat Unit', ResponderType::Hazmat, ResponderStatus::Offline, null, null);

            // 1 — Critical fire, already dispatched, sitting past its 5 minute target.
            $fire = $this->incident(
                citizen: $maria,
                type: IncidentType::Fire,
                severity: IncidentSeverity::Critical,
                status: IncidentStatus::Dispatched,
                minutesAgo: 14,
                description: 'Kitchen fire spreading into the ceiling of a two-storey house. Two families still inside.',
                address: 'Blk 7 Lot 12, Mabini Street',
                barangay: 'Poblacion',
                latitude: 14.6019,
                longitude: 120.9862,
                title: 'House fire, occupants still inside',
            );
            $fireAssignment = $this->assignment($fire, $alpha, AssignmentStatus::Pending, 12);

            // 2 — Medical emergency en route.
            $medical = $this->incident(
                citizen: $jose,
                type: IncidentType::Medical,
                severity: IncidentSeverity::High,
                status: IncidentStatus::EnRoute,
                minutesAgo: 24,
                description: 'Elderly man collapsed at the barangay hall, unresponsive but breathing.',
                address: 'Barangay Hall, Rizal Avenue',
                barangay: 'San Antonio',
                latitude: 14.5941,
                longitude: 120.9772,
                title: 'Elderly resident collapsed',
            );
            $this->assignment($medical, $bravo, AssignmentStatus::EnRoute, 18);

            // 3 — Vehicular accident, responders on scene.
            $accident = $this->incident(
                citizen: $ana,
                type: IncidentType::VehicularAccident,
                severity: IncidentSeverity::Moderate,
                status: IncidentStatus::OnScene,
                minutesAgo: 46,
                description: 'Motorcycle and tricycle collision at the corner. One rider with a leg injury.',
                address: 'Corner Del Pilar and Luna Streets',
                barangay: 'Bagong Silang',
                latitude: 14.6062,
                longitude: 120.9893,
                title: 'Motorcycle vs tricycle collision',
            );
            $this->assignment($accident, $charlie, AssignmentStatus::Arrived, 40);

            // 4 — Fresh flood report waiting for a dispatcher.
            $this->incident(
                citizen: $maria,
                type: IncidentType::Flood,
                severity: IncidentSeverity::Moderate,
                status: IncidentStatus::Reported,
                minutesAgo: 4,
                description: 'Knee-deep water along the whole street after the downpour. Tricycles cannot pass.',
                address: 'Kaunlaran Street',
                barangay: 'Bagong Silang',
                latitude: 14.6121,
                longitude: 120.9951,
                title: 'Street flooding, impassable to tricycles',
            );

            // 5 — A crime report a dispatcher verified but has not staffed yet.
            $this->incident(
                citizen: $jose,
                type: IncidentType::Crime,
                severity: IncidentSeverity::High,
                status: IncidentStatus::Verified,
                minutesAgo: 9,
                description: 'Two men forcing open the roll-up door of a closed electronics shop.',
                address: 'Rizal Avenue, near the market',
                barangay: 'Poblacion',
                latitude: 14.5987,
                longitude: 120.9801,
                title: 'Break-in in progress at a closed shop',
            );

            // 6 — Closed incidents for the history and report views.
            $resolved = $this->incident(
                citizen: $ana,
                type: IncidentType::Medical,
                severity: IncidentSeverity::High,
                status: IncidentStatus::Resolved,
                minutesAgo: 190,
                description: 'Child with high fever and seizures, brought to the district hospital.',
                address: 'Sampaguita Street',
                barangay: 'San Antonio',
                latitude: 14.5902,
                longitude: 120.9744,
                title: 'Child with seizures',
            );
            $resolved->update(['resolved_at' => now()->subMinutes(160), 'acknowledged_at' => now()->subMinutes(186)]);
            $this->assignment($resolved, $bravo, AssignmentStatus::Completed, 186);

            $this->incident(
                citizen: $maria,
                type: IncidentType::Other,
                severity: IncidentSeverity::Low,
                status: IncidentStatus::Cancelled,
                minutesAgo: 70,
                description: 'Reported a fallen tree but the barangay crew cleared it before responders arrived.',
                address: 'Mabini Street extension',
                barangay: 'Poblacion',
                latitude: 14.6033,
                longitude: 120.9841,
                title: 'Fallen tree, already cleared',
            );

            // Keep the acknowledgement timeline coherent for the dispatched fire.
            $fire->update(['acknowledged_at' => now()->subMinutes(11)]);
            $fireAssignment->update(['acknowledged_at' => now()->subMinutes(11)]);

            $this->command?->info('Seeded: '.User::count().' accounts, '.Incident::count().' incidents.');
        });
    }

    private function user(string $name, string $email, UserRole $role, string $phone): User
    {
        return User::create([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'password' => 'password',
            'role' => $role,
            'is_active' => true,
        ]);
    }

    private function responder(
        string $name,
        string $email,
        string $unitCode,
        string $agency,
        ResponderType $type,
        ResponderStatus $status,
        ?float $latitude,
        ?float $longitude,
    ): User {
        $responder = $this->user($name, $email, UserRole::Responder, '0917 300 0000');

        $responder->responderProfile()->create([
            'unit_code' => $unitCode,
            'agency' => $agency,
            'responder_type' => $type,
            'duty_status' => $status,
            'current_latitude' => $latitude,
            'current_longitude' => $longitude,
            'location_accuracy' => $latitude === null ? null : 12.5,
            'last_ping_at' => $latitude === null ? null : now()->subSeconds(45),
        ]);

        return $responder;
    }

    private function incident(
        User $citizen,
        IncidentType $type,
        IncidentSeverity $severity,
        IncidentStatus $status,
        int $minutesAgo,
        string $description,
        string $address,
        string $barangay,
        float $latitude,
        float $longitude,
        string $title,
    ): Incident {
        $reportedAt = Carbon::now()->subMinutes($minutesAgo);

        $incident = Incident::create([
            'reference' => Incident::newReference($reportedAt),
            'citizen_id' => $citizen->id,
            'type' => $type,
            'severity' => $severity,
            'status' => $status,
            'title' => $title,
            'description' => $description,
            'address' => $address,
            'barangay' => $barangay,
            'latitude' => $latitude,
            'longitude' => $longitude,
            'location_accuracy' => 9.4,
            'location_source' => 'gps',
            'responders_needed' => $severity->weight() >= 3 ? 2 : 1,
            'reported_at' => $reportedAt,
        ]);

        IncidentEvent::create([
            'incident_id' => $incident->id,
            'actor_id' => $citizen->id,
            'type' => IncidentEventType::Reported,
            'message' => 'Incident reported by citizen.',
            'to_status' => IncidentStatus::Reported->value,
            'created_at' => $reportedAt,
            'updated_at' => $reportedAt,
        ]);

        if ($status !== IncidentStatus::Reported) {
            IncidentEvent::create([
                'incident_id' => $incident->id,
                'actor_id' => null,
                'type' => IncidentEventType::StatusChanged,
                'message' => 'Status changed from Reported to '.$status->label().'.',
                'from_status' => IncidentStatus::Reported->value,
                'to_status' => $status->value,
                'created_at' => $reportedAt->copy()->addMinutes(2),
                'updated_at' => $reportedAt->copy()->addMinutes(2),
            ]);
        }

        return $incident;
    }

    private function assignment(
        Incident $incident,
        User $responder,
        AssignmentStatus $status,
        int $minutesAgo,
    ): DispatchAssignment {
        $assignedAt = Carbon::now()->subMinutes($minutesAgo);

        $assignment = DispatchAssignment::create([
            'incident_id' => $incident->id,
            'responder_id' => $responder->id,
            'assigned_by' => User::query()->operations()->first()?->id,
            'status' => $status,
            'assigned_at' => $assignedAt,
            'acknowledged_at' => $status === AssignmentStatus::Pending ? null : $assignedAt->copy()->addMinute(),
            'arrived_at' => in_array($status, [AssignmentStatus::Arrived, AssignmentStatus::Completed], true)
                ? $assignedAt->copy()->addMinutes(9)
                : null,
            'completed_at' => $status === AssignmentStatus::Completed ? $assignedAt->copy()->addMinutes(24) : null,
        ]);

        IncidentEvent::create([
            'incident_id' => $incident->id,
            'actor_id' => $assignment->assigned_by,
            'type' => IncidentEventType::AssignmentCreated,
            'message' => $responder->responderProfile->unit_code.' dispatched.',
            'meta' => ['assignment_id' => $assignment->id],
            'created_at' => $assignedAt,
            'updated_at' => $assignedAt,
        ]);

        return $assignment;
    }
}
