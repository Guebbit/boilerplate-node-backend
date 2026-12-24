---
source: scripts/contracts/fragments.ts
source_sha256: 50b1888610c0d1ca40c89abdfe744304b7e60cfb2403d3cedc24db399e7248cb
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-24T04:15:53.664827+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose
The single place where build steps read a module's contract fragments from disk. It provides typed readers for five fragment kinds (`openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml`, `cookies.yaml`), so each build step doesn't declare its own throwaway type for the few keys it reads. Readers take a file path (or a modules root) and never cache, because tests feed scratch trees and a module-keyed cache would return the wrong tree's data.

## Key elements
- `readOpenApiFragment(file)` / `readModuleFragment(modulesRoot, module)` — parse an OpenAPI-shaped YAML into `OpenApiFragment`. An empty file gives `{}`. The second reader resolves `<modulesRoot>/<module>/openapi.yaml`.
- `OpenApiFragment`, `DeclaredTag`, `DeclaredSection` — loose types with every key optional. They cover `tags`, `paths` (reduced to verb tags and `x-cache`), `components.schemas`, `x-error-codes` and `x-personal-data` (export sections).
- `TAG_FAMILY_OF_TIER` — maps a module tier (`core`, `shop`) to the API-docs family used when a tag has no `x-family`. The scaffolder also writes it into a new module's tags.
- `readAuthorizationFragment(file)` — returns `{ actions, rules, sets }`. If the file is absent, or a key is missing, that part is an empty array. It does no schema validation.
- `readAuthorizationRolesFragment(file)` — parses the file with a strict zod schema (`roles`, `grants`, `describe`, all defaulting to empty). It returns `{ data, document }`, where `document` is the parsed YAML `Document`, so comments can be moved into the root file.
- `readFrontendLinksFragment(file)` — same pattern, with a strict schema of `links`, `staffPages` and `staticPages`.
- `readCookiesFragment(file)` — same pattern, validated with `cookiesFragmentSchema` imported from `src/infrastructure/config/shared-rules/cookies`.
- Types: `AuthorizationRule`, `AuthorizationSet`, `AuthorizationFragment`, `AuthorizationRolesFragment`, `FrontendLinksFragment`, `CookiesFragment`.

## Relationships
- The assembly and bundle steps in the neighbor list (`authorization-assembly.ts`, `authorization-roles-assembly.ts`, `cookies-assembly.ts`, `frontend-links-assembly.ts`, `personal-data-assembly.ts`, `root-assembly.ts`, `openapi-bundle.ts`, `openapi-extensions.ts`, `asyncapi-section-fragments.ts`) are the build-side neighbors that use these readers and types.
- `src/infrastructure/config/shared-rules/cookies.ts` supplies `cookiesFragmentSchema`, the only schema this file imports from `src`.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to the tag-family mapping, which the scaffolder writes into new modules' tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` relates through the `x-cache` field on operations in `OpenApiFragment`.

## Notes
- The three validated readers (roles, frontend links, cookies) throw an `Error` that starts with `[authorization-roles]`, `[frontend-links]` or `[cookies]` and names the file. They throw on either a YAML syntax error (the first error only) or a schema failure.
- The roles schema is strict and `describe:` accepts only `title` and `description`. A module therefore cannot grant a set through `describe:`.
- Each role declaration requires an `after` field, naming the role it follows in the picker.
- `readAuthorizationFragment` is the only reader that tolerates a missing file. The others call `readFileSync` and throw if the file is absent.
- The `as` casts on parsed YAML only narrow `yaml`'s `any`. They don't validate the data.
