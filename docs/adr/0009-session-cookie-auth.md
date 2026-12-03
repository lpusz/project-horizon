# 0009. Session cookie authentication

- Status: accepted
- Date: 2026-12-03

## Context
The SPA and the API share one origin behind the proxy, and only one kind of client exists. The usual JWT access token plus rotating refresh token needs a token store, a signing secret, refresh logic in the SPA and keeps working for minutes after sign-out.

## Decision
Browser sessions with `@nestjs/authentication`: a random token in an `HttpOnly`, `SameSite=Lax` cookie, only its SHA-256 stored in the `sessions` table (own Drizzle store). A global guard denies by default; `@Public()` opens health and login. Accounts are created by an operator with the `create-user` script, which prints a random password once and stores only its scrypt hash.

## Consequences
Sign-out and account deactivation take effect immediately; the SPA needs no refresh flow and no secret is configured. Sessions expire after 1 day idle or 7 days. `COOKIE_SECURE` must be `false` while the app is reached over plain HTTP through the SSH tunnel and `true` behind HTTPS. The proxy forwards `Host` with its port so the package's same-origin check on unsafe requests matches the browser's `Origin`. Revisit if a non-browser client or another origin appears.
