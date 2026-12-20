# 02 — Establish the working MERN baseline

**Problem:** Cloud debugging becomes impossible if you cannot prove the code works locally. Establish a health endpoint, contract, environment configuration and stateless process before buying infrastructure.

## Run locally

From repository root:

```bash
cd app
docker compose up -d mongo
cd api
cp .env.example .env
npm ci
npm test
npm run dev
```

In a second terminal:

```bash
cd app/web
cp .env.example .env
npm ci
npm run dev
```

Open the printed Vite URL, normally http://localhost:5173. Create a task and change its status. Local Mongo is bound to loopback; it has no authentication, so use it only on your private development machine with fake data. Do not expose the API's dev auth mode or Mongo port. If not using Docker, install MongoDB locally and set MONGODB_URI.

```bash
curl -i http://localhost:4000/health
curl -i http://localhost:4000/ready
curl -i http://localhost:4000/api/tasks
curl -i -X POST http://localhost:4000/api/tasks \
  -H 'Content-Type: application/json' -d '{"title":"Deploy React"}'
```

Expected: /health = 200 (process alive), /ready = 200 with healthy database, tasks = JSON; POST = 201. With production config, a request without valid Cognito access token gets 401. The health endpoints disclose no credentials.

## What the sample teaches

- React fetches REST APIs through a Vite build-time configuration. Only PUBLIC endpoints, user pool ID and public app client ID belong in Vite variables.
- Express is stateless: auth subject becomes ownerId; Mongo stores tasks. Keep a single DB client/pool per process.
- Validate inputs, use ownership filters on every read/write, constrain CORS, limit JSON body size, log request IDs without tokens or data.
- /health is liveness; /ready pings Mongo with a bounded timeout. Don't make liveness dependent on a remote service.
- API and queue worker share a task collection. SQS work is opt-in; local task CRUD is independent of AWS.
- SIGTERM closes HTTP and DB connections during rolling deployment. Set timeouts to align with load balancer deregistration and ECS stop timeout.

## API contract

| Method | Resource | Result |
|---|---|---|
| GET | /health /ready | Process / DB status |
| GET | /api/tasks | Most recent 100 tasks owned by caller |
| POST | /api/tasks | Create task with title |
| PATCH | /api/tasks/:id | Set completed (boolean) for caller's task |
| POST | /api/uploads | S3 presigned POST fields, if configured |
| POST | /api/tasks/:id/process | Queue a simulated task job, if configured |

The sample does not yet implement attachment metadata, pagination beyond a 100-item limit, refresh/revocation workflows, per-user quotas, or full audit logs. Treat these as practice extensions.

## Test and break

- Submit an empty task or invalid ID and check the 400.
- Stop Mongo: readiness should become unavailable, then recover when the DB is restarted.
- Change the allowed frontend origin, restart API, and inspect the browser's CORS error.
- Rebuild after changing VITE_API_URL: editing a server variable alone will not change built JS.
- Run `npm test` in api; it tests input validation and ownership filter construction. A real release additionally needs integration tests on Mongo and Cognito, load tests, and dependency scans.

Cleanup: stop dev processes. `docker compose down` stops the local DB while preserving data. Only use `docker compose down -v` when you intend to permanently remove lab Mongo data.
