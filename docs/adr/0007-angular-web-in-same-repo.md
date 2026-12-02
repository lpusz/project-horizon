# 0007. Angular frontend lives in `web/` of the same repository

- Status: accepted
- Date: 2026-12-02

## Context
The project is a single-person tool with one deployable stack. A monorepo tool (Nx, Turborepo) would force the backend template's scripts and quality gates to be rewritten and would make merging the upstream template harder (ADR 0001).

## Decision
The NestJS backend stays in the repository root exactly as in the template. The Angular SPA lives in `web/` with its own `package.json` and lockfile. Root tooling (`tsc`, oxlint, Prettier, knip, Vitest) does not look into `web/`.

## Consequences
Two `npm ci` runs and a separate CI job for the frontend. The two sides share no code; the API contract is `openapi.json`. Revisit if code sharing between the sides becomes necessary.
