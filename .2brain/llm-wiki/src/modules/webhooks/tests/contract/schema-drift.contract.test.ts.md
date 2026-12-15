---
source: src/modules/webhooks/tests/contract/schema-drift.contract.test.ts
generated_at: 2026-12-14T12:42:00.769043+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/contract/schema-drift.contract.test.ts

## Purpose
A contract test that guards against drift between two hand-maintained schemas in the webhooks module's OpenAPI fragment: `WebhookSubscription` and `WebhookSubscriptionCreated`. `WebhookSubscriptionCreated` restates the subscription's fields flat instead of composing it with `allOf`. Two sibling schemas that each declare `additionalProperties: false` are a JSON Schema trap, and the orval-generated Zod schemas used as the judge in this repo's contract tests can't compose two closed siblings either. Nothing else keeps the two property lists in sync, so this test fails when they diverge.

## Key elements
- `CREATED_ONLY_FIELDS`: a `Set` of the fields `WebhookSubscriptionCreated` may add on top of `WebhookSubscription` (`secret`, `newSecret`).
- `ObjectSchema`: a minimal interface for the slice of a JSON schema the test reads (`properties`, optional `required`).
- `spec`: the webhooks module's own `openapi.yaml`, located two directories above this file (`../../openapi.yaml` relative to `__dirname`), read with `readFileSync` and parsed with `yaml`.
- `subscription` and `created`: the `WebhookSubscription` and `WebhookSubscriptionCreated` schemas taken from `components.schemas`.
- The `describe` block "WebhookSubscriptionCreated mirrors WebhookSubscription" has three tests:
  - `created` carries every property of `subscription`.
  - `created` has no property beyond those in `subscription` plus `CREATED_ONLY_FIELDS`.
  - `created.required` and `subscription.required` are equal as sets, so order is ignored.

## Relationships
The dependency graph lists no neighbors, and the file imports only Node built-ins (`node:fs`, `node:path`) and the `yaml` package. At runtime it reads the module's OpenAPI fragment from disk rather than importing it.

## Notes
- It deliberately reads the module's own OpenAPI fragment, not the generated root bundle.
- Adding a field to `WebhookSubscriptionCreated` that isn't on `WebhookSubscription` requires adding it to `CREATED_ONLY_FIELDS`. Otherwise the second test fails.
- `describe`, `it` and `expect` are used as globals with no import.
- The `required` check compares `created.required` with `subscription.required` as sets. If both are undefined, `new Set(undefined)` gives two empty sets, which compare equal.
