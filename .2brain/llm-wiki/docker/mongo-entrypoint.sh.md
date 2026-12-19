---
source: docker/mongo-entrypoint.sh
generated_at: 2026-12-19T05:58:06.964022+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper entrypoint for the MongoDB container. Before handing off to the official image's own `docker-entrypoint.sh` (part of the base image, not this repository), it makes sure the replica-set keyFile and the wire-TLS certificates exist with the right ownership (uid/gid 999, the `mongodb` user). It runs as root, which `chown` to another uid requires. The official entrypoint then drops privileges with `gosu`. It replaced an earlier one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels below it.

## Key elements
- **keyFile generation**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it writes `openssl rand -base64 756` to it, then sets mode `400` and owner `999:999`.
- **TLS bootstrap** (runs only while `/keyfile-dir/mongo-server.pem` is missing or empty):
  - Mints a self-signed root CA (RSA 4096, 3650 days, `CN=boilerplate-mongo-ca`, unencrypted key) as `mongo-ca.key` and `mongo-ca.crt`.
  - Generates a server key and CSR (`CN=database`) and signs it with the CA. Serials go to `mongo-ca.srl`.
  - SAN is `DNS:database, DNS:localhost, IP:127.0.0.1`.
  - Concatenates the key and cert into `mongo-server.pem`, the single-file format `--tlsCertificateKeyFile` expects. It deletes the temp files from `/tmp`.
  - Sets `chmod 400` and `chown 999:999` on the PEM and the CA key.
- **CA distribution**: on every boot it creates `/ca-dir` and copies the CA cert (not the key) to `/ca-dir/mongo-ca.crt`. It sets mode `444` on both copies.
- **Handoff**: `exec docker-entrypoint.sh "$@"`, the image's stock entrypoint.

## Relationships
No graph neighbors. The script's comments refer to these things outside the dependency graph:
- The compose `mongod` command uses the server PEM as `--tlsCertificateKeyFile` and the CA cert as `--tlsCAFile`. It also passes `--tlsAllowConnectionsWithoutCertificates`.
- Clients verify the server against the CA cert: `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init`, and the backup dump command.
- The `app`, `cron`, `setup` and `mongo-rs-init` containers get only the shared `/ca-dir` volume, not `/keyfile-dir`.

## Notes
- Only the client verifies the server. Client certificates are not required (no mTLS).
- To use a CA-issued certificate, place the cert-then-key PEM at `$SERVER_PEM` and the CA public cert at `$CA_CERT` before first boot. The generation block is skipped when the PEM already exists.
- The keyFile and TLS blocks each check their own output file. The keyFile is created independently of the TLS material.
- The `/ca-dir` copy is redone on every boot. This covers a `/ca-dir` volume recreated without `/keyfile-dir`.
- The CA key is unencrypted because no one is present at boot to enter a passphrase.
- The script uses `set -euo pipefail`, so any failing step aborts startup.
