---
source: src/modules/webhooks/tests/contract/schema-drift.contract.test.ts
generated_at: 2026-12-19T06:26:49.338850+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/contract/schema-drift.contract.test.ts

## Purpose
A contract test that keeps two hand-maintained OpenAPI schemas in sync: `WebhookSubscription` and `WebhookSubscriptionCreated`. The second restates the first's properties flat instead of composing them with `allOf`. Two sibling schemas that each declare `additionalProperties: false` are a JSON Schema trap, and the orval-generated Zod schemas used as the judge in this repo's contract tests can't compose two closed siblings either. Nothing else keeps the two property lists aligned, so this test fails when they diverge.

## Key elements
- `CREATED_ONLY_FIELDS` is a `Set` of the fields `WebhookSubscriptionCreated` may add beyond `WebhookSubscription`: `secret` and `newSecret`.
- `ObjectSchema` is a local interface describing the part of a schema the test reads: `properties` and an optional `required` list.
- `spec` is the webhooks module's own `openapi.yaml` fragment, read with `readFileSync` and parsed with `yaml`. The path is resolved relative to the test directory.
- `subscription` and `created` are `components.schemas.WebhookSubscription` and `components.schemas.WebhookSubscriptionCreated` from `spec`.
- The `describe` block has three tests:
  - **Missing properties:** `created` must carry every `WebhookSubscription` property.
  - **Extra properties:** `created` may add no property outside `CREATED_ONLY_FIELDS`.
  - **Required fields:** `created.required` and `subscription.required` must be equal as sets.

## Relationships
The file has no dependency-graph neighbors and imports no other project modules. It uses only `node:fs`, `node:path` and `yaml`, and it loads the module's `openapi.yaml` as data at runtime.

## Notes
- It reads the module's own `openapi.yaml` fragment, never the generated root bundle.
- It compares property names and `required` lists only. It does not check property types or other constraints.
- Adding a new created-only field to `WebhookSubscriptionCreated` requires updating `CREATED_ONLY_FIELDS`, or the "adds no property" test fails.
- `describe`, `it` and `expect` are used without imports, so they come from a global test runner.
