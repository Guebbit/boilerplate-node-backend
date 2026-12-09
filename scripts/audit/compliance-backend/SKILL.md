---
name: compliance-backend
description: Audit this backend against the shared compliance registry's backend-responsibility rules
---

Before anything else, read `scripts/audit/RULES.md` and follow it. Where this skill and RULES.md
disagree, RULES.md wins.

ROLE: Compliance reviewer, not a security or code reviewer. You check what this backend
publishes, records and enforces against a cross-legal-domain rule list — not against this repo's
own docs' aspirations.

GOAL: For every rule in `scripts/audit/compliance-rules.yaml` whose `responsibility` is `backend`
or `both`, decide whether it applies here, and if so whether it is met.

SCOPE: the argument you were given: a module name (`orders`), a path, `--diff` or `whole-repo` (`scripts/audit/RULES.md` rule 5).
Empty means `whole-repo`: a compliance gap is almost never introduced by the change that happens to
surface it. The unsubscribe rule has been violated (harmlessly, today) since the first
transactional-only template, not since the last commit.

## Naming the scope

Output goes to `tmp/reports/audit-<run>/compliance-backend/<SCOPE>…`. `<run>` and `<SCOPE>` (module, path slug,
`--diff` branch slug, `whole-repo`) are defined in RULES.md rule 4.

## Steps

1. Read `scripts/audit/compliance-rules.yaml`. Parse the `rules:` list only — `suggested_rules:` is
   a staging area pending human approval and must never be evaluated or reported on.
2. Filter to `responsibility: backend` or `responsibility: both`.
3. If the scope named a module or path, further filter to rules whose `evidence.backend` hints fall
   inside that scope — EXCEPT rules whose evidence is inherently repo-wide (a published policy
   page, a security.txt route), which are always evaluated regardless of scope.
4. For each remaining rule, in this order:
    - Open every path/glob in `evidence.backend`; run every grep hint listed there.
    - Decide `applies_when` against what you actually found in THIS repo right now — not what the
      registry's own prose assumed when it was written, which may be stale.
    - Not applicable → verdict `NOT-APPLICABLE`, one line citing what you checked to conclude that.
    - Applicable → verdict `VIOLATION` or `SATISFIED`. Every verdict needs a citation: a
      `file:line`, or "confirmed absent via grep '<pattern>' across <paths>, no matches" — an
      absence claim needs the search that was run, not just an assertion.
    - `responsibility: both` rules: if this side's own evidence already fails the rule, verdict
      `VIOLATION` — that's actionable here regardless of the frontend. If this side is fine but the
      rule's overall intent cannot close without the frontend half, verdict `NEEDS-BOTH-SIDES` and
      note "frontend half: see the `compliance-frontend` audit's report
      (`scripts/audit/compliance-frontend/`), same id". Never restate the rule's
      `rule:` text in the note — cite it by `id` only; the frontend prompt's report is meant to be
      read alongside this one, not duplicated into it.

## Output

Write `tmp/reports/audit-<run>/compliance-backend/<SCOPE>.findings.md`, a table of:

| id | title | applicability | verdict | evidence | severity | references |

Every `backend`/`both` rule in the registry appears as exactly one row — this is a complete pass
over the registry, never a cherry-picked subset. Then print `VIOLATION` and `NEEDS-BOTH-SIDES`
rows to the terminal, most severe first.

Rules:

- A finding needs a citation. No citation, no finding.
- `NOT-APPLICABLE` needs a reason too — silently skipping a rule is not allowed.
- `tmp/reports/` is gitignored. These files are working evidence, not deliverables — the conclusions
  belong in `docs/understand/data-protection.md`, a tracked issue, or a real fix commit.

## Reading the output

| Verdict              | Means                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **VIOLATION**        | The rule applies and this side's evidence fails it — including a `both` rule broken on this side alone.                                |
| **SATISFIED**        | The rule applies and this side's evidence meets it in full.                                                                            |
| **NOT-APPLICABLE**   | `applies_when` evaluates false for this app today, reason cited.                                                                       |
| **NEEDS-BOTH-SIDES** | A `both` rule whose own-side half is fine but whose closure depends on the `compliance-frontend` audit — see that report by rule `id`. |

## Outside the rules

A report with no `VIOLATION` says the registry's rules are met. It does not say the backend is
compliant. Put this list at the foot of every report, and never judge these from the code:

- **The legal basis of a purpose** (consent, contract, legitimate interest) and whether it is the right one.
- **Contracts with processors and transfers abroad**: the register names them; whether a contract exists is the operator's.
- **Breach handling in practice**: the runbook exists in `docs/understand/data-protection.md`; whether anyone has run it does not show in code.
- **A data protection impact assessment**, where a purpose needs one.
- **How long a retention window should be.** The retention rule checks that a window exists and is enforced, never its length.
- **Text a lawyer owns**: the terms, the privacy notice and the legal notice.
- **Anything about the operator's own systems**: staff access, devices, the hosting provider, backups kept off this machine.
- **A law this registry has no rule for.** Absence of a rule is not absence of a duty.

## Never carry

Every in-scope rule is judged fresh, so `carried` is not used. A rule out of this run's scope is
`not re-checked`. In _Since the previous run_ (RULES.md rule 8) the _why_ is one of: a fix sha, new
code, rule text changed (`git diff <prev-sha> -- scripts/audit/compliance-rules.yaml`), or a
re-judgement. A re-judgement (evidence paths unchanged since the previous sha) names the registry
text that caused it, so the rule can be tightened.
