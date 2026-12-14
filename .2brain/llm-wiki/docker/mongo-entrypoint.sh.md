---
source: docker/mongo-entrypoint.sh
generated_at: 2026-12-14T06:52:06.604951+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper entrypoint for the MongoDB container. On first boot it creates the replica-set keyFile and the wire-TLS certificates, with the ownership mongod needs. It then hands off to the official image's own entrypoint (`docker-entrypoint.sh`, which ships inside the image). It exists as a single script instead of a one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels down. With the wrapper, only `database` needs it.

## Key elements
- **KeyFile generation**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it writes `openssl rand -base64 756` to it, then runs `chmod 400` and `chown 999:999`.
- **TLS bootstrap**: runs only while `/keyfile-dir/mongo-server.pem` is absent or empty.
  - It mints a self-signed 10-year RSA-4096 CA (`mongo-ca.key`, `mongo-ca.crt`, `mongo-ca.srl`, subject `CN=boilerplate-mongo-ca`).
  - It creates a server key and CSR (`CN=database`) in `/tmp`, signed by that CA. The SAN is `DNS:database, DNS:localhost, IP:127.0.0.1`.
  - It concatenates the key and cert into `mongo-server.pem`, which is the single-file format `--tlsCertificateKeyFile` expects. It deletes the temporary files, then runs `chmod 400` and `chown 999:999` on the PEM and the CA key.
- **CA distribution**: on every boot, it creates `/ca-dir` and copies the CA cert (not the key) to `/ca-dir/mongo-ca.crt`. It sets `chmod 444` on both copies.
- **Handoff**: `exec docker-entrypoint.sh "$@"`, the image's own entrypoint.

## Relationships
The dependency graph shows no neighbors. The script's comments refer to these things outside it:
- The compose file's `mongod` command reads the server PEM (`--tlsCertificateKeyFile`) and the CA cert (`--tlsCAFile`). It uses `--tlsAllowConnectionsWithoutCertificates`.
- `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init`, and the backup `mongodump` command verify the server against the CA cert.
- The `app`, `cron`, `setup` and `mongo-rs-init` containers get the CA cert through the shared `/ca-dir` volume (`mongo-ca-dir`). They never mount `/keyfile-dir`.

## Notes
- It runs as root so it can `chown` to uid/gid 999 (the image's `mongodb` user). The image's entrypoint later drops to that user via `gosu`.
- Only the server is verified. mTLS is deliberately not used.
- Generated keys are unencrypted (`-nodes`), because no one is present at boot to enter a passphrase.
- To use a CA-issued certificate, place the cert-then-key PEM at `mongo-server.pem` and the CA public cert at `mongo-ca.crt` before first boot. The TLS block is skipped once the PEM exists.
- The `/ca-dir` copy is refreshed on every boot, so it recovers if that volume is recreated on its own.
- `set -euo pipefail` is on. The script also uses bash process substitution (`<(echo ...)`), so it needs bash.
