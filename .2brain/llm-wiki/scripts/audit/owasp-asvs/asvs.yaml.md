---
source: scripts/audit/owasp-asvs/asvs.yaml
source_sha256: b8e04984b1e51ec3569cef91e93a13229ecb3d5ca8ff12e5fcae981b9772a492
context_sha256: 4565b7d0755e1b7efd92f5707e683909a73298d4f463f52b582afd67d62063bc
generated_at: 2026-12-14T09:56:42.739871+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
Backend half of the OWASP ASVS 5.0 rule registry, read by the `owasp-asvs` audit skill (`SKILL.md`). It lists ASVS 5.0.0 level 1 and 2 requirements, with the requirement text kept verbatim. Each requirement carries "evidence hints" that point to the docs pages describing the matching defence. The data was generated once from the official v5.0.0 CSV on 2026-11-25 and has been edited by hand since. There is no generator to re-run.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: a list of requirement rows. Each row has these fields:
  - `id`: unique, in the form `asvs-<chapter>-<section>-<item>` (for example `asvs-1-2-4`).
  - `req`: the ASVS requirement number (for example `1.2.4`).
  - `level`: `1` or `2`, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name (for example "Injection Prevention", "Sanitization").
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that does not apply is reported NOT-APPLICABLE with the reason and is never skipped.
  - `rule`: the verbatim requirement text. The audit re-reads it against the standard.
  - `evidence`: a list of `docs/understand/defences/*.md#anchor` pointers, for example `injection.md` and `client-side.md`.
- The visible rows cover chapter V1 (Encoding and Sanitization Architecture, Injection Prevention, Sanitization). The file is about 127k characters, so it continues well past that chapter.

## Relationships
- `scripts/audit/owasp-asvs/SKILL.md`: the consumer. The header says the skill reads this file.
- `scripts/audit/tier-parity/tier-parity.ts`: it is a graph neighbor, but nothing in the visible content shows how the two interact.

## Notes
- Scope: all level 1 and 2 requirements, except chapter V17 (WebRTC) and the OAuth/OIDC provider parts of V10 (V10.4, V10.6, V10.7). The app is an OAuth client and resource server, never a provider. Level 3 is out.
- Evidence is a starting point and never a verdict: "the code decides". Test paths are deliberately not listed as evidence, because "a test is a claim".
- Licensing: requirement text is (c) OWASP Foundation under CC BY-SA 4.0. The file is a separate work under that licence inside a repository under a different licence, and the licence covers this file alone. Only the evidence hints are the project's own.
- Many rows in a section share the same evidence list, so the hints are section-level and not per-requirement.
- Because the file is hand-maintained, keep `rule` text verbatim and `id` values unique when editing.
