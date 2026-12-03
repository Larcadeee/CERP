# Dispatch Command

A real-time emergency dispatch system: citizens report incidents from their phone,
dispatchers run the response from a live board, and responders receive and progress
those assignments — all through one Laravel API.

```
Citizen app (Expo)  ─┐
                     ├─→  Laravel API + Reverb  ─→  PostgreSQL
Dispatch dashboard ──┤        (the only system that talks to the database)
Responder app  ──────┘        (phase two — its APIs are already built)
```

## Repository layout

| Folder | What it is | Stack |
| --- | --- | --- |
| [`backend/`](backend) | The API, domain rules, database, WebSocket broadcasting | Laravel 12, PHP 8.2, PostgreSQL, Sanctum, Reverb |
| [`web/`](web) | Dispatch management dashboard | React 18, Vite, Tailwind CSS 4, Leaflet |
| [`mobile/citizen/`](mobile/citizen) | Citizen reporting app | React Native 0.88, Expo SDK 58, Expo Location |
| [`mobile/responder/`](mobile/responder) | Responder app | React Native 0.88, Expo SDK 58, Expo Location |

The current state of every component, the data model and what is still pending is in
[`ProjectOverview.md`](ProjectOverview.md). The full API reference and event names live in
[`backend/README.md`](backend/README.md).

## What works end to end

1. A citizen signs up, grants location, and submits a report. It appears on the
   dispatch board — by WebSocket when Reverb is up, by polling within 8 seconds otherwise.
2. The dispatcher reads the report, sees it pinned on the map, and dispatches the
   nearest available unit. A unit with a stale or missing GPS fix cannot be picked blindly —
   distances are shown where a fix exists.
3. The assignment reaches the responder app — by WebSocket on their private channel, or by
   polling — and the unit accepts or declines it with a reason. Its status
   (`accepted → en route → arrived → completed`) moves the incident forward on its own, and the
   citizen sees each step. While on duty the unit streams its GPS to the board.
4. Resolving or cancelling closes the assignment, frees the unit, and writes the whole
   trail to the incident activity log. Reports, trends and response-time compliance are
   computed from that same data.

## Running it locally

Requirements: PHP 8.2+, Composer, Node 20+, PostgreSQL (TablePlus optional), and the
Expo Go app on a phone for the citizen build.

### 1. Backend

```bash
cd backend
composer install
cp .env.example .env          # set DB_USERNAME / DB_PASSWORD, then the REVERB_* keys
php artisan key:generate
createdb dispatch_command     # or create it in TablePlus
php artisan migrate --seed
php artisan serve             # http://localhost:8000
php artisan reverb:start      # ws://localhost:8080
```

### 2. Dispatch dashboard

```bash
cd web
npm install
cp .env.example .env          # VITE_API_BASE_URL → your API, VITE_REVERB_APP_KEY → same key as the backend
npm run dev                   # http://localhost:5173
```

Sign in with `dispatch@dispatch.test` / `password` (or `admin@dispatch.test`).

### 3. Citizen app

```bash
cd mobile/citizen
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL + EXPO_PUBLIC_REVERB_*
npx expo start                # scan the QR code with Expo Go
```

### 4. Responder app

```bash
cd mobile/responder
npm install
cp .env.example .env          # same variables as the citizen app
npx expo start                # run one app at a time, or use two simulators
```

On a physical phone `localhost` points at the phone, not your Mac: set the address to
`http://<your-LAN-IP>:8000/api/v1` and `EXPO_PUBLIC_REVERB_HOST` to the same IP — both can also
be changed inside each app under **Account → Dispatch server** (the socket then falls back to
polling until the app is restarted).

## Demo accounts

Password for all of them is `password`.

| Account | Role |
| --- | --- |
| `admin@dispatch.test` | Administrator |
| `dispatch@dispatch.test` | Dispatcher (dashboard) |
| `citizen@dispatch.test` | Citizen, with live and closed reports |
| `alpha.unit@dispatch.test` … `echo.unit@dispatch.test` | Responder units (phase two client) |

## Real-time design

- Laravel broadcasts every domain change on private channels: `dispatch.ops` for staff,
  `users.{id}` for one citizen or responder. Channel authorisation uses the same Sanctum
  bearer token as the REST API (`POST /api/v1/broadcasting/auth`).
- Events use `ShouldBroadcastNow`, so nothing waits on a queue worker.
- Broadcasting is best effort (`App\Support\Concerns\BroadcastsEvents`): if Reverb is down
  the request still succeeds and is logged, and every client polls on an interval the API
  declares (`GET /meta`). The dashboard shows `live` when the socket is connected and
  `polling` when it is not, so the desk never assumes data is fresh when it is not.

## Conventions worth knowing

- One JSON envelope everywhere: `{ success, message, data, errors?, meta? }`.
- Roles: `admin`, `dispatcher`, `citizen`, `responder`. Role middleware guards each route
  group; visibility rules are enforced per record (a citizen only sees their own reports,
  a responder only the ones assigned to them).
- Status changes are validated against an explicit transition map in
  `app/Enums/IncidentStatus.php` and `app/Enums/AssignmentStatus.php` — the API rejects
  impossible jumps with a 422 instead of silently writing them.
- No operational values in client code: API address, WebSocket host/key, poll interval,
  map viewport and enum labels all come from environment variables or `GET /meta`.
- Time pressure is data: severity sets the response target, and both apps colour the
  elapsed timer the moment an incident slips past it.

## Responder app

`mobile/responder` is built: duty status, incoming dispatch with distance, accept/decline,
`en route → arrived → completed`, live GPS streaming, dispatch alerts and account settings — all
on the same endpoints and private channel as the other two apps.

Still open, deliberately: push notifications (in-app alerts work; Expo push tokens and a delivery
job are the next step), background GPS, native tile maps on mobile, and automated test suites
beyond the framework defaults. `ProjectOverview.md` §12 keeps the live list.
