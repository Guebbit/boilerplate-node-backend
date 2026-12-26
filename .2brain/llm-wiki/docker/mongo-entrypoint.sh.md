---
source: docker/mongo-entrypoint.sh
source_sha256: e29fedef26aa0c90a621f2fb957e69499ea234ddd364e90c110d8ef55cabdc1a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:13:34.759670+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper around the official MongoDB image's own entrypoint. On first boot it creates the replica-set keyFile and the wire-TLS certificates, with the right ownership, before mongod reads them. It runs as root, then `exec`s the image's entrypoint, which drops to the `mongodb` user (uid/gid 999) through `gosu`. The header comment explains why it is a wrapper and not a separate one-shot service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, so the one-shot service broke every service two levels below it.

## Key elements
- **keyFile generation**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it writes `openssl rand -base64 756` to it, sets mode `400` and owner `999:999`.
- **TLS bootstrap**: this block runs only while `/keyfile-dir/mongo-server.pem` is absent. It does the following:
  - It mints a self-signed 4096-bit RSA root CA (`mongo-ca.key` and `mongo-ca.crt`, CN `boilerplate-mongo-ca`, 10 years, unencrypted via `-nodes`).
  - It creates a server key and CSR (CN `database`) and signs them with the CA. The SAN is `DNS:database, DNS:localhost, IP:127.0.0.1` and the validity is 10 years.
  - It concatenates the key and cert into `mongo-server.pem`, the single-file format `--tlsCertificateKeyFile` expects. It deletes the temporary files in `/tmp`.
  - It sets `chmod 400` and `chown 999:999` on the server PEM and the CA key.
- **CA distribution**: on every boot it runs `mkdir -p /ca-dir`, copies the CA cert (not the key) to `/ca-dir/mongo-ca.crt`, and sets `chmod 444` on both copies.
- **Handoff**: `exec docker-entrypoint.sh "$@"` passes the container's command through unchanged to the image's own entrypoint.

## Relationships
No graph neighbors. The comments say it interacts with the following, but none of them are in the graph:
- The compose `mongod` command, which uses `--tlsCertificateKeyFile` with the server PEM, `--tlsCAFile` with the CA cert, and `--tlsAllowConnectionsWithoutCertificates`.
- Clients that verify the server against the CA: `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init`, and the backup dump command.
- The `app`, `cron`, `setup`, and `mongo-rs-init` containers, which get only the CA cert through the shared `/ca-dir` volume (`mongo-ca-dir`).

## Notes
- The script is idempotent. The keyFile and TLS generation are skipped once their output files exist. The `/ca-dir` copy repeats on every boot, which covers a recreated `/ca-dir` volume.
- To use a real CA-issued certificate, place the cert followed by the key as `mongo-server.pem`, and the CA public cert as `mongo-ca.crt`, in `/keyfile-dir` before first boot.
- Only the server is verified. Clients present no certificate (mTLS is deliberately not used).
- The script is written for root because it needs `chown` to uid 999.
- The CA key and the server key never leave `/keyfile-dir`.
