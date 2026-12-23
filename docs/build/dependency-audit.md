---
type: reference
audience: [developer]
---

# Dependency audit

Two jobs ask the registry about the production dependencies: `audit` in `ci.yml` on every push, and `audit.yml`
weekly, because advisories land between pushes. Two more jobs read the pull request's changes and the licences:
[Dependency review](#dependency-review) and [Licence report](#licence-report).

## What it catches

A known advisory of moderate severity or worse in a production dependency (`npm audit --omit=dev
--audit-level=moderate`), and, in the weekly run, a package without a valid registry signature
(`npm audit signatures`). The threshold, the exceptions and their review dates are owned by
[Dependency vetting](./dependency-vetting.md#what-is-in-overrides-and-why).

The `ci.yml` job is deliberately outside the `ci` gate's `needs:`: a transitive finding with no non-breaking fix
would block every merge. It still runs and still shows red. [CodeQL](./codeql.md) is the other half.

## Dependency review

`dependency-review` in `ci.yml` runs on pull requests only, with
[`actions/dependency-review-action`](https://github.com/actions/dependency-review-action). It reads what the pull
request **adds or moves** in the lock, in any scope (`runtime` and `development`), and fails on a known advisory of
`high` severity or worse. It judges the change, not the tree: an old advisory in a package the pull request does not
touch cannot block it, which is `audit`'s to report. It is in the `ci` gate's `needs:`; on a push it is skipped, and a
skipped job is not a failure. It does not read licences (`license-check: false`): the next section does.

## Licence report

The `licences` job in `ci.yml` runs on every push and pull request and writes a table to the job summary: the
packages whose licence needs a person's look, the ones we ship first, then the development-only ones. **It never fails
a build over a licence** and is not in the `ci` gate's `needs:`.

- **Reads:** `package-lock.json` (each entry's `license` and `dev` flag) and
  [`.github/licence-allow.yml`](https://github.com/Guebbit/boilerplate-node-backend/blob/main/.github/licence-allow.yml), through `scripts/ci/licence-check.ts`. The frontend
  carries a byte-identical copy of both; an entry for a package this repository does not have is ignored.
- **Shipped** is every package not marked `dev`, plus what `mermaid` and `vitepress` reach (the docs site), through
  `dependencies` and `optionalDependencies`.
- **Listed** is a package with no `license` field, one whose licence is not an SPDX expression (`AGPLv3.0`), and one
  whose expression the `allow` list does not satisfy: `(MIT OR X)` passes with MIT allowed, `A AND B` needs both.

How to record a decision, in `.github/licence-allow.yml`:

| List          | For                                                                         | Fields                                     | Ends                              |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------- |
| `allow`       | A licence every package may carry                                           | the SPDX id                                | never                             |
| `corrections` | A package that states no licence and whose own `LICENSE` file says which    | `package`, `licence`, `source`, `checked`  | when the package states a licence |
| `exceptions`  | A package with a licence off the list that we accept, for that package only | `package`, `licence`, `reason`, `reviewBy` | at `reviewBy`: a finding again    |

An exception's `licence` is the exact string of the lock; a package that changes it is a finding again. The other
way out of a finding is to replace the package or remove it.

## Tools

[`npm audit`](https://docs.npmjs.com/cli/commands/npm-audit) and
[`npm audit signatures`](https://docs.npmjs.com/cli/commands/npm-audit#audit-signatures),
[`actions/dependency-review-action`](https://github.com/actions/dependency-review-action) and
[`spdx-satisfies`](https://github.com/jslicense/spdx-satisfies.js) for the licence expressions.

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

| Command                                                | Effect                               |
| ------------------------------------------------------ | ------------------------------------ |
| `npm audit --omit=dev --audit-level=moderate`          | The `ci.yml` check, locally.         |
| `npm audit signatures`                                 | The weekly signature check, locally. |
| `npx tsx scripts/ci/licence-check.ts`                  | The licence report, locally.         |
| `npx jest tests/unit/scripts/ci/licence-check.test.ts` | The report's own tests.              |
