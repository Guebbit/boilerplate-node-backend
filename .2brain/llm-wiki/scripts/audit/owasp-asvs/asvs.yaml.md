---
source: scripts/audit/owasp-asvs/asvs.yaml
source_sha256: b8e04984b1e51ec3569cef91e93a13229ecb3d5ca8ff12e5fcae981b9772a492
context_sha256: a686e633de30b7445d9487a2b6d87ad02b2f2893ef409def356be5fb55891ffb
generated_at: 2026-12-24T23:29:15.082387+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
The backend half of the OWASP ASVS 5.0 rule registry. It lists the ASVS 5.0.0 requirements that the audit skill checks the codebase against. Each row holds the requirement text, copied verbatim from the official CSV, plus "evidence" hints that point to the docs pages describing the relevant defences. It was generated once on 2026-11-25 and has been edited by hand since, because there is no generator to re-run. The file is a separate work under CC BY-SA 4.0, and the licence covers this file alone.

## Key elements
- `version: 1`: the schema version of the registry.
- `rules:`: the list of requirement rows. Each row has these fields:
  - `id`: unique, in the form `asvs-<chapter>-<section>-<item>`, for example `asvs-1-2-4`.
  - `req`: the ASVS requirement number, for example `1.2.4`.
  - `level`: `1` or `2`, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name, for example "Injection Prevention" or "Sanitization".
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that does not apply is reported NOT-APPLICABLE with the reason and is never skipped.
  - `rule`: the verbatim requirement. The audit re-reads it against the standard.
  - `evidence`: a list of docs anchors, such as `docs/understand/defences/injection.md#...` and `docs/understand/defences/client-side.md#...`. These are starting points and not verdicts, because the code decides. Test paths are deliberately excluded, since a test is a claim.
- Scope, as stated in the header:
  - It covers every level 1 and 2 requirement.
  - It excludes chapter V17 (WebRTC), because the app has none.
  - It excludes the OAuth/OIDC provider parts of V10 (V10.4, V10.6 and V10.7), because the app is a client and a resource server and never a provider.
  - Level 3 is out of scope.
- The visible rows cover V1 (Encoding and Sanitization Architecture, Injection Prevention, Sanitization). They include 1.1.1 to 1.1.2, 1.2.1 to 1.2.9 and 1.3.1 to 1.3.7.

## Relationships
- `scripts/audit/owasp-asvs/SKILL.md` reads this file, as the header comment states. The skill uses the rows as its checklist. The `evidence` anchors point it to the docs, and `applies_when` lets it report NOT-APPLICABLE.

## Notes
- The `rule` text is verbatim ASVS, so keep any edits faithful to the standard. Only the `evidence` hints are the project's own.
- Several rows in the same section share an identical `evidence` list. These are section-level pointers and not per-requirement mappings.
- The file is not generated. Edit it by hand, and keep each `id` unique.
