# 0013. Server-side statistics and monotonic process-entry milestone

- Status: accepted
- Date: 2026-12-04

## Context

Users need both a live pipeline snapshot and conversion metrics (what share of applications ever reached `in_progress` or `offer`, even if later `rejected` or `closed`). Maintaining a full status-transition audit table would add write/join overhead we do not need yet, while computing statistics on the frontend would couple analytics to the capped UI list (ADR 0010) and duplicate aggregation logic.

## Decision

Add a nullable monotonic `reached_process_at` timestamp column to `applications`, set automatically on create/update whenever `status` becomes `in_progress` or `offer` (`COALESCE(reached_process_at, now())`) and never cleared or exposed as a manual input (REST or MCP). Existing `in_progress`/`offer` rows are backfilled via migration. Compute all statistics server-side in a single owner-scoped PostgreSQL aggregate query under `GET /api/applications/stats`, and include `reachedProcessAt` in the ZIP backup (`data.json` and `applications.csv`) so future imports can restore conversion history losslessly.

## Consequences

Conversion tracking stays zero-overhead for users and works identically across UI and MCP with atomic single-row updates. Backup archives remain complete for future full-state import. Full status-transition timelines (e.g. time spent in each stage) are not captured and will require a dedicated status-history table if needed later.
