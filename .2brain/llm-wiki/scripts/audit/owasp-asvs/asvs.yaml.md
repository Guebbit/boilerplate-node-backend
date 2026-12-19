---
source: scripts/audit/owasp-asvs/asvs.yaml
generated_at: 2026-12-19T06:01:44.272339+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
A YAML registry of OWASP ASVS 5.0.0 requirements (the backend half) used by the audit skill at `scripts/audit/owasp-asvs/SKILL.md`. Each row pairs a verbatim ASVS requirement with pointers to the project's docs pages that describe the defence. This lets an audit check the code against each requirement. The text was generated once from the official v5.0.0 CSV on 2026-11-25 and has been edited by hand since. There is no generator to re-run.

## Key elements
- **`version: 1`**: schema version of the registry.
- **`rules:`**: the list of requirement rows. Each row has these fields:
  - `id`: unique, in the form `asvs-<chapter>-<section>-<item>`, e.g. `asvs-1-2-4`.
  - `req`: the ASVS requirement number, e.g. `1.2.4`.
  - `level`: `1` or `2`, the lowest ASVS level that requires it.
  - `section`: the ASVS section name, e.g. `Injection Prevention` or `Sanitization`.
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that doesn't apply is reported NOT-APPLICABLE with the reason, never skipped.
  - `rule`: the requirement text, verbatim. The audit re-reads it against the standard.
  - `evidence`: docs pages and anchors to start from. Examples are `docs/understand/defences/injection.md#…` and `docs/understand/defences/client-side.md#…`.
- **Scope**: all level 1 and 2 requirements, except chapter V17 (WebRTC), the OAuth/OIDC provider parts of V10 (V10.4, V10.6, V10.7), and all of level 3.
- **Visible rows**: V1 (Encoding and Sanitization Architecture, Injection Prevention, Sanitization), e.g. `asvs-1-1-1` through `asvs-1-3-7`.

## Relationships
The only graph neighbor is `scripts/audit/tier-parity/tier-parity.ts`. This file's content shows no direct link to it, such as a reference or import. The file's header says it is read by `scripts/audit/owasp-asvs/SKILL.md`.

## Notes
- Evidence hints are a starting point, not a verdict. The code decides, and the header says no test paths are listed because "a test is a claim".
- Several rows in a section share the same evidence list, so those anchors point to the section's topic and not to one requirement.
- The file is licensed CC BY-SA 4.0, as a separate work inside a repository under another licence. The licence covers this file alone.
- Only the `evidence` hints are the project's own. The requirement text is OWASP's.
- The file is large, about 127k characters, so edit rows by hand and keep the `id` values unique.
