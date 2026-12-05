# 0015. LLM-ready recruitment digest endpoint

- Status: accepted
- Date: 2026-12-05

## Context

Users want external automations (such as n8n, cron scripts, or local LLMs) to produce periodic recruitment digests with qualitative reasoning over notes and process history, without coupling Horizon to any AI provider, prompt template, or delivery channel.

## Decision

Expose a read-only, owner-scoped endpoint `GET /api/applications/digest` inside `ApplicationsModule` (`src/applications/digest/`) protected by `@ApiKeyRoute()`, `Cache-Control: no-store`, and a strict route-level `@Throttle` limit (10 requests/minute). Return explicit temporal metadata (`referenceDate`, `referenceWeekday`, lookback window), deterministic SQL/TypeScript metrics and lifecycle `signals`, all active applications plus recently active finished applications (capped at 500 per ADR 0010), and a chronological `recentTimeline` including future-dated `upcoming_event` entries. Exclude all binary attachments and user identity/auth fields, and omit `jobDescription` unless `includeJobDescriptions=true`.

## Consequences

External workflows can generate accurate summaries with zero vendor lock-in or LLM secrets in Horizon, while browser sessions cannot hit the machine-to-machine endpoint and attachments/PII never enter LLM context.
