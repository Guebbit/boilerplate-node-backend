---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/cases/
files: 12
updated: 2026-12-14T09:38:33.905238+00:00
---

# shared/cases/

## Purpose

`shared/cases/` holds language-neutral YAML tables of test cases that pin down behavior which two independent backends must implement identically: the Node backend (`boilerplate-node-backend`) and its PHP/Laravel twin (`boilerplate-php-laravel-backend`). Each implementation loads the same data and runs every case against its own code, so neither one is only checked against its own output. The files are plain data with no runtime logic.

## Key parts

- **Security and access**
  - `authorization.cases.yaml`: allow/deny cases. Both backends (CASL on Node, an evaluator over `spatie/laravel-permission` on PHP) must answer them identically. It emphasizes `deny` cases, and each `allow` serves as a control for a neighbouring `deny`. The file is committed byte-for-byte in both repos.
  - `permission-model-version.cases.yaml`: how to compute the version a client uses to key cached permission rules. The version is the first 4 bytes of `sha256` over the sorted rule ids joined by `\n`, read as a big-endian unsigned integer.
  - `ssrf.cases.yaml`: outbound-call guard rules. They require https, port 443 unless the operator allows more, and public unicast addresses only. All cases use literal IPs, so no DNS is needed.
  - `security-headers.cases.yaml`: the headers every HTTP response must carry. They come from `installSecurity` using helmet's defaults.
  - `log-redaction.cases.yaml`: what log lines and trace spans must hide. Each `redact` case is paired with a `keep` case so over-redaction is caught.
  - `crypto.cases.yaml`: crypto and secrets test vectors. Ciphertexts are sealed by separate `node:crypto` code with a fixed IV, so each twin must open data it did not produce. All keys are test-only.

- **Request handling and limits**
  - `request-headers.cases.yaml`: parsing of `If-Match` (RFC 9110 §13.1.1) and `x-request-id`.
  - `rate-limit-keys.cases.yaml`: maps an IP, an optional body and a root secret to the expected rate-limit bucket key.
  - `normalize-email.cases.yaml`: maps an `email` to a `mailbox`. The mailbox is used only to bucket budgets such as rate limits, never to store or compare accounts.

- **Values and config parsing**
  - `env-booleans.cases.yaml`: how a word from an env var, query string or form field is read as a boolean. Matching is trimmed and case-insensitive. Anything unrecognised is `invalid`, so a wrong env value is a boot error.
  - `money.cases.yaml`: money as whole minor units, and how implementations must read the ISO 4217 exponent table that lives in `money.ts`. Exponent 2 is the default. JPY, KRW and ISK use 0, KWD, BHD and IQD use 3, and CLF uses 4.

- **Reliability**
  - `outbox-backoff.cases.yaml`: milliseconds to wait after the Nth failed dispatch. The delay starts at 5 s, doubles on each failure, is capped at 1 hour, and has no jitter.

## How it connects

The dependency graph links this module to the repository root, `scripts/audit/` and `shared/contracts/`. The listed file descriptions do not say how these relationships work, so this page does not describe them. The files describe the two backend repositories as consumers: each runs these cases through its own test suite. `money.cases.yaml` refers to the exponent table in `money.ts`, and `security-headers.cases.yaml` refers to `installSecurity`. Both are implementation code outside this directory.

## Where to start

- `authorization.cases.yaml`: it shows the module's pattern most clearly, with allow controls paired against deny cases and the same file used byte-for-byte in both backends.
- `env-booleans.cases.yaml` or `outbox-backoff.cases.yaml`: short, self-contained tables that show the typical case format.

## Connected modules
```mermaid
flowchart LR
    m_shared_cases["shared/cases/"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_shared_cases --- m_scripts_audit
    m_shared_cases --- m_shared_contracts
    style m_shared_cases stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_shared_contracts|shared/contracts/]]

## Files
- `shared/cases/authorization.cases.yaml` — A shared, language-neutral table of authorization test cases that both backends (`boilerplate-node-backend` using CASL, and `boilerplate-php-laravel-backend` using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repo runs every case against its own implementation. It deliberately emphasizes `deny` cases, because a widened scope would not fail a happy-path-only suite. Each `allow` exists as the control for a neighbouring `deny`.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the crypto and secrets layer, shared by the independent implementations ("twins"). Each side must open ciphertexts sealed by separate `node:crypto` code with a fixed IV, so no implementation proves itself against its own output. All keys and secrets are test-only and public. Formats must match across twins, but real data never moves between them.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-driven table of test cases that defines how a single word is interpreted as a boolean when it comes from an environment variable, a query string or a form field. Matching is trimmed and case-insensitive. Anything that is not a recognised boolean word is `invalid`, so a set-but-wrong env value is a boot error rather than a silent default. Blank input also counts as unset one layer above this parser.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral table of test cases that pins what a log line or trace span must hide. It is run by both BEnode and its PHP twin against their own loggers, so the two backends stay in agreement. Each `redact` case is paired with a `keep` case that bounds it, so the rules can't over-redact unnoticed. The masking itself is code in each backend, and these rows are what define it.
- `shared/cases/money.cases.yaml` — A shared, language-neutral table of test cases that pin down how money is handled as whole minor units (cents, yen, fils, etc.). The ISO 4217 exponent table itself lives in `money.ts`. These cases define how every implementation must read that table and do the arithmetic around it. Exponent 2 is the default. JPY, KRW and ISK have 0, KWD/BHD/IQD have 3, and CLF has 4.
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — Language-neutral table of test cases for the outbox retry backoff: how many milliseconds to wait after the Nth failed dispatch. The schedule is a 5 s base delay that doubles with each failure, capped at 1 hour, with no jitter. Implementations can load these cases to check they agree on the same schedule.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case fixtures for computing a "permission-model version": the number a client uses to key its cached permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Because the cases are language-neutral data, multiple implementations ("twins") can be checked against the same expected values.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-only table of test cases describing how a request is bucketed by a rate-limit budget. Each case gives an input (IP, optionally a request body and a root secret) and the expected bucket key. Because it is plain YAML, it can be consumed by any implementation or test runner that needs to agree on the same keying rules.
- `shared/cases/request-headers.cases.yaml` — A shared, language-neutral table of test cases for how the service interprets two request headers: `If-Match` (RFC 9110 §13.1.1) and `x-request-id`. Each case gives an input header and the expected parsed outcome, so every implementation can be checked against the same expectations.
- `shared/cases/security-headers.cases.yaml` — A declarative list of test cases describing the security headers every HTTP response must carry, regardless of route. The headers come from `installSecurity` using helmet's defaults. The same file drives a "twin" implementation, which must set the same headers with the same values.
- `shared/cases/ssrf.cases.yaml` — A declarative table of test cases for an outbound-call SSRF guard. The policy being specified is: https only, port 443 unless the operator allows more, and only ordinary public unicast addresses allowed. The address rule is an allowlist, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.

---
[[target-repo_INDEX|← target-repo index]]
