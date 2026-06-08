# TicketBox Admin App

Admin is a standalone React + Vite app, separated from the public buyer frontend.

## Run with Docker Compose

From `src/`:

```bash
docker compose up -d --build
```

URLs:

- Public frontend: `http://localhost:3000`
- Checker PWA: `http://localhost:3001`
- Admin portal: `http://localhost:3002/admin`
- Backend API: `http://localhost:5000`

The admin portal is intended for localhost-only use. Admin login uses the backend admin auth endpoint and accepts `ADMIN`/`ORGANIZER` roles.

## Local Development

```bash
cd admin
npm install --legacy-peer-deps
npm run dev
```

Vite runs on `http://localhost:3002` by default.
