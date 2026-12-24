---
source: scripts/audit/compliance-rules.yaml
source_sha256: 55bb0ebdc6e5c8b705a77139aaf8a937f74ca89c7b89cbde739779cd96e12eed
context_sha256: 688d7bad0aacdefbfe749eef9486fb99ab40c095d75fc4952fa58b23622c6124
generated_at: 2026-12-24T23:19:12.489993+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
This is the shared compliance rule registry for the AI audit prompts. The backend and frontend audit skills both read it. Each skill filters the rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The registry lives in one place, and the frontend audit reads this same copy.

## Key elements
- `version: 1`: schema version.
- `rules:`: the active rules that either audit prompt evaluates.
- `suggested_rules:`: a staging area for candidate rules pending human approval. Neither prompt may read it. To promote a rule, move the entry under `rules:` and delete its `suggested_reason`.
- Per-rule fields:
  - `id`, `title`, `category`, `severity`
  - `responsibility`: `both` or `backend`
  - `rule`: the obligation, in prose
  - `applies_when`: prose that the auditing model judges against the app's actual shape at run time. It is not a boolean flag.
  - `evidence.backend` and `evidence.frontend`: lists of files, routes and symbols to inspect. A list may be empty.
  - `references`: legal citations
  - `notes`: guidance on verdicts, or `null`
- Rules visible in this part of the file:
  - `legal-pages-published` (high, both): privacy, cookie and terms pages, plus the operator's legal notice.
  - `signup-mandatory-consent-checkbox` (high, both): each account records its holder's own acceptance of the Terms, through an unticked checkbox or a provider-button notice. The privacy notice is shown, not agreed to, and cookie consent is kept separate.
  - `dmca-agent-published` (medium, both): marked N/A today because no user-authored content is shown to others.
  - `sensitive-data-plaintext-storage` (critical, backend): secrets, tokens, payment data and biometrics must not be stored or logged in plaintext. Marked as expected to audit SATISFIED.
  - `ai-usage-policy-disclosure` (medium, both): marked NOT-APPLICABLE because no runtime AI feature exists.
  - `biometric-consent-required` (critical, both): marked NOT-APPLICABLE because no biometric auth code exists.

## Relationships
- `scripts/audit/compliance-backend/SKILL.md` reads this file and evaluates the backend evidence hints of rules whose `responsibility` covers the backend.
- `scripts/audit/compliance-frontend/SKILL.md` reads this file and evaluates the frontend evidence hints of rules whose `responsibility` covers the frontend.

## Notes
- Evidence hints must cite the authored OpenAPI contract, either a module's `src/modules/<m>/openapi.yaml` fragment or `shared/contracts/openapi.root.yaml`. They must never cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- No rule is mandatory on its face. `applies_when` is evaluated at audit time.
- Some evidence entries carry trailing `# on a tier that has the … module` comments. These mark paths that exist only when that module is present.
- Several rules are deliberately kept as NOT-APPLICABLE so that they fire once the relevant feature (AI, biometrics, user-generated content) is added.
- In `legal-pages-published`, the shipped `<LegalPlaceholder>` text (a visible warning plus Lorem Ipsum) is the designed default and never decides the verdict. The audit judges the pages, routes, footer links and operator identity. Lorem Ipsum with no warning above it counts as a violation.
- The `signup-mandatory-consent-checkbox` notes say that wording asking users to "accept" or "agree to" the privacy notice should be flagged. A single "I agree to everything" checkbox that also carries cookie consent should be flagged as well.
