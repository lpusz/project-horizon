# 0006. No end-to-end test suite in the MVP

- Status: accepted
- Date: 2026-12-02

## Context
The upstream template ships a Supertest-based e2e suite that needs a running database. This is a single-user MVP, and the cost of maintaining a second test layer outweighs the regressions it would catch at this size. Critical paths are covered by unit and controller tests.

## Decision
Remove `test/`, `vitest.config.e2e.ts`, `supertest`, `@types/supertest` and the `test:e2e` script. Tests live beside the code as `*.spec.ts` and cover critical paths, including the refusal paths.

## Consequences
There is no request-level regression net across the HTTP stack. Revisit when the app gains a second user or auth-heavy flows. This amends ADR 0001: the e2e files it lists as modified upstream files no longer exist.
