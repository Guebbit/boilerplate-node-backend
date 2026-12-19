---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: shared/cases/
files: 12
updated: 2026-12-19T04:54:36.765572+00:00
---

# shared/cases/

## Purpose

`shared/cases/` holds language-neutral YAML test-case tables that act as the shared contract between two independent backend implementations: the Node backend (`boilerplate-node-backend`) and the PHP/Laravel backend (`boilerplate-php-laravel-backend`), referred to as "twins". Each table pins one small behaviour, such as authorization, money, redaction or SSRF. Each repository runs every case against its own code, so both must give the same answers. The data is committed byte-for-byte in both repositories. Because it is plain data, no implementation has to prove itself against its own output.

## Key parts

- **Authorization and security policy**
  - `authorization.cases.yaml` — allow/deny cases that both CASL (Node) and the `spatie/laravel-permission` evaluator (PHP) must answer identically. Deny cases dominate. Each `allow` is a control showing that a nearby `deny` comes from the rule.
  - `permission-model-version.cases.yaml` — vectors for the client cache key: the first 4 bytes of `sha256` over the sorted rule ids joined by `\n`, read as a big-endian unsigned integer.
  - `ssrf.cases.yaml` — outbound-call guard policy: https only, port 443 unless more are allowed, and public unicast addresses only (an allowlist). All cases use literal IPs, so none needs DNS.
  - `security-headers.cases.yaml` — headers every HTTP response must carry, from `installSecurity` with helmet defaults.
- **Crypto and logging**
  - `crypto.cases.yaml` — test vectors for the crypto and secrets layer. Ciphertexts were sealed by separate `node:crypto` code with a fixed IV. Keys are test-only and public.
  - `log-redaction.cases.yaml` — what a log line or trace span may reveal. Each `redact` case is paired with a bounding `keep` case.
- **Request and input parsing**
  - `env-booleans.cases.yaml` — boolean-word parsing for env vars, query strings and form fields. Matching is trimmed and case-insensitive, and anything unrecognised is `invalid`.
  - `request-headers.cases.yaml` — `If-Match` (RFC 9110 §13.1.1) and `x-request-id` interpretation.
  - `normalize-email.cases.yaml` — email to mailbox, used only to bucket budgets, never to store or compare accounts.
  - `rate-limit-keys.cases.yaml` — input (IP, optionally a request body and a test root secret) to the expected bucket key.
- **Numbers and scheduling**
  - `money.cases.yaml` — whole minor units and ISO 4217 exponents. The default is 2, JPY/KRW/ISK are 0, KWD/BHD/IQD are 3 and CLF is 4. The exponent table itself lives in `money.ts`.
  - `outbox-backoff.cases.yaml` — retry delay after the Nth failed dispatch: a 5 s base that doubles, capped at 1 hour, with no jitter.

## How it connects

The documented dependency edges are to the repository root, `scripts/audit/` and `shared/contracts/`. The evidence available here does not say how the files are loaded or what each edge involves. What the file descriptions do establish is that the two backend repositories consume these files and run them in their own test suites. `shared/contracts/` is the neighbouring shared directory. These case tables are the data-driven counterpart to it, but the exact link isn't documented here. Some tables name code that implements them, such as `money.ts`, `installSecurity` and each backend's redaction mask. That code lives in the backends, not in this module.

## Where to start

- `authorization.cases.yaml` — the clearest example of the deny-heavy, allow-as-control pattern that the other tables follow.
- `crypto.cases.yaml` — shows the cross-implementation vector approach, with fixed IVs and test-only keys, and states that formats must match while real data never moves between twins.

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
- `shared/cases/authorization.cases.yaml` — A shared, declarative table of authorization test cases that both backends (`boilerplate-node-backend` using CASL, and `boilerplate-php-laravel-backend` using an evaluator over `spatie/laravel-permission`) must answer identically. The file is committed byte-for-byte in both repositories, and each repository runs every case against its own implementation. The file emphasizes **deny** cases, and each `allow` serves as a control proving that a neighbouring `deny` comes from the rule rather than from an evaluator that refuses everything.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the crypto and secrets layer, shared by the independent implementations ("twins"). Each side must open ciphertexts sealed by separate `node:crypto` code with a fixed IV, so no implementation proves itself against its own output. All keys and secrets are test-only and public. Formats must match across twins, but real data never moves between them.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-driven table of test cases that defines how a single word is interpreted as a boolean when it comes from an environment variable, a query string or a form field. Matching is trimmed and case-insensitive. Anything that is not a recognised boolean word is `invalid`, so a set-but-wrong env value is a boot error rather than a silent default. Blank input also counts as unset one layer above this parser.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral table of test cases that pins what a log line or trace span may reveal. The header comment says it is run by BEnode and by the PHP twin against their own loggers. Both backends must produce the same output. The redaction mask itself is code in each backend, and these rows are what pins it. Each `redact` case sits next to a `keep` case that bounds it.
- `shared/cases/money.cases.yaml` — A shared, language-neutral table of test cases that pin down how money is handled as whole minor units (cents, yen, fils, etc.). The ISO 4217 exponent table itself lives in `money.ts`. These cases define how every implementation must read that table and do the arithmetic around it. Exponent 2 is the default. JPY, KRW and ISK have 0, KWD/BHD/IQD have 3, and CLF has 4.
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — Language-neutral table of test cases for the outbox retry backoff: how many milliseconds to wait after the Nth failed dispatch. The schedule is a 5 s base delay that doubles with each failure, capped at 1 hour, with no jitter. Implementations can load these cases to check they agree on the same schedule.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case fixtures for computing a "permission-model version": the number a client uses to key its cached permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Because the cases are language-neutral data, multiple implementations ("twins") can be checked against the same expected values.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case supplies an input (IP, optionally a request body and a test root secret) and the expected bucket key. Because it is plain YAML, any implementation or test suite can consume it to check the same bucketing behaviour.
- `shared/cases/request-headers.cases.yaml` — A shared, language-neutral table of test cases for how the service interprets two request headers: `If-Match` (RFC 9110 §13.1.1) and `x-request-id`. Each case gives an input header and the expected parsed outcome, so every implementation can be checked against the same expectations.
- `shared/cases/security-headers.cases.yaml` — A declarative list of test cases describing the security headers every HTTP response must carry, regardless of route. The headers come from `installSecurity` using helmet's defaults. The same file drives a "twin" implementation, which must set the same headers with the same values.
- `shared/cases/ssrf.cases.yaml` — A declarative table of test cases for an outbound-call SSRF guard. The policy being specified is: https only, port 443 unless the operator allows more, and only ordinary public unicast addresses allowed. The address rule is an allowlist, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.

---
[[target-repo_INDEX|← target-repo index]]
