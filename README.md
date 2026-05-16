# TraceLab

AI-powered local observability workspace for tracing, debugging, and understanding application behavior in real time.

TraceLab is aimed at local development workflows: run a request, then understand what happened inside the app. It should feel closer to a small Jaeger/Grafana/Datadog workspace than an API client.

## MVP Surface

- Demo instrumented backend that generates realistic request traces
- Recent trace stream with live Server-Sent Events updates
- Request lifecycle metadata: method, route, status code, duration, timestamp
- Span waterfall for middleware, controller, database, and external provider steps
- Trace-attached logs with offsets and levels
- Basic observability stats: total requests, average latency, error rate
- Mock AI summary that explains the selected trace in plain English
- Service dependency graph placeholder for local Docker/OpenTelemetry expansion
- JWT login/register gate before the observability dashboard

## Architecture

```mermaid
flowchart LR
  Browser["Next.js dashboard"] --> API["NestJS Trace API"]
  Browser --> Auth["JWT auth"]
  Auth --> API
  API --> DB[("PostgreSQL / Prisma")]
  API --> SSE["SSE live trace stream"]
  SSE --> Browser
  Demo["Demo instrumented endpoints"] --> API
```

## Workspace

```text
apps/api         NestJS API, Prisma, PostgreSQL, trace generation, SSE stream
apps/web         Next.js App Router observability dashboard
packages/shared Shared TypeScript contracts and constants
```

## Local Development

```bash
pnpm install
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm db:generate
pnpm db:migrate
pnpm dev
```

API root: `http://localhost:4000`

API health: `http://localhost:4000/api/health`

Trace API: `http://localhost:4000/api/traces`

Live trace stream: `http://localhost:4000/api/traces/stream`

Web dashboard: `http://localhost:3000`

Trace endpoints require a JWT session. Use the web login/register screen, or call:

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"dev@example.com\",\"password\":\"Passw0rd!123\",\"name\":\"Dev\"}"
```

PostgreSQL connection:

```text
postgresql://tracelab:tracelab@localhost:5432/tracelab?schema=public
```

## Demo Endpoints

Generate successful trace:

```bash
curl -X POST http://localhost:4000/api/traces/demo/success
```

Generate failing trace:

```bash
curl -X POST http://localhost:4000/api/traces/demo/error
```

The dashboard subscribes to the SSE stream and updates as traces are created.

## Auth Direction

The MVP uses first-party JWT auth. A later portfolio-grade enterprise step would be adding OIDC/Keycloak support while keeping the trace API authorization boundary intact.
