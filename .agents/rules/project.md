---
trigger: always_on
---

# Project rules

Rules specific to this fork. `AGENTS.md` (upstream NestJS) and the skills in `.agents/skills/` cover Nest itself: load the matching skill (`nestjs-feature`, `nestjs-data`, `nestjs-auth`, `nestjs-testing`, `nestjs-production`) instead of guessing.

## Stack and commands

NestJS 12, TypeScript (ESM), npm, PostgreSQL via `@nestjs/drizzle` (Drizzle v1), Zod validation, Vitest, oxlint, Docker.

| Task | Command |
| --- | --- |
| Verify everything (run before saying "done") | `npm run check` |
| Start the database | `docker compose up -d db` |
| Dev server | `npm run start:dev` |
| New migration after a schema change | `npm run db:generate -- --name=<what_changed>` |
| Apply migrations | `npm run db:migrate` |
| e2e tests (need the database) | `npm run test:e2e` |
| Regenerate the API contract | `npm run openapi` (commit `openapi.json`) |

`npm run check` = prettier, oxlint, no-disable grep, `tsc`, dependency-cruiser, knip, unit tests. Fix what it reports; do not weaken the tooling to make it pass.

## Layout

- One folder per feature: `src/<feature>/<feature>.{module,controller,service,repository,schema}.ts`, Zod request/response schemas in `<feature>.schemas.ts`, tests beside the code as `*.spec.ts`. e2e tests live in `test/`.
- `*.schema.ts` means Drizzle tables only (drizzle-kit globs `src/**/*.schema.ts`). Name anything else differently.
- Infrastructure: `src/config` (env validation), `src/database`, `src/health`, `src/rate-limit`, `src/app.setup.ts` (`configureApp`, shared by `main.ts` and e2e tests). No `SharedModule`; `src/common/` only for code that is truly cross-cutting.
- A feature uses another feature only through that module's exported service. Never import another feature's repository, and never import its tables outside a `*.schema.ts` (foreign keys). `npm run lint:deps` enforces this.
- Register new modules in `AppModule`; keep `RateLimitModule` last in `imports`.

## Security

- No new dependency without explicit human approval. Name the package and why; verify the exact name on npm first (hallucinated names get squatted).
- Authentication, when added, uses `@nestjs/authentication` as a global guard (deny by default, `@Public()` to open a route). Read the `nestjs-auth` skill first.
- Scope every read, update and delete by owner/tenant inside the query (`WHERE id = $1 AND user_id = $2`); never fetch by `id` alone and check afterwards.
- Validate every body, param and query with Zod (`@Body({ schema })`); use `z.strictObject` for request bodies so extra fields are rejected. Return mapped response types, never ORM rows.
- Parameterised queries only: no `sql.raw`, no SQL built from strings.
- Never log request bodies, authorization headers, tokens or the config object. Read env through `ConfigService`, never `process.env` outside `src/config`, `src/database/migrate.ts` and scripts.
- Never read or print `.env`; use `.env.example` for variable names. Never commit secrets.
- The Docker image runs as `node`, not root. CORS origins come from `CORS_ORIGINS`; never `*` with credentials.

## Code quality

- No `any`, `@ts-ignore`, `@ts-expect-error`, `oxlint-disable`, or empty `catch`. Fix the type or the code. `npm run check` fails on them.
- No interface with a single implementation, no `BaseCrudService`-style generics, nothing "for the future". Add an abstraction when a second use exists.
- Files around 300 lines, functions around 50, complexity 10 (lint-enforced). Split by responsibility instead.
- Comments explain why, never what. No commented-out code.
- One pattern per concern: Nest exceptions for errors, cursor paging, `Logger` with structured params. Copy the existing pattern.
- Dead code goes: knip flags unused files, exports and dependencies.

## Tests

- Cover the behaviour you change. Always include the refusal paths (400, 401, 403, 404, 409), not just the happy path.
- Endpoint tests run against the real PostgreSQL from compose, not a mock.

## Workflow

- Never hand-edit generated migrations in `drizzle/`; change the schema and generate a new one. Read the SQL before committing.
- Record architectural decisions in `docs/adr/` (copy `0000-template.md`, 10-20 lines). Do not overturn an accepted ADR without a new one.
- A new module or boundary change updates `docs/architecture.md`. Route changes regenerate `openapi.json`.
- Do not edit `.agents/skills/` or `.claude/skills/`; `npx @nestjs/skills add --agent all` owns them.
- Keep changes to upstream files (`package.json`, `AGENTS.md`, ...) minimal so merging `upstream/master` stays easy. See ADR 0001.
