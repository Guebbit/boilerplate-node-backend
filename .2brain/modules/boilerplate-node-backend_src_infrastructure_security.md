---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/security/
files: 7
updated: 2026-12-29T05:33:23.574012+00:00
---

# src/infrastructure/security/

## Purpose

This module holds the cryptographic helpers for protecting sensitive data. It covers encryption of secrets and PII at rest, keyed pseudonymisation of identifiers, subkey derivation and constant-time credential comparison. The crypto is written once here. Other modules supply their own key rings and purpose labels, so no key is reused across purposes.

## Key parts

- **Key derivation and pseudonymisation**
  - `subkey.ts` is the single HKDF entry point. It derives purpose-bound subkeys from a root secret, uses the `info` label for separation and caches the derived keys.
  - `pseudonymise.ts` computes HMAC-SHA256 digests under a per-purpose subkey derived from `NODE_PSEUDONYM_KEY`. It is used for log fields, rate-limit identities and the idempotency fingerprint, which must be comparable but not readable.
- **Encryption at rest**
  - `versioned-secret.ts` provides AES-256-GCM encryption with a key version stamped on every ciphertext. Old rows decrypt under the key they were written with, and new writes use the newest key. Callers pass in their own key ring and purpose label.
  - `pii-encryption.ts` is a thin PII-specific wrapper over `versioned-secret.ts`. It has its own key ring, `NODE_PII_ENCRYPTION_KEY`, so rotating it does not affect other keys.
  - `reencrypt.ts` re-encrypts the stored secrets of one collection onto the newest key so the old key can be retired. It does the batching, rewrapping and writing. Each owning module declares where its encrypted fields are.
- **Credential checks**
  - `constant-time.ts` is the constant-time string comparison for shared keys, credential hashes, signatures and one-time codes. These checks must not use `===`, which leaks through timing how many leading bytes matched.
- **Configuration**
  - `config.ts` declares the config slices these helpers read: the pseudonymisation root secret and the PII key ring. It uses only relative imports. `pseudonymise.ts` is on the logger's import chain, which jest's `globalSetup` loads without path-alias resolution.

## How it connects

The dependency graph links this module to `scripts/`, `src/app/`, `src/infrastructure/adapters/`, `src/infrastructure/config/`, `src/infrastructure/http/`, `src/kernel/` and `src/modules/admin-key/`. The provided evidence doesn't say which direction each link runs or which symbols are used, so the list below covers only what the file descriptions support.

- `config.ts` defines the config slices for the security keys. That ties the module to the infrastructure config layer.
- Owning modules, such as `src/modules/admin-key/`, declare where their encrypted fields live and rely on `reencrypt.ts` for rotation. The admin-key link may also involve credential comparison.
- `pseudonymise.ts` is on the logger's import chain. Rate-limit identities and the idempotency fingerprint also use it.

## Where to start

- `versioned-secret.ts` shows the core encryption and key-versioning model that `pii-encryption.ts` and `reencrypt.ts` build on.
- `subkey.ts` is short and explains how keys are kept purpose-separated, which `pseudonymise.ts` and the rest of the module depend on.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_security["src/infrastructure/security/"]
    m_scripts["scripts/<br/>22 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_admin_key["src/modules/admin-key/<br/>6 files"]
    m_src_infrastructure_security --- m_scripts
    m_src_infrastructure_security --- m_src_app
    m_src_infrastructure_security --- m_src_infrastructure_adapters
    m_src_infrastructure_security --- m_src_infrastructure_config
    m_src_infrastructure_security --- m_src_infrastructure_http
    m_src_infrastructure_security --- m_src_kernel
    m_src_infrastructure_security --- m_src_modules_admin_key
    style m_src_infrastructure_security stroke-width:3px
```

[[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_admin-key|src/modules/admin-key/]]

## Files
- `src/infrastructure/security/config.ts` — Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the PII field-encryption key ring. It uses only relative imports. `pseudonymise.ts` sits on the logger's import chain, which jest's `globalSetup` loads without path-alias resolution.
- `src/infrastructure/security/constant-time.ts` — Provides a single constant-time string comparison primitive for static-credential checks (shared keys, credential hashes, signatures, one-time codes). Its module doc says these checks must not use `===`, because `===` leaks through response timing how many leading bytes matched.
- `src/infrastructure/security/pii-encryption.ts` — Field-level encryption for personal text that a module chooses to encrypt, such as a phone number. It uses the same AES-256-GCM primitive as every other encrypted value (implemented in `versioned-secret.ts`). It uses its own key ring, `NODE_PII_ENCRYPTION_KEY`, so rotating the PII key does not affect other keys. This file is a thin PII-specific wrapper around the generic versioned-secret functions.
- `src/infrastructure/security/pseudonymise.ts` — Keyed pseudonymisation of identifiers and secrets that must be comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. It uses HMAC-SHA256 under a per-purpose subkey, HKDF-derived from one root secret (`NODE_PSEUDONYM_KEY`). A bare hash of a guessable value can be brute-forced, but a keyed digest needs the key.
- `src/infrastructure/security/reencrypt.ts` — Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Nothing else re-encrypts an old row. Each owning module declares where its encrypted fields are. This file does the batching, rewrapping and writing.
- `src/infrastructure/security/subkey.ts` — Provides the single HKDF entry point for deriving purpose-bound subkeys from a root secret. It exists so that one root secret never serves two purposes (NIST SP 800-57 §5.2). The `info` label provides the separation, and derived keys are cached.
- `src/infrastructure/security/versioned-secret.ts` — Provides AES-256-GCM encryption for secrets stored at rest, with a key version stamped on every ciphertext. This lets a key rotation decrypt old rows with the key they were written under, while new writes use the newest key. Each caller supplies its own key ring and purpose label, so the crypto is written once and no derived key is used for two purposes.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
