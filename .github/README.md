# Project Horizon

A lightweight, self-hosted personal CRM for tracking job applications. NestJS API, PostgreSQL and an Angular single-page app, run with Docker Compose on your own server and reached through an SSH tunnel, so nothing is exposed to the Internet. Built on a fork of [nestjs/typescript-starter](https://github.com/nestjs/typescript-starter) set up for coding agents (Claude Code, Google Antigravity). MIT licensed.

Setup and hardening: [`docs/deployment.md`](../docs/deployment.md). Architecture: [`docs/architecture.md`](../docs/architecture.md). Decisions: [`docs/adr/`](../docs/adr).

## What you get

- NestJS 12, TypeScript (ESM), npm, Vitest, oxlint, Prettier
- PostgreSQL + Drizzle (`@nestjs/drizzle`), migrations as a separate release step
- Zod validation, fail-fast env config, helmet, CORS allow-list, rate limiting, `/api/health` and `/api/ready`, OpenAPI (`openapi.json`)
- Angular SPA in `web/` (Tailwind CSS + DaisyUI, Polish UI through Transloco) served by Nginx
- Multi-stage Dockerfiles (non-root) and a loopback-only `docker-compose.yml` with Adminer for database access
- One verification command, `npm run check`: format, lint, no suppression comments, typecheck, module boundaries (dependency-cruiser), dead code (knip), tests
- CI: backend checks, frontend build and tests, gitleaks, Semgrep, `npm audit`, Trivy; Dependabot

## Quick start

```bash
cp .env.example .env       # set POSTGRES_PASSWORD (openssl rand -hex 32)
docker compose up -d --build
```

The app is then served on `127.0.0.1:8080` and Adminer on `127.0.0.1:8081` of the host; see [`docs/deployment.md`](../docs/deployment.md) for the SSH tunnel and the security checklist.

Development checks:

```bash
npm ci && npm run check                                  # backend: everything CI checks
cd web && npm ci && npm run build && npm test -- --watch=false   # frontend
```

## Working with agents

| File | Read by |
| --- | --- |
| `AGENTS.md` | Upstream Nest rules. Antigravity, Codex and others read it directly |
| `.agents/rules/project.md` | This template's rules (layout, security, quality, commands). Antigravity loads it as an always-on rule |
| `CLAUDE.md` | Claude Code; imports the two files above |
| `.agents/skills/`, `.claude/skills/` | Official NestJS skills (`npx @nestjs/skills add --agent all` updates them) |
| `.claude/settings.json` | Shared Claude Code permissions (asks before installing packages, blocks reading `.env`) |

Put personal overrides in `CLAUDE.local.md` and `.claude/settings.local.json` (both git-ignored). Architecture and decisions: [`docs/architecture.md`](../docs/architecture.md), [`docs/adr/`](../docs/adr).

## Adding features

Add backend features under `src/<feature>/` and frontend views under `web/src/app/features/<feature>/`. Rules for agents and contributors are in `.agents/rules/project.md`.

## Staying in sync with upstream

```bash
git remote add upstream https://github.com/nestjs/typescript-starter.git
git fetch upstream && git merge upstream/master
```

Our changes are additive; the few upstream files we touch are listed in [ADR 0001](../docs/adr/0001-fork-and-upstream-sync.md).

## Credits and license

Based on the NestJS TypeScript starter by the Nest team. MIT, see [LICENSE](../LICENSE).
