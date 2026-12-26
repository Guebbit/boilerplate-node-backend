---
type: reference
audience: [developer]
---

# CodeQL

`codeql.yml` is [GitHub's CodeQL](https://codeql.github.com/docs/) reading this repository's TypeScript and its
workflow files for vulnerability patterns. This page is the owner of the topic; no other page describes it.

## What it catches

Injection, path traversal and unsafe deserialization in the code we wrote, and, through the `actions` language,
script injection through `${{ }}`, untrusted checkouts and missing permissions in the workflows. Findings go to the
repository's Security tab, not into a failed build. [Dependency audit](./dependency-audit.md) asks the other
question: whether the dependencies have known advisories.

## Tools

[CodeQL](https://codeql.github.com/docs/codeql-overview/about-codeql/), one matrix cell per language
(`javascript-typescript`, `actions`), with the settings of [`codeql-config.yml`](#what-we-switch-off).

## Example

`.github/workflows/codeql.yml`:

```yaml
jobs:
    analyze:
        if: github.event.schedule != '22 1 * * 5' || vars.SCHEDULE_CORE == 'true'
        runs-on: ubuntu-latest
        timeout-minutes: 20
        strategy:
            fail-fast: false
            matrix:
                # `actions` reads the workflows and composite actions themselves (script injection through
                # `${{ }}`, untrusted checkouts, missing permissions); the other reads the code they run.
                language: [javascript-typescript, actions]
        permissions:
```

## What we switch off

`.github/codeql/codeql-config.yml` leaves out one rule and the test folders. Everything else stays on.

| Left out                      | Why                                                                                                                                                                                                   | What watches instead                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `js/missing-rate-limiting`    | One limiter runs before every route, but we wrap it and mount the routers in a loop, so CodeQL does not recognise it and flags every route. A real gap would look like all the false alerts around it | `tests/integration/every-route-is-rate-limited.test.ts`: every route of the API but the two health probes answers 429 past the budget, and nothing with an address of its own is mounted before the limiter. `tests/cross-cutting/worker-routes.test.ts`: the worker, with no limiter, serves only approved routes |
| `tests/**`, `src/**/tests/**` | Nothing there runs for a user, and a test writes fake secrets and small unsafe apps on purpose                                                                                                        | Nothing: a real mistake inside a test is not reported                                                                                                                                                                                                                                                              |

A false alert of any other rule: first write the line the way the rule recognises, when that says the same as plainly.
A closed alert stays closed when the line later goes wrong, and a fork inherits the code, never the closing. Only when
no such form fits, close it, one by one, on GitHub: Security, Code scanning, the alert, "Dismiss alert", the reason, and
one line that names the file and says why. Never add a rule to the file to save that work.

## When it runs

Pushes and pull requests on `main` and `core`; weekly on Friday, first cron `main`, second cron `core` where
`vars.SCHEDULE_CORE` is `true` ([CI calendar](./ci-calendar.md)).

## Commands

None locally: the analysis runs on GitHub. A failed scheduled run opens the red-run issue like every scheduled workflow.
