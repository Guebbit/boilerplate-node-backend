---
source: scripts/contracts/fragments.ts
source_sha256: 50b1888610c0d1ca40c89abdfe744304b7e60cfb2403d3cedc24db399e7248cb
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-24T23:30:33.974112+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose
The single place the contract build steps read a module's own contract fragments off disk. It gives each of the five fragment kinds one typed reader, so build steps don't each declare a throwaway type for the few keys they use. Readers take a file path (one also takes a root) and never cache, because tests feed scratch trees and a module-keyed cache would return answers for the wrong tree.

## Key elements
- **`OpenApiFragment`, `DeclaredTag`, `DeclaredSection`**: loose types for a module's `openapi.yaml`. Every key is optional: `tags`, `paths` (reduced to each operation's `tags` and `x-cache`), `components.schemas`, `x-error-codes`, `x-personal-data`. A tag may carry `x-family`.
- **`TAG_FAMILY_OF_TIER`**: maps a module tier (`core`, `shop`) to the API-docs family (`Core`, `Shop`). It applies when a tag names no family. The scaffolder also writes it into new modules' tags.
- **`readOpenApiFragment(file)`**: parses a YAML file and returns `{}` if it is empty. It does no validation and only casts.
- **`readModuleFragment(modulesRoot, module)`**: reads `<modulesRoot>/<module>/openapi.yaml`.
- **`AuthorizationFragment`** (with `AuthorizationRule`, `AuthorizationSet`) and **`readAuthorizationFragment(file)`**: returns `actions`, `rules` and `sets`. If the file is missing, or a key is absent, that key is an empty array. It does no validation.
- **`AuthorizationRolesFragment`** and **`readAuthorizationRolesFragment(file)`**: a strict zod schema covering `roles` (each with a required `after`), `grants` and `describe` (title and description only). Returns `{ data, document }`.
- **`FrontendLinksFragment`** and **`readFrontendLinksFragment(file)`**: a strict zod schema covering `links`, `staffPages` and `staticPages`. Returns `{ data, document }`.
- **`CookiesFragment`** and **`readCookiesFragment(file)`**: validated against `cookiesFragmentSchema`, which is imported from `src/infrastructure/config/shared-rules/cookies`. Returns `{ data, document }`.

## Relationships
- The roles, frontend-links and cookies readers return the parsed `yaml` `Document` next to the validated data. The matching assembly/bundle steps (`authorization-roles-assembly.ts`, `frontend-links-assembly.ts`, `cookies-assembly.ts`) use it to move nodes, comments included, into the root file.
- `authorization-assembly.ts`, `openapi-bundle.ts`, `openapi-extensions.ts`, `asyncapi-section-fragments.ts`, `personal-data-assembly.ts` and `root-assembly.ts` are the other contract build steps in the graph. They are the intended consumers of the readers and types here.
- `src/infrastructure/config/shared-rules/cookies.ts` owns the cookies schema, so the cookie rules are defined once in the app and reused here.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to `TAG_FAMILY_OF_TIER`, which the scaffolder writes into a new module's own tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` relates through the `x-cache` field on `OpenApiFragment` operations.

## Notes
- The OpenAPI and authorization readers only cast with `as` after parsing, so shape errors surface later in whichever step uses the data. The roles, links and cookies readers validate.
- Validation errors are prefixed `[authorization-roles]`, `[frontend-links]` or `[cookies]` and name the file. The first YAML parse error is reported, and schema errors are formatted with `z.prettifyError`.
- `readAuthorizationFragment` tolerates a missing file, but the three validated readers use `readFileSync` directly, so a missing file throws.
- The roles schema's `describe:` entries accept only `title` and `description`, so a module can't hand out a set through that path.
- YAML is parsed with the `yaml` package (YAML 1.2).
