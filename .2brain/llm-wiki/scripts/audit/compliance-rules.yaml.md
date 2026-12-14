---
source: scripts/audit/compliance-rules.yaml
source_sha256: 55bb0ebdc6e5c8b705a77139aaf8a937f74ca89c7b89cbde739779cd96e12eed
context_sha256: 8b40e97efa4dbc5b13138b88e8b4ec91fd37e17b131ac7561c96791324aed412
generated_at: 2026-12-14T07:07:16.928828+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
Shared compliance rule registry for the AI-driven audits. Both the backend and frontend compliance skills read it, filter by each rule's `responsibility`, and evaluate only their own `evidence.<side>` hints. It is kept in one place so the frontend audit reads this same copy rather than a duplicate.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: the active rules that either audit prompt evaluates.
- `suggested_rules:`: a staging area for candidate rules pending human approval. Neither prompt may read it. To promote a rule, move the entry under `rules:` and delete its `suggested_reason`.
- Per-rule fields:
  - `id`, `title`, `category`, `severity`
  - `responsibility`: `both` or `backend`
  - `rule`: the requirement itself
  - `applies_when`: prose the auditing model judges against the app's actual shape at run time
  - `evidence.backend` / `evidence.frontend`: file and route hints for each audit (`frontend: []` means none)
  - `references`: legal citations
  - `notes`: verdict guidance
- Rules visible in this excerpt:
  - `legal-pages-published` (consumer-protection, high)
  - `signup-mandatory-consent-checkbox` (consumer-protection, high)
  - `dmca-agent-published` (ip, medium)
  - `sensitive-data-plaintext-storage` (data-security, critical, backend only)
  - `ai-usage-policy-disclosure` (ai-governance, medium)
  - `biometric-consent-required` (data-security, critical)

## Relationships
- `scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md` are the consumers. Each reads `rules:`, keeps the rules whose `responsibility` matches its side, and uses only its own `evidence.<side>` list.
- `scripts/audit/api-standards.yaml` is a graph neighbor. The visible content has no explicit interaction with it.

## Notes
- A rule is never mandatory on its face. `applies_when` is prose evaluated at run time, not a boolean flag.
- Evidence hints should cite the authored contract: a module's `src/modules/<m>/openapi.yaml` fragment or `shared/contracts/openapi.root.yaml`. They must not cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- Some evidence entries carry trailing comments such as `# on a tier that has the account module`. These mark paths that exist only on certain tiers.
- Several rules are currently not applicable, for example the AI and biometric rules (no such runtime features) and DMCA (no customer-authored content shown to others). They are kept so they fire when the feature is added.
- Rules with `notes: null` have no verdict guidance.
- In `legal-pages-published`, a `<LegalPlaceholder>` (visible warning plus Lorem Ipsum) is the designed default and does not decide the verdict. In `signup-mandatory-consent-checkbox`, the Terms are accepted but the privacy notice is only shown, and cookie or analytics consent must be asked separately.
