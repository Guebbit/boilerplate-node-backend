---
source: src/modules/account/index.ts
source_sha256: 721ae58be133c17c00812b66e03ba1673e93076d4b8444d97002344e94d1cc3f
context_sha256: e70f015fc6f96bd74e1dbc1c4d67948f2f232f15e0cbec1f3040b8aebd14b4cf
generated_at: 2026-12-24T23:56:03.822642+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/index.ts

## Purpose
Public barrel for the `account` module. It is the only surface a sibling module may import from. It re-exports the module's published API and deliberately leaves out internal parts.

## Key elements
- `export * from './services'`: publishes the service layer. The header names `accountService` and `twoFactorService` as the way to reach `oauth/` and `two-factor/`.
- `export * from './domain'`: publishes the domain layer.
- `export * from './emails'`: publishes the account email definitions.
- `export * from './events'`: publishes the account events.
- `export type * from './model'`: publishes the model as types only, with no runtime values.

## Relationships
- Re-exports `src/modules/account/domain/index.ts`, `src/modules/account/emails.ts`, `src/modules/account/events.ts`, `src/modules/account/model.ts` and `src/modules/account/services/index.ts`, which are the module's published surface.
- The neighbors in `api-keys` (`src/modules/api-keys/emails.ts`, `src/modules/api-keys/module.ts`, and the integration tests `api-keys.test.ts`, `outcomes.test.ts` and `revoked-by-account.test.ts`) and in `personal-tokens` (`src/modules/personal-tokens/emails.ts`, `src/modules/personal-tokens/module.ts`, and the integration test `revoked-by-account.test.ts`) are sibling-module files linked to this barrel in the dependency graph. They are consumers of the account barrel. The file content doesn't show which symbols they import.

## Notes
- **Not published:**
  - `session/`'s token surface. Every request goes through `src/kernel/authentication.ts` instead.
  - `oauth/` and `two-factor/`, which are reached only through `accountService`/`twoFactorService`.
  - The export build (`services/export*.ts`). It reaches every sibling's data.
- Adding a new `export *` here makes that symbol public to all sibling modules, so check it against the exclusions above.
- The header links to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/account.md#its-neighbourhood` for the rule and for the module's neighbourhood.
