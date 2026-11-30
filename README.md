# TeamSpace

[![CI](https://github.com/TsimpoKon/team-space/actions/workflows/ci.yml/badge.svg)](https://github.com/TsimpoKon/team-space/actions/workflows/ci.yml)

A collaborative project management platform built with React, TypeScript, Express, PostgreSQL and Socket.IO.

## Application preview

![TeamSpace dashboard](docs/screenshots/teamspace-dashboard.png)

Dashboard captured during the successful CI #2 multi-user Playwright test.

## Features
- Multiple workspaces with owner, member and viewer permissions
- Four-stage Kanban board with drag-and-drop and keyboard-accessible status selectors
- Task creation, editing, deletion, assignment, priorities and deadlines
- Search and completion metrics
- Real-time workspace updates across connected browsers
- Responsive dashboard and authenticated REST API

## Permissions
Owners manage memberships and tasks. Members manage tasks. Viewers can read boards but cannot change tasks. Users must register before an owner adds them by email. Workspace access is checked on every REST request and Socket.IO subscription.

## Architecture
React/Vite → Nginx (HTTP and WebSocket proxy) → Express + Socket.IO → PostgreSQL.
Passwords are salted and hashed using scrypt; JWTs expire after one hour. Workspace membership and task assignment constraints are enforced in the database.

## Run locally
Copy .env.example to .env and set a random alphanumeric database password and a random JWT secret of at least 32 characters.

```sh
docker compose up --build
```

Open http://localhost:8080. Register, create a workspace, then create tasks. Register another user in a separate browser session and add that email to the workspace to demonstrate collaboration.

## Testing
GitHub Actions on Ubuntu 24.04 runs backend and frontend unit tests, the production build, Docker integration, PostgreSQL-backed permission tests and a two-browser Playwright collaboration test. The browser test captures a dashboard screenshot as an artifact. CI #2 (commit 52764b8) passed all configured checks, including the two-browser collaboration test.

## Scope and limitations
Portfolio MVP, not a production service. Real-time updates refresh workspace data; simultaneous edits use last-write-wins. No email invitations, member removal, persistent sessions, versioned database migrations, distributed socket adapter or production-grade rate limiting. HTTPS and dependency/security review are required before public deployment.
