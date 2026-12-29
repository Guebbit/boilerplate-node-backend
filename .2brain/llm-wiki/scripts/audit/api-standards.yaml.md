---
source: scripts/audit/api-standards.yaml
source_sha256: 93c2e90664c9ddd1d5100ca7011152f9712be3d71d539b39d069c58ba505ad0c
context_sha256: 0b5c47a7d73d64ef109d99010dbab226fec473e3564ae95ebf37a5e80c01948d
generated_at: 2026-12-29T05:49:58.706575+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/api-standards.yaml

## Purpose
A rule registry for API-standards audits. Two audits read it: `api-http` judges the eight HTTP web standards (RFCs plus idempotency-key and ratelimit-headers). `api-style` judges one style guide, which is Zalando unless the API clearly leans Google AIP. It has the same top shape as `compliance-rules.yaml` (`version`, `rules`), but each rule carries different fields. Rules that Spectral or a test already guards are deliberately left out.

## Key elements
- `version: 1` and `rules:`, a list of rule entries.
- **Per-rule fields**:
  - `id`: `<standard>-<what>`, unique.
  - `standard`: one of rfc9110, rfc9111, rfc9457, rfc5789, rfc7396, rfc6585, ratelimit-headers, idempotency-key, google-aip, zalando.
  - `section`: the part of the standard the rule comes from, given as a name rather than a number.
  - `rule`: what the standard says, with its BCP 14 keyword in capitals. A MAY clause cannot fail. A clause stated without a keyword is judged as a MUST.
  - `house`: null, or one sentence of extra promise this API makes, ending in a `docs/…#anchor`. It takes no `difference` and does not count toward the budget.
  - `source`: one URL or a list of URLs. The audit re-reads each one, and the MUST clause comes first.
  - `evidence`: where to look, such as contract JSONPaths, code paths and docs pages. Some entries are marked read-only and point at the sibling frontend repo.
  - `lint`: `possible` means a mechanical finding is reported only, and never becomes a Spectral rule. `no` means judgement only.
  - `difference`: null, or ids of rows in "Where we differ" in `docs/understand/api-standards.md`. A match is reported as KNOWN-DIFFERENCE, not as a violation.
- **Rules visible in the first part of the file**:
  - RFC 9110: `rfc9110-get-safe`, `rfc9110-delete-no-body`, `rfc9110-created-means-created`, `rfc9110-conditional-requests`.
  - RFC 9111: `rfc9111-no-store-on-errors`, `rfc9111-personal-is-private`, `rfc9111-read-declares-cache`, `rfc9111-validators-and-304`.
  - RFC 9457: `rfc9457-every-error-is-a-problem`, `rfc9457-members-shape`, and the start of `rfc9457-errors-extension`.
- **Budget**: 3–6 rules each for Google AIP and Zalando, 2–4 per RFC, and up to 7 for idempotency-key, since no Spectral rule or test guards its clauses.

## Relationships
- `scripts/audit/api-http/SKILL.md` and `scripts/audit/api-style/SKILL.md` consume this file. The header names them as the two audits that read it. They also name the Spectral rules and tests that already guard other clauses.
- `shared/contracts/openapi.root.yaml` is the contract that `evidence` JSONPaths such as `openapi.yaml paths.*.get` refer to. The header calls this the "root openapi.yaml".
- `shared/cases/security-headers.cases.yaml` is a graph neighbor. Nothing in the visible content references it directly.
- Documentation cross-references: `docs/understand/api-standards.md` (theory and the list of differences), `docs/understand/write-methods.md`, `docs/reference/errors.md` and `docs/understand/redis-cache.md`.

## Notes
- Rule text and `source` URLs are the authority. The audit re-reads the sources, and the `rule` sentence is only a summary.
- `house` clauses need a docs page with an anchor. If no page promises the behavior, there is no `house` clause.
- Exceptions to a house promise are written into the `house` sentence itself, never as a `difference`.
- Some `evidence` entries point outside the repo (`../boilerplate-vue-frontend/...`). They are read-only context for what the frontend does with a validator.
- Some `evidence` lines carry the inline comment `# on a tier that has the account module`, so those paths exist only on some tiers.
