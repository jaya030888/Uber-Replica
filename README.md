# Motion

Motion is an original, Uber-inspired ride-booking prototype built for a hackathon demo. It includes a rider booking flow, a separate driver workflow, and an overview of the ride lifecycle. It is not affiliated with Uber.

## Run locally

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app starts in the rider experience. Use **Driver** or **Overview** in the left navigation to switch roles. **Open driver tab** opens a second tab with the matching demo account; leave both tabs on the same browser origin/profile for synchronization.

The frontend selects its data source through `DATA_MODE` in `src/config/data-mode.ts`. It defaults to `demo`; set `DATA_MODE=api` at build/runtime to use the existing Next.js API routes. The checked-in `.env.example` documents the safe frontend environment variables.

To check the production build:

```bash
npm run lint
npm run build
npm start
```

## Demo accounts

| Role | Demo account | Profile |
| --- | --- | --- |
| Rider | Demo Rider | Jordan Rivera |
| Driver | Demo Driver | Five selectable profiles: Maya Chen, Arjun Kumar, Nila Raman, Dev Patel, and Kavya Iyer |

No password or API key is needed for the demo. The sign-in panel is a local prototype entry point, not managed authentication.
Riders can choose a demo location, request pickup now or schedule a future pickup, compare three fare estimates, and follow the same ride from the driver tab.

## Ride lifecycle

```text
REQUESTED → MATCHING → ACCEPTED → ARRIVING → IN_PROGRESS → COMPLETED
    └────────────── CANCELLED / REJECTED / EXPIRED ───────────────┘
```

The API validates the allowed next status. A driver cannot accept a ride while already assigned to another active ride. Completed rides receive a final fare and appear in rider history.

## Architecture

- **Next.js App Router + TypeScript**: responsive rider, driver, and demo overview interfaces.
- **API routes**: `POST /api/fare/estimate`, `POST /api/rides`, `GET /api/rides/:rideId`, `PATCH /api/rides/:rideId/status`, `POST /api/drivers/location`, and `GET /api/drivers/available`.
- **Service modules**: `auth-service`, `fare-estimation-service`, `ride-service`, `driver-matching-service`, `location-service`, and `demo-realtime-service` keep authentication validation, fares, lifecycle, nearby-driver matching, coordinate handling, and demo synchronization separate.
- **Map**: Leaflet with OpenStreetMap tiles. The demo includes Chennai sample locations; browser location permission is not required.
- **Demo synchronization**: ride data is stored in `localStorage`; the app polls it and listens for storage events so rider/driver tabs in the same browser profile share trip updates. API route state is held in process memory. This is demonstration plumbing, not production-grade realtime or durable storage.
- **Frontend isolation**: demo fare estimates, matching, availability, lifecycle updates, and trip history run from `src/services/demo`. `src/services/api` preserves a separate API adapter for future activation. In `DATA_MODE=demo`, the client does not call backend routes.
- **Database**: `supabase/schema.sql` defines the relational PostgreSQL model for users, riders, drivers, vehicles, rides, fare estimates, and driver locations. Supabase URL/anon-key configuration is optional; no service-role key is exposed to the browser.

## Fare model

Fare estimates are calculated from straight-line distance with a 1.22 road-distance factor, estimated trip minutes, a base fare, per-kilometre and per-minute rates, and a vehicle multiplier. This is sample pricing in INR and does not use live traffic or routing.

## Database relationships

- `riders` and `drivers` reference `users`; each represents a role profile for an authenticated user.
- `vehicles` belongs to one driver; rides retain the chosen vehicle type and assigned driver.
- `rides` reference one rider and optionally one driver, and record pickup/drop-off addresses and coordinates, estimate, final fare, distance, status, and timestamps.
- `fare_estimates` belongs to a rider and may be linked to the ride created from that quote.
- `driver_locations` stores timestamped driver coordinates for matching and availability.

## Limitations

- Demo authentication is role switching only. There is no account creation, authorization, or personal data protection.
- `DATA_MODE=api` requires a deployed API and database setup; the current frontend deployment should remain in `demo` mode.
- Browser storage only synchronizes tabs within the same browser profile; it does not synchronize across devices or browsers.
- API ride records are in-memory and are lost when the server process restarts. Use Supabase/PostgreSQL and Supabase Realtime for durable, multi-user deployment.
- OpenStreetMap tiles need internet access. Fare distance, driver arrival, and sample locations are illustrative; no live routing, GPS, dispatch, payments, or communications are connected.
