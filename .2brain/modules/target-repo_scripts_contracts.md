---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: scripts/contracts/
files: 45
updated: 2026-12-19T04:53:46.766419+00:00
---

# scripts/contracts/

## Purpose

`scripts/contracts/` builds, checks and derives everything from the repo's contract sources. Modules own their contract fragments (OpenAPI, AsyncAPI, authorization, roles, cookies, frontend links, personas). This module merges those fragments into the published bundles and shared rules files, and generates TypeScript types and constants from them. Deleting a module removes its contribution, because no central hand-maintained list names it.

## Key parts

- **OpenAPI bundling**
  - `openapi-bundle.ts` runs `redocly bundle` over the per-module `openapi.yaml` files and `shared/contracts/openapi.root.yaml`. It then applies an ordered list of `bundleSteps` to a single parsed document.
  - `openapi-document.ts` holds the shared document type and the operation walk.
  - `openapi-extensions.ts` and `extends-map.ts` handle `x-extends` fragments, where one module extends another module's enums, unions or objects.
  - Post-bundle steps: `cookie-auth.ts`, `permission-security.ts`, `fill-enum.ts`, `image-upload-encoding.ts`, `personal-data-assembly.ts`, `response-headers.ts` and, last, `prune-unused.ts`.
- **AsyncAPI**
  - `asyncapi-bundles.ts` merges one document per section into a full bundle and a public bundle, working on the YAML AST and not using `asyncapi bundle`.
  - `asyncapi-section-fragments.ts` and `asyncapi-webhook-events.ts` discover and merge module-shipped `asyncapi.<section>.yaml` fragments.
  - `asyncapi-breaking.ts` classifies breaking changes using `@asyncapi/diff`.
  - `check-asyncapi-breaking.ts` is the `npm run check:contracts` gate. It compares the bundle on disk with the one built at the merge-base with `origin/main`.
- **Bundle orchestration**
  - `bundle-registry.ts` is the single list of every contract document the repo produces.
  - `bundle-kinds.ts` defines the shape of a registry entry.
  - `build-bundles.ts` is the `npm run contracts:bundle` CLI.
  - `client-collections-bundle.ts` generates the git-ignored Bruno collection.
- **Shared-rules assemblers and bundlers**
  - Each of authorization keys, authorization roles, cookies, frontend links and personas has a pure `*-assembly.ts` that builds the file text. A matching `*-bundle.ts` `tsx` script writes it, and with `--check` it verifies the committed file isn't stale. Most are run via `npm run regenerate`.
  - The assemblers read per-module fragments through the typed readers in `fragments.ts`. The authorization and personas assemblers splice raw text, so authored bytes are preserved.
- **Generators**
  - `generate-asyncapi-types.ts`, `generate-error-codes.ts`, `generate-permission-vocabulary.ts` (with `permission-vocabulary-render.ts`), `generate-redirect-query.ts`, `generate-request-content-types.ts`, `generate-upload-types.ts` and `generate-shared-rule-schemas.ts` emit TypeScript or JSON Schema from the bundles and shared rules.
  - `generated-file.ts` supplies their shared write-or-verify (`--check`) tail.
  - Several of these scripts are shared with the frontend repo as byte-identical or hand-synced copies.

The listing above omits 5 more files.

## How it connects

The evidence supports these relationships:

- **`src/kernel/`**: `permission-security.ts` reads permission rules through the kernel, so the contract matches the guard's own behavior. `cookie-auth.ts` mirrors the cookie-mode behavior of `src/kernel/middlewares/authorizations.ts`.
- **`src/modules/*`** (for example `notes/`): these supply the `openapi.yaml`, `asyncapi.*.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml`, cookies and persona fragments that get merged.
- **`scripts/mutation/`**: `check-asyncapi-breaking.ts` uses the same "what would this ship" comparison as `scripts/mutation/run-diff.ts`.
- **`shared/` and the repo root**: inputs are the root files under `shared/` and the root `package.json` scripts (`regenerate`, `contracts:bundle`, `check:contracts`). Outputs are the committed `*.generated.yaml` files, the git-ignored bundles, and generated types such as those under `api.generated/`.

I couldn't confirm the specific links to `scenarios/`, `scripts/docs/`, `scripts/scaffold/` or `src/infrastructure/` from the files above, so I haven't described them.

## Where to start

- `bundle-registry.ts`: it lists every contract document the repo produces, so it maps the whole module. Read it with `bundle-kinds.ts`.
- `openapi-bundle.ts`: it shows the main pipeline of parse once, run ordered steps, then stringify. Most of the other files are steps in it or siblings of it.

## Connected modules
```mermaid
flowchart LR
    m_scripts_contracts["scripts/contracts/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_scripts_mutation["scripts/mutation/<br/>14 files"]
    m_scripts_scaffold["scripts/scaffold/<br/>10 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
    m_scripts_contracts --- m_scenarios
    m_scripts_contracts --- m_scripts
    m_scripts_contracts --- m_scripts_docs
    m_scripts_contracts --- m_scripts_mutation
    m_scripts_contracts --- m_scripts_scaffold
    m_scripts_contracts --- m_src
    m_scripts_contracts --- m_src_infrastructure
    m_scripts_contracts --- m_src_infrastructure_adapters
    m_scripts_contracts --- m_src_infrastructure_config
    m_scripts_contracts --- m_src_kernel
    m_scripts_contracts --- m_src_modules_notes
    style m_scripts_contracts stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_scripts_mutation|scripts/mutation/]] · [[target-repo_scripts_scaffold|scripts/scaffold/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `scripts/contracts/asyncapi-breaking.ts` — Holds the classification half of the AsyncAPI breaking-change gate. It compares two dereferenced AsyncAPI documents with `@asyncapi/diff` and returns the changes a subscriber would feel. It is separate from `check-asyncapi-breaking.ts` so tests can import it without running the CLI's top-level git and process-exit flow.
- `scripts/contracts/asyncapi-bundles.ts` — Builds the realtime contract bundles by merging one whole AsyncAPI document per section. It produces two outputs from the same sources: a full bundle (every channel the service has) and a public bundle (only the channels an API client can reach). It deliberately avoids `asyncapi bundle`, which dereferences every `$ref`. That would triple the document and leave the type generator, which walks those refs to name its models, with nothing to follow. This file copies a fixed set of maps instead and refuses on a collision. It merges through the YAML AST, so each node keeps its authored quoting and style.
- `scripts/contracts/asyncapi-section-fragments.ts` — Handles the AsyncAPI fragments that modules ship for sections they don't own: `webhooks` (module-owned webhook events), `notifications` (extra notice payloads) and `domain-events` (backend-only). It discovers each module's `src/modules/<m>/asyncapi.<section>.yaml` and merges it into that section's document. It lives in its own file so the bundler needs only one call (`withSectionFragments`) and the discovery rule can be tested on its own.
- `scripts/contracts/asyncapi-webhook-events.ts` — Exposes the webhook events that individual modules own. Each module that fires a public webhook ships an `asyncapi.webhooks.yaml` fragment. The bundler merges these fragments into the AsyncAPI `webhooks` section only. A deployment without the `webhooks` module therefore carries none of them, and a deployment without `orders` carries no `order.*` channel. The file is a thin, webhook-specific layer over the generic merge logic in `./asyncapi-section-fragments`.
- `scripts/contracts/authorization-assembly.ts` — Builds the text of `shared/authorization-keys.generated.yaml` from a root residual file plus one `authorization.yaml` fragment per module (and a kernel/`core` fragment). It is pure, so a test can run it over a scratch tree. The script that writes the file is `./authorization-bundle`. It splices fragments as raw text rather than through the YAML AST (unlike `asyncapi-bundles.ts`). This keeps every authored byte, because the PHP twin also reads the file, and avoids stringifier re-wrapping or re-quoting.
- `scripts/contracts/authorization-bundle.ts` — A `tsx` script (run via `npm run regenerate`) that builds `shared/authorization-keys.generated.yaml`, the committed authorization-keys bundle every backend reads at boot. It assembles the file from per-module `authorization.yaml` fragments plus root and kernel residual files. With `--check`, it verifies the committed file isn't stale instead of writing it.
- `scripts/contracts/authorization-roles-assembly.ts` — Builds the text of `shared/rules/authorization-roles.generated.yaml` from a root YAML file plus one per-module roles fragment. It is pure (reads files, returns a string, writes nothing), so tests can run it against a scratch tree. The script that writes the output file is `./authorization-roles-bundle`.
- `scripts/contracts/authorization-roles-bundle.ts` — A `tsx` script that produces `shared/rules/authorization-roles.generated.yaml`. The file is assembled from a root file plus one fragment per module, and it is regenerated with `npm run regenerate`. Each module keeps its own roles, grants and wording in its own `authorization-roles.yaml`, so they disappear when the module is deleted. The committed output is read at boot by every backend, including the PHP twin.
- `scripts/contracts/build-bundles.ts` — CLI script (`npm run contracts:bundle`) that rebuilds the published contract documents (bundles) from their source fragments. Fragments are the source of truth; the bundles are `.gitignore`d outputs read by spectral, orval, Prism and the spec-identity check. The selection logic lives in this script rather than `package.json` because npm appends `--` arguments only to the last command of a chain.
- `scripts/contracts/bundle-kinds.ts` — Defines what a contract bundle is: the shape every entry in `bundle-registry.ts` declares, plus three small operations the CLI and staleness check perform on one (test generated-ness, produce text, read the committed copy). It builds no bundle itself. Each bundle owns its own build mechanism.
- `scripts/contracts/bundle-registry.ts` — Single registry of every contract document this repo produces from sources it owns. The CLI, the staleness check and the cross-cutting test all iterate this list, so adding a bundle means one entry here plus its spec file.
- `scripts/contracts/check-asyncapi-breaking.ts` — A CLI gate (run via `npm run check:contracts`) that fails when the public AsyncAPI bundle, the partner-facing webhook event catalogue, drops or narrows something subscribers already depend on. It compares the bundle on disk against the bundle built at the merge-base with `origin/main`, which is the same "what would this ship" comparison `scripts/mutation/run-diff.ts` uses. The `--base=<ref>` flag overrides the base ref.
- `scripts/contracts/client-collections-bundle.ts` — Generates the Bruno API client collection on demand via `npm run contracts:bundle -- bruno`. The output is `.gitignore`d, not committed, because it is derived text that would add ~1.9 MB to every contract diff. The traversal, example synthesis and emitters live in `@guebbit/openapi-runnable-collections`. This file is only configuration: the three things specific to this repo, namely path ownership, example values and authored probes.
- `scripts/contracts/cookie-auth.ts` — A post-bundle step for the OpenAPI contract build that declares `cookieAuth` as a second authentication alternative on every operation that already accepts `bearerAuth`. It also adds a `403` response to unsafe-method operations. This mirrors runtime behavior: in `cookie` mode the `__Host-session` cookie authenticates the same routes a bearer does, and an unsafe request is refused with 403 unless its `Origin` is an allowed frontend origin (`src/kernel/middlewares/authorizations.ts#continueWithCookie`). The step derives the declaration from `bearerAuth` rather than having it written by hand on each operation.
- `scripts/contracts/cookies-assembly.ts` — Builds the text of `shared/rules/cookies.generated.yaml` from a root file (`cookies.root.yaml`) plus one per-module cookies fragment file. It is a pure function (reads files, writes nothing) so a test can run it over a scratch tree. The script that writes the output is `./cookies-bundle`.
- `scripts/contracts/cookies-bundle.ts` — A `tsx` script that generates `shared/rules/cookies.generated.yaml` from a root file (`shared/rules/cookies.root.yaml`) plus one per-module cookies fragment. Each module declares the cookies it sets in its own fragment, so a cookie row disappears along with its module. It is run via `npm run regenerate`, and with `--check` it asserts that the committed file is not stale.
- `scripts/contracts/extends-map.ts` — Reads a fragment's `x-extends` value (`{ <Schema>: [<value or schema name>, ...] }`) in one place, so OpenAPI and AsyncAPI fragments treat a malformed map, a repeated name, or an undeclared variant identically: refused with a thrown error rather than dropped on one side and thrown on the other.
- `scripts/contracts/fill-enum.ts` — Implements the `x-enum-from` marker for the OpenAPI bundler. A schema declares an `enum` by source name, and this post-bundle step fills it from a list supplied by the bundler. This avoids copying values that live elsewhere (e.g. webhook event names from each module's `asyncapi.webhooks.yaml`) into a contract file, where they would drift. The file knows no source by name.
- `scripts/contracts/fragments.ts` — The single place where build steps read a module's contract fragments from disk. Instead of each step declaring its own throwaway type for the few keys it uses, they import typed readers from here. It covers five fragment kinds: a module's `openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml` and its cookies fragment. Readers take a file path (one also takes a root) and never use a cache, so tests can feed scratch trees.
- `scripts/contracts/frontend-links-assembly.ts` — Builds the text of `shared/rules/frontend-links.generated.yaml` from a root YAML file plus one `frontend-links.yaml` per module. It is pure (it only reads files and returns a string), so tests can run it over a scratch tree. The script that writes the output file is `./frontend-links-bundle`. The module that reads a row declares it, and the root file keeps the rows no single module reads.
- `scripts/contracts/frontend-links-bundle.ts` — A `tsx` script that generates `shared/rules/frontend-links.generated.yaml` from a root file plus one `frontend-links.yaml` fragment per module. A module that reads a link or staff page declares it in its own fragment, so the row never outlives the module. It is run via `npm run regenerate`, and with `--check` it asserts that the committed file is not stale. The generated file is read by every backend at boot and by the frontend's router test.
- `scripts/contracts/generate-asyncapi-types.ts` — A CLI script that generates the TypeScript realtime contract types (written to the path given by `--out`) from the bundled root AsyncAPI contract. It uses Modelina to build the TypeScript payload interfaces, and it emits channel/message constants and unions, plus SSE event name and payload maps. It also emits the domain-event name list, payload map and Zod validators, which only the backend uses. It exists so the repo's realtime types always match the contract. The script is a shared script that exists in two copies (frontend and backend), and the copies differ.
- `scripts/contracts/generate-error-codes.ts` — A script that reads `x-error-codes` from the root OpenAPI contract and generates a TypeScript file holding an `ERROR_CODES` constants object and an `ErrorCode` union type derived from it. The script is shared byte-identical between a pair of repos (backend and frontend), and both read the same contract file. It uses constants rather than a Zod enum so that adding a code stays additive and not a breaking contract change.
- `scripts/contracts/generate-permission-vocabulary.ts` — A `tsx` script that generates the permission vocabulary module (actions, subjects, rule ids, set names, scopes, step-up tiers, and the subject-to-actions pair map) from `authorization-keys.generated.yaml`. Each item is emitted as a runtime array plus its union type. The same script and render module exist in both the backend and frontend repos (kept in sync by hand), and each writes a `permission-vocabulary` module beside its other generated contract types.
- `scripts/contracts/generate-redirect-query.ts` — A `tsx` script that reads `openapi.yaml` and generates a TypeScript file listing the closed sets of values a redirect puts in its query string. Every `302` response that declares the vendor key `x-redirect-query` (parameter name to an enum schema) contributes a row, keyed by operation id then parameter. The motivating case is the OAuth callback's `?error=` codes, since the redirect is the only place a client learns why the round trip failed.
- `scripts/contracts/generate-request-content-types.ts` — A `tsx` script that reads the bundled `openapi.yaml` and generates two backend-only files. The script creates both files itself. They are generated output, not hand-written sources. `--out` names the content-types file, which the header places under `api.generated/`. The routes file, `operation-routes.ts`, is written into the same folder.
- `scripts/contracts/generate-shared-rule-schemas.ts` — A `tsx` script, run as part of `npm run regenerate`, that derives two kinds of committed artifacts from the shared rules files. The first is a JSON Schema for each rules file's Zod schema, which a PHP twin can validate against with any JSON Schema library. The second is a `*.generated.ts` file of `as const` TypeScript for rules files that type a union or hold plain numbers, so code imports it instead of reading the YAML. With `--check`, it reports stale files instead of rewriting them.
- `scripts/contracts/generate-upload-types.ts` — A `tsx` script that reads the bundled `openapi.yaml` and generates a TypeScript file exporting the accepted upload media types. Both the backend's `fileFilter` and the frontend's file picker read the generated file, so the contract is the single place the list is written. The script writes under `api.generated/` beside the backend's other generated contract files. The frontend keeps its own copy of the script, which writes under its `contracts/` folder.
- `scripts/contracts/generated-file.ts` — Provides the shared "write-or-verify" tail that every contract generator ends with. A generator hands over the expected file text; this module either writes it to disk or, under `--check`, verifies the on-disk copy matches. The header notes it is a shared script, byte-identical in both repos of the pair.
- `scripts/contracts/image-upload-encoding.ts` — Build-time step that turns a single root-level list of accepted image upload types (`x-image-upload-types`) into per-body OpenAPI 3.1 `encoding.imageUpload.contentType` entries on every multipart request body that has an `imageUpload` part. Declaring the list once avoids hand-copied strings drifting across request bodies. The list is API surface (clients must know what to send); the byte signatures that verify uploads are server internals and live in `shared/rules/images.yaml`.
- `scripts/contracts/openapi-bundle.ts` — Builds the committed REST contract `openapi.yaml` from one standalone OpenAPI document per module (`src/modules/<name>/openapi.yaml`) plus a shared root (`shared/contracts/openapi.root.yaml`). It uses `redocly bundle` rather than concatenation. The bundle is parsed once, each ordered step in `bundleSteps` mutates that single object, and it is stringified once. A step is `(document) => void` and never edits text.
- `scripts/contracts/openapi-document.ts` — The shared foundation for every step that edits the bundled `openapi.yaml`. It defines the document type, the list of HTTP methods an operation can sit under, one parse guard, and one walk over all operations. Types and the method list come from `openapi-types`, so no step keeps its own copy of what an OpenAPI document looks like.
- `scripts/contracts/openapi-extensions.ts` — Lets one module extend another module's open enums, unions and objects from a fragment of its own. A module ships `src/modules/<m>/openapi.<owner>.yaml` with an `x-extends` map plus any new schemas. The owner is a module, or `root` for `shared/contracts/openapi.root.yaml`. This file discovers and validates those fragments, then stages and applies them during the bundle. The owner never names its extensions, and deleting the extending module removes its contribution.
- `scripts/contracts/permission-security.ts` — A bundler step that reads the permission names an operation declares in its OpenAPI `security` requirements (the scopes list of `bearerAuth` / `apiKeyAuth`, e.g. `'display:Payment'`) and writes the error codes those permissions imply into the operation's `x-error-codes`. Fragments therefore never list these codes by hand. Rules are read through the kernel, not copied, so the contract matches the guard's own behaviour.
- `scripts/contracts/permission-vocabulary-render.ts` — The pure half of the permission-vocabulary generator. It reads the closed lists (actions, subjects, rule ids, set names, scopes, step-up tiers, subject-to-action pairs) out of the shared authorization YAML document and renders the TypeScript module that carries them. It does no filesystem access, so tests can exercise it directly. The file is a shared script kept identical by hand in both repos of the pair, and it is deliberately not in `SHARED_FILES`.
- `scripts/contracts/personal-data-assembly.ts` — Builds the schema for the `POST /account/export` data export from declarations that each module makes in its own `openapi.yaml` under `x-personal-data`. The account module's `openapi.yaml` holds only a stub of `AccountExportResponse` (`exportedAt`, `profile`). This file adds one property per declared section to the staged copy of that stub. Removing a module removes its section, so no hand-maintained list exists. The core logic is pure (text and declarations in, text out), and the caller handles disk I/O.
- `scripts/contracts/personas-assembly.ts` — Builds the text of `shared/scenarios/personas.generated.yaml` from a root file plus one per-module persona fragment file. It is pure (reads files, returns a result, writes nothing), so tests can run it over a scratch tree. The script that writes the files is `scripts/contracts/personas-bundle.ts`. Merging is done as text splicing, as in `./authorization-assembly`, so authored comments and Prettier's layout of the `state:` maps are preserved.
- `scripts/contracts/personas-bundle.ts` — A `tsx` script, run via `npm run regenerate`, that builds the demo-persona files from a root YAML file plus one fragment per module. It writes `shared/scenarios/personas.generated.yaml` and a generated TypeScript names file located at `PERSONA_NAMES_FILE`. With `--check`, it asserts that both files are not stale instead of writing them.
- `scripts/contracts/prune-unused.ts` — The last step applied to the bundled OpenAPI document. It removes every component that nothing reaches and every tag no operation uses, so the published contract doesn't keep describing parts of the deployment that were deleted (for example, a security scheme or response that only a removed module's routes used).
- `scripts/contracts/response-headers.ts` — Stamps response headers that no operation writes by hand onto the bundled `openapi.yaml`. The app sets these in middleware before any route runs, so a hand-copied list on every operation would be an unguarded claim that goes stale silently. The two steps run late in `./openapi-bundle`, after the steps that add an operation's own headers, so an operation's own header always wins.
- `scripts/contracts/root-assembly.ts` — Completes the root OpenAPI document from what modules ship on disk. `shared/contracts/openapi.root.yaml` lists only paths no module owns. This file appends every module path as a `$ref`, adds the tags the root lacks, and builds `x-tagGroups` families. Adding a module therefore edits nothing outside its folder. The assembly is pure: it takes text and fragment data and returns text, and the caller handles disk access and bundling.
- `scripts/contracts/run-with-timeout.ts` — A small wrapper around Node's `execFileSync` that enforces a timeout on nested commands. If a child process hangs, it is killed and a descriptive `CommandTimeoutError` is thrown. A hung child therefore fails the hook instead of freezing it.
- `scripts/contracts/section-order.ts` — Provides a pure function that decides the order in which a bundle lists its per-module sections. Keeping sections in their historical positions keeps bundle diffs small (and the PHP twin's and the frontend's). The preferred order is only a preference, not a registry, so nothing needs to be kept in sync by hand.
- `scripts/contracts/shared-rules-render.ts` — The pure, filesystem-free half of the shared-rules code generator. Given a parsed rules document (YAML already loaded and schema-checked) and a `GenerateSpec`, it produces the text of a generated TypeScript module. Keeping it free of I/O lets tests exercise it directly.
- `scripts/contracts/validate-asyncapi.ts` — A standalone `tsx` CLI script that validates one or more AsyncAPI documents using `@asyncapi/parser` with its default Spectral ruleset (`spectral:asyncapi/recommended`). It replaces `asyncapi validate` from the removed `@asyncapi/cli`, keeping the same diagnostics while dropping the CLI's large install size and telemetry. It is run via `npm run lint:asyncapi`.

---
[[target-repo_INDEX|← target-repo index]]
