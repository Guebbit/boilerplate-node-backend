---
source: scripts/audit/api-standards.yaml
source_sha256: 77dcb784aad078764d65aae0eb9cb94e5b8cca19c6d7a9fb7bb5b871c0b0f880
context_sha256: 15ee59a4d3ff7b9e1a2c98e6ae46d973b22d855dceedc931d37fadffec4684c7
generated_at: 2026-12-24T23:28:50.084079+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
A rule registry for API-standards audits. Two audits read it: `api-http` judges the eight HTTP web standards, and `api-style` judges one style guide. The style guide is Zalando, unless the API clearly leans Google AIP. It has the same top shape (`version`, `rules`) as a sibling compliance-rules registry but different per-rule fields. Each rule is a short summary of a clause plus pointers to the source and to the evidence to inspect.

## Key elements
- `version: 1` and `rules:` are the top-level keys.
- Per-rule fields:
  - `id` is `<standard>-<what>` and unique.
  - `standard` is one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip` or `zalando`.
  - `section` names the part of the standard the rule comes from.
  - `rule` states what the standard says, with its BCP 14 keyword in capitals. A MAY clause cannot fail. A clause with no keyword is judged as a MUST.
  - `house` is `null`, or one sentence of a promise this API makes beyond `rule`. It ends with the `docs/…#anchor` that makes the promise. It never takes a `difference` and does not count toward the budget.
  - `source` is a URL or list of URLs. The audit re-reads each one, and the clause that holds the MUST comes first.
  - `evidence` lists where to look: contract JSONPaths (root `openapi.yaml`), code paths and docs pages.
  - `lint` is `possible` or `no`. `possible` means a mechanical finding is reported only and never turned into a Spectral rule. `no` means judgement only.
  - `difference` is `null`, an id or a list of ids. They point to rows of "Where we differ" in the API-standards docs page.
- The visible rules are grouped by standard:
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created` and `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache` and `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape` and the start of `rfc9457-errors-extension`.

## Relationships
- `scripts/audit/api-http/SKILL.md` and `scripts/audit/api-style/SKILL.md` consume this registry. The header names them as the two audits that read it.
- Rules that Spectral or a test already guards are left out. The skills name those guards in their own SKILL.md and skip them.

## Notes
- Rule budget per standard: 3–6 rules for Google AIP and Zalando, 2–4 for an RFC, and up to 7 for `idempotency-key`. No Spectral rule or test guards the `idempotency-key` clauses.
- A `difference` match is reported as `KNOWN-DIFFERENCE`, not as a violation.
- `house` clauses are only allowed when a docs page promises them: "No page, no house clause."
- Some evidence entries carry inline notes, such as "on a tier that has the account module" and "(read-only: …)". Some point at read-only files in a sibling frontend repo.
