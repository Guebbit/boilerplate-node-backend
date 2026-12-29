---
source: scripts/contracts/fragments.ts
source_sha256: 28ebe31a7c7f2fa6023340d4769c045211727a535f60162a756038da933d007c
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-29T05:51:07.646245+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose
The single place where build steps read a module's contract fragments from disk. It provides typed readers for five fragment kinds (`openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml`, `cookies.yaml`), so each build step doesn't declare its own throwaway type for the few keys it uses. Readers take a file path (or a modules root) and never cache. Tests can therefore feed scratch trees without a module-keyed cache answering for the wrong one.

## Key elements
- `DeclaredTag`, `DeclaredSection`, `OpenApiFragment`: types for the parts of an `openapi.yaml` the build looks at. Every key is optional. They cover `tags`, `paths` (reduced to tags and `x-cache`), `components.schemas` and `securitySchemes`, `x-error-codes`, and `x-personal-data`.
- `TAG_FAMILY_OF_TIER`: maps a module tier (`core`, `shop`) to the API-docs family its tags fall under when a tag has no `x-family`. The scaffolder also writes it into new modules' tags.
- `readOpenApiFragment(file)`: parses a YAML file with no validation. An empty file gives `{}`.
- `readModuleFragment(modulesRoot, module)`: reads `<modulesRoot>/<module>/openapi.yaml` through `readOpenApiFragment`.
- `AuthorizationRule`, `AuthorizationSet`, `AuthorizationFragment`, `readAuthorizationFragment(file)`: return `{ actions, rules, sets }`. A missing file or a missing key gives empty arrays. There is no schema validation.
- `AuthorizationRolesFragment`, `readAuthorizationRolesFragment(file)`: reads `authorization-roles.yaml`, validated by a strict zod schema (`roles`, `grants`, `describe`, each defaulting to empty). Returns `{ data, document }`.
- `FrontendLinksFragment`, `readFrontendLinksFragment(file)`: reads `frontend-links.yaml`, validated by a strict schema (`links`, `staffPages`, `staticPages`, each defaulting to empty). Returns `{ data, document }`.
- `CookiesFragment`, `readCookiesFragment(file)`: reads `cookies.yaml`, validated with `cookiesFragmentSchema` imported from the shared rules. Returns `{ data, document }`.

## Relationships
- `src/infrastructure/config/shared-rules/cookies.ts` supplies `cookiesFragmentSchema`, which defines the shape of `CookiesFragment`.
- The assembly and bundle steps in `scripts/contracts/` sit next to this file in the graph: `authorization-assembly.ts`, `authorization-roles-assembly.ts`, `cookies-assembly.ts`, `frontend-links-assembly.ts`, `personal-data-assembly.ts`, `root-assembly.ts`, `openapi-bundle.ts`, `openapi-extensions.ts` and `asyncapi-section-fragments.ts`. The file's own docs describe it as the shared reading door for these build steps. The returned YAML `document`s are meant to be moved, comments included, into the root files by the roles, links and cookies bundles.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to the scaffolder. The only link visible here is that `TAG_FAMILY_OF_TIER` is also what the scaffolder writes into a new module's tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` is related. The fragment's `paths` type carries `x-cache` for cache-policy checks.

## Notes
- Only the roles, links and cookies readers validate their input. The OpenAPI and authorization readers just cast the parsed YAML, so a malformed file is not caught here.
- The validated readers throw an `Error` prefixed with `[authorization-roles]`, `[frontend-links]` or `[cookies]` plus the file path. They report either the first YAML parse error or the zod-prettified shape error.
- The roles schema is strict, and `describe:` entries accept only `title` and `description`. A module therefore cannot grant a set through `describe`.
- Each role in a module's roles fragment requires an `after` field naming the role it follows in the picker.
- `readAuthorizationFragment` tolerates an absent file. The roles, links and cookies readers do not check for existence, so a missing file would fail at `readFileSync`.
