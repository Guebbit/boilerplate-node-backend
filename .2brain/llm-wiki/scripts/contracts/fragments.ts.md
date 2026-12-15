---
source: scripts/contracts/fragments.ts
source_sha256: ec2dd79d7a14995b66addc89f710c7d208f0079fb7cdeef959ae8575bc213649
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-14T10:00:08.319974+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose
The single place where build steps read a module's contract fragments from disk. Instead of each step declaring its own throwaway type for the few keys it cares about, they share these typed readers. There are five fragment kinds: `openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml` and `cookies.yaml`. Readers take a file path (one also takes a modules root) and never use a cache, so tests can feed scratch trees.

## Key elements
- `DeclaredTag`, `DeclaredSection`, `OpenApiFragment`: loose, all-optional shapes for an OpenAPI fragment's `tags`, `paths` (reduced to tags and `x-cache`), `components.schemas`, `x-error-codes` and `x-personal-data`.
- `TAG_FAMILY_OF_TIER`: maps a module tier (`core`, `shop`) to the API-docs family used when a tag has no `x-family`. The scaffolder also writes it into new modules' tags.
- `readOpenApiFragment(file)`: parses YAML and returns `{}` for an empty file. It does not check that the file exists.
- `readModuleFragment(modulesRoot, module)`: reads `<modulesRoot>/<module>/openapi.yaml`.
- `AuthorizationRule`, `AuthorizationSet`, `AuthorizationFragment`, `readAuthorizationFragment(file)`: return `{actions, rules, sets}`. A missing file or missing keys give empty arrays. There is no schema validation.
- `AuthorizationRolesFragment`, `readAuthorizationRolesFragment(file)`: zod-validated with strict objects. Roles carry `name`, `scope` (`tenant` or `platform`), `title`, `description`, `assignable`, `sets` and `after`. It also has `grants` and `describe`, and `describe` is title and description only. Returns `{data, document}`.
- `FrontendLinksFragment`, `readFrontendLinksFragment(file)`: zod-validated with `links`, `staffPages` and `staticPages`. Returns `{data, document}`.
- `CookiesFragment`, `readCookiesFragment(file)`: validated against `cookiesFragmentSchema`, imported from `src/infrastructure/config/shared-rules/cookies`. Returns `{data, document}`.

## Relationships
- `openapi-bundle.ts`, `openapi-extensions.ts`, `asyncapi-section-fragments.ts`, `personal-data-assembly.ts` and `root-assembly.ts` sit alongside this file in the contracts build. The OpenAPI-shaped types (`OpenApiFragment`, `DeclaredTag`, `DeclaredSection`) and `TAG_FAMILY_OF_TIER` fit their needs.
- `authorization-assembly.ts`, `authorization-roles-assembly.ts`, `frontend-links-assembly.ts` and `cookies-assembly.ts` are the bundlers for the matching fragment kinds. The roles, links and cookies readers return the parsed `Document` so those bundlers can move nodes and comments into the root file.
- `src/infrastructure/config/shared-rules/cookies.ts` supplies the cookies schema, so the runtime rules and the build-time reader validate the same shape.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to the tier-to-family mapping. The scaffolder writes `TAG_FAMILY_OF_TIER` values into a new module's own tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` relates to the `x-cache` field kept on operations in `OpenApiFragment`.

## Notes
- The three validated readers (roles, links, cookies) throw an `Error` prefixed `[authorization-roles]`, `[frontend-links]` or `[cookies]` and naming the file. They throw on YAML parse errors, reporting only the first, and on schema failures, formatted with `z.prettifyError`.
- The plain readers (`readOpenApiFragment`, `readAuthorizationFragment`) cast the parsed YAML without validating it.
- `readAuthorizationFragment` tolerates an absent file. The other four readers call `readFileSync` and will throw if the file is missing.
- The roles schema's `after` field names the role a module's role follows in the picker.
