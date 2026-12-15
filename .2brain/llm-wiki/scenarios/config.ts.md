---
source: scenarios/config.ts
source_sha256: 82d903e501f493b18806b6f21ddae25bd822ece624a979a88431472d000b739f
context_sha256: 7762453cd13be6af403af0f1925a3a74b0cf7b5e65b804c79ee6747c2a7da942
generated_at: 2026-12-14T09:50:38.716486+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/config.ts

## Purpose

Defines the config slices for the seeder and the demo: the `NODE_SEED_*` password and TOTP-secret variables, each with a committed, public fallback, plus the address of the demo webhook sink. These are not part of the app's boot gate (the seeder is a script and production has none of these variables), but they are read through the same config layer, so a blank value means "unset" here too.

## Key elements

- `seedPasswordsConfig`: a `defineConfig` slice named `scenario-seeds`. It declares one sensitive `text` field per account password, and each defaults to that account's `defaultPassword` from the personas data.
  - Twelve fixed variables: `NODE_SEED_ADMIN_PASSWORD`, `NODE_SEED_USER_PASSWORD`, `NODE_SEED_EDITOR_PASSWORD`, `NODE_SEED_MODERATOR_PASSWORD`, `NODE_SEED_UNVERIFIED_PASSWORD`, `NODE_SEED_TWO_FACTOR_PASSWORD`, `NODE_SEED_PENDING_EMAIL_PASSWORD`, `NODE_SEED_BANNED_PASSWORD`, `NODE_SEED_SECOND_USER_PASSWORD`, `NODE_SEED_MANAGER_PASSWORD`, `NODE_SEED_SUPPORT_PASSWORD` and `NODE_SEED_OPERATOR_PASSWORD`.
  - Further variables are generated for every name in `MODULE_PERSONA_NAMES` (accounts declared by modules).
  - `NODE_SEED_STAFF_TOTP_SECRET`, the one authenticator secret shared by all armed accounts. It defaults to `personas.staffTotpSecret`.
- `seedPasswords()`: calls `seedPasswordsConfig()` and returns a `Record<PersonaName, string>` of each account's password. It looks up every name in `PERSONA_NAMES` by the variable `passwordVariable` derives. The value is the env override if set, otherwise the committed default.
- `demoSinkConfig`: a `defineConfig` slice named `scenario-webhook-sink` with a single `text()` field, `NODE_WEBHOOK_DEMO_SINK_URL`.
- `passwordVariable(name)` (module-private): converts a camelCase persona name to `NODE_SEED_<UPPER_SNAKE>_PASSWORD`. For example, `twoFactor` becomes `NODE_SEED_TWO_FACTOR_PASSWORD`.
- `seedPassword(fallback)` (module-private): builds a `text({ default, sensitive: true })` field.

## Relationships

- `./personas-schema` supplies `personas` (the `accounts` map, each with a `defaultPassword`, and `staffTotpSecret`) and the `PersonaName` type.
- `src/infrastructure/config/define.ts` provides `defineConfig`, and `src/infrastructure/config/fields.ts` provides `text`.
- `scenarios/webhooks.ts` is a neighbor, and the source says the seeder reads `demoSinkConfig` to point the webhook subscription it writes at the sink.
- `scenarios/accounts.ts` is a neighbor. The module doc says `seedPasswords` returns passwords by the name a journey asks for.
- The source also says the development doubles read `demoSinkConfig`. They exempt the sink's origin from the SSRF address check.

## Notes

- The fallback passwords are public on purpose. The file says `scenario:apply` refuses to run outside development/test, which is what keeps them away from any database other than a developer's or CI's.
- Module-declared accounts are handled by a cast to `Record<ModulePasswordVariable, ...>`. `moduleNames` is typed as `readonly PersonaName[]` because the generated list is `readonly []` in a build with no such module. `seedPasswords` reads every account, including built-in ones, through `passwordVariable`, so no empty record needs special typing.
- `passwordVariable` only inserts `_` before capital letters, so persona names must be camelCase for the variable names to match the fixed ones above.
- `demoSinkConfig` has no default. The sink URL is unset unless provided.
- Production code must never read `demoSinkConfig`.
- Linked doc: `docs/modules/users.md#demo-accounts`.
