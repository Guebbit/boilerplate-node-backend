---
source: src/modules/users/metrics.ts
source_sha256: bf13fee8634be56ae963e0a379ba986b2c2a2801691b1e921a3779e0f44be12d
context_sha256: f3b656709e5077102f03deeaa9399b42eaa4c23a2cbd6eca20bd8b090c701f5a
generated_at: 2026-12-14T12:18:44.207039+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/metrics.ts

## Purpose
Defines the users module's domain Prometheus counter and registers it on the shared `metricsRegistry`. It exists to back the `UserPhoneUnreadable` alert (defined in `./alerts.yaml`). Background is in `docs/modules/users.md#a-phone-that-cannot-be-read`.

## Key elements
- `usersPhoneUnreadableTotal`: a `prom-client` `Counter` named `users_phone_unreadable_total`. It counts stored phone numbers that could not be decrypted when an account was read. It has no labels.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`. The counter is registered there through `registers: [metricsRegistry]`, not on the `prom-client` default registry.
- `src/modules/users/presenter.ts` and `src/modules/users/tests/unit/presenter.test.ts`: the dependency graph lists both as neighbors. This file doesn't reference either, so how they use the counter isn't visible here. The "account read" in the counter's help text suggests the presenter increments it.

## Notes
- There are deliberately no labels. The affected person appears in the log line and never in a metric series.
- The counter is zero from startup, so `increase()` in the alert can see the first occurrence.
