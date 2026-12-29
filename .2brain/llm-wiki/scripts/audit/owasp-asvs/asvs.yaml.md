---
source: scripts/audit/owasp-asvs/asvs.yaml
source_sha256: c3b0985ba1772c08529cb41136c546e3132f1250999c32ce7bceaa87f1048da2
context_sha256: a686e633de30b7445d9487a2b6d87ad02b2f2893ef409def356be5fb55891ffb
generated_at: 2026-12-29T05:03:24.390473+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
A YAML registry of OWASP ASVS 5.0.0 requirements (the backend half) that the ASVS audit skill reads. Each row holds the verbatim requirement text plus "evidence" hints that point at documentation pages describing the relevant defence. The audit re-reads each rule against the standard and decides from the code.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: list of requirement rows. Each row has these fields:
  - `id`: unique, of the form `asvs-<chapter>-<section>-<item>`.
  - `req`: the ASVS requirement number, for example `1.2.4`.
  - `level`: 1 or 2, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name, for example "Injection Prevention" or "Sanitization".
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that doesn't apply is reported NOT-APPLICABLE with the reason, never skipped.
  - `rule`: the requirement text, verbatim.
  - `evidence`: a list of docs page paths with anchors to start from. In the visible rows these are `docs/understand/defences/injection.md` and `docs/understand/defences/client-side.md`.
- The visible rows cover chapter V1 (1.1 Encoding and Sanitization Architecture, 1.2 Injection Prevention, 1.3 Sanitization).

## Relationships
- `scripts/audit/owasp-asvs/SKILL.md` reads this file. The header comment names it as the consumer.
- The `evidence` entries reference pages under `docs/understand/defences/`.

## Notes
- **Scope:** all level 1 and 2 requirements. Excluded are chapter V17 (WebRTC, which the app doesn't use) and the OAuth/OIDC provider parts of V10 (V10.4, V10.6, V10.7), because the app is a client and resource server, not a provider. Level 3 is out.
- **Provenance:** generated once on 2026-11-25 from the official ASVS v5.0.0 CSV, then edited by hand. There is no generator to re-run. Only the evidence hints are the project's own.
- **Licence:** the requirement text is © OWASP Foundation, CC BY-SA 4.0. The header says this file is a separate work under that licence, and the licence covers this file alone, not the rest of the repository.
- **Evidence is a starting point only:** the code decides the verdict. Test paths are deliberately not listed as evidence, since "a test is a claim."
- Many rows in a section share an identical evidence list, so the hints are section-level, not requirement-specific.
- The file is long (about 118k characters), so search it by `id` or `req` rather than reading it whole.
