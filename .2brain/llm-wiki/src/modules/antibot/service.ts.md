---
source: src/modules/antibot/service.ts
source_sha256: c7fe34220ebf2976def01596abd34dd5ccfc4b318b361129f5f1fd71a285f946
context_sha256: de8db32ce8e5885dd1ca22430a712c5bcb16cbd9a80d1ff5b970ff919e67919e
generated_at: 2026-12-14T11:44:03.038858+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/service.ts

## Purpose
Supplies the antibot module's contribution to `GET /config`. It reports which human-challenge provider is active, the public parameters the client needs to render that provider's widget, and a summary of the other antibot "rungs" (identity budgets and email policy).

## Key elements
- `antibotService.config()` is the only export. It returns a `Promise<AntibotConfig>` with this shape:
  - `provider`: the active provider's `name`.
  - `parameters`: the result of `provider.publicParameters(CHALLENGE_URL)`.
  - `rungs.identityBudgets`: always `true`.
  - `rungs.emailPolicy`: the result of `resolveEmailPolicy()`.
- `CHALLENGE_URL` is the private constant `'/antibot/challenge'`. It is the module's own route, which self-hosted providers use to hand out their widget.

## Relationships
- `src/infrastructure/adapters/antibot-providers/index.ts` supplies `resolveHumanChallengeProvider`, which picks the provider.
- `src/infrastructure/adapters/antibot.ts` supplies `resolveEmailPolicy`.
- `src/types/index.ts` supplies the `AntibotConfig` type (imported as `@types`).
- `src/modules/antibot/module.ts` defines the module's `basePath`, which `CHALLENGE_URL` must match.
- `src/modules/antibot/index.ts` is a neighbor in the same module.
- `src/modules/antibot/tests/unit/service.test.ts` is the unit test file for this service.

## Notes
- Resolution runs inside a promise chain (`Promise.resolve().then(...)`). Synchronous throws from the resolvers therefore become rejections instead of escaping the call.
- `config` rejects if `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` names something this build doesn't have. The caller is expected to answer that with a server error.
- The default `none` provider returns an empty parameter map, which means "render nothing".
- The challenge URL is defined here, not in the provider adapter, because an adapter must not know its own mount path.
- `CHALLENGE_URL` is documented as matching the module's `basePath` plus the `/challenge` route. If either changes, it must be updated by hand, since nothing in this file links them.
