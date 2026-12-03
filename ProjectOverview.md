# Dispatch Command — Project Overview

A real-time emergency dispatch ecosystem: citizens report incidents from a phone, a
dispatch desk triages and staffs them from a web board, and responders receive and progress
those assignments from their own app. Every byte of data moves through one Laravel API.

This document reflects the code as it currently stands. Anything listed as pending in
[§12](#12-remaining-work) is genuinely not built.

---

## 1. Status at a glance

| Component | State | Notes |
| --- | --- | --- |
| Laravel backend (`backend/`) | Complete for this phase | Auth, incidents, dispatch, GPS, notifications, reports, broadcasting, seeders |
| Dispatch web app (`web/`) | Complete, UI refreshed | Live board, incident log, units, reports, maps, realtime |
| Citizen app (`mobile/citizen/`) | Complete | Tab shell, SOS home, report flow, tracking, location, alerts, account |
| Responder app (`mobile/responder/`) | Complete | Jobs, acknowledge/decline, status progression, GPS broadcast, alerts, account |

All three clients were bundled/compiled in this environment and every endpoint they call was
exercised against the running API (see [§13](#13-verification-performed)). None of them has
been driven on a physical phone or in a desktop browser by the agent.

---

## 2. Architecture

```
Citizen app (Expo)  ─┐
                     │  HTTPS + Bearer token
Responder app (Expo) ─┼──────────────►  Laravel API  ──────►  PostgreSQL
                     │  WSS (Reverb)         │
Dispatch web app ────┘                        └──►  Laravel Reverb  ◄── WSS ── all clients
```

Rules the codebase holds to:

- No client talks to PostgreSQL, and no client talks to another client. Laravel owns all state
  and all business rules (`app/Services`).
- Every request is authenticated with a Sanctum bearer token and authorised by role *and* by
  record (a citizen sees their own reports only, a responder only their assignments).
- Real-time is an accelerator, never the source of truth: each app also polls (`GET /meta`
  publishes the interval) and says so in its UI when the socket is not connected.

---

## 3. Stack

| Layer | Technology |
| --- | --- |
| Backend | Laravel 12, PHP 8.2, PostgreSQL, Laravel Sanctum, Laravel Reverb |
| Web | React 18, Vite 6, Tailwind CSS 4, React Router, Leaflet / react-leaflet |
| Mobile | React Native 0.88, Expo SDK 58, React Navigation 7, Expo Location, AsyncStorage |
| Transport | REST/JSON + Pusher-protocol WebSockets |
| Mobile realtime | A ~150-line Pusher-protocol client (`src/lib/socket.js`) — no browser-oriented dependency, works in Expo Go |

---

## 4. Repository structure

```
Dispatch Command/
├─ backend/              Laravel API (see backend/README.md for the endpoint table)
│  ├─ app/Enums/         Role, incident type/severity/status, assignment status, responder type/status
│  ├─ app/Events/        Six broadcastable events (ShouldBroadcastNow)
│  ├─ app/Http/          Controllers (Api/V1), FormRequests, Resources, role middleware
│  ├─ app/Models/        User, ResponderProfile, Incident, IncidentEvent, DispatchAssignment,
│  │                     ResponderLocation, UserNotification
│  ├─ app/Services/      IncidentService, DispatchService, LocationService,
│  │                     NotificationService, ReportService
│  ├─ config/dispatch.php   Poll interval, map viewport, responder freshness
│  └─ routes/api.php     All endpoints, grouped by role · routes/channels.php channel auth
├─ web/                  Dispatch dashboard
│  ├─ src/components/    AppShell, IncidentQueue/Row, MapPanel, IncidentDetail, Icons, Toasts
│  ├─ src/pages/         BoardPage, IncidentsPage, RespondersPage, ReportsPage, LoginPage
│  └─ src/lib/           api, auth context, live dispatch context, echo, geo/format helpers
├─ mobile/citizen/       Citizen app
│  ├─ src/screens/       Home (SOS), Reports, Report detail, Report form, Location, Alerts, Account
│  └─ src/lib/           api, session, live (socket), socket, format, theme
├─ mobile/responder/     Responder app
│  ├─ src/screens/       Jobs, Assignment detail, Alerts, Account, Sign in
│  └─ src/lib/           api, session, live (socket), socket, useLocationBroadcast, format, theme
├─ README.md             Setup and conventions
└─ ProjectOverview.md    This document
```

---

## 5. Domain model

| Table | Purpose |
| --- | --- |
| `users` | One account table for four roles: `admin`, `dispatcher`, `citizen`, `responder` |
| `responder_profiles` | Unit code, agency, service type, duty status, last known position |
| `incidents` | The report: reference, type, severity, status, description, address, coordinates, timings |
| `incident_events` | Append-only activity log (status changes, assignments, notes) |
| `dispatch_assignments` | Incident ↔ responder, with the assignment lifecycle timestamps |
| `responder_locations` | GPS ping history per unit |
| `user_notifications` | In-app alerts for citizens and responders |

Incident status machine (enforced in `App\Enums\IncidentStatus`):

```
reported → verified → dispatched → en_route → on_scene → resolved
   any non-terminal → cancelled
```

Assignment status machine (enforced in `App\Enums\AssignmentStatus`):

```
pending → accepted → en_route → arrived → completed
pending/accepted → declined · any open → cancelled
```

`DispatchService` derives the incident status from the assignment lifecycle, so the board keeps
moving even when a responder only taps in their app. When the last unit declines or is
recalled, the incident drops back to `verified` for re-dispatch.

---

## 6. API surface

Base path `/api/v1`. Uniform envelope: `{ success, message, data, errors?, meta? }`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST auth/register`, `POST auth/login`, `POST auth/logout`, `GET auth/me`, `PUT auth/profile`, `PUT auth/password` |
| Reference | `GET meta` (enums, poll interval, map viewport) |
| Citizens | `GET incidents/mine`, `GET incidents/{id}`, `POST incidents`, `POST incidents/{id}/cancel` |
| Dispatch desk | `GET dashboard/summary`, `GET incidents`, `PATCH incidents/{id}/status`, `POST incidents/{id}/notes`, `POST incidents/{id}/assign`, `POST assignments/{id}/cancel`, `GET responders`, `GET responders/{id}`, `POST/PATCH responders` (admin), `GET activity`, `GET reports/overview`, `GET reports/trends` |
| Responders | `GET responder/assignments`, `POST assignments/{id}/acknowledge`, `PATCH assignments/{id}/status`, `POST responder/location`, `PATCH responder/duty-status` |
| Everyone | `GET notifications`, `POST notifications/{id}/read`, `POST notifications/read-all`, `POST broadcasting/auth` |

Full request/response detail lives in `backend/README.md`.

---

## 7. Real-time communication

| Event (wire name) | Private channel | Trigger |
| --- | --- | --- |
| `incident.reported` | `dispatch.ops`, `users.{citizen}` | Citizen files a report |
| `incident.updated` | `dispatch.ops`, `users.{citizen}`, assigned responders | Status change or note |
| `dispatch.assigned` | `dispatch.ops`, `users.{responder}` | Desk dispatches a unit |
| `dispatch.updated` | `dispatch.ops`, `users.{responder}`, `users.{citizen}` | Accept / decline / en route / arrived / completed / recalled |
| `responder.location` | `dispatch.ops` | GPS ping (throttled to one broadcast per unit per 5 s) |
| `notification.created` | `users.{id}` | Any in-app notification |

Implementation notes:

- Events implement `ShouldBroadcastNow`, so no queue worker is required.
- Channel authorisation uses the same bearer token as REST: clients POST `socket_id` and
  `channel_name` to `/api/v1/broadcasting/auth`; `routes/channels.php` limits `dispatch.ops`
  to staff and `users.{id}` to that account.
- `App\Support\Concerns\BroadcastsEvents` wraps every dispatch of an event in a try/catch and
  logs failures, so a Reverb outage never loses a report.
- The web app uses Laravel Echo + pusher-js; both mobile apps use `src/lib/socket.js`, a small
  Pusher-protocol client written for React Native (connect → auth → subscribe → pong heartbeat,
  with backoff). All three surfaces fall back to polling and display `polling`/`sync` when the
  socket is down.

---

## 8. GPS tracking

- **Citizens**: `expo-location` foreground fix on the report screen, with a 25 m nudge pad and
  editable coordinates for manual placement (`location_source: manual`). The Location tab shows
  the live fix, the incident distance and the responding unit's distance.
- **Responders**: `useLocationBroadcast` starts `Location.watchPositionAsync`
  (high accuracy, 15 s / 25 m thresholds) whenever duty status is not `offline` and posts each
  fix to `POST /responder/location`. The API stores it in `responder_locations`, updates the
  responder profile and broadcasts the new position to the board.
- **Dispatch desk**: unit markers are updated from the socket without a refetch; the units table
  shows the last fix age and a distance from each incident when dispatching.
- Foreground only, by design: no background location task, so Expo Go behaves predictably.

---

## 9. Dispatch web application

- **Shell**: light sidebar (brand, section nav with counts, desk status card with live/polling and
  a manual sync), page header with title/subtitle, critical counter and clock.
- **Live board**: incident queue (search, filters, SLA timer turning red past target), Leaflet map
  with rounded frame, floating severity legend, incident and unit markers, detail rail with
  dispatch form, status actions, activity timeline and note composer.
- **Incident log**: server-side paginated table with status/severity/search filters and the same
  detail rail.
- **Units**: duty status, service type, agency, last fix age, open jobs, coordinates.
- **Reports**: 7/30/90-day window, KPIs (reported, resolved, first response, resolution, inside
  target), daily volume chart (hand-rolled SVG), severity mix, dispatch totals, reports by kind.
- **State**: `DispatchProvider` owns incidents, units, summary, activity, selection and mutations;
  it polls on the interval published by `/meta` and reacts to socket events. Optimistic-free:
  every mutation refetches, and failures surface as toasts.

---

## 10. Citizen application

| Tab / screen | What it does |
| --- | --- |
| Home | Big SOS button (opens the report flow), hotline shortcut, alerts shortcut, the live report with its stage bar, earlier reports |
| Reports | All reports with All/Open/Closed filters and per-report progress |
| Location | Live GPS fix, accuracy, incident distance and responding-unit distance, maps deep link |
| Alerts | Notifications with unread state, mark one/all read, tap through to the report |
| Account | Profile, dispatch server address with connection test, sign out |
| Report (modal) | Type, urgency, description, GPS fix with nudge pad and editable coordinates, address/barangay, validation, submit |
| Report detail | Stage list, assigned units, report facts, desk activity, cancel |

Sync: private channel `users.{id}` for instant updates, plus 12 s polling on Home/Reports and 8 s
on the detail screen. If location permission is denied the flow still works with a manual pin.

---

## 11. Responder application

| Tab / screen | What it does |
| --- | --- |
| Jobs | Duty status control, GPS sharing indicator, incoming dispatch cards with distance and accept/decline, active jobs with the next-step button, recent history |
| Assignment detail | Assignment status, distance from the last fix, incident description, address with navigation deep link, reporter callback, instructions, desk activity, status progression |
| Alerts | Dispatch notifications with unread state and tap-through to the assignment |
| Account | Unit profile, duty status, server address, sign out |
| Sign in | Responder-only authentication (`client: responder`) |

Behaviour:

- Accept (`acknowledge`), decline (with a required reason), then `en_route → arrived →
  completed`; each step updates the incident on the board and notifies the citizen.
- The unit streams GPS while not off duty; the header shows whether the socket is live and how
  old the last fix is.
- Incoming dispatch cards are ordered by the unit's distance to the scene.
- Our own hardening: responders see the reporter's name and phone (needed for a callback) but not
  their email (`UserResource` strips fields per viewer role).

---

## 12. Remaining work

| Item | State |
| --- | --- |
| Push notifications | Not built. In-app alerts exist and are broadcast per user; Expo push tokens + a delivery job are the next step. |
| Tile maps on mobile | Not built. The citizen location tab is a schematic position view (concentric rings, coordinates, distances); the responder flows use distance + a maps deep link. Adding `react-native-maps` needs a development build, not Expo Go. |
| Background GPS | Not built. Location is shared only while the app is open and the unit is on duty. |
| Automated tests | Only the framework's example tests exist. The flows were verified with live API calls instead. |
| Admin UI for responder onboarding | The API exists (`POST /responders`, admin only); there is no screen for it. |
| Password reset / email verification | Not built. |
| Photo or attachment upload on reports | Not built. |

---

## 13. Verification performed

Executed against the running stack in this environment:

- Full API smoke test per role: login for dashboard/citizen/responder, incident creation,
  assignment, `acknowledge → en_route → arrived → completed` (incident followed to `resolved`),
  notes, guarded invalid transitions (422), role denials (403), notifications, reports.
- WebSocket: channel authorisation returns a signed payload for `dispatch.ops` and 403 for another
  user's channel; the custom mobile socket client connected to Reverb, subscribed to
  `private-users.{id}` and received `incident.updated`, `dispatch.assigned` and
  `notification.created` in real time.
- Builds: `npm run build` for the web app; `expo export --platform ios` for both mobile apps
  (881 and 884 modules, no unresolved imports). Bundle contents were checked to confirm the app
  entry is the real app rather than the Expo template.
- Not verified: visual rendering in a desktop browser, and the mobile apps on a device or
  simulator (this environment cannot run them).

---

## 14. Running the system

See `README.md`. Short version — three terminals:

```bash
cd backend && php artisan serve        # http://localhost:8000
cd backend && php artisan reverb:start # ws://localhost:8080
cd web     && npm run dev              # http://localhost:5173
cd mobile/citizen   && npx expo start  # Expo Go
cd mobile/responder && npx expo start  # Expo Go (second terminal)
```

Password for every demo account is `password`.

| Account | Role |
| --- | --- |
| `admin@dispatch.test` | Administrator |
| `dispatch@dispatch.test` | Dispatcher (web dashboard) |
| `citizen@dispatch.test` | Citizen (citizen app) |
| `alpha.unit@dispatch.test` … `echo.unit@dispatch.test` | Responder units (responder app) |
