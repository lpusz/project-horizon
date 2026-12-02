# 0008. No public exposure: loopback-only ports, Nginx entry point, Adminer over an SSH tunnel

- Status: accepted
- Date: 2026-12-02

## Context
The app is a personal tool that holds private data and is meant to run on any self-hosted Linux server. Exposing it to the Internet would require TLS, hardening and an authentication story before it is useful. A database client on the developer machine is also unwanted overhead.

## Decision
No component is reachable from the public Internet. Only `web` (Nginx: SPA plus reverse proxy of `/api/` to the backend) and `adminer` publish ports, and only on `127.0.0.1`. `db`, `migrate` and `app` publish nothing and live on the internal `horizon_net` network. Users reach the stack through an SSH tunnel. The browser talks to a single origin, so CORS stays empty. Adminer provides database access without a local client.

## Consequences
Access needs an SSH tunnel, and TLS is not needed. Session cookies must not be forced `Secure` over plain `http://localhost`: when authentication is added, make that flag configurable (`COOKIE_SECURE`). The host firewall should still deny inbound traffic by default as defence in depth (see `docs/deployment.md`).
