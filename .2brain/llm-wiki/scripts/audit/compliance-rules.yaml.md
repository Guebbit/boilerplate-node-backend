---
source: scripts/audit/compliance-rules.yaml
source_sha256: 0d35548a9a876e0e3e3437bbcb45f6dd11c281e56c4bff3d605f1cc652239f2f
context_sha256: f96fc335ec524f37f9fed777f107c519487d8ba0089fde02b8be24216fccf10e
generated_at: 2026-12-19T06:01:32.300506+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/compliance-rules.yaml

## Purpose
A shared registry of compliance rules used by the backend and frontend compliance audits. Each audit prompt filters rules by `responsibility` and evaluates only its own `evidence.<side>` hints. The file lives in one place, and the frontend audit reads this copy.

## Key elements
- `version: 1`: schema version.
- `rules:`: the active rules that either audit prompt evaluates.
- `suggested_rules:`: a staging area for candidate rules pending human approval. Neither prompt may read it. To promote a rule, move its entry under `rules:` and delete `suggested_reason`. This section is described in the header, but it isn't visible in the excerpt.
- Per-rule fields seen in the excerpt:
  - `id`, `title`, `category`, `severity`.
  - `responsibility`: `both` or `backend`.
  - `rule`: the requirement text.
  - `applies_when`: prose the auditing model judges against the app's actual shape at run time. It is not a boolean flag.
  - `evidence.backend` and `evidence.frontend`: file, route, or grep hints. `frontend` may be `[]`.
  - `references`: legal or standards citations.
  - `notes`: verdict guidance, or `null`.
- Rules visible in the excerpt:
  - `legal-pages-published` (consumer-protection, high, both): privacy policy, cookie policy, terms/marketing disclosures and legal notice must exist as reachable pages.
  - `signup-mandatory-consent-checkbox` (consumer-protection, high, both): each account records its holder's own Terms acceptance, with the time and version, through an unticked checkbox or a notice beside a provider button. The privacy notice is shown, not agreed to. Cookie and analytics consent is asked separately.
  - `dmca-agent-published` (ip, medium, both): a copyright agent contact and takedown process. It is currently N/A because no customer-authored content is shown to others.
  - `sensitive-data-plaintext-storage` (data-security, critical, backend): no plaintext passwords, tokens, card data, or biometrics. The notes say the baseline uses argon2id and sha256 digests.
  - `ai-usage-policy-disclosure` (ai-governance, medium, both): an AI usage policy and disclosure. It is currently NOT-APPLICABLE because no runtime AI feature exists in `src/`.
  - `biometric-consent-required` (data-security, critical, both): explicit, revocable consent for biometrics. It is currently NOT-APPLICABLE because no biometric code exists in this backend.

## Relationships
- The graph neighbors `scripts/audit/RULES.md` and `scripts/audit/tier-parity/tier-parity.ts` are listed as related. The visible content doesn't show how this file interacts with them.

## Notes
- Evidence hints should cite the authored contract: a module's `openapi.yaml` fragment under `src/modules/<m>/`, or `shared/contracts/openapi.root.yaml`. They must not cite the generated, gitignored root bundle, which a worktree may lack. Cite the fragment's line.
- No rule is mandatory on its face. `applies_when` is evaluated at run time.
- Several rules are marked N/A or NOT-APPLICABLE today. They are kept so they fire automatically once the relevant feature (UGC, AI, biometrics) is added.
- `legal-pages-published` treats the shipped `<LegalPlaceholder>` text, which has a visible warning, as the designed default. The verdict depends on the pages, routes, footer links, and identity, not on the placeholder text.
- `signup-mandatory-consent-checkbox` flags copy that asks users to "accept" or "agree to" the privacy notice. It also flags a single "I agree to everything" checkbox that bundles in cookie consent.
