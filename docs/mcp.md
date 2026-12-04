# Connecting an MCP client

Project Horizon serves a [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `/api/mcp` (Streamable HTTP, stateless). Any MCP client that supports Streamable HTTP and a custom `Authorization` header can use it to read and edit the key owner's applications. Rationale: [ADR 0012](adr/0012-mcp-server-with-api-keys.md).

The endpoint is opened only by an API key. A session cookie does not work on it, and an API key does not work anywhere else in the API.

## 1. Create an API key

Keys are managed by a signed-in user (an API key cannot create or revoke keys). The key is shown once, in the response that creates it; only its SHA-256 hash is stored. Keys start with `hrz_`, so you can register that prefix with a secret scanner.

In the web app: sign in, open **Klucze API** in the top bar, choose **Wygeneruj nowy klucz**, name the key (for example the client or machine that will use it) and copy it. The key is shown once; after you press **Gotowe** it cannot be displayed again, only its prefix stays in the list.

Alternatively, over REST against the default Compose stack (see below for reaching it):

```bash
curl -s -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"username":"<your-user>","password":"<your-password>"}' \
  http://localhost:8080/api/auth/login
curl -s -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"name":"my laptop"}' http://localhost:8080/api/api-keys
```

The reply holds `key` (copy it now) and `apiKey` (id, name, dates). `GET /api/api-keys` lists your keys without the secret. A user can hold at most 20 keys.

## 2. Reach the instance

The default Compose stack publishes the app on `127.0.0.1:8080` of the server only, so `http://localhost:8080/api/mcp` is valid on the machine that runs it, or on your computer through an SSH tunnel ([`deployment.md`](deployment.md), section 4). If you serve the instance through your own reverse proxy and domain instead:

- Allow request bodies of at least 16 MB on `/api/mcp` (the app itself accepts 16 MB there, and only with a `Bearer` header; elsewhere the limit is 512 kB). This is `client_max_body_size 16m;` in Nginx.
- Turn response buffering off for that path, so streamed responses are not held back (`proxy_buffering off;`), and allow long reads (`proxy_read_timeout 300s;`).
- Add your site's origin to `CORS_ORIGINS`. The MCP endpoint rejects browser requests whose `Origin` hostname is neither a localhost name nor the hostname of an entry in `CORS_ORIGINS` (ports are ignored). Clients that send no `Origin` header, such as CLI tools, are not affected.

## 3. Add the server to your client

Claude Code:

```bash
claude mcp add --transport http horizon http://localhost:8080/api/mcp \
  --header "Authorization: Bearer <YOUR_API_KEY>"
```

Other clients that read a JSON config:

```json
{
  "mcpServers": {
    "horizon": {
      "type": "http",
      "url": "http://localhost:8080/api/mcp",
      "headers": { "Authorization": "Bearer <YOUR_API_KEY>" }
    }
  }
}
```

Keep the key out of version control. Config files that contain it are secrets.

## Tools

All tools act on the key owner's data only.

| Tool | Effect |
| --- | --- |
| `list_applications` | List applications; optional search `q`, `sort`, `order` |
| `get_application` | One application with history entries, links and file metadata |
| `create_application` | Create an application (`company`, `position`, `appliedOn` required) |
| `update_application` | Change fields of an application |
| `add_history_entry` | Add a dated note to the timeline |
| `update_history_entry` | Change a history entry |
| `add_link` | Add an http(s) link |
| `update_link` | Change a link |
| `add_file` | Attach a base64 file (PDF, PNG, JPEG, WEBP, DOCX, ODT; up to 10 MB; type checked from content) |

There are no delete tools: an assistant can add and change data but cannot remove it. File contents are not returned, only metadata.

## Revoking a key

In the web app, open **Klucze API** and press **Unieważnij** next to the key, then confirm. Over REST, send `DELETE /api/api-keys/<id>` while signed in (the id is in the `apiKey` object and in the list). Either way, revoking takes effect immediately. Create a separate key per client so you can revoke one without touching the others.
