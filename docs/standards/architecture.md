# Architecture Standard

This document defines the architectural layers, separation of concerns, and boundaries across the codebase.

---

## 🏛️ Architectural Layers

```text
src/
├── routes/          # Route definitions & mounters (Web & API)
├── validations/     # Zod request/params/query schemas (@hono/zod-openapi)
├── controllers/     # HTTP boundary (Web & API separated)
├── services/        # Pure domain business logic (agnostic of Hono Context)
├── repositories/    # Database queries & data access
├── database/
│   └── schema/      # Drizzle ORM table definitions
├── libraries/       # Technical adapters & third-party wrappers (Mail transports, JSONL log transport, Prometheus metrics)
├── mail/            # Mailable classes (envelope, content, JSX template linkage)
├── middlewares/     # HTTP middleware pipeline
├── utils/           # Shared utilities & helpers (Mail facade, logger facade, cache)
├── queues/          # BullMQ queue wiring
├── jobs/            # Job definitions & handlers
└── workers/         # Background worker entry point
```

---

## 🔄 Layer Dependency Flows

### 1. API Flow (REST / OpenAPI)
```text
Client Request
      │
      ▼
Routes (`src/routes/api/`)
  └── Bind OpenAPI Spec & Validation Hook
      │
      ▼
Validations (`src/validations/`)
  └── Auto-validate Body/Params via Zod (Rejects invalid input with 400 automatically)
      │
      ▼
Controllers (`src/controllers/api/<domain>/`)
  └── Read validated input `c.req.valid()` -> Call Service -> Format JSON via `successResponse()`
      │
      ▼
Services (`src/services/<domain>/`)
  └── Domain logic, caching, throw `AppError` on invalid state
      │
      ▼
Repositories (`src/repositories/<domain>/`)
  └── Execute queries via Drizzle ORM / Native Client (Named Connection)
      │
      ▼
Database (SQLite / MySQL / Postgres / Mongo)
```

### 2. Web Flow (Inertia.js + Svelte 5)
```text
Client Request
      │
      ▼
Routes (`src/routes/web/`)
      │
      ▼
Controllers (`src/controllers/web/<domain>/`)
  └── c.render('<app>/<Page>', props) — Inertia page object
      │
      ▼
HTML Shell (`resources/views/inertia/AppShell.tsx`) on first visit
or JSON page object on `X-Inertia` navigation
      │
      ▼
Svelte 5 page component (`resources/js/apps/<app>/pages/`) renders the UI
```

### 3. Background Job Flow (BullMQ Worker)
```text
Service / Controller
  └── Dispatch Job via Queue (`src/queues/`)
      │
      ▼
Redis (`redis1`)
      │
      ▼
Worker Process (`src/workers/`)
      │
      ▼
Job Handler (`src/jobs/<domain>/`)
      │
      ▼
Service Layer (`src/services/`)
```

### 4. Mail Flow (Laravel-Style Mailable)
```text
Service / Controller
  └── Mail.to(email).queue(new WelcomeMail(props))
      │
      ▼
Render JSX Template (`resources/views/emails/`) -> Pure HTML String
      │
      ▼
BullMQ Job (`send-email` in Redis `redis1`)
      │
      ▼
Background Worker (`src/workers/index.ts`)
      │
      ▼
Transport Driver (`src/libraries/mail/drivers/` -> Log / SMTP / Resend)
```

---

## 📋 Layer Boundaries & Responsibilities

### 1. Routes (`src/routes/`)
- Sole responsibility is mapping URL paths, HTTP methods, route-level middlewares, and linking to Controllers.
- API routes utilize `OpenAPIHono` with `defaultHook: openApiValidationHook` from `src/utils/openapi.util.ts`.
- Every API path is registered in `ROUTES.API` (`src/configs/routes.config.ts`) with the OpenAPI `{name}` param notation, and routers reference the constants — never string literals (see [API Patterns](./api-patterns.md)).
- Sub-routers live within feature domains (e.g., `src/routes/api/<domain>/<name>.router.ts`) and are mounted inside `src/routes/api/index.ts` at `"/"` (their registry paths are absolute).
- Operational endpoints (`/system/health`, `/system/metrics`, `/system/spec`, `/system/docs`) live in `src/routes/system/` under the `ROUTES.SYSTEM.BASE_PATH` (`/system`) prefix, are mounted from `src/routes/index.ts`, and are excluded from the OpenAPI spec; the docs endpoints are gated by `API_DOCS_ENABLED` (default `false`).

### 2. Validations (`src/validations/`)
- Powered by `@hono/zod-openapi` to automatically bind runtime schema validation to Swagger/Scalar OpenAPI specifications.
- All request parameters (params, query, body) and TypeScript inferred types live here.

### 3. Controllers (`src/controllers/`)
- Act as the HTTP boundary: parse input from requests and return HTTP responses.
- **Web Controllers** render Inertia pages (`c.render("dashboard-admin/Admin/Users/Index", props)`) — see [Inertia Patterns](./inertia-patterns.md).
- **API Controllers** read validated input via `c.req.valid("json")` or `c.req.valid("param")` and return JSON via `successResponse(c, message, data)`.
- **Prohibited**:
  - Direct database queries.
  - Manual `try/catch` wrapping for standard application errors (handled by the Global Error Handler).
  - Heavy business logic calculations.

### 4. Services (`src/services/`)
- Encapsulate all business logic, orchestrate across multiple repositories, integrate with cache, and dispatch background jobs or mail.
- **Prohibited**:
  - Importing or referencing Hono `Context` (`c`).
  - Shaping HTTP JSON responses manually.
  - Returning hidden error objects; always throw typed `AppError` subclasses (`NotFoundError`, `ValidationError`, etc.).

### 5. Repositories (`src/repositories/`)
- Dedicated exclusively to database queries (SELECT, INSERT, UPDATE, DELETE).
- Use Drizzle ORM or native drivers according to the target database.
- Must specify named connections explicitly (e.g., `getDrizzleDb('sqlite1')` or `getMysqlPool('mysql1')`).

### 6. Database Schemas (`src/database/schema/`)
- Contain Drizzle ORM table definitions (distinct from request validation schemas).
- Organized by feature/domain (e.g., `src/database/schema/admin/user.schema.ts`).

### 7. Libraries & Transports (`src/libraries/`)
- Pure infrastructure adapters and third-party protocol wrappers, one folder per category: `mail/drivers/` (SMTP, Resend, Log), `logging/` (the JSONL file transport behind the logger facade), and `metrics/` (the prom-client registry, counters, and histograms).
- Each library is imported directly via its own entry (`src/libraries/<category>/index.ts`); there is no aggregate `libraries/index.ts` barrel.
- Kept completely separate from domain services. Application-facing facades (`utils/mail.util.ts`, `utils/logger.util.ts`) live in `utils/` and orchestrate the libraries; the logger facade owns level filtering, redaction, request-context enrichment, and console output, while `libraries/logging/` only persists pre-built entries to dated JSONL files.

### 8. Mailables & Email Templates (`src/mail/` & `resources/views/emails/`)
- **Mailable classes** (`src/mail/`) define email metadata (subject, sender, CC/BCC) and bind data to JSX templates.
- **Email views** (`resources/views/emails/`) contain responsive HTML components using Hono JSX server rendering with inline CSS styling.

---

[Back to Standards](./README.md)
