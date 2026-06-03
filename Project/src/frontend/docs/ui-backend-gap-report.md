# TicketBox UI / Backend Gap Report

## Scope

This report covers the updated Organizer, Admin, and Checker UI surfaces in `src/frontend`.

## Image Handling

Current backend seed data stores event image paths such as `/images/concert-atsh.jpg`, but `src/frontend/public` does not contain an `/images` folder or those files.

Frontend now uses `ConcertVisual` as a fallback when an image URL fails to load, so concert cards and detail heroes no longer show broken image icons.

Recommended seed data:

- Add real `cover_image` URLs for every concert, or
- Add matching static files under `src/frontend/public/images`, for example:
  - `concert-atsh.jpg`
  - `concert-cddgrs.jpg`
  - `concert-rapviet.jpg`
  - `concert-edm.jpg`

## Organizer Dashboard

Implemented UI:

- TicketBox Pro management portal shell.
- Dashboard welcome section.
- KPI cards for revenue, tickets sold, and average ticket price.
- Sales-over-time chart.
- My Events table with sales progress.
- Live monitoring/status summary.

Current backend support:

- `GET /api/admin/dashboard` exists.
- `GET /api/concerts` exists.

Mock/fallback still used:

- Sales-over-time currently derives from dashboard totals.
- Top event performance is partially inferred from ticket quantities.
- Create Event button routes to existing frontend form but backend payload should be verified.

Recommended APIs:

- `GET /api/organizer/dashboard`
  - revenue
  - tickets sold
  - average ticket price
  - sales timeline
  - owned events
  - live monitoring status
- `GET /api/organizer/events`
  - event list filtered by organizer ownership
  - sold count
  - total capacity
  - revenue
  - status

Recommended seed data:

- Orders with `PAID` or backend-recognized completed payment status.
- Event ownership tied to organizer users.
- Ticket sold counts distributed across ticket types.
- Revenue records across multiple dates for a meaningful timeline.

## Admin User Management

Implemented UI:

- Admin-style user management page.
- Search field.
- Role filter.
- KPI cards for total users, organizers, and checkers.
- User table with role update control.

Current backend support:

- `GET /api/admin/users` exists and is restricted to `ADMIN`.
- `PUT /api/admin/users/:id/role` exists and is restricted to `ADMIN`.

Mock/fallback still used:

- Role KPI cards are calculated from the currently loaded page. For exact global counts, backend should return role summary.
- Add User button is UI-only.

Recommended APIs:

- `GET /api/admin/users/summary`
  - total users
  - active organizers
  - verified checkers
  - suspended users
- `POST /api/admin/users`
  - create admin/organizer/checker/audience account
- `PATCH /api/admin/users/:id/status`
  - activate, suspend, verify

Recommended seed data:

- Multiple users for each role: `ADMIN`, `ORGANIZER`, `CHECKER`, `AUDIENCE`.
- User status field, for example `ACTIVE`, `SUSPENDED`, `PENDING`.
- Last activity timestamp.
- Verification flag for checker accounts.

## Checker Web UI And PWA

Implemented UI:

- Web checker dashboard at `/checkin`.
- QR scan frame visual.
- Manual QR/ticket code validation.
- Total valid and invalid/duplicate counters.
- Recent scan activity list.
- Offline workflow notice.

Current backend support:

- `POST /api/checkin/verify` exists.
- `POST /api/checkin/sync` exists.
- `GET /api/checkin/stats/:concertId` exists.

Mock/fallback still used:

- The web checker page currently simulates scan results locally.
- Camera-based QR scanning is not wired in the web page.
- Recent scan activity is mock data.
- Offline sync is documented but not fully integrated into this web page.

Recommended APIs:

- `GET /api/checkin/events`
  - events assigned to the checker
- `GET /api/checkin/recent?concertId=...`
  - recent scan history
- `GET /api/checkin/offline-bundle/:concertId`
  - valid ticket list for PWA offline storage
- `POST /api/checkin/verify`
  - already exists; frontend should be wired to it
- `POST /api/checkin/sync`
  - already exists; PWA should sync offline outbox to it

Recommended seed data:

- Checker assignment to one or more concerts.
- Valid tickets with QR codes.
- Used tickets for duplicate scan testing.
- Invalid/revoked/cancelled tickets.
- Guest list entries for VIP/manual check-in.

## PWA Clarification

PWA is not only for mobile, but it is usually optimized for mobile because check-in staff use phones or tablets at the gate. A PWA can still run in a desktop browser.

Recommended product split:

- `/checkin` in `src/frontend`: web/admin-style checker console for desktop or tablet.
- `src/pwa`: mobile-first offline app with IndexedDB, service worker, and background sync.

The project currently has both surfaces, but `src/pwa` remains simpler than the new frontend checker dashboard.
