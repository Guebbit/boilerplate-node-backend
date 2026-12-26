---
source: src/modules/webhooks/tests/contract/schema-drift.contract.test.ts
source_sha256: 6d4d572100f3658d852844f1a18b5fb4316687fcb961b6818396a264b7dd9531
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-25T00:40:25.913882+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/contract/schema-drift.contract.test.ts

## Purpose
A contract test that keeps two hand-maintained OpenAPI schemas in sync: `WebhookSubscription` and `WebhookSubscriptionCreated`. `WebhookSubscriptionCreated` restates all of `WebhookSubscription`'s fields flat instead of composing it with `allOf`. Two closed siblings (`additionalProperties: false`) are a JSON Schema trap, and the orval-generated Zod schemas that judge this repo's contract tests can't compose them either. Nothing else enforces the duplication, so this test fails when the two property lists diverge.

## Key elements
- `CREATED_ONLY_FIELDS` — a set of the fields `WebhookSubscriptionCreated` may add on top of the base schema: `secret` and `newSecret`.
- `ObjectSchema` — a minimal interface with `properties` and an optional `required` list. It is the only part of a schema the test reads.
- `spec` — the webhooks module's own `openapi.yaml` fragment (resolved relative to the test directory), parsed with `yaml`. It is not the generated root bundle.
- `subscription` / `created` — `components.schemas.WebhookSubscription` and `components.schemas.WebhookSubscriptionCreated` from that spec.
- Three tests in the `WebhookSubscriptionCreated mirrors WebhookSubscription` suite:
  - Every `WebhookSubscription` property must also exist in `WebhookSubscriptionCreated`.
  - `WebhookSubscriptionCreated` may add no property beyond `CREATED_ONLY_FIELDS`.
  - Both schemas must have the same set of `required` fields. The comparison ignores order.

## Relationships
No graph neighbors, and the test imports no other source files. At runtime it reads the module's `openapi.yaml` from disk. Its header mentions the orval-generated Zod contract support code only as the reason the schemas can't be composed.

## Notes
- If a field is added to `WebhookSubscription`, it must also be added to `WebhookSubscriptionCreated` in `openapi.yaml`.
- A new field that only the creation response returns must be added to `CREATED_ONLY_FIELDS`, or the second test fails.
- The required-fields check is strict equality. A created-only field such as `secret` therefore can't be listed as `required` in just one of the schemas without failing the test.
- The test checks property names and the `required` list only. It doesn't compare property types or other constraints.
- The header names `unevaluatedProperties` as a possible alternative that would avoid the duplication, but it is ruled out by the Zod-based contract judging.
