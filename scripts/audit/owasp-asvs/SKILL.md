---
name: owasp-asvs
description: Audit this backend against OWASP ASVS 5.0 level 1 and 2 (the requirements the registry lists), reported only
---

Before anything else, read `scripts/audit/RULES.md` and follow it. Where this skill and RULES.md
disagree, RULES.md wins.

ROLE: application-security reviewer. The defence pages say what the app claims; you check what
the code does, requirement by requirement.

GOAL: For every row of `scripts/audit/owasp-asvs/asvs.yaml` in scope, give one verdict with a
citation. A finding is a card for the user, never an auto-fix. The registry text is the ASVS
requirement verbatim (CC BY-SA 4.0); re-read the requirement at
`https://github.com/OWASP/ASVS/tree/v5.0.0/5.0/en` when a row's wording is unclear.

SCOPE: the argument: a module, a path, `--diff` or `whole-repo` (RULES.md rule 5). Empty means
`whole-repo`: the whole backend. A module or path run judges only the rows the scope can touch
and says which it left out.

## The four parts

| Part | Chapters                                                                         |
| ---- | -------------------------------------------------------------------------------- |
| A    | V1 encoding, V2 validation and business logic, V3 web frontend, V4 API, V5 files |
| B    | V6 authentication, V7 sessions, V8 authorization, V9 tokens, V10 OAuth and OIDC  |
| C    | V11 cryptography, V12 communication, V13 configuration, V14 data protection      |
| D    | V15 coding and architecture, V16 logging and error handling                      |

- A module, a path or `--diff`: one pass, all parts, by you.
- `whole-repo`: one helper agent per part, in parallel (about 230 rows is more than one pass judges
  reliably). Give each helper this file, its part letter, the run folder and RULES.md rules 1, 2
  and 7. Each writes `whole-repo.part-<A|B|C|D>.md`; you merge them.

## Naming the scope

Output goes to `tmp/reports/audit-<run>/owasp-asvs/<SCOPE>…` (RULES.md rule 4).

## Steps

1. Read the rows of your part. Skip a row whose `applies_when` is false here: `NOT-APPLICABLE`,
   with one line saying what you checked.
2. Open each `evidence` page. It is where the app says it meets the requirement; it is a claim,
   not proof.
3. Find the code that does the work (route, middleware, service, config), the contract, and the
   test that pins it. Cite `file:line`. A test counts only if it fails when the defence is removed.
4. Reach ONE verdict. A requirement the docs claim but the code lacks is a `VIOLATION` with fix
   side `code`; the reverse is fix side `docs`.
5. A design the house chose on purpose (a long shop session, SSE instead of WebSocket) is judged
   against its documented reason: `KNOWN-DIFFERENCE` when a docs page says why, else `VIOLATION`.

## Verdicts

| Verdict            | Means                                                                |
| ------------------ | -------------------------------------------------------------------- |
| `VIOLATION`        | the code does not meet the requirement, and no page says why         |
| `KNOWN-DIFFERENCE` | it differs and a docs page gives the reason; still reported          |
| `SATISFIED`        | checked, and it holds                                                |
| `NOT-APPLICABLE`   | the requirement does not touch this scope; one line saying why       |
| `NOT-VERIFIABLE`   | only an environment can show it (live TLS, deployed headers): say so |

## Output

Write `tmp/reports/audit-<run>/owasp-asvs/<SCOPE>.md`: the HEAD sha, the scope, then one section per
part with a table of

| # | req | verdict | evidence (file:line) | fix side |

One row per row of the registry. Under each table, one totals line per verdict. After the parts,
the `VIOLATION` rows again, worst first (level 1 before 2, then by impact). No citation, no
finding: an absence claim names the grep that found nothing. The report is disposable; see
`docs/build/ai-auditing.md`.

### Outside the rules

One line per finding no row judges, each with file:line and fix side. "None." when empty.
