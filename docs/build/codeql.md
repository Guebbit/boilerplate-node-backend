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
(`javascript-typescript`, `actions`).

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

## When it runs

Pushes and pull requests on `main` and `core`; weekly on Friday, first cron `main`, second cron `core` where
`vars.SCHEDULE_CORE` is `true` ([CI calendar](./ci-calendar.md)).

## Commands

None locally: the analysis runs on GitHub. A failed scheduled run opens the red-run issue like every scheduled workflow.
