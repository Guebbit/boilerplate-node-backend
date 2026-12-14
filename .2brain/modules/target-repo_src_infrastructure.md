---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/
files: 22
updated: 2026-12-14T09:39:23.301000+00:00
---

# src/infrastructure/

## Purpose

`src/infrastructure/` holds the cross-cutting plumbing the rest of the app builds on: request-scoped internationalisation, at-rest encryption and keyed hashing for sensitive data, and shared Express controller factories. Feature modules call into it instead of re-implementing these concerns.

## Key parts

- **`i18n/`** – Translation stack, imported only through the `index.ts` barrel (never from `'i18next'` directly).
  - `boot.ts` initialises the single global i18next instance. It is shared by `app.ts`, `scripts/ops/run-job.ts` and jest's global setup. Each caller supplies its own resolved locale directories.
  - `catalog.ts` discovers dictionary files and merges the shared dictionary with per-module ones into the `resources` object.
  - `config.ts` declares the default and fallback locales, the supported languages and the overlay refresh interval, all from environment variables.
  - `context.ts` binds a `t` per language with `getFixedT` and carries it through the request via `AsyncLocalStorage`. Queues and boot-time callbacks must call `runWithLocale` explicitly.
  - `overrides.ts` layers admin-edited copy from the database over the dictionary files. A single refresh also fills the on/off state of registered languages. Nothing is awaited on the request path.
  - `served.ts` is the in-memory answer to "which languages are served now?". It is filled by the overrides refresh and holds only the deployed files until the first refresh lands.
  - `locale-tag.ts` canonicalises BCP 47 tags. It is pure `Intl` with no imports, because `config/fields.ts` reads it near jest's global-setup chain.
- **`security/`** – Secret handling.
  - `versioned-secret.ts` is the shared AES-256-GCM primitive. Each ciphertext is stamped with a key-fingerprint version, so rotation keeps old rows readable.
  - `pii-encryption.ts` wraps that primitive for GDPR-flagged PII, using its own key, `NODE_PII_ENCRYPTION_KEY`. The TOTP and webhook-secret rings use the same primitive with their own keys.
  - `reencrypt.ts` moves a collection's stored secrets onto the newest key so an old key can be retired.
  - `pseudonymise.ts` provides HMAC-SHA256 digests for log fields, rate-limit identities and idempotency fingerprints.
  - `subkey.ts` is the single HKDF entry point for purpose-bound subkeys, which it caches.
  - `constant-time.ts` is the primitive for comparing secrets, used in place of `===`.
  - `config.ts` declares the root secret and the PII key ring.
- **`surfaces/`** – Factories for shared Express controllers: list, search, item (read-one with ETag and 404), update (PUT and PATCH), delete (soft and hard) and restore. Each module supplies only what differs per entity, such as schemas, queries and i18n keys.
- **`object-guards.ts`** – Small generic type guards and object helpers. i18n dictionary merging, locale key trees, HTTP request bodies and test factories all use them.

## How it connects

- **`config/`**: the i18n and security `config.ts` files use the shared config system, and `config/fields.ts` imports `i18n/locale-tag.ts`.
- **`scripts/`**: `scripts/ops/run-job.ts` calls `i18n/boot.ts` so it can render email copy outside the HTTP process.
- **`src/app/`**: `app.ts` calls `i18n/boot.ts` at startup.
- **`src/modules/notes/` and other feature modules**: these use the `surfaces/` factories, and each module keeps its own thin controller file that calls them.
- **Test setup**: jest's global setup binds i18n to `en` through the same boot file.
- **Sibling infrastructure** (`adapters/`, `http/`, `runtime/`) and **`src/kernel/`** appear in the dependency graph. The provided file summaries don't describe specific interactions with them.

## Where to start

- `i18n/context.ts` and `i18n/index.ts` explain why `t` is request-scoped and how to use it.
- `security/versioned-secret.ts` is the core of key rotation and the base for the other security wrappers.
- For controllers, read `surfaces/create-list-controller.ts` to see the pattern the other factories follow.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure["src/infrastructure/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>35 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_src_infrastructure --- m_scenarios
    m_src_infrastructure --- m_scripts
    m_src_infrastructure --- m_scripts_contracts
    m_src_infrastructure --- m_scripts_docs
    m_src_infrastructure --- m_src
    m_src_infrastructure --- m_src_app
    m_src_infrastructure --- m_src_infrastructure_adapters
    m_src_infrastructure --- m_src_infrastructure_config
    m_src_infrastructure --- m_src_infrastructure_http
    m_src_infrastructure --- m_src_infrastructure_runtime
    m_src_infrastructure --- m_src_kernel
    m_src_infrastructure --- m_src_modules_notes
    style m_src_infrastructure stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/i18n/boot.ts` — Brings up the single global i18next instance shared by every entry point: the real app boot (`app.ts`), the ops script `scripts/ops/run-job.ts` (rendering email copy outside the HTTP process), and jest's global setup (bound to `en`). Each caller works out where its locale directories live; this file only takes the resolved list and initializes i18next.
- `src/infrastructure/i18n/catalog.ts` — Defines where translations come from: it discovers dictionary files, merges the shared dictionary with per-module contributions, and builds the `resources` object that is handed to the i18n library at boot. It handles files only. The database overlay in `./overrides` layers on top of this output, in one direction. A project that moves its dictionaries edits only this file.
- `src/infrastructure/i18n/config.ts` — Declares the locale configuration for a deployment: the default locale, the fallback locale, the set of supported languages, and how often the edited-copy overlay is refreshed. Values come from environment variables through the shared config system.
- `src/infrastructure/i18n/context.ts` — Provides request-scoped translation. `i18next`'s default export is one global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.
- `src/infrastructure/i18n/index.ts` — Request-scoped i18n barrel. Code imports `t` and related helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It contains no logic of its own and only re-exports from sibling modules.
- `src/infrastructure/i18n/locale-tag.ts` — Defines the single notion of "the same language tag" for the API. BCP 47 tags compare case-blind, and the canonical spelling (`pt-BR`, `zh-Hant-TW`) is what the API stores, returns and uses to name dictionary files. It is pure `Intl` with no imports, because `src/infrastructure/config/fields.ts` also reads it and that file sits near jest's global-setup import chain.
- `src/infrastructure/i18n/overrides.ts` — Implements the database overlay for i18n: admin-edited copy layered on top of the deployed dictionary files, plus which registered languages are switched on or off. A single refresh fills both, so the copy and the served-language list always come from the same read. Nothing is awaited on the request path, and only languages with a deployed dictionary file can be overridden.
- `src/infrastructure/i18n/served.ts` — Holds the single in-memory answer to "which languages does this deployment serve right now?", so negotiation, emails and stored snapshots all agree. A language is served if it is switched on (a deployed dictionary file or a registered row), and the fallback language always is. Switched-off languages are never selected; the fallback is used instead. State is filled by the database overlay's refresh (`./overrides`), never read from Mongo during a request. Until the first refresh lands it is empty, so only the deployed files are served.
- `src/infrastructure/object-guards.ts` — Small, generic value guards and object helpers that have no more specific home. They are narrow enough that unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same one.
- `src/infrastructure/security/config.ts` — Declares the configuration slices that the security helpers read: the root secret for HMAC pseudonymisation and the key ring for PII field encryption. It keeps these definitions in one place using the shared config helpers.
- `src/infrastructure/security/constant-time.ts` — Provides the repo's single primitive for comparing secrets in constant time. Static-credential checks (metrics scraper token, api-key hash, webhook signature, 2FA code) are meant to use it instead of `===`, which leaks how many leading bytes matched through response timing.
- `src/infrastructure/security/pii-encryption.ts` — Field-level encryption for GDPR-flagged PII stored outside an account's own secrets (e.g. an address-book entry's fullName/street/city/zip/country/phone, or a user's own phone). It wraps the shared AES-256-GCM versioned-secret primitive, but uses a separate key (`NODE_PII_ENCRYPTION_KEY`). Rotating the PII key therefore never affects the TOTP key, and the rotation procedure itself is shared with the TOTP and webhook rings.
- `src/infrastructure/security/pseudonymise.ts` — Provides keyed pseudonymisation (HMAC-SHA256) for identifiers and secrets that must be comparable but not readable: log fields, rate-limit identities and the idempotency fingerprint. A keyed digest resists brute-forcing of guessable values, which a bare hash does not. Subkeys are HKDF-derived from one root secret, one per purpose.
- `src/infrastructure/security/reencrypt.ts` — Re-encrypts the stored secrets of one collection onto the newest key of their key ring, so a key rotation can retire the old key. Owning modules describe where their encrypted fields live. This file does the batching, rewrapping and writing, and nothing else re-encrypts an old row.
- `src/infrastructure/security/subkey.ts` — Provides the single HKDF entry point for deriving purpose-bound subkeys from a root secret. It exists so that one root secret never serves two purposes (NIST SP 800-57 §5.2). The `info` label provides the separation, and derived keys are cached.
- `src/infrastructure/security/versioned-secret.ts` — Shared AES-256-GCM encryption-at-rest for secrets that need key rotation. Each ciphertext is stamped with a version label (a fingerprint of the key that wrote it), so after a rotation old rows can still be decrypted with their original key while new writes use the newest key. The same code backs several wrappers (PII, TOTP via `NODE_TOTP_ENCRYPTION_KEY`, webhook secrets via `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`), differing only in key and purpose.
- `src/infrastructure/surfaces/create-delete-controller.ts` — Provides `createDeleteController`, a factory for the shared soft/hard delete handler used by every module that exposes a `DELETE /x/:id` and `DELETE /x/:id/hard` pair. Each module keeps its own `delete-<entity>.ts` controller file that makes one call to this factory, supplying only what differs per entity.
- `src/infrastructure/surfaces/create-item-controller.ts` — Provides a shared factory for "read-one" Express controllers. It fetches an entity by path id, answers 404 with a module-specific i18n key when nothing is found or the id is malformed, and serializes the row with an ETag otherwise. It exists so the decision that "a malformed id answers as an unknown one" has a single place in the codebase.
- `src/infrastructure/surfaces/create-list-controller.ts` — Provides `createListController`, a factory that builds the Express handler for a module's "list" endpoint. It implements the shared flow once: read query-string input, validate it against a schema, run the module's query, send the result, and map failures to a 500. It is kept separate from `createSearchController` because a search reads the request body first, while a list has no body to read.
- `src/infrastructure/surfaces/create-restore-controller.ts` — Provides a factory for the `POST /x/:id/restore` endpoint shared by every module whose `DELETE /x/:id` soft-deletes. Restore is a separate verb because DELETE must be safe to repeat (RFC 9110 §9.2.2), so a retried DELETE can never bring a record back.
- `src/infrastructure/surfaces/create-search-controller.ts` — Provides the shared controller shape for list-and-search modules that expose both `GET /x` and `POST /x/search` behind a single handler. It fixes the pipeline (read input, merge module-specific fields, validate, search, respond, catch errors) so each module supplies only its schema, an optional input overlay, and its search function.
- `src/infrastructure/surfaces/create-update-controller.ts` — Builds the shared update controllers for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline (resolve id, decode, validate, update, respond). Only the front of it differs by verb. PUT fills omitted clearable fields with `null` and can null out stored map keys the body left out. PATCH validates against the patch schema and passes the body through.

---
[[target-repo_INDEX|← target-repo index]]
