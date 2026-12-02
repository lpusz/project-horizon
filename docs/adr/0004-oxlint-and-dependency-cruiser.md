# 0004. oxlint plus dependency-cruiser instead of ESLint

- Status: accepted
- Date: 2026-12-02

## Context
Upstream uses oxlint. We want hard limits (no `any`, file/function size, complexity) and module-boundary enforcement that agents cannot talk their way around.

## Decision
Keep oxlint and tighten its rules in `.oxlintrc.json`. Enforce feature boundaries and cycles with dependency-cruiser (`.dependency-cruiser.cjs`), dead code with knip, and ban suppression comments with a grep (`lint:no-disable`). Security static analysis is Semgrep in CI. One command runs it all: `npm run check`.

## Consequences
No second linter and no ESLint plugin churn. oxlint's `ban-ts-comment` allows `@ts-expect-error` by default, hence the grep. Revisit if oxlint gains a boundaries rule.
