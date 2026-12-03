# Dispatch Command — API

The Laravel service in this folder is the single source of truth for the whole
dispatch ecosystem: the web dashboard, the citizen app, and (in phase two) the
responder app all talk only to this API. No client touches PostgreSQL or another
client directly.

- Laravel 12 · PHP 8.2 · PostgreSQL
- Token authentication with Laravel Sanctum
- Real-time via Laravel Reverb (WebSockets) with an authoritative polling fallback
- Standard JSON envelope: `{ success, message, data, errors?, meta? }`

## Running it

```bash
composer install
cp .env.example .env          # then fill DB_USERNAME / DB_PASSWORD and REVERB_* keys
php artisan key:generate
php artisan migrate --seed    # demo accounts, incidents and units
php artisan serve             # http://localhost:8000
php artisan reverb:start      # WebSocket server on ws://localhost:8080
```

`DB_DATABASE=dispatch_command` by default; create it first with
`createdb dispatch_command` (or in TablePlus).

## Layout

```
app/
  Enums/            incident, dispatch, responder, role vocabularies (single source of labels)
  Events/           broadcastable events (ShouldBroadcastNow → no queue worker needed)
  Http/
    Controllers/Api/V1/
    Middleware/EnsureUserHasRole.php
    Requests/Api/   one FormRequest per endpoint payload
    Resources/      API shapes (IncidentResource, ResponderResource, …)
  Models/           User, ResponderProfile, Incident, IncidentEvent,
                    DispatchAssignment, ResponderLocation, UserNotification
  Services/         IncidentService, DispatchService, LocationService,
                    NotificationService, ReportService
  Support/          ApiResponse envelope, BroadcastsEvents safety trait
routes/
  api.php           every endpoint, grouped by role
  channels.php      private channel authorisation (dispatch.ops, users.{id})
config/
  dispatch.php      poll interval, map viewport, responder freshness
```

Business rules live in `app/Services`, never in controllers:

- `IncidentService` — reporting, guarded status transitions, activity log, citizen notifications.
- `DispatchService` — assignment lifecycle; keeps the incident, the responder's duty
  status and the board in step, and re-opens an incident when every unit drops off.
- `LocationService` — GPS pings, throttle on broadcasts (one per 5 s per unit).
- `NotificationService` — in-app notifications, broadcast to the user's private channel.
- `ReportService` — dashboard counters, operational report, daily trend series.

## Endpoints (`/api/v1`)

Public:

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `auth/register` | Citizen sign-up, returns a token |
| POST | `auth/login` | Sign-in for any role (`client`: `dashboard`/`citizen`/`responder`) |
| GET | `meta` | Enums, poll interval, map viewport — no client hardcodes vocabulary |

Any authenticated account:

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `broadcasting/auth` | Private channel authorisation (bearer token) |
| GET | `auth/me` · POST `auth/logout` · PUT `auth/profile` · PUT `auth/password` | Account |
| GET | `incidents/mine` | The citizen's own reports |
| GET | `incidents/{incident}` | Detail — owner, dispatch staff, or assigned responder |
| POST | `incidents` | File a report (citizens) |
| POST | `incidents/{incident}/cancel` | Citizen withdraws, or dispatch cancels |
| GET | `notifications` · POST `notifications/{id}/read` · POST `notifications/read-all` | Alerts |

Dispatcher / admin:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `dashboard/summary` | Live counters (active, unassigned, overdue, units) |
| GET | `incidents` | Queue with `status`, `severity`, `type`, `search`, `unassigned`, `from`, `to`, `sort` |
| PATCH | `incidents/{incident}/status` | Guarded status transition |
| POST | `incidents/{incident}/notes` | Append to the activity log |
| POST | `incidents/{incident}/assign` | Dispatch a unit |
| POST | `assignments/{assignment}/cancel` | Recall a unit |
| GET | `responders` · GET `responders/{responder}` | Units, duty status, live GPS |
| POST | `responders` · PATCH `responders/{responder}` | Onboard / edit a unit (admin) |
| GET | `activity` | Cross-incident activity feed |
| GET | `reports/overview` · GET `reports/trends` | Operational reporting |

Responder app (phase two, already implemented so the client can be built against it):

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `responder/assignments` | My open assignments (or `?history=1`) |
| POST | `assignments/{assignment}/acknowledge` | Accept or decline |
| PATCH | `assignments/{assignment}/status` | `en_route` → `arrived` → `completed` |
| POST | `responder/location` | GPS ping |
| PATCH | `responder/duty-status` | `available` / `unavailable` / `offline` |

## Real-time events

| Event (Echo listener) | Channel | Fired when |
| --- | --- | --- |
| `.incident.reported` | `private-dispatch.ops`, `private-users.{citizen}` | A citizen files a report |
| `.incident.updated` | dispatch + citizen + assigned responders | Status change or note |
| `.dispatch.assigned` | dispatch + `private-users.{responder}` | A unit is dispatched |
| `.dispatch.updated` | dispatch + responder + citizen | Accepted / en route / arrived / completed / recalled |
| `.responder.location` | `private-dispatch.ops` | GPS ping (throttled to 1 per 5 s) |
| `.notification.created` | `private-users.{id}` | Any in-app notification |

Broadcasts are fired through `App\Support\Concerns\BroadcastsEvents`, which logs and
swallows socket failures: a Reverb outage degrades to polling instead of losing reports.

## Status rules

```
Incident:  reported → verified → dispatched → en_route → on_scene → resolved
           any non-terminal → cancelled
Dispatch:  pending → accepted → en_route → arrived → completed
           pending/accepted → declined · any open → cancelled
```

`DispatchService` derives the incident status from the assignment lifecycle, so a
board with no responder action still moves incidents forward correctly.

## Demo accounts (`php artisan migrate --seed`)

| Account | Role | Password |
| --- | --- | --- |
| `admin@dispatch.test` | Administrator | `password` |
| `dispatch@dispatch.test` | Dispatcher | `password` |
| `citizen@dispatch.test` | Citizen (Maria Santos) | `password` |
| `alpha.unit@dispatch.test` | Responder unit FD-Alpha-1 | `password` |
| `bravo.unit@dispatch.test`, `charlie.unit@dispatch.test`, `delta.unit@dispatch.test`, `echo.unit@dispatch.test` | Other units | `password` |
