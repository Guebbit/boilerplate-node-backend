---
source: scripts/audit/api-standards.yaml
source_sha256: d7e8324011daa153c602a982e17e2fe67c0c1380ea926f2a9a78aa7ed293dc99
context_sha256: 656f770fc529b1ce705063b15f7f07ccc1530aa3c86be9fa377f24a565e09f83
generated_at: 2026-12-19T04:24:41.154114+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
A rule registry for the API-standards audits. One audit judges eight HTTP web standards, and another judges one style guide: Zalando, unless the API clearly leans Google AIP. Each rule points to the clause in the standard it comes from. It also lists where in the repo to look for evidence, and any house promise the API makes beyond the standard.

## Key elements
- **Top shape**: `version: 1` and a `rules:` list. This is the same top shape as `compliance-rules.yaml`, but the per-rule fields differ.
- **Per-rule fields**:
  - `id`: `<standard>-<what>`, unique.
  - `standard`: one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip`, `zalando`.
  - `section`: the named part of the standard the rule comes from.
  - `rule`: what the standard says, with its BCP 14 keyword in capitals. A MAY clause is included but cannot fail. A clause with no keyword is written as the standard states it and judged as a MUST.
  - `house`: `null`, or one sentence of extra promise ending in a `docs/…#anchor`. It never takes a `difference`, and it is not counted in the budget.
  - `source`: a URL or list of URLs, with the MUST clause first. The audit re-reads each one.
  - `evidence`: contract JSONPaths (root `openapi.yaml`), code paths and docs pages to inspect. Some entries are read-only paths in the sibling `../boilerplate-vue-frontend`.
  - `lint`: `possible` means a mechanical finding is reported only and never turned into a Spectral rule. `no` means judgement only.
  - `difference`: `null`, or an id or list of ids naming "Where we differ" rows in a docs page. Such a finding is reported as KNOWN-DIFFERENCE, not as a violation.
- **Rules visible here** (RFC 9110, 9111 and 9457 groups):
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created`, `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache`, `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape`, `rfc9457-errors-extension`.

## Relationships
- `scripts/audit/compliance-rules.yaml` has the same top shape (`version`, `rules`) but different per-rule fields.

## Notes
- Rules that Spectral or a test already guards are deliberately left out. The audits name those guards and skip them.
- Budgets per standard: 3–6 rules for Google AIP and Zalando, 2–4 for an RFC, and up to 7 for `idempotency-key`, whose clauses no Spectral rule or test guards.
- A `house` clause with no docs page cannot exist: "No page, no house clause."
- Exceptions to a house promise go into the sentence itself, not into a `difference`.
- The file is indented with four spaces, and the `source` and `evidence` lists are written in flow style.
