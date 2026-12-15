---
source: scripts/audit/api-standards.yaml
source_sha256: d7e8324011daa153c602a982e17e2fe67c0c1380ea926f2a9a78aa7ed293dc99
context_sha256: 15ee59a4d3ff7b9e1a2c98e6ae46d973b22d855dceedc931d37fadffec4684c7
generated_at: 2026-12-14T09:55:54.816263+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
Rule registry for the API-standards audits. Each entry is one clause from an RFC or style guide, with the evidence locations an auditor should check. Two audits read it: `api-http` judges the eight HTTP web standards, and `api-style` judges one style guide (Zalando, unless the API clearly leans Google AIP). It has the same top-level shape as `compliance-rules.yaml` (`version`, `rules`), but the per-rule fields differ.

## Key elements
- `version: 1` and `rules:` are the top-level keys.
- Per-rule fields, as documented in the header comment:
  - `id`: `<standard>-<what>`, unique.
  - `standard`: one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip`, `zalando`.
  - `section`: the part of the standard the rule comes from, as a name rather than a number.
  - `rule`: what the standard says, with its BCP 14 keyword in capitals. MAY clauses are included because they cannot fail. A clause stated without a keyword is written as the standard states it and judged as a MUST.
  - `house`: `null`, or one sentence the API promises beyond `rule`, ending with a `docs/…#anchor` that promises it. It never takes a `difference`, and it is not counted in the budget.
  - `source`: a URL or list of URLs. The clause holding the MUST comes first, and the audit re-reads each one.
  - `evidence`: where to look. This means contract JSONPaths (root `openapi.yaml`), code paths and docs pages. Some entries point read-only at the `../boilerplate-vue-frontend` repo.
  - `lint`: `possible` means a mechanical finding is reported only and never turned into a Spectral rule. `no` means judgement only.
  - `difference`: `null`, an id, or a list of ids. These are rows of "Where we differ" in a docs page named in the header comment (`docs/understand/api-standards.md`). A match is reported as KNOWN-DIFFERENCE, not as a violation.
- Rules visible in the part of the file shown here, grouped by standard:
  - RFC 9110:
    - `rfc9110-get-safe`
    - `rfc9110-delete-no-body`
    - `rfc9110-created-means-created`
    - `rfc9110-conditional-requests`
  - RFC 9111:
    - `rfc9111-no-store-on-errors`
    - `rfc9111-personal-is-private`
    - `rfc9111-read-declares-cache`
    - `rfc9111-validators-and-304`
  - RFC 9457:
    - `rfc9457-every-error-is-a-problem`
    - `rfc9457-members-shape`
    - `rfc9457-errors-extension`

## Relationships
- `scripts/audit/api-http/SKILL.md` reads the RFC-based rules (the eight HTTP standards).
- `scripts/audit/api-style/SKILL.md` reads the Zalando and Google AIP rules, and decides which guide applies.
- Rules that Spectral or a test already guards are deliberately left out. Each SKILL.md names those guards itself and skips them.

## Notes
- Budget per standard: 3–6 rules for Google AIP and Zalando, 2–4 for an RFC, and up to 7 for `idempotency-key`, because no Spectral rule or test guards its clauses.
- A `lint: possible` finding is only ever reported. It is never turned into a Spectral rule.
- `house` clauses need a docs page with an anchor. Without a page there is no house clause.
- Exceptions to a `house` clause are written into its sentence rather than into `difference`.
- `evidence` entries may carry inline YAML comments, such as `# on a tier that has the account module`. These mark paths that exist only on some tiers.
