# 0003. Zod through Nest's StandardSchemaValidationPipe

- Status: accepted
- Date: 2026-12-02

## Context
One schema should give runtime validation, TypeScript types and OpenAPI. Third-party glue (`nestjs-zod`) is not needed since Nest ships Standard Schema support.

## Decision
Use `zod` with `@Body({ schema })` / `@Param(name, { schema })` and a global `StandardSchemaValidationPipe` (set in `configureApp`). Request bodies use `z.strictObject`. `@nestjs/swagger` reads Zod 4.2+ schemas directly.

## Consequences
No decorator-based DTO classes and no extra dependency. Only parameters that declare a `schema` are validated, so reviewers must check that every input has one.
