# 0005. No paid or SaaS-only services in the template

- Status: accepted
- Date: 2026-12-02

## Context
Upstream wires NestJS Observe (hosted APM, free tier capped, not self-hostable) and Mau (paid deploy platform). A public template should run fully on a self-hosted VPS at no cost.

## Decision
Remove `@nestjs/observe` and `@nestjs/mau` and their wiring. Health endpoints and JSON-capable logging cover the baseline.

## Consequences
No telemetry out of the box. A self-hosted stack (OpenTelemetry collector with Grafana/Tempo) can be added later as a new ADR. Upstream's Observe section in `AGENTS.md` is deleted; a merge may reintroduce it and should be resolved by removing it again.
