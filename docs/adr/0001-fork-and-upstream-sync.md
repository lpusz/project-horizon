# 0001. Stay a mergeable fork of nestjs/typescript-starter

- Status: accepted
- Date: 2026-12-02

## Context
This repository is a public fork of `nestjs/typescript-starter`, used as a template for AI-assisted projects. Upstream changes often (Nest versions, `AGENTS.md`, official agent skills) and we want to keep merging it.

## Decision
Changes are additive: new files wherever possible, a short list of touched upstream files, and no edits to `.agents/skills/` or `.claude/skills/` (managed by `npx @nestjs/skills`). Our README is `.github/README.md`; the root `README.md` stays upstream's.

Upstream files we modify: `package.json`, `package-lock.json`, `.gitignore` (appended block), `.oxlintrc.json`, `tsconfig.json` (`noUncheckedIndexedAccess`), `src/main.ts`, `src/app.module.ts`, `AGENTS.md` (NestJS Observe section removed, one pointer line added), `vitest.config.e2e.ts`, `test/app.e2e-spec.ts`.

Added in the Project Horizon setup (task 000, ADRs 0006-0008). Modified: `src/app.setup.ts` (`/api` prefix), `src/openapi.ts`, `Dockerfile` (healthcheck path), `docker-compose.yml`, `.env.example`, `knip.json`, `.dependency-cruiser.cjs`, `vitest.config.ts`, `lefthook.yml`, `.dockerignore`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `openapi.json`, `docs/architecture.md`, `.github/README.md`, `.agents/rules/project.md`. Deleted: `src/app.controller.ts`, `src/app.controller.spec.ts`, `src/app.service.ts`, `test/`, `vitest.config.e2e.ts` (so `test/app.e2e-spec.ts` and `vitest.config.e2e.ts` above no longer exist). Added: `web/`.

Sync: `git remote add upstream https://github.com/nestjs/typescript-starter.git`, then `git fetch upstream && git merge upstream/master` on a branch. Merge, do not rebase the public branch. Expect conflicts only in the files listed above.

## Consequences
Syncing stays cheap. Rules that would otherwise be edits to `AGENTS.md` live in `.agents/rules/project.md`. Re-check this list when adding changes to upstream files.
