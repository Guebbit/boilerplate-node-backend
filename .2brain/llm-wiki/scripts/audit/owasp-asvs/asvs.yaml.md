---
source: scripts/audit/owasp-asvs/asvs.yaml
generated_at: 2026-12-19T04:25:13.410211+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/owasp-asvs/asvs.yaml

## Purpose
A rule registry for the backend half of an OWASP ASVS 5.0 audit. Each row holds one ASVS requirement, quoted verbatim, plus hints on where the project's docs describe the matching defence. The requirement text comes from the official ASVS v5.0.0 CSV. It was generated once on 2026-11-25 and has been edited by hand since, because there is no generator to re-run. Only the evidence hints are original to this repo.

## Key elements
- `version: 1`: schema version of the registry.
- `rules:`: list of requirement entries. Each entry has these fields:
  - `id`: unique, formatted `asvs-<chapter>-<section>-<item>` (e.g. `asvs-1-2-4`).
  - `req`: the ASVS requirement number (e.g. `1.2.4`).
  - `level`: 1 or 2, the lowest ASVS level that requires the row.
  - `section`: the ASVS section name (e.g. "Injection Prevention", "Sanitization").
  - `applies_when`: `null`, or a sentence saying when the row applies. A row that does not apply is reported NOT-APPLICABLE with the reason, never skipped.
  - `rule`: the verbatim requirement text. The audit re-reads it against the standard.
  - `evidence`: docs pages with anchors, for example `docs/understand/defences/injection.md#...` and `docs/understand/defences/client-side.md#...`. These are starting points, never verdicts: the code decides. Test paths are deliberately excluded because "a test is a claim".
- Rows visible so far cover chapter 1: encoding and sanitization architecture (1.1.x), injection prevention (1.2.x) and sanitization (1.3.x). They cover output encoding, SQL/OS/LDAP/XPath/LaTeX/regex injection, HTML/SVG/template sanitization, `eval`, and SSRF.

## Relationships
No dependency-graph neighbors. Its header comment says it is read by `scripts/audit/owasp-asvs/SKILL.md`, but that is a documented convention rather than a graph link. Its `evidence` values are plain-text paths to documentation pages under `docs/understand/defences/`.

## Notes
- Scope is every level 1 and 2 requirement, with these exclusions:
  - Chapter V17 (WebRTC), since the app has none.
  - V10.4 (authorization server), V10.6 (OpenID provider) and V10.7 (consent management), because the app is an OAuth/OIDC client and resource server, never a provider.
  - Level 3 entirely.
- The file is a separate work under CC BY-SA 4.0 inside a repository under another licence. The CC BY-SA 4.0 licence covers this file alone.
- Because the file is hand-maintained, changes to the rule text should be checked against the ASVS 5.0.0 standard.
- Several rows share identical `evidence` lists, so an anchor is a section-level pointer and not specific to one requirement.
- `evidence` lists are written in multi-line flow style (`[ ... ]`) when they have several entries.
