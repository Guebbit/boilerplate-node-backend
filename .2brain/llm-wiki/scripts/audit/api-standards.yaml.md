---
source: scripts/audit/api-standards.yaml
source_sha256: d7e8324011daa153c602a982e17e2fe67c0c1380ea926f2a9a78aa7ed293dc99
context_sha256: 3ca231321f13f3923e19eb3b4a9dd7cce3a61c4b6c8858d6ad6e15264c17d5ec
generated_at: 2026-12-24T23:18:56.436500+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
This is the rule registry for the API-standards audits. Two audit skills read it. `api-http` judges the eight HTTP web standards, and `api-style` judges one style guide, which is Zalando unless the API clearly leans Google AIP. Each rule ties a clause of an external standard to the places in the repo where compliance can be checked. It has the same top-level shape as `compliance-rules.yaml` (`version`, `rules`) but different per-rule fields.

## Key elements
- `version: 1` and `rules:` are the top-level keys. `rules` is a list of rule entries.
- Each rule has these fields:
  - `id`: `<standard>-<what>`, unique.
  - `standard`: one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip`, `zalando`.
  - `section`: the part of the standard the rule comes from, given as a name and not a number.
  - `rule`: what the standard says, with its BCP 14 keyword in capitals. A MAY clause cannot fail. A clause with no keyword is judged as a MUST.
  - `house`: null, or one sentence this API promises beyond `rule`. It ends with a `docs/…#anchor` that makes the promise. It never takes a `difference`, and it is not counted in the budget.
  - `source`: one URL or a list of URLs. The clause that holds the MUST comes first, and the audit re-reads each URL.
  - `evidence`: where to look. This can be contract JSONPaths in the root `openapi.yaml`, code paths, or docs pages. Some entries point at the sibling `../boilerplate-vue-frontend` repo as read-only.
  - `lint`: `possible` means a mechanical finding is reported only and never turned into a Spectral rule. `no` means judgement only.
  - `difference`: null, or one or more ids from the "Where we differ" rows in `docs/understand/api-standards.md`. A known difference is reported as KNOWN-DIFFERENCE and not as a violation.
- Rules visible in the file, grouped by standard:
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created`, `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache`, `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape`, `rfc9457-errors-extension`.

## Relationships
- `scripts/audit/api-http/SKILL.md` and `scripts/audit/api-style/SKILL.md` consume this file. The header comments say so, and each skill also names the Spectral rules and tests that already guard a clause, so those clauses are left out of the registry.
- `docs/understand/api-standards.md` holds the theory and the list of differences. The `difference` ids refer to rows in it, such as `oauth-callback-get`, `if-match-edit-version` and `metrics-text-plain`.
- `docs/understand/defences/files-and-uploads.md` and `docs/understand/defences/infrastructure.md` are graph neighbors. The visible part of the file does not reference them directly.
- `scripts/audit/rate-limit-keys/SKILL.md` is a graph neighbor. The visible rules do not reference it, but the `rfc6585` and `ratelimit-headers` standards are in the allowed `standard` values.

## Notes
- Budget per standard: 3-6 rules for Google AIP and Zalando, 2-4 for an RFC, and up to 7 for `idempotency-key`. No Spectral rule or test guards the `idempotency-key` clauses.
- A `house` clause needs a docs page with an anchor. With no page, there is no house clause.
- Write exceptions to a `house` clause into its sentence, because it takes no `difference`.
- `lint: possible` never produces a Spectral rule. It only allows a mechanical finding to be reported.
- Several YAML scalars are quoted, and some `evidence` entries carry inline `#` comments such as "on a tier that has the account module". These mark paths that exist only on some tiers.
