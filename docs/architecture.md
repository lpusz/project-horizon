# Architecture

Modular monolith: one NestJS app, code split by feature (vertical slices), one PostgreSQL database.

## Modules

| Path               | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/config`       | Zod schema for environment variables; the app fails at boot when it is invalid                                                                                                                                                                                                                                                                                                                                           |
| `src/database`     | Drizzle connection (`DatabaseModule`), `migrate.ts` release step                                                                                                                                                                                                                                                                                                                                                         |
| `src/health`       | `GET /api/health` (liveness), `GET /api/ready` (database check)                                                                                                                                                                                                                                                                                                                                                          |
| `src/users`        | `users` and `user_settings` tables, password verification (hash never leaves the module), first-login provisioning, `create-user` script                                                                                                                                                                                                                                                                                 |
| `src/auth`         | Session cookie authentication: global deny-by-default guard, `sessions` table store, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`                                                                                                                                                                                                                                                                 |
| `src/storage`      | `FileStorageModule`: the default `StorageDisk` (`@nestjs/storage` `LocalDisk` rooted at `UPLOADS_DIR`), injected by features that keep files                                                                                                                                                                                                                                                                             |
| `src/applications` | The recruitment applications aggregate: `applications` table (with automatic `reached_process_at` conversion milestone) and its history entries, links, file attachments (including cross-application listing at `GET /api/applications/files` and inline preview for PDF/raster images), server-side statistics (`GET /api/applications/stats`), roadmap timeline (`GET /api/applications/timeline`), API-key-scoped LLM digest (`GET /api/applications/digest`), and session-only ZIP backup export (`history/`, `links/`, `files/`, `stats/`, `timeline/`, `digest/`, `export/` subfolders share one module; `GET /api/export`). List with search and sorting, CRUD, per-user isolation via composite owner foreign keys |
| `src/api-keys`     | `api_keys` table and key management for signed-in sessions (`GET/POST/DELETE /api/api-keys`); keys are stored as SHA-256 hashes                                                                                                                                                                                                                                                                                          |
| `src/mcp`          | `McpServerModule`: the MCP endpoint `POST /api/mcp` (`@nestjs/mcp`, Streamable HTTP, stateless). Opened only by an API key (`ApiKeyRoute()` in `src/auth/api-key.provider.ts`), never by a session; browser origins limited to localhost plus `CORS_ORIGINS`. Tools live in the feature that owns the data (`src/applications/mcp/`) and call its service, so they are owner-scoped like REST. Setup: [`mcp.md`](mcp.md) |
| `src/rate-limit`   | Global throttler guard, configured from env; counts HTTP requests only (an MCP tool call is counted through its POST)                                                                                                                                                                                                                                                                                                    |
| `src/app.setup.ts` | `configureApp`: `/api` global prefix, helmet, JSON body limits (16 MB for `/api/mcp`, 512 kB elsewhere), CORS, validation pipe, shutdown hooks; Swagger helpers                                                                                                                                                                                                                                                          |
| `web/`             | Angular SPA (standalone, signals, Tailwind + DaisyUI, Transloco i18n); its own `package.json`, excluded from root tooling (ADR 0007)                                                                                                                                                                                                                                                                                     |
| `src/<feature>/`   | Business features: module, controller, service, repository, schema, Zod schemas, tests                                                                                                                                                                                                                                                                                                                                   |

All API routes live under the `/api` prefix.

## Dependency rules (enforced by `npm run lint:deps`)

- Controller -> service -> repository -> tables. Controllers hold no business logic.
- Feature A calls feature B only via B's exported service.
- No feature imports another feature's repository; tables of another feature may be imported only in `*.schema.ts` (foreign keys).
- No import cycles; nothing in `src` imports from `test`.

## Conventions

- Test helpers that must not ship are named `*.testing.ts` (excluded from the build and from `lint:deps`); repository and controller tests run real SQL on PGlite through `createTestDatabase()`.
- Files: `<feature>.<role>.ts`; DTO-like Zod schemas in `<feature>.schemas.ts`, types via `z.infer`. Tables in `<feature>.schema.ts`.
- Relative imports end in `.js` (ESM).
- Errors: Nest exceptions. Paging: cursor, except the applications list (ADR 0010). Logging: `Logger` with structured params.
- Contract: `openapi.json`, regenerated by `npm run openapi`.

## Data flow

Request -> helmet/CORS -> authentication guard -> throttler guard -> validation pipe -> controller -> service -> repository -> PostgreSQL.

An API key authenticates `/api/mcp` only; MCP tool calls go through the same services as REST (`src/applications/mcp/` -> `ApplicationsService`).

## Runtime topology

| Service                               | Published port   | Reachable from                                 |
| ------------------------------------- | ---------------- | ---------------------------------------------- |
| `web` (Nginx, SPA + proxy of `/api/`) | `127.0.0.1:8080` | SSH tunnel only                                |
| `adminer`                             | `127.0.0.1:8081` | SSH tunnel only                                |
| `app` (NestJS, port 3000)             | none             | `web` over `horizon_net`                       |
| `db` (PostgreSQL 17)                  | none             | `app`, `migrate`, `adminer` over `horizon_net` |
| `uploads` volume                      | none             | mounted at `/data/uploads` in `app` only       |
| `migrate` (one-shot)                  | none             | runs before `app`, then exits                  |

Routes are private unless marked `@Public()` (health, ready, login). An API key is accepted only on `@ApiKeyRoute()` routes (`/api/mcp`, `/api/applications/digest`); everywhere else it counts as no credentials. The SPA guards `/`, `/status` and `/settings/api-keys` and sends guests to `/login`.

Setup and hardening: [`deployment.md`](deployment.md). Decisions and their reasons: `docs/adr/`.
