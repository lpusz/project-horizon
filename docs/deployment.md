# Deployment (self-hosted, Docker Compose)

Runs on any Linux server with Docker Engine and the Compose plugin. Nothing is exposed to the Internet: you reach the app through an SSH tunnel. Rationale: [ADR 0008](adr/0008-private-vps-nginx-adminer.md).

| Service | Role | Published on the host |
| --- | --- | --- |
| `web` | Nginx: serves the SPA, proxies `/api/` to `app` | `127.0.0.1:8080` |
| `adminer` | Web client for the database | `127.0.0.1:8081` |
| `app` | NestJS API | nothing (internal network only) |
| `db` | PostgreSQL 17 | nothing (internal network only) |
| `migrate` | One-shot Drizzle migrations, exits when done | nothing |

## 1. Install

```bash
git clone <repository-url> project-horizon
cd project-horizon
cp .env.example .env
chmod 600 .env
```

Edit `.env` and set `POSTGRES_PASSWORD` to a random value:

```bash
openssl rand -hex 32
```

Use `-hex`, not `-base64`: the password is embedded in a connection URL, and `/`, `+` and `=` would break it. Compose refuses to start when `POSTGRES_PASSWORD` is unset.

```bash
docker compose up -d --build
docker compose ps        # db, app, web, adminer running; migrate exited with code 0
```

## 2. Verify nothing is exposed

```bash
sudo ss -tulpn | grep -E ':(8080|8081|3000|5432)\b'
```

Expected: only `127.0.0.1:8080` and `127.0.0.1:8081`. Nothing may listen on `0.0.0.0` or `[::]` for those ports, and `3000` and `5432` must not appear at all.

## 3. Firewall (defence in depth)

Deny inbound traffic by default and allow only SSH.

```bash
sudo ufw default deny incoming
sudo ufw allow <ssh-port>/tcp
sudo ufw enable
```

Docker edits iptables/nftables itself and can bypass `ufw` rules for published ports, which is why every `ports:` entry is bound to `127.0.0.1`. With plain nftables, a table that does not flush Docker's rules:

```nft
table inet host_fw
delete table inet host_fw
table inet host_fw {
  chain input {
    type filter hook input priority 0; policy drop;
    iif lo accept
    ct state established,related accept
    ct state invalid drop
    meta l4proto { icmp, ipv6-icmp } accept
    tcp dport <ssh-port> accept
  }
}
```

Apply it from a second SSH session you can lose safely, and keep a rollback timer until you have confirmed that a fresh SSH connection works.

## 4. Open the tunnel

```bash
ssh -N -L 8080:127.0.0.1:8080 -L 8081:127.0.0.1:8081 -p <ssh-port> <ssh-user>@<vps-host>
```

Optional `~/.ssh/config` entry:

```
Host horizon
  HostName <vps-host>
  User <ssh-user>
  Port <ssh-port>
  LocalForward 8080 127.0.0.1:8080
  LocalForward 8081 127.0.0.1:8081
```

Then `ssh -N horizon`. Open the app at `http://localhost:8080` (the status page shows the frontend, backend and database).

To let an AI assistant work with your applications over MCP through the same tunnel, see [`mcp.md`](mcp.md).

## 5. Adminer

Open `http://localhost:8081` and log in with: System `PostgreSQL`, Server `db`, and the user, password and database from `.env`.

## 6. Create accounts

There is no sign-up. Create an account on the server; the script prints a random password once and stores only its hash:

```bash
docker compose exec app node dist/users/create-user.js --username admin --email user@example.com
```

Running it again for an existing username sets a new password. Deactivate an account by setting `users.is_active` to `false` in Adminer; its sessions stop working on the next request.

The session cookie is sent without the `Secure` flag because the stack is reached over plain HTTP through the tunnel (`COOKIE_SECURE` defaults to `false` in `docker-compose.yml`). Set `COOKIE_SECURE=true` in `.env` if you put HTTPS in front.

## 7. Update

```bash
git pull
docker compose up -d --build
```

Migrations run automatically through the `migrate` service before `app` starts.

## 8. Backups

State lives in two named volumes: `pgdata` (the database) and `uploads` (attachments at `/data/uploads`). Back up both together, so a restored database never points at files that are missing.

```bash
docker compose exec -T db pg_dump -U horizon horizon > horizon.sql
docker run --rm -v horizon_uploads:/data -v "$PWD":/backup alpine tar czf /backup/uploads.tar.gz -C /data .
```
