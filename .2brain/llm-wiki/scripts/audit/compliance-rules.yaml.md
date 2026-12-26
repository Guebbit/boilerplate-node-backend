---
source: scripts/audit/compliance-rules.yaml
source_sha256: 0d35548a9a876e0e3e3437bbcb45f6dd11c281e56c4bff3d605f1cc652239f2f
context_sha256: 97f07746d81c7d867ea660573b85c5f3a5324476cc68a2655c8c66e606c854f9
generated_at: 2026-12-24T23:29:07.929688+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
A single shared registry of compliance rules for the backend and frontend AI audits. Each audit prompt reads it, keeps the rules whose `responsibility` covers its side, and judges only its own `evidence.<side>` hints. It lives in one place so the frontend audit reads the same copy as the backend audit.

## Key elements
- `version: 1`: schema version.
- `rules:` holds the rules both audit prompts evaluate. Each rule has these fields:
  - `id`, `title`, `category` (e.g. `consumer-protection`, `ip`, `data-security`, `ai-governance`).
  - `responsibility`: `both` or `backend`.
  - `severity`: `critical`, `high` or `medium`.
  - `rule`: the obligation, in prose.
  - `applies_when`: prose the auditing model checks against the app's actual shape at run time.
  - `evidence.backend` and `evidence.frontend`: file, route and grep hints. The list can be empty, e.g. `frontend: []`.
  - `references`: the legal citations.
  - `notes`: verdict guidance, or `null`.
- `suggested_rules:` is a staging area for candidate rules awaiting human approval. Neither prompt may read it.
- Rules visible in this excerpt:
  - `legal-pages-published` (high): privacy, cookie and terms pages plus the legal notice.
  - `signup-mandatory-consent-checkbox` (high): the account holder's own recorded acceptance of the Terms, via an unticked checkbox or a provider-button notice. The privacy notice is shown, not agreed to.
  - `dmca-agent-published` (medium): a copyright agent contact and takedown process. It is currently N/A.
  - `sensitive-data-plaintext-storage` (critical, backend only): no plaintext secrets, tokens, PANs or biometrics.
  - `ai-usage-policy-disclosure` (medium): currently NOT-APPLICABLE.
  - `biometric-consent-required` (critical): currently NOT-APPLICABLE. The file continues past this point.

## Relationships
- `scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md` are the two consumers. Each reads `rules:` and evaluates only its own `evidence.<side>` hints.
- `scripts/audit/RULES.md` is a graph neighbor. This excerpt does not show how the two files interact.
- Evidence hints point to application source files, which the audits inspect but do not modify.

## Notes
- Do not read `suggested_rules:` in an audit prompt. To promote a rule, move the entry under `rules:` and delete its `suggested_reason`.
- Evidence must cite the authored contract: a module's `src/modules/<m>/openapi.yaml` fragment or `shared/contracts/openapi.root.yaml`. It must never cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- `applies_when` is prose for the model to judge, not a boolean flag. A rule is never mandatory on its face. Several rules are currently N/A or NOT-APPLICABLE, and they are kept so they fire when the relevant feature is added.
- Some `notes` define verdict criteria. For example, `legal-pages-published` treats a shipped `<LegalPlaceholder>` with its visible warning as the designed default, not a violation.
- Scalar fields use YAML folded blocks (`>`) for long prose.
