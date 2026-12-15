---
source: src/modules/account/index.ts
source_sha256: 721ae58be133c17c00812b66e03ba1673e93076d4b8444d97002344e94d1cc3f
context_sha256: ae15aff3eb013c2a6a87e6b9080de0c6fc387caaeba6b69cac0854a4a612c665
generated_at: 2026-12-14T11:14:08.437195+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/index.ts

## Purpose
Public barrel for the account module. Per its header comment, it is the only surface a sibling module may import. It re-exports the parts of the module that are meant to be public and deliberately leaves the rest out.

## Key elements
- `export * from './services'`: the module's services. The header names `accountService` and `twoFactorService` as the way to reach `oauth/` and `two-factor/`.
- `export * from './domain'`: the domain layer.
- `export * from './emails'`: the account emails.
- `export * from './events'`: the account events.
- `export type * from './model'`: type-only re-export of the model. No runtime values are exposed from it.

## Relationships
- Re-exports `src/modules/account/domain/index.ts`, `src/modules/account/emails.ts`, `src/modules/account/events.ts`, `src/modules/account/model.ts` and `src/modules/account/services/index.ts`. The file contains no logic of its own.
- Nothing in the graph shows that the neighbors in `api-keys` import this barrel. They are listed as neighbors, and the barrel rule says sibling modules should import through this file. Those neighbors are `src/modules/api-keys/emails.ts`, `src/modules/api-keys/module.ts` and the two integration tests, `src/modules/api-keys/tests/integration/api-keys.test.ts` and `src/modules/api-keys/tests/integration/outcomes.test.ts`.

## Notes
- Deliberately not published:
  - `session/`'s token surface. Every request goes through `src/kernel/authentication.ts` instead.
  - `oauth/` and `two-factor/` internals. They are reached only via `accountService` and `twoFactorService`.
  - The export build (`services/export*.ts`). It reaches every sibling's data.
- If you add something here, it becomes part of the module's public contract. Check it against the exclusions above first.
- Related docs, linked from the header: `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` and `docs/modules/account.md#its-neighbourhood`.
