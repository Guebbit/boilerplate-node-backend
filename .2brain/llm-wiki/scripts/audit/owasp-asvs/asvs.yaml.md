---
source: scripts/audit/owasp-asvs/asvs.yaml
source_sha256: c3b0985ba1772c08529cb41136c546e3132f1250999c32ce7bceaa87f1048da2
context_sha256: 2c9f0f2d3b807f8640bc0fb8ffd22a3bc0d4dc30229455ccff62e37c4c8acebf
generated_at: 2026-12-24T23:19:24.610912+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
A hand-maintained registry of OWASP ASVS 5.0.0 requirements for the backend half of the app. The ASVS audit skill (`SKILL.md`) reads it to drive a requirement-by-requirement security audit. The requirement text comes verbatim from the official v5.0.0 CSV, generated once on 2026-11-25 and edited by hand since (there is no generator). Only the `evidence` hints are original. The file is a separate work under CC BY-SA 4.0, and that licence covers this file alone, not the surrounding repository.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: list of requirement rows. Each row has these fields:
  - `id`: unique, in the form `asvs-<chapter>-<section>-<item>`.
  - `req`: the ASVS requirement number, e.g. `1.2.4`.
  - `level`: 1 or 2, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name, e.g. "Injection Prevention" or "Sanitization".
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that doesn't apply is reported NOT-APPLICABLE with the reason, never skipped.
  - `rule`: the requirement text, verbatim. The audit re-reads it against the standard.
  - `evidence`: docs pages and anchors that describe the defence.
- The visible rows cover chapter 1 (V1): Encoding and Sanitization Architecture, Injection Prevention, and Sanitization.

## Relationships
- `scripts/audit/owasp-asvs/SKILL.md` consumes this file, as stated in the header.
- `docs/understand/defences/injection.md` is the main evidence target. Rows point to its anchors: `#the-one-rule-behind-all-of-it`, `#into-a-database-query`, `#into-the-operating-system-or-the-runtime`, `#into-a-template` and `#into-a-protocol-or-a-document`.

## Notes
- Scope is every level 1 and 2 requirement, with these exclusions:
  - Level 3.
  - Chapter V17 (WebRTC), because the app has none.
  - The OAuth/OIDC provider parts of V10: V10.4, V10.6 and V10.7. The app is a client and resource server, never a provider.
- Evidence entries are starting points, not verdicts: the code decides. They deliberately list no test paths, because "a test is a claim".
- Many rows share the same evidence list, so the anchors point to a topic and not to the specific requirement.
- Fix errors by editing the file directly, because no generator exists to re-run.
