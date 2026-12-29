---
source: src/modules/webhooks/secret-routes.ts
source_sha256: b8165ce9625183703914fbf62cc2f79049485ea9a7865807e299eefdcf84a0a8
context_sha256: d8e7b0ff326e6ee58092886cdba75ee39b3e54c98d12d63cf7730eeeb162c808
generated_at: 2026-12-29T06:40:16.847516+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/secret-routes.ts

## Purpose
Defines a dedicated Express router for `GET /webhooks/subscriptions/:id/secrets/:secretId`, the only endpoint that returns a stored webhook signing secret. It is separate from the main webhooks router because it needs `isAuth` rather than `isAuthOrCredential`. The `read:WebhookSecret` permission is `credential: false`, so neither API keys nor personal tokens may read a secret.

## Key elements
- `router`: the exported Express `Router`. It has one route, `GET /subscriptions/:id/secrets/:secretId`.
- The route's middleware chain, in order:
  1. `getAuth`
  2. `isAuth`
  3. `noStore`, which keeps the response out of caches
  4. `requirePermission('read', 'WebhookSecret')`
  5. `requireFreshAuth('critical', { methods: ['otp'] })`, which requires a recent sign-in confirmed with a one-time code
  6. `getWebhookSubscriptionSecret`, the controller

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuth`, `requirePermission` and `requireFreshAuth`.
- `@infrastructure/http/middlewares/cache` supplies `noStore`.
- `./controllers/get-subscription-secret` supplies the handler `getWebhookSubscriptionSecret`.
- `module.ts` is a neighbor in the dependency graph. The header says this router is mounted after the one in `./routes`.
- `tests/unit/secret-routes.test.ts` and `tests/cross-cutting/step-up-auth-routes.test.ts` are the related tests.

## Notes
- The router is mounted after the `./routes` router, which admits both API keys and personal tokens. A credential-authenticated request for this path falls through to this router, and `isAuth` answers it 401.
- The guards are attached to the route and not to the router with `router.use`. A key calling any other `/webhooks` path therefore still reaches the earlier router and gets its own answer, not a 401 from here.
- `requireFreshAuth` is mounted by hand. The comment says the fresh sign-in asks for a code, and a rule's `stepUp` cannot express that.
- Further background is in `docs/modules/webhooks.md#reading-a-secret-again`.
