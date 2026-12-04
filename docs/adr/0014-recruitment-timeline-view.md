# 0014. Recruitment timeline endpoint and lifecycle window rules

- Status: accepted
- Date: 2026-12-04

## Context

Users need a roadmap-style timeline ("Oś czasu") to see active applications unfolding over time, spot when a `no_response` application enters its follow-up window or goes cold, and inspect `Historia przebiegu` milestones on the same axis. Fetching history per application from the list endpoint would cause N+1 requests, and adding a third-party Gantt library would bloat the bundle and clash with the `horizon-light` theme.

## Decision

Expose a dedicated owner-scoped endpoint `GET /api/applications/timeline` inside `ApplicationsModule` (`src/applications/timeline/`), returning the user's applications (within the ADR 0010 cap of 500) alongside their `totalApplications` count and lightweight history excerpts (`id`, `occurredOn`, truncated `content`) loaded in a single batched `IN` query. Default to active statuses (`no_response`, `in_progress`, `offer`) with a strict Zod-validated `includeFinished` toggle and optional `status`/`engagement` filters. Compute all lifecycle windows in calendar dates (`YYYY-MM-DD`) on the client with fixed v1 thresholds for `no_response`: Day 0–14 waiting, Day 14–30 follow-up window, and Day > 30 stale ("Martwy temat"). Render the timeline as a lazily loaded (`@defer`) native Angular + Tailwind/DaisyUI component with a dedicated mobile card view below `768px`.

## Consequences

The timeline loads in one round-trip with strict per-user SQL isolation and zero added dependencies, and distinguishes empty onboarding from filtered/finished-only states via `totalApplications`. Thresholds (14d / 30d) are fixed in v1 and can move to `user_settings` later without changing the endpoint shape.
