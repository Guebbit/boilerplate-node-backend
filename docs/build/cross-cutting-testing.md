---
type: reference
audience: [developer]
---

# Cross-cutting tests

A rule that holds for every module is asserted once, over every module at once: a new module is covered the
day it is added, with no test written for it. The files live in `tests/cross-cutting/`, one per rule, named for it.

## What it catches

A rule nobody thinks to re-check per module: a metric name renamed on one side, a permission key outside the
vocabulary, a route that skips the authentication guard, a locale missing a key, a contract response that can be
`null`. The themes and the file list are in [the test reference](../reference/tests.md).

## Tools

[Jest](https://jestjs.io/) with `ts-jest`; most files read source text, YAML or the generated contract and need no
database. Property files use [fast-check](https://fast-check.dev/) ([Property testing](./property-testing.md)).

## Example

`tests/cross-cutting/metric-names.test.ts`, the header of one rule:

```ts
/**
 * A metric name is an identifier three places agree on, and only one is type-checked.
 *
 * Declared:   in a module's `metrics.ts`, registered on the shared registry.
 * Named by:   Prometheus, Grafana and every alert, which live outside this repo and cannot be
 *             refactored with it. A fork that adds an overview endpoint reading names by string
 *             adds its own case here.
 * Failure:    a rename compiles, lints and passes every unit test. `getSingleMetric` answers
 *             `undefined`, the overview reports the counter as absent (a shape it handles on
 *             purpose, for a DELETED module), and the dashboard goes flat rather than red.
 * …
 */
```

## When it runs

With the unit suite in the `test-unit` job of `ci.yml` on every push and pull request, in `npm run complete`, and
in the `container-gate`. `scaffold-measure` runs it on a freshly scaffolded module ([Image gates](./image-gates.md)).
Calendar: [CI calendar](./ci-calendar.md) (it has no cron of its own).

## Commands

| Command                      | Effect                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `npm run test:cross-cutting` | Only this suite.                                                                      |
| `npm run test:unit`          | The unit suite; `test:unit:report` runs both and writes the JSON `test:report` reads. |
