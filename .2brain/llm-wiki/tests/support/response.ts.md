---
source: tests/support/response.ts
source_sha256: c58a0c14381ef8f80f601387a459b44a9e83ac9caeaf2ea43172c127c2f7d280
context_sha256: b00d462802901be294b4847f150f53225e542aa4f3d0b0ccf150dced26c0b7a7
generated_at: 2026-12-14T13:30:03.854930+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/response.ts

## Purpose
Test helpers that narrow a service result of type `ResponseSuccess<T> | ResponseReject` to one arm without an inline `as` cast at each call site. Each helper asserts the arm first, so a response that took the wrong branch fails on that fact. A bare cast would instead let the test read a property of the other arm and fail later as `undefined`.

## Key elements
- `asReject(response)` expects `response.success` to be `false`, then returns the value typed as `ResponseReject`.
- `asSuccess<T>(response)` expects `response.success` to be `true`, then returns the value typed as `ResponseSuccess<T>`. `data` is already required on `ResponseSuccess`, so no further check is made.

## Relationships
- Imports the types `ResponseReject` and `ResponseSuccess` from `src/infrastructure/http/response.ts`. This is a type-only import.
- The listed integration tests are its consumers. They are in the account module (`export`, `mail-recipient-budget`, `reset-terms`, `self-service`, `service`), the notes module (`capabilities`, `service`) and the webhooks module (`reencrypt`). They use these helpers to narrow service results before asserting on them.

## Notes
- The helpers call the global `expect` and import nothing for it. They only work inside a test runner that provides `expect` globally.
- After the `expect` call, the narrowing is still an `as` cast. The runtime assertion is what makes the cast safe.
