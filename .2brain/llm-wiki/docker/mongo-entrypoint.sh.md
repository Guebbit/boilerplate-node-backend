---
source: docker/mongo-entrypoint.sh
source_sha256: e29fedef26aa0c90a621f2fb957e69499ea234ddd364e90c110d8ef55cabdc1a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:35.998297+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/mongo-entrypoint.sh

## Purpose
A wrapper around the official MongoDB image's own entrypoint (`docker-entrypoint.sh`, supplied by that image). On first boot it creates the replica-set keyFile and the wire-TLS certificates, with the right ownership, before `mongod` reads them. It then hands off to the image entrypoint. A wrapper script replaces an earlier one-shot sibling service. podman-compose 1.6/libpod refuses to start anything that transitively requires an already-exited container, and that broke services two levels below it. With the wrapper, only `database` needs it.

## Key elements
- **KeyFile generation**: if `/keyfile-dir/mongo-keyfile` is missing or empty, it writes `openssl rand -base64 756` to it. It then sets mode `400` and owner `999:999`.
- **TLS bootstrap** (runs only while `/keyfile-dir/mongo-server.pem` is absent):
  - Creates a self-signed 4096-bit RSA root CA (`mongo-ca.key` and `mongo-ca.crt`, CN `boilerplate-mongo-ca`, 3650 days, unencrypted key).
  - Creates a server key and CSR (CN `database`) and signs them with the CA. The serial is kept in `mongo-ca.srl`.
  - The SAN is `DNS:database, DNS:localhost, IP:127.0.0.1`.
  - Concatenates key and cert into `mongo-server.pem`, the single-file format `--tlsCertificateKeyFile` expects.
  - Deletes the temporary files in `/tmp`.
  - Sets `400` and `999:999` on the PEM and the CA key.
- **CA distribution**: on every boot it creates `/ca-dir`, copies the CA cert to `/ca-dir/mongo-ca.crt`, and sets `444` on both copies.
- **Handoff**: `exec docker-entrypoint.sh "$@"` (the image's entrypoint).

## Relationships
No graph neighbors. The script's comments refer to these things outside it:
- The `mongod` command in the production compose file reads `$SERVER_PEM` through `--tlsCertificateKeyFile` and `$CA_CERT` through `--tlsCAFile`, with `--tlsAllowConnectionsWithoutCertificates`.
- `NODE_DB_URI`'s `tlsCAFile`, the healthcheck, `mongo-rs-init`, and the backup `mongodump` command verify the server against the CA cert.
- `/ca-dir` is a volume shared with `app`, `cron`, `setup` and `mongo-rs-init`. They get only the public CA cert and never the `/keyfile-dir` volume holding the keys.

## Notes
- The script runs as root. It has to, in order to `chown` to uid/gid 999 (the image's `mongodb` user). The image's entrypoint then drops to that user through `gosu`.
- TLS is server-verified only. mongod does not demand client certificates, so there is no mTLS.
- To use a CA-issued certificate, place the cert-then-key PEM at `$SERVER_PEM` and the CA cert at `$CA_CERT` before first boot. The generation block is skipped once `$SERVER_PEM` exists.
- The keyFile and TLS blocks are first-boot-only, but the CA copy to `/ca-dir` runs on every boot. This covers a recreated `/ca-dir` volume.
- The generated CA and server certificates are valid for 10 years (3650 days).
