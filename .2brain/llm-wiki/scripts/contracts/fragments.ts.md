---
source: scripts/contracts/fragments.ts
source_sha256: 28ebe31a7c7f2fa6023340d4769c045211727a535f60162a756038da933d007c
context_sha256: ec867f3c097598ac6a418c1582104f7e71f75ccaac6022001d28911da958192d
generated_at: 2026-12-29T05:04:30.313845+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fragments.ts

## Purpose

The single place build steps read a module's contract fragments from disk. It gives each of the five fragment kinds one typed reader, so build steps don't each declare a throwaway type for the few keys they use. The kinds are `openapi.yaml`, `authorization.yaml`, `authorization-roles.yaml`, `frontend-links.yaml` and `cookies.yaml`. Readers take a file path (one also takes a root) and never use a cache, because tests feed scratch trees and a module-keyed cache would answer for the wrong tree.

## Key elements

- **`OpenApiFragment`, `DeclaredTag`, `DeclaredSection`**: loose, all-optional types for an `openapi.yaml`. They cover `tags`, `paths` (reduced to tags and `x-cache`), `components.schemas` and `securitySchemes`, `x-error-codes`, and `x-personal-data` export sections. A tag may carry `x-family`.
- **`TAG_FAMILY_OF_TIER`**: maps module tier to API-docs family (`core` → `Core`, `shop` → `Shop`). It is the default family when a tag names none, and the scaffolder also writes it into new modules' tags.
- **`readOpenApiFragment(file)`**: parses any OpenAPI-shaped file. An empty file gives `{}`.
- **`readModuleFragment(modulesRoot, module)`**: reads `<modulesRoot>/<module>/openapi.yaml`.
- **`AuthorizationFragment`, `AuthorizationRule`, `AuthorizationSet`**: the shape of an `authorization.yaml`: `actions`, `rules` and `sets`.
- **`readAuthorizationFragment(file)`**: returns empty `actions`, `rules` and `sets` if the file is missing, and defaults any missing key to `[]`. It does no validation.
- **`AuthorizationRolesFragment`, `readAuthorizationRolesFragment(file)`**: validated with a strict zod schema covering `roles`, `grants` and `describe`. Each role needs a non-empty `after`, the role it follows in the picker. `describe` entries accept only `title` and `description`. Returns `{ data, document }`.
- **`FrontendLinksFragment`, `readFrontendLinksFragment(file)`**: validated with a strict schema covering `links`, `staffPages` and `staticPages`. Returns `{ data, document }`.
- **`CookiesFragment`, `readCookiesFragment(file)`**: validated with `cookiesFragmentSchema`, which is imported rather than defined here. Returns `{ data, document }`.

## Relationships

- `src/infrastructure/config/shared-rules/cookies.ts` supplies `cookiesFragmentSchema`, the schema `readCookiesFragment` validates against.
- The `*-assembly.ts` and bundle steps in `scripts/contracts/` use these readers to get module fragments. Those are the authorization, authorization-roles, cookies, frontend-links, personal-data and root assemblies, plus `openapi-bundle.ts`, `openapi-extensions.ts` and `asyncapi-section-fragments.ts`. The `Document` returned by the roles, links and cookies readers is what the corresponding bundles use to move nodes, comments included, into the root file.
- `scripts/scaffold/apply.ts` and `scripts/scaffold/templates-contract.ts` relate to `TAG_FAMILY_OF_TIER`. The scaffolder writes it into a new module's tags.
- `tests/cross-cutting/cache-policy-declared.test.ts` is a graph neighbour. The `paths` type exposes `x-cache` per operation, which fits a cache-policy check, but the file doesn't show how the test uses it.

## Notes

- Roles, links and cookies readers return both validated data and the parsed `yaml` `Document`. The Document keeps comments, so bundles can move nodes verbatim.
- These three readers throw errors prefixed `[authorization-roles]`, `[frontend-links]` or `[cookies]` and naming the file. YAML syntax errors report only the first message. Schema errors use `z.prettifyError`.
- The OpenAPI and authorization readers are unvalidated. They cast the parsed YAML to the interface, so the types are only a convenience.
- `readAuthorizationFragment` tolerates a missing file. The other readers read unconditionally and throw if the file is absent.
- The roles and links schemas use `z.strictObject`, so unknown keys are rejected.
