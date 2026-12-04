# 0012. MCP server with API keys

- Status: accepted
- Date: 2026-12-04

## Context
An AI assistant should read and update applications on the owner's behalf. The session cookie is for browsers and must not be handed to agents. The instance is private and reached through an SSH tunnel or the operator's own proxy.

## Decision
The MCP endpoint `/api/mcp` runs inside the app through `@nestjs/mcp` (Streamable HTTP, stateless). Callers authenticate with an API key checked by `ApiKeyProvider`: keys are stored as SHA-256 hashes, shown once at creation, and deleting one revokes it. A key opens only routes marked `@ApiKeyRoute()`; key management accepts a session only. Tools expose no delete operations. Files travel as base64 with the 10 MB cap, so the JSON limit is 16 MB on `/api/mcp` (Bearer requests only) and the Nginx location matches it. OAuth was rejected: it needs a public authorization server, which contradicts the tunnel-only exposure (ADR 0008).

## Consequences
A leaked key can add and change data but not delete it, and is revoked by deleting it. A new tool lives beside the feature it touches and calls its service. Revisit OAuth if the instance ever becomes public.
