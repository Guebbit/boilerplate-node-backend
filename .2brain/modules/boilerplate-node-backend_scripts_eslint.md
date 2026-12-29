---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/eslint/
files: 7
updated: 2026-12-29T05:30:45.315980+00:00
---

# scripts/eslint/

## Purpose

`scripts/eslint/` is this repo's project-local ESLint plugin. It holds custom rules that encode repo-specific conventions: architectural boundaries, error-handling discipline and comment hygiene. The rules live in-repo rather than in a published plugin because they have a single consumer. Each rule has its own file so it can be unit-tested with `RuleTester` (`tests/unit/scripts/eslint/`).

## Key parts

- **`index.ts`**: the plugin entry point. It aggregates the individual rules into one rule table, which `eslint.config.ts` registers.
- **Architecture and layering rules**
  - `barrel-allowed-sources.ts` (`barrelAllowedSources`) limits what a module's `index.ts` barrel may re-export. Services, domain rules, events and emails are allowed as values. The model and presenters are allowed as types only. Repositories, the model's runtime value, presenter functions and wiring files are never allowed. It enforces the "published language" rule in `docs/understand/strategic-ddd.md` §5.
  - `no-persistence-imports.ts` (`noPersistenceImports`) keeps persistence behind `repository.ts`. Any other file that imports a model or repository is flagged, by imported name and by module path. See `docs/understand/layers.md#persistence-behind-the-repository`.
- **Error-handling rules**
  - `controller-chain-must-catch.ts` (`controllerChainMustCatch`) requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` is only a safety net. It can report a misleading status and cannot clean up or record a domain metric.
  - `no-hardcoded-user-text.ts` forbids literal user-facing copy in the `errors` argument of `rejectResponse` and `generateReject`. The text must come from a dictionary (`t(…)`).
- **Code-shape and hygiene rules**
  - `max-depth-through-closures.ts` (`maxDepthThroughClosures`) limits block nesting and keeps counting through callbacks. ESLint's built-in `max-depth` resets inside every function. The rule is meant to match the PHP twin's `MaxNestingDepthRule` line for line.
  - `comment-links.ts` (`commentLinks`) checks comments for dangling references. These are `.ts`/`.tsx` paths that no longer exist, and pointers to private untracked notes such as `.work/` files or all-caps markdown files. It walks the token stream because comments are not in the AST.

## How it connects

- **Repository root:** `eslint.config.ts` imports `index.ts` and registers its rules.
- **`scripts/docs/`:** several rules cite documents under `docs/understand/` (`strategic-ddd.md`, `layers.md`). The dependency graph links this module to `scripts/docs/`, but the provided material doesn't describe how.
- **`scripts/`:** this module is one of the tooling directories under `scripts/`.
- **Outside the module:** `maxDepthThroughClosures` is kept in step with a PHP counterpart. The unit tests live in `tests/unit/scripts/eslint/`.

## Where to start

- `index.ts`: shows the full set of rules and how they are exposed to `eslint.config.ts`.
- `barrel-allowed-sources.ts` or `no-persistence-imports.ts`: representative rules that enforce the architectural conventions in the docs. Read one to see how a rule is structured.

## Connected modules
```mermaid
flowchart LR
    m_scripts_eslint["scripts/eslint/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_eslint --- m_scripts
    m_scripts_eslint --- m_scripts_docs
    style m_scripts_eslint stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]]

## Files
- `scripts/eslint/barrel-allowed-sources.ts` — A custom ESLint rule (`barrelAllowedSources`) that restricts what a module's barrel (`index.ts`) may re-export. A barrel may publish services, domain rules, events and emails as values, and the model and presenter(s) as types only. Repositories, the model's runtime value, presenter functions and wiring files are never allowed, in any export form. The rule enforces the "published language" barrel rule from `docs/understand/strategic-ddd.md` §5.
- `scripts/eslint/comment-links.ts` — Defines an ESLint rule, `commentLinks`, that checks every comment in a file for two kinds of dangling reference. One is a `.ts`/`.tsx` path that no longer exists. The other is a pointer to a private, untracked note such as a file under `.work/` or an all-capitals markdown file. Both go stale when files are renamed or when a note is deleted after its change lands. The rule walks the token stream because comments are not in the AST.
- `scripts/eslint/controller-chain-must-catch.ts` — Defines a custom ESLint rule, `controllerChainMustCatch`, that requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` is only a safety net: it can answer a misleading status (e.g. a bad request reported as 500), and it cannot clean up after a failure (e.g. an orphaned upload) or record a domain metric.
- `scripts/eslint/index.ts` — Entry point for this repo's project-local ESLint plugin. It aggregates the individual rule implementations into a single rule table that `eslint.config.ts` registers. The rules live in-repo rather than in a published plugin because they encode this repo's conventions and have a single consumer. Each rule has its own file so it can be unit-tested with `RuleTester` (`tests/unit/scripts/eslint/`).
- `scripts/eslint/max-depth-through-closures.ts` — A custom ESLint rule, `maxDepthThroughClosures`, that limits block nesting while counting *through* callbacks. ESLint's built-in `max-depth` resets to zero inside every function, so a `.then` callback or an arrow passed to `.map` hides the depth a reader still carries. This rule keeps counting across those closures. Its definition is meant to match the PHP twin's `MaxNestingDepthRule` line for line.
- `scripts/eslint/no-hardcoded-user-text.ts` — A custom ESLint rule that forbids hardcoded user-facing copy in error responses. The text a user reads comes from the `errors` argument of `rejectResponse` and `generateReject`, because the envelope's own `message` is derived from the status by `resolveErrorMessage` and cannot be passed. The rule ensures that text comes from a dictionary (`t(…)`) rather than a literal at the call site.
- `scripts/eslint/no-persistence-imports.ts` — Defines an ESLint rule, `noPersistenceImports`, that keeps persistence behind the repository. A collection has one door (`repository.ts`), and any other file that imports a model or repository is treated as a second door. The rule flags those imports by imported name and by module path. It references `docs/understand/layers.md#persistence-behind-the-repository`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
