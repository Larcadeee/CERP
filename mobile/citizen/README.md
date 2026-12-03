# Dispatch Citizen

The citizen app: file an emergency with an exact location, then follow the response.

Built with Expo SDK 58 (React Native 0.88) so it runs in Expo Go without a native build.

## Run it

```bash
npm install
cp .env.example .env     # EXPO_PUBLIC_API_URL
npx expo start
```

## Screens

| Screen | What it does |
| --- | --- |
| Sign in / register | Citizen authentication against the Laravel API (token stored in AsyncStorage) |
| Home | Live reports with a stage bar, earlier reports, unread alert count. Refreshes every 10 s |
| New report | Type, urgency, description, GPS fix with a 25 m manual nudge pad and editable coordinates, street + barangay |
| Report detail | Stage list, assigned units, report details, the desk's activity trail, cancel option. Refreshes every 8 s |
| Alerts | In-app notifications, mark read / mark all read, tap through to the report |
| Account | Profile, dispatch server address with a connection test, sign out |

## Notes

- Location permission is requested when the report screen opens. If it is declined the
  form still works — the pin can be placed by hand, and the report is flagged
  `location_source: manual`.
- The API address is configuration, not code: `EXPO_PUBLIC_API_URL` at build time, and
  editable at runtime under **Account → Dispatch server** (needed when a physical phone
  has to reach the Laravel server on your laptop).
- Alerts are in-app for now; the notification table they read from is already broadcast
  per user, so Expo push can be layered on without API changes.
