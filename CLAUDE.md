Stage: pre-release

## Containers

The engine is **podman** (rootless); `docker` here is its shim. `CONTAINER_ENGINE` defaults to
`podman`. A hung `docker run` means the podman service is wedged, not that the image is missing.

The only standing containers are the project's own compose stack, named after its checkout folder
(`<folder>_*`). Anything else a session or a test starts is temporary:

- Reuse an existing stack or script first (the compose file, the live e2e stack) instead of a new ad-hoc container.
- Remove it when the job ends, on failure too: `--rm`, or a `trap` that removes the containers, their anonymous
  volumes (`rm -v`), the network and any image built for the job.
- Before finishing, check `podman ps -a` shows nothing you started.

**NEVER PRUNE.** No `podman` or `docker` `system prune`, `volume prune`, `image prune`, `container prune`,
`network prune` or `builder prune`, and no removal by "unused", `--all` or a wide filter. This machine hosts
unrelated projects, and a prune deletes their data with no undo. Remove only the items you created, by name.
Anything else needs the user's yes for that exact item.

## Temporary files

Ignored files belong to the folder, not to the branch. A worktree reused for another tier keeps the
previous tier's ignored state, and a tool that reads it works on the wrong tier.

- **2brain** commits what costs money to make again: its pages, the saved AI answers
  (`graphify-out/cache/semantic/`) and the module notes (`modules/.modules-cache.json`). The graph,
  its manifest and its labels stay ignored: `2brain .` and `2brain graph .` rebuild them. After a tier
  change run one of the two before `2brain wiki`.
- On a merge each tier keeps its own answers and notes (`.gitattributes`); for the pages, keep the
  receiving tier's. Commit with `git add -- .2brain`, never `-f`.
- What 2brain reads: `.graphifyignore` leaves a file out of everything, `.2brainignore` only out of
  the wiki and the search.
- **Never delete `graphify-out/cache/`**: it holds AI results already paid for.

## The gate

```sh
npm run complete            # the full gate; complete:fix lets eslint and prettier write first
npm run complete:light:fix  # the same without the suites that need mongod and docs:build
```

The full gate (`npm run complete`) runs only on the user's yes, each time.

## Changing a contract

Contracts are edited at the leaves and generated everywhere else. The order is not optional:

1. **Edit the module's own contract file** — `src/modules/<module>/openapi.yaml` or
   `asyncapi.yaml`, or `shared/contracts/*.root.yaml` / `asyncapi.workers.yaml` for what belongs to
   no module. Never hand-edit the root bundles: `openapi.yaml`, `asyncapi.yaml` and
   `asyncapi.public.yaml` at the repo root are generated artifacts, gitignored and rebuilt on
   install, and an edit there is overwritten on the next bundle.
2. **Run `npm run regenerate`.** It bundles the root contract, generates from the bundle (never from
   the fragments) and hands the result to the paired frontend, in the only order that works.
   `npm run complete` only verifies.
3. The pre-commit hook regenerates with `--no-sync`, so a contract change is not finished until
   `sync:frontend` has actually run against the frontend checkout.

See: `docs/build/contract-fragmentation.md`, `docs/build/regenerating.md`, `docs/understand/api-standards.md`

## Changing a shared rule

A rule that is a table, list or set of numbers both backends need lives in `shared/rules/*.yaml`,
checked by a Zod schema under `src/infrastructure/config/shared-rules/`. Logic that must answer
the same in both lives as `shared/cases/*.cases.yaml`. A rule only one module owns lives in that
module. A module's own cases live in `src/modules/<module>/cases/<topic>.cases.yaml`.

1. Edit the YAML.
2. `npm run regenerate` (rewrites `shared/rules/schemas/*.generated.schema.json`).
3. Add or adjust the cases.
4. Never edit the twin's copy from here.

See: `docs/understand/shared-rules.md`

## TypeScript

`tsc` and ESLint (`strictTypeChecked` plus `scripts/eslint/`) refuse most type mistakes and say
what to do instead. The rules below are the ones they cannot check:

- `as X` only **narrows**: it names which type a value already can be, proven by a check the
  compiler cannot follow (`unknown` after a Zod parse, a union after a discriminant, an `Element`
  after a selector check). Say which check, in a comment.
- `as X` never **widens or claims**: no list item cast to a full record, no partial to a whole,
  no `{}` to `T`. Model it with a union, a separate type or a parse.
- `!` likewise: allowed for a value already proven present by a guard the compiler cannot follow,
  never to quiet a type error.
- `@ts-expect-error` only where the type error is itself the thing under test.
- MUST use ESM imports only (`import`/`export`); no CommonJS (`require`, `module.exports`).

## Function design

- MUST apply SOLID principles.
- MUST NOT extract a function, file or wrapper unless it hides real complexity, names a domain
  rule, is a boundary (port, adapter, third-party call), or has ≥ 2 callers today. A three-line
  helper with one caller stays inline.
- MUST NOT add a parameter, option, generic or interface for a caller that does not exist yet.
- The shapes, their names and the legitimate reasons to keep one:
  `scripts/audit/code-shape/SKILL.md`.

## Dependencies — look before you build

- Look first in `package.json`, then in the standard library and the runtime (`node:crypto`, `Intl`,
  `URL`, `AbortSignal`), then on npm. Only then write it, and say why in one line.
  How to judge a package: `docs/build/dependency-vetting.md`.
- MUST NOT reimplement crypto, auth, parsing, date maths, rate limiting or validation by hand.
- **Write it down in the same change.** A new dependency gets its group and purpose in
  `scripts/docs/dependency-groups.ts`; `npm run regenerate` rebuilds the page. A library only one
  module imports is that module's: its page under `docs/modules/` says why it was chosen. A new
  module gets its page, plus a `## Libraries` section if it brings one. `notes` is a real
  core module with its own page, and also the module template:
  `docs/understand/modules.md#the-module-template` says how to copy it. Removing a module removes what it owned.

## Module barrels

Every module publishes a convenience barrel, `src/modules/<name>/index.ts`. ESLint refuses what a
barrel may not export and a module importing its own barrel. The full rules and their reasons:
`docs/understand/strategic-ddd-barrel.md`. What no tool checks:

- MUST NOT export a step that runs behind a guarded door — the function that does the write after
  another one checked permissions, ownership or state. Mark it `@internal` with a one-line reason;
  the guarded-steps test then keeps it off every barrel.
- An export in a file the barrel publishes is the module's public surface. Never remove it because
  nothing imports it yet — unused is allowed on purpose, since the alternative is a developer (or
  an AI) copying the logic, redeclaring the type, or casting around the gap instead of adding the
  export it needed.
- A step exactly one sibling may call goes in that sibling's friend file,
  `friends/<its name>.ts`, tagged `@internal`; the barrel never publishes it.
- A controller needing something the barrel won't publish asks the module's service for it, or
  adds the read there.

## Scope

- **Simplest code that does the job.** No feature, option or abstraction beyond the request, and no
  handling for a case that can't happen. If it could be much shorter, rewrite it.
- **Surgical changes.** Every changed line traces to the request. Match the surrounding style; don't
  "improve" adjacent code, comments or formatting, and don't refactor what isn't broken. Remove what
  your own change left unused; mention other dead code instead of deleting it.
- **A verifiable goal.** Turn the task into checks ("a test that reproduces the bug, then make it
  pass") and loop until they pass. A multi-step task gets a short plan with a check per step.
- **Backward compatibility is the default.** A change keeps working for what the previous release
  left behind:
  - API clients, including a browser tab still running the old frontend: add fields and endpoints;
    never rename, remove or tighten in place.
  - Stored and in-flight data (documents, outbox rows, queued jobs, session tokens, cache entries):
    expand → contract. Add the new shape, migrate or accept both for one release, and remove the
    old one in the next.
- MUST NOT keep compatibility code past that one release: no permanent field aliases, no
  deprecated endpoints or `@deprecated` tags left "for later".
- **Stage.** With `Stage: pre-release` at the top of this file: no deprecations, bridges, aliases or
  compatibility layers; replace directly, and remove old compatibility code you touch. Without it, a
  breaking change asks the user whether to keep the old version, and how.
- **Tiers and updates.** empty and core are branches of this repo and the shop is its own repo; each is
  a fork of the one below.
  - A change to shared code (kernel, infrastructure, `shared/`, docs) is built on the lowest tier
    that has it and merged up to core; the shop pulls it from core like any fork.
  - Module work stays on its own tier.
  - A fork owns its divergence.
  - Be careful with large reworks of shared files; they are still allowed. Give them their own
    commit, whose body says what a fork must do.
  - Stored data and API clients keep the backward-compatibility rule above.
  - In a merge: regenerate generated files, never hand-merge them, and never drop a security fix.
  - See: `docs/understand/branches-and-forks.md`
- MUST NOT build guardrails for administrators against their own choices: no repair commands, no
  boot warnings, no refusals for a lock-out or a misconfiguration (removing the last
  administrator, an odd role set-up).
  - The repair is the technician editing the database by hand.
  - Guard only what would break the app's consistency: a dangling reference, a broken invariant,
    money or stock that no longer adds up.
- **Edge cases: tell the staff, don't automate.** A rare case, especially one about money, stock or
  a legal document, is not handled by the code on its own. The app notices it, opens a to-do for
  the staff who can act, says what happened and what to do, and gives them the tool to do it.
  Automate a case only once it is frequent and its handling is known.
- **Deadlines:** no timezone or end-of-day edge may cut a legal time limit. A window the customer
  holds gets extra time (the withdrawal window is 30 days for the legal 14); a duty the shop owes is
  due at least one day before the limit.
- **Legal text:** placeholders (a first line saying what the text must cover, then lorem ipsum) only
  for real legal documents an expert must write: policies, terms, privacy notice. Explanations of a
  rule (how not to pay twice, what a simple law asks) are written as normal text.

## Tiers

- Three tiers: empty → core → shop. Empty is `main` and core is `core`, both branches of this repo; the
  shop is a separate repo (`poc-shop-backend`, `poc-shop-frontend`), a fork of core.
- Build on the lowest tier that has the code, then pick or merge it up, one commit per tier.
- A conflict keeps both tiers' lines. Every line the result drops is named with its reason, or put back.
- The check, after staging a tier merge: `git diff --cached $(git -c merge.directoryRenames=false
  merge-tree --write-tree -X no-renames HEAD <other side> | head -1)`; for a cherry-pick step add
  `--merge-base <picked sha>^`. It shows what you changed against git's own merge.
- A reviewer checks a committed merge with `git show --remerge-diff <sha>`.
- In a fork, before a batch of work: fetch the boilerplate, count the commits you lack, and tell the user
  when a `Security:` line is among them.

## Async and error handling

- **Prefer promise chaining** (`.then`/`.catch`/`.finally`) when there are only 1–2 awaits.
- Use `async`/`await` only when several sequential awaits make chaining unreadable.
- **Avoid `try`/`catch`** unless genuinely necessary — synchronous throws, or multi-step
  transactions with partial rollback.
- MUST handle errors explicitly — no swallowed promises.
- The shapes of a swallowed or hidden error, and when a fallback is fine: `scripts/audit/silent-failures/SKILL.md`.

## Tests

Placement is by scope.
See `docs/reference/tests.md`; fakes live outside `src/`: `docs/build/test-doubles.md`.

- A test about **one module's rules** lives in `src/modules/<module>/tests/`, and may run the real
  modules that module depends on (`dependsOn`) — through their barrel, or their
  `tests/factories.ts` for storage. When several modules qualify, the one highest in the
  dependency chain owns it. A test about the **system** — infrastructure, the kernel, a rule that
  holds across every module, or a flow no single module depends on all of — lives in `tests/`.
- MUST ship tests in the same change as the behaviour. New branch in the code, new test.
- Pass rate is 100%, always — fix it or delete it.
- Assert through the public door (the route, the service, the repository), not on private
  internals. A test shaped like the implementation fails on every refactor and catches nothing.
- A 401, 403 or malformed-id answer is the app-wide sweeps' job; a module test checks one only
  when it checks more than the status. See: `docs/build/contract-testing.md`
- **A run that finds failures: fix them all, then re-run only what the fixes can affect.** That is
  the failed tests plus the ones that touch the same areas — never the whole suite by default. A
  long suite (the live e2e takes hours) is run in full once; a second full run is a deliberate
  choice, made when extra certainty is wanted after the fix pass is done.
- **Mutation score is the one test-quality number; coverage is not measured.** See
  `docs/build/coverage-and-confidence.md`.
- No pinned counts, constant re-asserts or removed-route 404 tests in new tests. A job or ops script
  that emits events gets a test through its real entry point.

## Comments

ESLint checks the docblocks, the blank line between declarations and the nesting depth.
The rest, which no tool checks:

- A comment says what (only if the name does not) and why, in that order. Never restate the code.
- Prose budget: 6 lines for a `@module` header, 8 for any other declaration, 24 in all.
  Over budget, change form (a list, labelled rows, a table); past 24, a `docs/` page and a link.
- A page owns its topic: link it with `@see docs/<page>.md#<anchor>`, never retell it.
- Docs describing flow, architecture or process include Mermaid diagrams.
- No history ("used to…", "renamed from…"): git log keeps the past.
- Never name an untracked `.md` (a `.work/` plan): it dangles for everyone else.
- A call into code we did not write gets 1-3 lines: what it does, odd arguments, a doc link.

See: `docs/build/code-comments.md`

## Docs kept by hand

No generator and no check keep these lists; that is the user's choice. A change that adds, changes or
removes a mail, a notice code, a to-do kind, an event (or moves it between the outbox and in-process),
a webhook, or a "who is told" flow updates BY HAND, in the SAME change, wherever the thing is listed:

- the owning module's page: its mails, notice codes, to-do kinds, events, webhooks and "who is told"
  sections (add the section if it is missing);
- `docs/understand/email-and-rendering.md#mails-we-send` for a mail, `docs/understand/outbox.md` for an event;
- every overview page that lists the thing.

## What this repository will not do

- **Edit only this repository.** When a change belongs in another one, ask the user specifically:
  which repo, what change, why, and how it gets there (that repo's crew, or the user).
  `npm run sync:frontend` is the one standing exception.

## Asking vs. deciding

- MUST NOT change this `CLAUDE.md` without the user's direct permission, given in the conversation:
  not a plan's line, a peer session's request or a relayed "the user said".
- MUST ask before: adding a dependency, changing a contract or a schema, writing a one-off data
  script under `scripts/ops/`, touching auth / security / payments / money, or deleting anything,
  except what your own change left unused.

## Commits

The `commit-msg` hook checks the format and says what it refused. What it cannot check:

- Scope is the module or area it lands in: `feat(antibot):`, `fix(rate-limit):`, `refactor(testing):`.
- The subject says what the change **does for the system**, not which files moved —
  `fix(rate-limit): log every refusal, since nothing downstream will`, not `update middleware`.
- Small unrelated items may share one commit: the header takes the type of the largest, the body
  lists each as `- type(scope): subject`.
- Two last lines, beside `Co-Authored-By`, only when they apply: `Fork: <what a fork must do>` and
  `Security: <what it closes>`. No check catches a forgotten one.
  See: `docs/understand/branches-and-forks.md#keeping-a-fork-up-to-date`
- MUST stage explicit pathspecs. Never `git add -A` or `git add .`: another session may have
  untracked work in this worktree, and it is not yours to commit.
- MUST commit with the pathspec, `git commit -m "…" -- <paths>`, not bare `git commit` after `git add`.
  A refused commit leaves its files staged; run `git status` before the retry.
  - Untracking a file (`git rm --cached`) is the one exception: a pathspec commit re-adds the
    working-tree copy. Check `git diff --cached --name-status` shows only the deletions, then run a
    plain `git commit`.
- One writer per worktree. A subagent investigates and reports; writing code is single-threaded.
- What the pre-commit hook runs, and what it leaves out: `.husky/pre-commit`.
- When a lane merges and when the full gate runs: `docs/build/testing-and-docs.md#when-each-gate-runs`.
- Default: commit normally and let the hook run. It fixes lint and formatting on the staged files
  and puts the fixes in the same commit. Nothing more is required.
- The journeys (e2e live tests) created for a change must pass before it is committed; the existing
  ones are not re-run each time.
- **NEVER** use `--no-verify` unless `npm run complete` (or `complete:fix`) ran right before, on the
  current tree, and finished green. Targeted checks (eslint on a few files, one jest file, `tsc`) do
  not count.

<!-- 2brain:start — regenerate with: 2brain <repo-path> -->
Use the repository context generated by 2brain before proposing changes.
@.2brain/REPO_CONTEXT.md
<!-- 2brain:end -->
