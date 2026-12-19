---
source: docker/mongo-entrypoint.sh
generated_at: 2026-12-19T04:19:57.816067+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper entrypoint for the MongoDB container. Before handing off to the official image's own entrypoint (`docker-entrypoint.sh`, supplied by the base image rather than this repository), it makes sure the replica-set keyFile and the wire-TLS certificates exist with the right ownership. It runs as root so it can `chown` files to the `mongodb` user (uid/gid 999). The image's entrypoint then drops to that user with `gosu` to run mongod. It replaced an earlier one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels below it.

## Key elements
- **keyFile bootstrap**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it writes `openssl rand -base64 756` to it, then runs `chmod 400` and `chown 999:999`.
- **TLS bootstrap**: runs only while `/keyfile-dir/mongo-server.pem` is missing or empty.
  - It mints a self-signed root CA (RSA 4096, 3650 days, `CN=boilerplate-mongo-ca`, unencrypted key via `-nodes`). The files are `mongo-ca.key`, `mongo-ca.crt` and `mongo-ca.srl`.
  - It generates a server key and CSR (`CN=database`), signs the CSR with the CA (3650 days), and removes the temporary files in `/tmp`.
  - The SAN is `DNS:database,DNS:localhost,IP:127.0.0.1`.
  - The key and cert are concatenated into `mongo-server.pem`, the single-file format `--tlsCertificateKeyFile` expects.
  - The server PEM and the CA key get `chmod 400` and `chown 999:999`.
- **CA distribution**: on every boot it creates `/ca-dir` and copies the CA cert (not the key) to `/ca-dir/mongo-ca.crt`. It then sets `chmod 444` on both the original and the copy.
- **Handoff**: `exec docker-entrypoint.sh "$@"` passes the container command through to the base image's entrypoint.

## Relationships
No graph neighbors are listed. The comments describe these external consumers, none of which are tracked as graph neighbors:
- The compose `mongod` command reads the server PEM (`--tlsCertificateKeyFile`) and the CA cert (`--tlsCAFile`). It uses `--tlsAllowConnectionsWithoutCertificates`.
- `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init` and the backup dump command all verify the server against the CA cert.
- The `app`, `cron`, `setup` and `mongo-rs-init` containers read only the shared `/ca-dir` volume. They never mount `/keyfile-dir`.

## Notes
- Only the client verifies the server. The server does not require client certificates, so this is not mTLS.
- To use a real CA-issued certificate, place the server PEM (cert then key) and the CA cert at `$SERVER_PEM` and `$CA_CERT` before first boot. The generation block is skipped when `$SERVER_PEM` already exists.
- The CA key and the CA cert are minted together. If `mongo-server.pem` is deleted, the block runs again and generates a new CA.
- The CA cert is re-copied to `/ca-dir` on every boot. This is idempotent and covers a recreated `/ca-dir` volume.
- `set -euo pipefail` is on, so any failed step aborts the container start.
