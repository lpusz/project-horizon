# NestJS + PostgreSQL + Docker template for AI-assisted development

A fork of [nestjs/typescript-starter](https://github.com/nestjs/typescript-starter) set up for building backends with coding agents (Claude Code, Google Antigravity). It adds a database, config validation, health checks, security defaults, strict quality gates and agent rules, and removes paid services. Everything is MIT licensed and runs on your own machine or VPS.

## What you get

- NestJS 12, TypeScript (ESM), npm, Vitest, oxlint, Prettier
- PostgreSQL + Drizzle (`@nestjs/drizzle`), migrations as a separate release step
- Zod validation, fail-fast env config, helmet, CORS allow-list, rate limiting, `/health` and `/ready`, OpenAPI (`openapi.json`)
- Multi-stage Dockerfile (non-root) and `docker-compose.yml`
- One verification command, `npm run check`: format, lint, no suppression comments, typecheck, module boundaries (dependency-cruiser), dead code (knip), tests
- CI: checks, e2e on real Postgres, gitleaks, Semgrep, `npm audit`, Trivy; Dependabot

## Quick start

```bash
cp .env.example .env
docker compose up -d db
npm ci
npm run start:dev        # http://localhost:3000, docs at /docs
npm run check            # everything the CI checks, locally
npm run test:e2e         # needs the db container
```

Full stack in containers: `docker compose up --build`.

## Working with agents

| File | Read by |
| --- | --- |
| `AGENTS.md` | Upstream Nest rules. Antigravity, Codex and others read it directly |
| `.agents/rules/project.md` | This template's rules (layout, security, quality, commands). Antigravity loads it as an always-on rule |
| `CLAUDE.md` | Claude Code; imports the two files above |
| `.agents/skills/`, `.claude/skills/` | Official NestJS skills (`npx @nestjs/skills add --agent all` updates them) |
| `.claude/settings.json` | Shared Claude Code permissions (asks before installing packages, blocks reading `.env`) |

Put personal overrides in `CLAUDE.local.md` and `.claude/settings.local.json` (both git-ignored). Architecture and decisions: [`docs/architecture.md`](../docs/architecture.md), [`docs/adr/`](../docs/adr).

## Using it as a template for a new project

Create a repository from it (or copy it), rename `name` in `package.json`, delete the sample `AppController`/`AppService`, and add features under `src/<feature>/`.

## Staying in sync with upstream

```bash
git remote add upstream https://github.com/nestjs/typescript-starter.git
git fetch upstream && git merge upstream/master
```

Our changes are additive; the few upstream files we touch are listed in [ADR 0001](../docs/adr/0001-fork-and-upstream-sync.md).

## Credits and license

Based on the NestJS TypeScript starter by the Nest team. MIT, see [LICENSE](../LICENSE).
