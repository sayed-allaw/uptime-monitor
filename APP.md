# App code (scaffold)

The application code in `api/` and `web/` is a minimal scaffold prepared with AI help, so the project can focus on the DevOps work.

| Part | What it does |
|---|---|
| `api/` | Node.js + Express. Stores sites in PostgreSQL, checks every URL every 60 s, exposes `/api/health`, `/api/sites` |
| `web/` | React (Vite) dashboard. Calls `/api/...` on the same origin |

Environment variables used by the API:

| Variable | Meaning | Example |
|---|---|---|
| `PGHOST` | database host | `db` |
| `PGPORT` | database port | `5432` |
| `PGUSER` | database user | `uptime` |
| `PGPASSWORD` | database password | (secret) |
| `PGDATABASE` | database name | `uptime` |
| `PORT` | API port | `3000` |
| `CHECK_INTERVAL_SECONDS` | how often to check | `60` |

Build facts you need for the Dockerfiles:

- `api`: install with `npm ci`, start with `npm start`, listens on `0.0.0.0:3000`.
- `web`: install with `npm ci`, build with `npm run build`, output folder is `dist/` (static files to serve with nginx).
