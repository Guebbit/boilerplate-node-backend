---
source: scripts/audit/compliance-rules.yaml
source_sha256: a2b31f390c9b636c3220370b91a3bcab6e012bba1492cd5bcb19fc3858e904a9
context_sha256: 54f3646dec08c3bc8a6ee797904dabe990eae19a3daa2c6f25553bb16bda63e7
generated_at: 2026-12-29T05:50:08.662018+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
A single shared registry of compliance rules (legal, consumer protection, data security, AI governance, IP) used by the backend and frontend compliance audits. Each audit prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The file lives in one place so both audits read the same copy.

## Key elements
- `version: 1`: schema version.
- `rules:` is the list that audit prompts evaluate. Each entry has:
  - `id`, `title`, `category` and `severity`.
  - `responsibility`: `both` or `backend`, and presumably `frontend`, though only the first two appear in the visible content.
  - `rule`: the obligation, in prose.
  - `applies_when`: prose the auditing model evaluates against the app's actual shape at run time. It is not a boolean flag.
  - `evidence.backend` and `evidence.frontend`: hints naming files, routes and greps to inspect. `frontend: []` is allowed.
  - `references`: legal citations such as GDPR, ePrivacy, DMCA, the EU AI Act and PCI-DSS.
  - `notes`: guidance on what counts as a violation or as satisfied. It can be `null`.
- `suggested_rules:` is a staging area for candidates pending human approval. Neither prompt may read it. To promote a rule, move the entry under `rules:` and delete its `suggested_reason`.
- Rules visible in the excerpt:
  - `legal-pages-published` (high, both)
  - `signup-mandatory-consent-checkbox` (high, both)
  - `dmca-agent-published` (medium, both, N/A today)
  - `sensitive-data-plaintext-storage` (critical, backend)
  - `ai-usage-policy-disclosure` (medium, both, N/A today)
  - `biometric-consent-required` (critical, both, N/A today)

## Relationships
- `scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md` read this file. Each filters by `responsibility` and uses only its own side's `evidence` hints.
- `scripts/audit/api-http/SKILL.md` is a graph neighbor. The visible content doesn't describe how it uses this file.
- `INSTALL.md` is a graph neighbor. The `legal-pages-published` notes refer to the frontend `INSTALL.md` go-live step for writing legal text.
- The header comment points to `docs/build/ai-auditing.md`. Evidence hints also reference app files such as `src/app/config-routes.ts`, `src/modules/account/**`, `shared/rules/*.generated.yaml` and `.env-example`.

## Notes
- Evidence should cite the authored contract: a module's `src/modules/<m>/openapi.yaml` fragment, or `shared/contracts/openapi.root.yaml`. It should never cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- Rules are never mandatory on their face. `applies_when` decides at audit time, and several rules are marked NOT-APPLICABLE today (DMCA, AI usage, biometrics). They are kept so they fire once a matching feature is added.
- `legal-pages-published` treats the shipped `<LegalPlaceholder>` (a visible warning plus Lorem Ipsum) as the designed default. The placeholder doesn't decide the verdict. Missing pages, routes or footer links, unwarned fake legal text, or a missing go-live step in the install guide count as violations.
- In the consent rule, the Terms are acceptance of a contract, so a checkbox must start unticked. The privacy notice is information and must not be "agreed to". Cookie and analytics consent must be separate and never bundled.
