---
source: scripts/audit/compliance-rules.yaml
source_sha256: 55bb0ebdc6e5c8b705a77139aaf8a937f74ca89c7b89cbde739779cd96e12eed
context_sha256: 239ccb99bbbe781a1cbfb21e104f378a1a11d6a124062e5a27ceb3b8d3429fd4
generated_at: 2026-12-19T04:24:59.481416+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
Shared compliance rule registry for the AI-driven audits. The backend and frontend audit prompts (`scripts/audit/compliance-backend/SKILL.md` and `scripts/audit/compliance-frontend/SKILL.md`) both read it. Each prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. There is a single copy, and the frontend audit reads this one.

## Key elements
- `version: 1`: schema version.
- `rules:`: the active rules that either audit prompt evaluates.
- `suggested_rules:`: a staging area for candidate rules awaiting human approval. Neither prompt may read it. To promote a rule, move the entry under `rules:` and delete `suggested_reason`.
- Per-rule fields:
  - `id`, `title`, `category`, `severity`: identity and classification.
  - `responsibility`: `both` or `backend`, which decides which audit evaluates the rule.
  - `rule`: the requirement text.
  - `applies_when`: prose that the auditing model judges against the app's actual shape at run time. It is not a boolean flag.
  - `evidence.backend` and `evidence.frontend`: file and route hints per side. Some hints carry trailing "on a tier that has the … module" qualifiers.
  - `references`: legal or standards citations.
  - `notes`: extra audit guidance, sometimes `null`.
- Rules visible in this portion:
  - `legal-pages-published` (high): privacy, cookie and terms pages plus the operator's legal notice.
  - `signup-mandatory-consent-checkbox` (high): each account records the holder's own acceptance of the Terms. The checkbox starts unticked, or a notice sits beside a provider button. The privacy notice is only shown, never agreed to, and cookie consent is kept separate.
  - `dmca-agent-published` (medium): copyright agent contact and takedown process. Currently N/A.
  - `sensitive-data-plaintext-storage` (critical, backend only): no plaintext passwords, tokens, payment data or biometrics. The notes record argon2id and sha256 digests as the known-good baseline.
  - `ai-usage-policy-disclosure` (medium): AI usage policy and disclosure. Currently NOT-APPLICABLE.
  - `biometric-consent-required` (critical): explicit, revocable consent for biometric login. Currently NOT-APPLICABLE.

## Relationships
- `scripts/audit/api-standards.yaml` is a neighboring audit registry in the same directory. This portion of the file doesn't show a direct reference to it.

## Notes
- Evidence hints must cite the authored contract: a module's `src/modules/<m>/openapi.yaml` fragment, or `shared/contracts/openapi.root.yaml`. They must never cite the generated, gitignored root `openapi.yaml`, which a worktree may lack. Cite the fragment's line.
- A rule is never mandatory on its face. `applies_when` is evaluated by the model against the current app. Several rules are explicitly "N/A today" or "NOT-APPLICABLE" and are kept so they fire when a relevant feature is added.
- Rule `notes` often define the VIOLATION and SATISFIED criteria. For example, in `legal-pages-published` a visible `<LegalPlaceholder>` warning with Lorem Ipsum is acceptable, but unmarked Lorem Ipsum is a violation.
- Rule text is long YAML folded scalars (`>`). Use `notes: null` when there is nothing to add.
