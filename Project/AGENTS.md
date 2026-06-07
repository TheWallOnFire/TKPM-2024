# AI Agent Instructions for TicketBox

This repository is a fullstack concert ticketing application with:
- `src/backend/` — Express API, Redis, Sequelize/BullMQ, JWT auth, payment/webhook logic, worker processes
- `src/frontend/` — React + Vite SPA for ticket buyers and admins
- `src/pwa/` — React PWA for offline ticket check-in using IndexedDB and QR scanning
- `src/docker-compose.yml` — local compose environment for backend, frontend, PWA, database, Redis, and test profile

## What agents should know
- The main developer entrypoint is `src/`, not the repository root.
- Backend logic lives under `src/backend/src/` and includes `config/`, `middlewares/`, `modules/`, `workers/`, and `services/`.
- Frontend UI lives under `src/frontend/src/` and the PWA lives under `src/pwa/src/`.
- While the backend uses Prisma, the codebase also includes Sequelize and PostgreSQL integration.
- Important architectural docs are under `src/README.md`, `blueprint/design.md`, and `references/prisma.md`.

## Recommended commands
Use these commands from the `src/` folder:

- `docker compose up -d --build`
- `docker compose down -v`
- `docker compose -f docker-compose.test.yml --profile test up -d`

Backend commands:
- `cd src/backend && npm run dev`
- `cd src/backend && npm run lint`
- `cd src/backend && npm run test`

Frontend commands:
- `cd src/frontend && npm run dev`
- `cd src/frontend && npm run build`

PWA commands:
- `cd src/pwa && npm run dev`
- `cd src/pwa && npm run build`
- `cd src/pwa && npm run lint`

## Useful docs
- `src/README.md` — repository-specific startup and testing guidance
- `blueprint/design.md` — architecture, module responsibilities, and feature expectations
- `blueprint/tech_stack.md` — chosen technology stack and rationale
- `references/prisma.md` — Prisma schema and database workflow guidance
- `references/requirement.md` — project goals and non-functional requirements

## Agent behavior
- Prefer small, targeted changes unless the user explicitly asks for a broad refactor.
- Inspect existing route/controller/service/component structure before adding new code.
- Keep project conventions consistent with the existing backend/frontend folder layout.
- Use existing documentation as a reference rather than duplicating it.
- Ask for clarification when feature requirements or API behavior are underspecified.
