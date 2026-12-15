---
source: docker/mongo-entrypoint.sh
generated_at: 2026-12-14T09:38:52.486671+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper around the official MongoDB image's own entrypoint (`docker-entrypoint.sh`, supplied by that image). On first boot it generates the replica-set keyFile and a self-signed TLS CA and server certificate. It sets the ownership those files need, so they exist before `mongod` reads them. It runs as root, then `exec`s the image's entrypoint, which drops to the `mongodb` user (uid/gid 999) via `gosu`. A wrapper is used instead of a one-shot init service because podman-compose 1.6/libpod refuses to start anything that transitively depends on an already-exited container.

## Key elements
- **KeyFile generation**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it is created with `openssl rand -base64 756`, then set to `chmod 400` and `chown 999:999`.
- **TLS bootstrap** (only while `/keyfile-dir/mongo-server.pem` is absent):
  - Mints a 10-year self-signed RSA-4096 root CA (`mongo-ca.key` and `mongo-ca.crt`, CN `boilerplate-mongo-ca`) with `-nodes`, so no passphrase is needed.
  - Creates a server key and CSR (CN `database`), with SANs `DNS:database`, `DNS:localhost` and `IP:127.0.0.1`.
  - Signs the CSR with the CA, tracking serials in `mongo-ca.srl`.
  - Concatenates key then cert into `mongo-server.pem`, the single file `--tlsCertificateKeyFile` expects.
  - Deletes the temp files in `/tmp` and sets the PEM and CA key to `chmod 400` and `chown 999:999`.
- **CA sharing**: on every boot it runs `mkdir -p /ca-dir`, copies the CA cert to `/ca-dir/mongo-ca.crt`, and sets `chmod 444` on both copies.
- **Handoff**: `exec docker-entrypoint.sh "$@"`, which is the image's own entrypoint.

## Relationships
No graph neighbors. The script's comments describe these external consumers, none of which are tracked as dependencies:
- The production compose file's `mongod` command uses `$SERVER_PEM` for `--tlsCertificateKeyFile` and `$CA_CERT` for `--tlsCAFile`, with `--tlsAllowConnectionsWithoutCertificates`.
- Client containers `app`, `cron`, `setup` and `mongo-rs-init` verify the server against the shared `/ca-dir` copy of the CA cert (the `mongo-ca-dir` volume). They never see `/keyfile-dir`.
- `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init` and the backup dump command all verify the server against the CA cert.

## Notes
- **First-boot only**: both the keyFile and TLS blocks are skipped once their output files exist. Rotating a certificate means deleting `mongo-server.pem`.
- **Bring-your-own CA**: place a CA-issued cert in `$SERVER_PEM` (cert then key, concatenated) and the CA's public cert at `$CA_CERT` before first boot. The generation block then does not run.
- **No client certificates**: only the client verifies the server. mTLS is deliberately not used.
- **Private keys**: only the CA public cert is shared out. The keyFile and private keys stay in `/keyfile-dir`.
- **Idempotent CA copy**: re-copying on every boot covers a `/ca-dir` volume that was recreated without `/keyfile-dir`.
- The script uses `set -euo pipefail`. The `-extfile <(...)` process substitution needs bash, not plain `sh`.
