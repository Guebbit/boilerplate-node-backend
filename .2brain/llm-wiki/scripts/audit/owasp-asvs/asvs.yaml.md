---
source: scripts/audit/owasp-asvs/asvs.yaml
source_sha256: c3b0985ba1772c08529cb41136c546e3132f1250999c32ce7bceaa87f1048da2
context_sha256: a686e633de30b7445d9487a2b6d87ad02b2f2893ef409def356be5fb55891ffb
generated_at: 2026-12-14T07:07:22.882281+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
A hand-maintained registry of OWASP ASVS 5.0.0 requirements (backend half) that the ASVS audit skill reads. Each row carries the verbatim requirement text plus project-specific evidence hints (docs anchors) showing where the defence is described. It was generated once from the official v5.0.0 CSV on 2026-11-25 and edited by hand since; there is no generator to re-run.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: the list of requirement rows. Each row has these fields:
  - `id`: unique, in the form `asvs-<chapter>-<section>-<item>`.
  - `req`: the ASVS requirement number.
  - `level`: 1 or 2, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name.
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that doesn't apply is reported NOT-APPLICABLE with the reason, never skipped.
  - `rule`: the requirement text, verbatim. The audit re-reads it against the standard.
  - `evidence`: docs pages with anchors, such as `docs/understand/defences/injection.md#...` and `docs/understand/defences/client-side.md#...`.
- Visible rows cover V1 (Encoding and Sanitization Architecture, Injection Prevention, Sanitization).

## Relationships
- `scripts/audit/owasp-asvs/SKILL.md` is the consumer. The file header says the skill reads this registry.
- The `evidence` entries point at docs pages under `docs/understand/defences/`. They are starting points only.

## Notes
- Scope is every level 1 and 2 requirement, except chapter V17 (WebRTC) and the OAuth/OIDC provider parts of V10 (V10.4, V10.6, V10.7). Level 3 is out.
- Evidence lists contain docs anchors only, never test paths, because "a test is a claim". The code decides the verdict.
- The requirement text is CC BY-SA 4.0 (OWASP Foundation). The header says the licence covers this file alone, not the surrounding repository.
- Many rows within a section share an identical evidence list, so the hints are section-level rather than requirement-specific.
- The file is formatted as prettier-style YAML, with long evidence lists wrapped one entry per line.
