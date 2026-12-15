---
source: scenarios/tools/generate-webhook-sink-tls.ts
source_sha256: e31be0b09f1aacfbff0c27a40099a4fa654cf5898bc7de2d877738f5bbbb8ab5
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:55:00.829874+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/tools/generate-webhook-sink-tls.ts

## Purpose
An authoring-time script (run via `npm run tool -- scenario:tls`) that regenerates the TLS fixtures for the demo webhook sink. It builds a throwaway test CA and a leaf certificate with the `openssl` CLI and writes the three public PEM files into `scenarios/support/tls/`. The output is committed, so normal runs never need `openssl`.

## Key elements
- `TLS_DIRECTORY`: destination, `scenarios/support/tls/` (resolved from `__dirname`).
- `VALIDITY_DAYS`: `'3650'` (ten years), used for both the CA and the leaf.
- `LEAF_ALT_NAMES`: the leaf's subjectAltName, `IP:127.0.0.1, DNS:localhost, DNS:webhook-tester-tls`.
- `CA_CONFIG`: openssl config for the CA. It is a critical `CA:TRUE, pathlen:0` root with `keyCertSign`/`cRLSign`. Its name constraints permit only `127.0.0.0/255.0.0.0`, `localhost` and `webhook-tester-tls`.
- `LEAF_CONFIG`: openssl config for the leaf. It sets `CN=127.0.0.1`, `CA:FALSE`, `digitalSignature`, `serverAuth` and the SAN list, and defines the `v3_leaf` extensions section.
- `openssl(directory, argv)`: wraps `execFileSync('openssl', …)` with `cwd` set to the scratch directory and `stdio: 'inherit'`. It throws on a non-zero exit.
- `remake()`: the main flow.
  1. Create a temp scratch directory and write `ca.cnf` and `leaf.cnf`.
  2. Generate an ECDSA P-256 CA key and a self-signed CA certificate.
  3. Generate a P-256 leaf key and CSR.
  4. Sign the leaf with the CA.
  5. Run `openssl verify` with `-verify_ip 127.0.0.1`.
  6. Copy the outputs to `webhook-sink-ca.pem`, `webhook-sink-cert.pem` and `webhook-sink-key.pem`.
  7. Delete the scratch directory in a `finally` block.
- The module body calls `remake()` at load time and logs the destination.

## Relationships
No dependency-graph neighbors. It uses only Node built-ins and the external `openssl` binary.

## Notes
- The CA private key is generated in the scratch directory and deleted afterwards, so no one can mint more certificates under this CA. Name constraints also stop a trusted copy of the CA from vouching for real hosts.
- The leaf private key (`webhook-sink-key.pem`) is committed on purpose. It is public and only meant for the demo sink.
- Remake the fixtures when the ten-year validity runs out, then run `npm run sync:frontend` so the frontend gets the new pair.
- Requires `openssl` on `PATH`. Node's `node:crypto` can't build X.509 certificates.
- The script runs on import, since it has no main guard or CLI arguments.
- `TLS_DIRECTORY` must already exist, because the script only copies files into it.
