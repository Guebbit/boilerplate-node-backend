---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: shared/cases/
files: 12
updated: 2026-12-24T23:47:49.096456+00:00
---

# shared/cases/

## Purpose

`shared/cases/` holds language-neutral YAML tables of test cases. Two backends read them to show they behave the same: `boilerplate-node-backend` (Node, CASL) and `boilerplate-php-laravel-backend` (PHP/Laravel, over `spatie/laravel-permission`). Each backend runs every case against its own implementation. Those implementations are called "twins", and they are treated as twins only as far as these files cover. The files are data only. The code under test lives in each backend.

## Key parts

- **Authorization and permissions**
  - `authorization.cases.yaml` holds allow/deny cases that both backends must answer identically. The deny cases are the point of the file. Each `allow` is a control showing that a neighbouring `deny` came from the rule and not from an evaluator that refuses everything.
  - `permission-model-version.cases.yaml` holds the version number a client uses to key cached permission rules. It is the first 4 bytes of `sha256` over the sorted rule ids joined by `\n`, read as a big-endian unsigned integer.
- **Crypto and secrets**
  - `crypto.cases.yaml` holds test vectors for pseudonyms, subkeys and labels. It also holds ciphertexts sealed by independent `node:crypto` code with a fixed IV, so no twin checks itself against its own output. All keys in it are test-only and public.
- **Request and response handling**
  - `request-headers.cases.yaml` covers `If-Match` (RFC 9110 §13.1.1) and `x-request-id` parsing.
  - `security-headers.cases.yaml` lists the headers every response must carry. They come from `installSecurity` with helmet defaults.
  - `rate-limit-keys.cases.yaml` maps an IP, plus an optional body and test root secret, to the expected rate-limit bucket key.
  - `normalize-email.cases.yaml` maps an `email` to its `mailbox`. The mailbox is used only to bucket budgets, never to store or compare accounts.
- **Parsing and policy**
  - `env-booleans.cases.yaml` defines how a word is read as a boolean from an env var, query string or form field. Parsing is trimmed and case-insensitive. Unrecognised words map to `invalid`, so a wrong env value is a boot error and never a silent default.
  - `ssrf.cases.yaml` specifies the outbound-call guard: https only, port 443 unless the operator allows more, and only public unicast addresses. It uses literal IPs, so no DNS is needed.
  - `money.cases.yaml` gives expectations in whole minor units. It defines how the ISO 4217 exponent table must be read. That table stays in `money.ts`.
  - `outbox-backoff.cases.yaml` gives the retry delay after the Nth failed dispatch: a 5 s base that doubles per failure, capped at 1 hour, with no jitter.
- **Observability**
  - `log-redaction.cases.yaml` pins what a log line or trace span hides. Each `redact` case sits next to a `keep` case that bounds it.

## How it connects

The dependency graph links this module to the repository root, `scripts/audit/`, `shared/contracts/` and `shared/rules/`. The listed file descriptions don't say how those links work. Besides the repo root, `shared/contracts/` and `shared/rules/` are the likely places for related shared material. Check the audit scripts and the two backends' test suites to see who loads these files.

The files are committed byte-for-byte in each backend repo, so a change here has to be copied to both.

## Where to start

- `authorization.cases.yaml`: it shows the allow/deny pairing convention and the twin-parity idea behind the whole directory.
- `crypto.cases.yaml`: it shows the stricter approach, where vectors come from independent code so neither backend is judged against itself.

## Connected modules
```mermaid
flowchart LR
    m_shared_cases["shared/cases/"]
    m_scripts_audit["scripts/audit/<br/>27 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_shared_cases --- m_scripts_audit
    m_shared_cases --- m_shared_contracts
    m_shared_cases --- m_shared_rules
    style m_shared_cases stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_audit|scripts/audit/]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]] · [[boilerplate-node-backend_shared_rules|shared/rules/]]

## Files
- `shared/cases/authorization.cases.yaml` — A shared, language-neutral table of authorization test cases that both backends must answer identically. The file is committed byte-for-byte in `boilerplate-node-backend` (CASL) and `boilerplate-php-laravel-backend` (an evaluator over `spatie/laravel-permission`). Each repo runs every case against its own implementation, and the two backends are treated as twins only as far as this file covers. It holds the deny cases on purpose. Each `allow` is a control that shows a neighbouring `deny` came from the rule and not from an evaluator that refuses everything.
- `shared/cases/crypto.cases.yaml` — Language-neutral test vectors for the crypto and secrets layer. Each implementation ("twin") must reproduce the pseudonym, subkey and label values and must open ciphertexts sealed by independent `node:crypto` code (fixed IV). No twin therefore proves itself against its own output. All keys and secrets are test-only and public.
- `shared/cases/env-booleans.cases.yaml` — A shared, data-only table of test cases that defines how a single word is read as a boolean when it comes from an environment variable, a query string, or a form field. Parsing is trimmed and case-insensitive. Words that are not recognizably boolean map to `invalid`, so a set-but-wrong environment value is a boot error and never a silent default.
- `shared/cases/log-redaction.cases.yaml` — A shared, language-neutral table of test cases that pin down what a log line or trace span hides. It is run by BEnode and by the PHP twin against their own loggers, so both backends redact identically. The masking code lives in each backend. These rows are what pins its behavior. Each `redact` case sits next to a `keep` case that bounds it.
- `shared/cases/money.cases.yaml` — A shared table of test cases for money handling, expressed as whole minor units. It defines how the ISO 4217 exponent table, which the header says stays in `money.ts`, must be read. The cases are data only, so any implementation can check itself against the same expectations.
- `shared/cases/normalize-email.cases.yaml` — A shared, data-driven test-case table for an email-to-mailbox normalizer. The mailbox is the address's delivery target and is used only to bucket budgets (e.g. rate limits), never to store or compare accounts. Each case pairs an input `email` with its expected `mailbox`.
- `shared/cases/outbox-backoff.cases.yaml` — Language-neutral table of test cases for the outbox retry backoff: how many milliseconds to wait after the Nth failed dispatch. The schedule is a 5 s base delay that doubles with each failure, capped at 1 hour, with no jitter. Implementations can load these cases to check they agree on the same schedule.
- `shared/cases/permission-model-version.cases.yaml` — Shared test-case fixtures for computing a "permission-model version": the number a client uses to key its cached permission rules. The version is the first 4 bytes of `sha256(sorted rule ids joined by "\n")`, read as a big-endian unsigned integer. Because the cases are language-neutral data, multiple implementations ("twins") can be checked against the same expected values.
- `shared/cases/rate-limit-keys.cases.yaml` — A shared, data-driven table of test cases describing how a request is bucketed by a rate-limit budget. Each case supplies an input (IP, optionally a request body and a test root secret) and the expected bucket key. Because it is plain YAML, any implementation or test suite can consume it to check the same bucketing behaviour.
- `shared/cases/request-headers.cases.yaml` — A shared, language-neutral table of test cases for how the service interprets two request headers: `If-Match` (RFC 9110 §13.1.1) and `x-request-id`. Each case gives an input header and the expected parsed outcome, so every implementation can be checked against the same expectations.
- `shared/cases/security-headers.cases.yaml` — A shared, data-driven test-case list of the security headers every HTTP response must carry, regardless of route. The headers come from `installSecurity` using helmet's defaults. The file says a "twin" implementation sets the same headers with the same values, so both are checked against this one file.
- `shared/cases/ssrf.cases.yaml` — A declarative table of test cases for an outbound-call SSRF guard. The policy being specified is: https only, port 443 unless the operator allows more, and only ordinary public unicast addresses allowed. The address rule is an allowlist, so special-purpose ranges are refused without being listed individually. All cases use literal IPs, so none needs DNS.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
