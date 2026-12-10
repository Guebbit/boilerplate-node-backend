# Contributing

The house rules are in [CLAUDE.md](CLAUDE.md); the docs are in [`docs/`](docs/index.md). This page is
the short path from an idea to a merged commit. For where things live, read
[ARCHITECTURE.md](ARCHITECTURE.md).

## Before you start

1. Run it locally: [Run locally](docs/build/run-locally.md).
2. A contract change (an endpoint, an event, a schema) is edited in the module's own fragment, then
   `npm run regenerate`. Never edit a root bundle. See
   [Contract fragmentation](docs/build/contract-fragmentation.md).
3. A rule that both backends need goes in `shared/rules/*.yaml`. See
   [Shared rules](docs/understand/shared-rules.md).
4. Open a question first when two designs are close, or the change touches auth, money or a new dependency.

## Write it down

- A new dependency gets its group and purpose in `scripts/docs/dependency-groups.ts`. Look in
  `package.json`, the standard library and the runtime before npm.
  See [Dependency vetting](docs/build/dependency-vetting.md).
- A behaviour change ships with its test, and with its docs page if the page lists it.
- A comment follows [Code comments](docs/build/code-comments.md).

## The gate ladder

| Step            | Command                         | When                               |
| --------------- | ------------------------------- | ---------------------------------- |
| Check one slice | eslint, prettier, tests by file | while you work                     |
| Light gate      | `npm run complete:light:fix`    | before a commit or a merge         |
| Full gate       | `npm run complete`              | only when a maintainer asks for it |

The pre-commit hook fixes lint and formatting on the staged files, then runs the light gate over the
whole tree. See
[When each gate runs](docs/build/testing-and-docs.md#when-each-gate-runs).

## Commits

- Format: `type(scope): subject`, checked by the `commit-msg` hook. The scope is the module or area
  the change lands in: `fix(rate-limit): log every refusal`.
- The subject says what the change does for the system, not which files moved.
- One commit per change: code, tests and docs together.
- Stage explicit paths and commit with them: `git add <paths>` then `git commit -m "…" -- <paths>`.
  Never `git add -A` or `git add .`, since another session may have untracked work in the tree.
- Do not use `--no-verify` unless the full gate has just passed on the current tree.
