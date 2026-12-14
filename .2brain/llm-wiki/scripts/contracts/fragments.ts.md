---
source: scripts/contracts/fragments.ts
source_sha256: ec2dd79d7a14995b66addc89f710c7d208f0079fb7cdeef959ae8575bc213649
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-14T07:10:43.838710+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose
The single place where build steps read a module's contract fragments from disk. Instead of each step declaring its own throwaway type for the few keys it uses, they import typed readers from here. It covers five fragment kinds: a module's `openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml` and its cookies fragment. Readers take a file path (one also takes a root) and never use a cache, so tests can feed scratch trees.

## Key elements
- `readOpenApiFragment(file)` / `readModuleFragment(modulesRoot, module)` — parse an OpenAPI-shaped file (or `<module>/openapi.yaml`) into an `OpenApiFragment`. An empty file yields `{}`.
- `OpenApiFragment`, `DeclaredTag`, `DeclaredSection` — loose, all-optional types covering tags, paths (reduced to `tags` and `x-cache`), `components.schemas`, `x-error-codes` and `x-personal-data`. A tag may carry `x-family`.
- `TAG_FAMILY_OF_TIER` — maps module tier (`core`, `shop`) to the API-docs family (`Core`, `Shop`) used when a tag names none. The scaffolder also uses it for a new module's own tags.
- `readAuthorizationFragment(file)` — returns `{ actions, rules, sets }`. It returns empty arrays if the file is missing or a key is absent. No schema validation.
- `readAuthorizationRolesFragment(file)` — returns `{ data, document }`. Data is validated with a strict zod schema (`roles`, `grants`, `describe`). `describe` accepts only `title` and `description`, so a module cannot grant sets through it. Each role must have an `after` field.
- `readFrontendLinksFragment(file)` — returns `{ data, document }`, validated against a strict schema (`links`, `staffPages`, `staticPages`).
- `readCookiesFragment(file)` — returns `{ data, document }`, validated with `cookiesFragmentSchema` imported from the shared rules.
- Types: `AuthorizationRule`, `AuthorizationSet`, `AuthorizationFragment`, `AuthorizationRolesFragment`, `FrontendLinksFragment`, `CookiesFragment`.

## Relationships
- Imports `cookiesFragmentSchema` from `src/infrastructure/config/shared-rules/cookies.ts`, so the cookie shape is defined there and not duplicated here.
- The assembly and bundle steps are the intended consumers of these readers: `authorization-assembly.ts`, `authorization-roles-assembly.ts`, `cookies-assembly.ts`, `frontend-links-assembly.ts`, `personal-data-assembly.ts`, `root-assembly.ts`, `openapi-bundle.ts`, `openapi-extensions.ts` and `asyncapi-section-fragments.ts`. The `Document` returned by the roles, links and cookies readers is what the bundles use to move nodes (comments included) into the root file.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to `TAG_FAMILY_OF_TIER`, which the scaffolder writes into new modules' tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` is related through the `x-cache` field that `OpenApiFragment` exposes on its operations.

## Notes
- The roles, links and cookies readers parse twice: `parseDocument` for the comment-preserving document, and `toJS()` for validation. YAML errors and schema failures both throw an `Error` prefixed with `[authorization-roles]`, `[frontend-links]` or `[cookies]` plus the file path.
- `readOpenApiFragment` and `readAuthorizationFragment` cast the parsed YAML with `as` and do no runtime validation. Only the roles, links and cookies readers are checked.
- Only `readAuthorizationFragment` tolerates a missing file. The others throw from `readFileSync`.
