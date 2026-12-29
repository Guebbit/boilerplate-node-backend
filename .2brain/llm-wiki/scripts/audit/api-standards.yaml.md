---
source: scripts/audit/api-standards.yaml
source_sha256: 4d309a6bb69ff377e9e74f4d8449d29cf635cbc5c7ece5837ba316bb047d4606
context_sha256: 45649643b276a7a1f9d63ba97a5f49a1757123c45ae2f97a22e2152bea400586
generated_at: 2026-12-29T05:03:10.034624+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
A YAML registry of API-standards rules that two audits read. `scripts/audit/api-http/SKILL.md` judges the eight HTTP web standards, and `scripts/audit/api-style/SKILL.md` judges one style guide: Zalando, unless the API clearly leans Google AIP. The top shape (`version`, `rules`) matches `compliance-rules.yaml`, but the per-rule fields differ. Each rule points at a standard's clause, the places in the repo to inspect, and whether a known difference excuses it.

## Key elements
- `version: 1` and `rules:` are the two top-level keys.
- Per-rule fields:
  - `id` is `<standard>-<what>` and unique.
  - `standard` is one of `rfc9110`, `rfc9111`, `rfc9457`, `rfc5789`, `rfc7396`, `rfc6585`, `ratelimit-headers`, `idempotency-key`, `google-aip` or `zalando`.
  - `section` is the part of the standard, given as a name rather than a number.
  - `rule` is what the standard says, with its BCP 14 keyword in capitals. A MAY clause cannot fail. A clause with no keyword is written as the standard states it and judged as a MUST.
  - `house` is null, or one sentence of extra promise ending in a `docs/…#anchor`. It never takes a `difference` and is not counted in the budget.
  - `source` is a URL or list of URLs, with the clause holding the MUST first. The audit re-reads each one.
  - `evidence` lists where to look: contract JSONPaths, code paths and docs pages.
  - `lint` is `possible` or `no`. `possible` means a mechanical finding is reported only, never turned into a Spectral rule. `no` means judgement only.
  - `difference` is null, an id or a list of ids. The ids are rows of "Where we differ" in `docs/understand/api-standards.md`. A match is reported as KNOWN-DIFFERENCE, not as a violation.
- Rule groups visible in the file:
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created`, `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache`, `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape`, and `rfc9457-errors-extension`, which is cut off in the visible content.
- Budget: 3–6 rules each for Google AIP and Zalando, 2–4 per RFC, and up to 7 for `idempotency-key`.

## Relationships
- `scripts/audit/api-http/SKILL.md` and `scripts/audit/api-style/SKILL.md` are the consumers. The header names them as the two audits that read this registry.
- The `evidence` entries reference the root `openapi.yaml` through paths such as `paths.*.get` and `paths.*.post.responses`. This is the contract that `shared/contracts/openapi.root.yaml` appears to be the source of. The header only says "root openapi.yaml", so treat that link as inferred.
- `shared/contracts/spectral.yaml` is related through the lint policy. Rules that Spectral or a test already guards are left out of this file, and the audits name those guards in their own SKILL.md. A `lint: possible` finding is only reported and never becomes a Spectral rule.

## Notes
- Rules that Spectral or a test already guards are deliberately absent, so a missing rule does not mean the topic is unchecked.
- The `house` clauses describe this API's own promises. Exceptions go inside the sentence, not into `difference`.
- Some `evidence` entries point at the sibling `../boilerplate-vue-frontend/` repo and are marked read-only.
- Some `evidence` entries are marked "on a tier that has the account module", so they apply only on tiers that include that module.
- Rule text and `house` values are mostly single-quoted YAML strings. Keep that quoting when a value contains `:` or backticks.
- Theory and the list of differences live in `docs/understand/api-standards.md`.
