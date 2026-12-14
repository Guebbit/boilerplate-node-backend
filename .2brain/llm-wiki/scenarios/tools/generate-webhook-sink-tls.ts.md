---
source: scenarios/tools/generate-webhook-sink-tls.ts
source_sha256: e31be0b09f1aacfbff0c27a40099a4fa654cf5898bc7de2d877738f5bbbb8ab5
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:06:19.634458+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/tools/generate-webhook-sink-tls.ts

## Purpose
An authoring-time script (`npm run tool -- scenario:tls`) that regenerates the TLS fixtures for the demo webhook sink. It builds a throwaway test CA and a leaf certificate signed by it, then writes the three public PEM files into `scenarios/support/tls/`. The output is committed, so normal runs never need `openssl`.

## Key elements
- `TLS_DIRECTORY` – destination, `scenarios/support/tls/` (resolved relative to `__dirname`).
- `VALIDITY_DAYS` – `'3650'` (ten years), shared by the CA and the leaf.
- `LEAF_ALT_NAMES` – subjectAltName for the leaf: `IP:127.0.0.1`, `DNS:localhost`, `DNS:webhook-tester-tls`.
- `CA_CONFIG` – openssl config for the CA. It is a self-signed root with `CA:TRUE, pathlen:0`, `keyCertSign`/`cRLSign` usage, and a critical name constraint permitting only `127.0.0.0/8`, `localhost` and `webhook-tester-tls`.
- `LEAF_CONFIG` – openssl config for the leaf: `CA:FALSE`, `digitalSignature`, `serverAuth`, CN `127.0.0.1`, and the SANs above.
- `openssl(directory, argv)` – wrapper around `execFileSync('openssl', …)` with `cwd` set to the scratch directory and inherited stdio. It throws on a non-zero exit.
- `remake()` – the main routine. In a temp directory it does the following:
  1. Writes the two configs.
  2. Generates ECDSA P-256 keys for the CA and the leaf.
  3. Self-signs the CA with `req -x509`.
  4. Creates the leaf CSR and signs it with `x509 -req`.
  5. Runs `openssl verify -verify_ip 127.0.0.1` against the CA.
  6. Copies three files out: `webhook-sink-ca.pem`, `webhook-sink-cert.pem` and `webhook-sink-key.pem`.
  
  A `finally` block always deletes the scratch directory.
- The module runs `remake()` at top level and logs `[tls] Remade the webhook sink fixtures in …`.

## Relationships
No dependency-graph neighbors. The file is self-contained and imports only Node built-ins (`node:child_process`, `node:fs`, `node:os`, `node:path`). It shells out to the external `openssl` CLI.

## Notes
- The CA's private key (`ca-key.pem`) exists only in the scratch directory and is deleted on exit, so no further certificates can be minted under that CA. Name constraints also stop a trusted copy of the CA from vouching for real hosts.
- The leaf's private key (`webhook-sink-key.pem`) is committed deliberately (public by design).
- It requires the `openssl` CLI to be installed, because `node:crypto` cannot build X.509 certificates.
- The certificates are valid for ten years. A unit test is documented to fail a month before expiry, as a prompt to remake them.
- After remaking, run `npm run sync:frontend`, because the frontend's Cypress sink serves the same cert and key pair.
- The script has side effects on import: it runs immediately and has no exports or argument handling.
- It overwrites the existing fixtures in place. `TLS_DIRECTORY` is not created, so it must already exist.
