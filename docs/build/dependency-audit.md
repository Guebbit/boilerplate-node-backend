---
type: reference
audience: [developer]
---

# Dependency audit

Two jobs ask the registry about the production dependencies: `audit` in `ci.yml` on every push, and `audit.yml`
weekly, because advisories land between pushes.

## What it catches

A known advisory of moderate severity or worse in a production dependency (`npm audit --omit=dev
--audit-level=moderate`), and, in the weekly run, a package without a valid registry signature
(`npm audit signatures`). The threshold, the exceptions and their review dates are owned by
[Dependency vetting](./dependency-vetting.md#what-is-in-overrides-and-why).

The `ci.yml` job is deliberately outside the `ci` gate's `needs:`: a transitive finding with no non-breaking fix
would block every merge. It still runs and still shows red. [CodeQL](./codeql.md) is the other half.

## Tools

[`npm audit`](https://docs.npmjs.com/cli/commands/npm-audit) and
[`npm audit signatures`](https://docs.npmjs.com/cli/commands/npm-audit#audit-signatures).

## Example

`.github/workflows/ci.yml`, the `audit` job's step:

```yaml
              uses: ./.github/actions/setup

            - name: Audit dependencies
              run: npm audit --omit=dev --audit-level=moderate
```

## When it runs

`ci.yml`: every push and pull request. `audit.yml`: Friday, first cron `main`, second cron `core`
([CI calendar](./ci-calendar.md)).

## Commands

| Command                                       | Effect                               |
| --------------------------------------------- | ------------------------------------ |
| `npm audit --omit=dev --audit-level=moderate` | The `ci.yml` check, locally.         |
| `npm audit signatures`                        | The weekly signature check, locally. |
