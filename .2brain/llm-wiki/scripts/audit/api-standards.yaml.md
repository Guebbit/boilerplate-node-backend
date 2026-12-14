---
source: scripts/audit/api-standards.yaml
source_sha256: d7e8324011daa153c602a982e17e2fe67c0c1380ea926f2a9a78aa7ed293dc99
context_sha256: d81c1b75255d1e2a5523ffb4620483222524f71759cd5ede6de67affff8bd9e4
generated_at: 2026-12-14T07:06:40.886822+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
A YAML registry of API-standards rules, read by two audits: `api-http` (judges eight HTTP web standards) and `api-style` (judges one style guide, Zalando unless the API clearly leans Google AIP). Each rule ties a clause of a standard to the places in this repo where the audit should look. The registry's header comment documents the field schema and the per-standard rule budgets.

## Key elements
- **`version: 1`** and **`rules:`**: the top-level shape, the same as `compliance-rules.yaml`. The per-rule fields differ.
- **Per-rule fields**:
  - `id`: `<standard>-<what>`, unique.
  - `standard`: one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip`, `zalando`.
  - `section`: a name for the part of the standard, not a number.
  - `rule`: the standard's requirement with its BCP 14 keyword in capitals. MAY clauses are included because they cannot fail. A clause with no keyword is written as the standard states it and judged as a MUST.
  - `house`: `null`, or one sentence this API promises beyond `rule`, ending with the `docs/…#anchor` that promises it. It never takes a `difference` and is not counted in the budget.
  - `source`: a URL or list of URLs. The clause holding the MUST comes first, and the audit re-reads each one.
  - `evidence`: contract JSONPaths (root `openapi.yaml`), code paths and docs pages to inspect. Some entries point at the sibling `../boilerplate-vue-frontend` repo as read-only.
  - `lint`: `possible` means a mechanical finding is reported only, never turned into a Spectral rule. `no` means judgement only.
  - `difference`: `null`, or one or more ids of rows in "Where we differ" in `docs/understand/api-standards.md`. A match is reported as KNOWN-DIFFERENCE, not as a violation.
- **Rules visible in the shown portion**:
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created`, `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache`, `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape`, and the start of `rfc9457-errors-extension`.

## Relationships
- `scripts/audit/api-http/SKILL.md` reads the registry to judge the HTTP web standards (RFCs).
- `scripts/audit/api-style/SKILL.md` reads it to judge one style guide, Zalando or Google AIP.
- `scripts/audit/compliance-rules.yaml` shares the top-level `version`/`rules` shape but uses different per-rule fields.
- Rules that Spectral or a test already guards are deliberately left out. The audits' own SKILL.md files name those guards and skip them.

## Notes
- The header comment points to `docs/understand/api-standards.md` for the theory and the list of differences. `difference` ids refer to rows in it, and `house` clauses cite other docs pages.
- Budget: 3–6 rules each for Google AIP and Zalando, 2–4 per RFC, and up to 7 for `idempotency-key`, because no Spectral rule or test guards its clauses.
- `house` clauses need a docs page with an anchor. If there is no page, there is no house clause.
- Exceptions to a house promise are written into the `house` sentence, not into `difference`.
- `lint: possible` only means a mechanical finding is reported. It never creates a Spectral rule.
- Some `evidence` entries are tier-dependent, for example the `src/modules/account/...` paths, which are commented "on a tier that has the account module".
