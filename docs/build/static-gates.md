---
type: reference
audience: [developer]
---

# Static gates

Checks that read files and run no application. They run in `ci.yml`, in `npm run complete` (which the [`container-gate`](./image-gates.md) runs) and in the commit gate; the table names the CI job where one exists.

| Gate                     | Command or job                                           | Catches                                                                                                                    |
| ------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Lint                     | `npm run lint`                                           | ESLint, `strictTypeChecked` plus the house rules in `scripts/eslint/`                                                      |
| Prettier                 | `npm run prettier:check`                                 | Formatting                                                                                                                 |
| OpenAPI lint             | `npm run lint:openapi`, `lint:openapi:modules`           | The bundle and each module's contract against the Spectral rules                                                           |
| AsyncAPI lint            | `npm run lint:asyncapi`, `:names`, `:modules`            | The event contracts                                                                                                        |
| Breaking check           | `check:contracts`                                        | A generated artifact out of date; an AsyncAPI breaking change against the base branch (`asyncapi-breaking` job)            |
| Alert rules              | `alert-rules` job                                        | Prometheus rule syntax and cases (`promtool`), Alertmanager routing (`amtool`)                                             |
| Proxy configs            | `proxy-configs` job (`docker/proxy/validate-configs.sh`) | The nginx and Caddy snippets, with the pinned images                                                                       |
| Workflows                | `npm run check:workflows` (the `lint` job)               | Every workflow and composite action parsed with GitHub's own parser; a grouped Dependabot entry that sets `commit-message` |
| Expiry                   | `npm run check:expiry`                                   | A `known-until` or `Review by` date that has passed                                                                        |
| Unpushed                 | `npm run check:unpushed`                                 | Warns, never fails: commits waiting over a day for a push. Skipped under CI                                                |
| Dockerfile and manifests | `hadolint`, `kube-linter` jobs                           | See [CI linters](./dependency-vetting.md#ci-linters)                                                                       |

`npm run verify:consistency` runs the contract, pairing, docs-link, architecture, workflow, expiry and unpushed
checks together. Nothing else is claimed here: the files are the list.

Code is written with `import` and `export` only, no CommonJS (`require`, `module.exports`). Lint
refuses `require()`; no rule refuses `module.exports`, so that half is a reviewer's.

## Tools

[ESLint](https://eslint.org/docs/latest/), [Prettier](https://prettier.io/docs/), [Spectral](https://docs.stoplight.io/docs/spectral),
[promtool and amtool](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/),
[`@actions/workflow-parser`](https://github.com/actions/languageservices/tree/main/workflow-parser).

## Example

`scripts/ci/check-workflows.mts`, the header:

```ts
/**
 * Every workflow and composite action parsed with GitHub's own parser, and one Dependabot rule no
 * parser or schema knows — `npm run check:workflows`.
 *
 * YAML that is valid but not a valid workflow (an expression naming a context the place does not
 * have, a misspelt key) only fails on GitHub, after the push. This fails it in the commit check.
 *
 * `.mts`, not `.ts`: the parser is ES-module only and this repo's `.ts` files run as CommonJS.
 * https://github.com/actions/languageservices/tree/main/workflow-parser
```

## When it runs

Every push and pull request, and the pre-commit hook; no cron ([CI calendar](./ci-calendar.md)).

## Commands

| Command                                                           | Effect               |
| ----------------------------------------------------------------- | -------------------- |
| `npm run lint`, `prettier:check`, `lint:openapi`, `lint:asyncapi` | One gate each.       |
| `npm run verify:consistency`                                      | The consistency set. |
