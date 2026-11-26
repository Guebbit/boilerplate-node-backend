---
type: task
audience: [operator]
---

# Proxy, uploads and backups on a first deploy

What differs from dev, how to put TLS in front, where uploads live, and the first backup.

## Before you start

- The stack is up and healthy: [Check it worked](./first-deploy.md#check-it-worked).
- A domain pointing at the host.

## What's different from dev

| Dev (`compose.override.yaml`)                           | Production (`compose.production.yaml`)                                                                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Source bind-mounted, `tsx` watches for changes          | Source baked into the image at build time                                                                                                |
| API port published to `${NODE_HOST:-127.0.0.1}`         | API port published to `127.0.0.1` only                                                                                                   |
| Full observability stack included                       | Only with the `monitoring` profile — see [Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts)                     |
| One app process, hot reloaded (`dev:docker`)            | The image runs `src/main.ts`: one process per container, always; scale with orchestrator replicas                                        |
| Runs as whatever user starts compose                    | Runs as the non-root `node` user inside the image, `read_only` root filesystem, all Linux capabilities dropped                           |
| Mongo is a single-member replica set with no auth       | Mongo is a single-node replica set (`rs0`), a scoped `readWrite` app user behind a root account, both Redis instances require a password |
| Images in a throwaway `media` bucket, behind the `edge` | Images in the `media` bucket (`media-data` volume); `storage` and `quarantine` are named volumes — `storage` also holds the mail spool   |

There is no in-container process fork, on purpose: scale with an orchestrator's replicas instead, so
one thing decides how many processes are live, not two layers of process management fighting a
rolling deploy. [Scaling](../understand/scaling.md)

## Steps

### 1 · Putting a reverse proxy in front {#putting-a-reverse-proxy-in-front}

The app itself never terminates TLS. The API is bound to loopback specifically so that publishing
it on a public interface — plain HTTP, carrying the auth cookies this application sets — is not the
easy path. Put any TLS proxy (nginx, Caddy, a managed load balancer) in front, terminate TLS there,
proxy to `127.0.0.1:${NODE_PORT}`, **and set `NODE_TRUST_PROXY_HOPS=1`** (below).

If your proxy runs in a rootless Podman container, note that rootless Podman cannot publish ports
below 1024 by default, and a proxy publishes 80 and 443. Lower the limit once per host:

```bash
# Let unprivileged users bind 80 and up; the file makes it survive a reboot.
echo 'net.ipv4.ip_unprivileged_port_start=80' | sudo tee /etc/sysctl.d/90-unprivileged-ports.conf
sudo sysctl --system
```

Set `NODE_TRUST_PROXY_HOPS` to the number of proxies in front (usually `1`; `.env-example` leaves
it commented). It defaults to `0`, which reads the caller's address from the socket — with a proxy in front, that is the proxy's
address for every request, so every caller shares one rate-limit bucket and every audit row names
the proxy. See [trust proxy](../understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong).

Two proxy timeouts must agree with the app's, or a slow request or an idle socket turns into a
502 or a cut upload with no problem body:

- The proxy's **read** timeout is at least `NODE_HTTP_REQUEST_TIMEOUT_MS` +
  `NODE_HTTP_HEADERS_TIMEOUT_MS`, so a slow upload ends on the app's side (`applyServerTimeouts` in
  `src/app/security.ts`).
- The proxy's **idle-to-app** timeout is below `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS`: the proxy closes
  idle connections first, so it never reuses a socket Node closed.

#### What to set on the proxy {#proxy-settings}

The idle-to-app rule above has one home; this is what it means per proxy. The table covers nginx and
managed load balancers only, and its figures are those proxies' usual defaults, from memory: check
your version. Any other proxy needs the same two settings under its own names.

| Proxy      | Its idle time on the app side                     | What to set                                                                           |
| ---------- | ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| nginx      | `keepalive_timeout` in the `upstream` block, 60 s | Lower it under the app's value, or raise `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` above 60 s |
| Managed LB | Its idle timeout (AWS ALB: 60 s)                  | Raise `NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS` above it                                      |

Also, on every proxy:

- **Never retry a `POST` at the proxy.** A retried write that the app already ran is a duplicate.
  Writes that must survive a retry carry an `Idempotency-Key` instead.
- **Body cap:** the proxy's own limit applies before the app's. nginx's `client_max_body_size`
  defaults to 1 MB, below an image upload; raise it to the largest upload the app accepts.
- **Live streams:** the SSE response sends `X-Accel-Buffering: no`, which nginx obeys and turns
  response buffering off for that stream. Other proxies need it off in their own settings.
- **Which copy wrote a log line:** every line carries `host.name` and `process.pid`. On Kubernetes
  the host name is the pod name; on one host, copies differ by pid.

**The public Zammad host** (the `helpdesk` profile, [Zammad](zammad.md)) needs three more lines from its
proxy. Zammad rate-limits and logs by client address, and it trusts a forwarded address only from the
proxy tier in front of it:

- **Overwrite `X-Forwarded-For` with `$remote_addr`.** Do not append (`$proxy_add_x_forwarded_for`): your
  proxy is the first hop, and a header the client sent would otherwise reach Zammad's session list and
  its limits as that client's address.
- **Send `X-Forwarded-Proto https`.** The proxy terminates TLS; Zammad is told the scheme only through this.
- **Refuse any request carrying an `Authorization` header with 403.** Zammad's staff screens never send one.
  A token or basic-auth header skips its two-factor sign-in, so the public host serves the browser's cookie
  flow only. (The API reaches Zammad over the compose network, not through this host.)

```nginx
server {
    listen 443 ssl;
    server_name helpdesk.example.com;
    # ... your ssl_certificate lines ...

    if ($http_authorization != "") { return 403; }

    location / {
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        # websockets: Zammad's live updates
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 86400;
        proxy_pass http://127.0.0.1:3060; # ZAMMAD_PORT
    }
}
```

`$connection_upgrade` comes from the usual `map $http_upgrade $connection_upgrade` block in `http {}`.
`docker/helpdesk-drill.sh` runs this same overwrite and the 403 rule in front of a real Zammad and checks
both ([the drill](zammad.md#the-drill)).

### 2 · Uploaded images live in the media bucket {#uploaded-images-live-in-the-media-bucket}

`imageStore` (`src/infrastructure/adapters/image-store.ts`) keeps promoted images in the `media` bucket
([Garage](./garage.md), the `bundled` profile), so a redeploy loses nothing and every replica sees the
same files. Two things are the operator's:

- **The key.** Garage reads its secret key from the environment only, so the client's `.env` carries
  `MEDIA_SECRET_KEY` with the same content as `secrets/media_secret_key` (and `secrets/media_rpc_secret` is
  any random string). [Secrets](./first-deploy.md#secrets) has the loop that creates both.
- **The route.** Your proxy sends `/images/*` to the bucket's web port, see below.

Where uploads live, and why: [Uploads and the media bucket](./deployment-hardening.md#object-storage-for-uploads).

#### Serve images from the bucket {#serve-images-from-the-bucket}

`imageUrl` is a relative `/images/<name>`, so the browser asks the API's own address. The bucket's web
endpoint is published on `127.0.0.1:3074` (`MEDIA_WEB_PORT`); the proxy sends `/images/*` there, with the
`Host` set to `media.web.garage` (the bucket is picked by it), and adds `Cross-Origin-Resource-Policy:
cross-origin` and `X-Content-Type-Options: nosniff`, which Garage does not send. Only `GET` and `HEAD`
go through. Both snippets are checked by `docker/observability/validate-configs.sh`:

- nginx: `docker/proxy/media.nginx.conf`, included inside the `server { }` that proxies to the app;
- Caddy: `docker/proxy/media.Caddyfile`, `import`ed inside the site block.

Garage sends the `Content-Type` and `Cache-Control` the app stored, so the proxy adds nothing else. The
development stack does the same with the `edge` Caddy (`docker/proxy/edge.dev.Caddyfile`).

### 3 · Backups {#backups}

Before the first real customer, in this order:

1. **A second machine** (any host that runs Docker or Podman), running `compose.backup-server.yaml`:
   an append-only restic server that refuses deletes. [Backup server](backup-server.md) has the steps.
2. **The knobs** in `clients/acme/.env`: `COMPOSE_PROFILES=bundled,backup`,
   `BACKUP_REPOSITORY=rest:https://<second machine>:8000/acme/`, `BACKUP_PRUNE=false`, and
   `BACKUP_HEARTBEAT_URL` if you run Gatus ([one endpoint per client](gatus.md#backup-freshness)). The secrets are in [Secrets](./first-deploy.md#secrets); keep a copy of
   `restic_password` off the host.
3. **Run the restore drill once**: `docker compose ... --profile restore-drill run --rm restore-drill`.
   It restores the latest snapshot into a throwaway Mongo and says how long that took.
   A backup that has never been restored is a hope.

Details and the knobs: [Backups](backups.md).

## Read next

- [Getting Started — Production](./first-deploy.md)
