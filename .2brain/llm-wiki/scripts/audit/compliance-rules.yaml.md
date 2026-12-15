---
source: scripts/audit/compliance-rules.yaml
source_sha256: 0d35548a9a876e0e3e3437bbcb45f6dd11c281e56c4bff3d605f1cc652239f2f
context_sha256: 0b348b7f1ffb24c643ac7c1620631ae4ae73961b176ba14dce7bf1d1d1074f7e
generated_at: 2026-12-14T09:56:35.681175+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
Shared compliance rule registry used by the backend and frontend compliance audits. Each audit prompt reads `rules:`, filters by `responsibility`, and evaluates only its own `evidence.<side>` hints. The file lives in one place, and the frontend audit reads this copy. It also holds a `suggested_rules:` staging area for candidate rules awaiting human approval.

## Key elements
- `version: 1`: schema version.
- `rules:`: the active rules that either audit prompt evaluates. Each entry has these fields:
  - `id`, `title`, `category` (e.g. `consumer-protection`, `ip`, `data-security`, `ai-governance`), `severity` (`critical`, `high` or `medium`)
  - `responsibility` (`backend` or `both`)
  - `rule`: the obligation, in prose.
  - `applies_when`: prose the auditing model judges against the app's actual shape at run time.
  - `evidence.backend` / `evidence.frontend`: file, route or grep hints. The frontend list may be empty.
  - `references`: legal citations (GDPR, ePrivacy, DMCA, EU AI Act, PCI-DSS and others).
  - `notes`: verdict guidance, or `null`.
- Rules visible in this excerpt:
  - `legal-pages-published`: privacy, cookie and terms pages plus the operator's legal notice. It is always applicable.
  - `signup-mandatory-consent-checkbox`: each account records the holder's own acceptance of the Terms, through an unticked checkbox or a notice beside a provider button. The privacy notice is shown, not agreed to.
  - `dmca-agent-published`: a copyright takedown agent contact. It is marked N/A today because no customer-authored content is shown to others.
  - `sensitive-data-plaintext-storage`: no plaintext passwords, tokens, PANs or biometrics. It is backend-only and critical.
  - `ai-usage-policy-disclosure`: marked NOT-APPLICABLE because no runtime AI feature exists.
  - `biometric-consent-required`: marked NOT-APPLICABLE because no biometric login exists.

## Relationships
- `scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md` are the two consumers named in the header comment. Each filters by `responsibility` and reads only its own side's `evidence` hints.
- `scripts/audit/RULES.md` and `scripts/audit/tier-parity/tier-parity.ts` are listed as graph neighbors. The visible content does not show how they interact with this file.

## Notes
- `suggested_rules:` MUST NOT be read by either prompt. To promote a rule, move the entry under `rules:` and delete its `suggested_reason`.
- Evidence hints must cite the authored contract: a module's `src/modules/<m>/openapi.yaml` fragment or `shared/contracts/openapi.root.yaml`. They must never cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- `applies_when` is evaluated by the model against the app. It is not a boolean flag, so a rule is never mandatory on its face. Rules marked N/A or NOT-APPLICABLE are kept so they fire once the relevant feature (UGC, AI, biometrics) is added.
- `legal-pages-published` treats the `<LegalPlaceholder>` (a visible warning plus Lorem Ipsum) as the designed default. The placeholder never decides the verdict. The audit judges pages, routes, footer links and operator identity.
- In `signup-mandatory-consent-checkbox`, copy that asks users to "accept" or "agree to" the privacy notice is flagged. Bundling cookie or analytics consent into the Terms checkbox is flagged separately.
- Demo and test data (scenarios, factories) are out of scope for the signup rule.
