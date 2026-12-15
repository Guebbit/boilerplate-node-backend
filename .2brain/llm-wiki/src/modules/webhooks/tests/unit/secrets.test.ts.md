---
source: src/modules/webhooks/tests/unit/secrets.test.ts
source_sha256: 51d06ed54c8e50697e9c6d87e9342f6c2e62a5eef5871872c66aaa6b1b190df4
context_sha256: aa3137ca307b2d38b18ea1b65346da806b53c7c9dcb93ea9a0003af662bfdc99
generated_at: 2026-12-14T12:45:16.126871+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/secrets.test.ts

## Purpose
Unit tests for the webhook secret-ring helpers in `src/modules/webhooks/secrets.ts`: encryption at rest, minting, active/live/retiring computation with the overlap window, and removal. The file header says it covers only the wiring. The crypto and version-mismatch behaviour belongs to `versioned-secret.ts` and has its own test in `tests/unit/infrastructure/security/versioned-secret.test.ts`. `NODE_WEBHOOK_SECRET_ENCRYPTION_KEY` is set for every suite in `tests/support/setup-environment.ts`.

## Key elements
- **`encryptRingSecret` / `decryptRingSecret`**: tests cover a round-trip, and a throw when a ciphertext is decrypted under a different entry id (`entry-1` vs `entry-2`).
- **`mintRingSecret`**: tests check that `plaintext` starts with `whsec_`, that `entry.id` is a v4 UUID, that `entry.createdAt` is a `Date`, and that the entry's ciphertext decrypts to the plaintext. Repeated mints give different secrets and ids.
- **`activeRingSecrets`**: tests check that it decrypts every entry in ring order, oldest first, and returns `[]` for an empty ring. It takes an optional `now`.
- **`mintedAt(at)`**: a local helper that mints a secret and overrides `createdAt`, so expiry can be tested without waiting.
- **Overlap window** (`activeRingSecrets` and `liveRingEntries`):
  - A superseded secret still signs at 24h after its own mint.
  - It drops out 25h after, which is 24h past its successor's mint.
  - The newest secret never expires, even after 1000h.
- **`retiringRingSecrets`**: tests check that it returns `{ id, retiresAt }` for each superseded entry, where `retiresAt` is the successor's `createdAt` plus 24h. It returns `[]` for a ring of one and once the window has ended.
- **`removeRingSecret`**: tests check that it removes only the entry with the given id, and that an unknown id leaves the ring unchanged.

## Relationships
- Imports the ring helpers (`encryptRingSecret`, `decryptRingSecret`, `mintRingSecret`, `activeRingSecrets`, `liveRingEntries`, `removeRingSecret`, `retiringRingSecrets`) from `src/modules/webhooks/secrets.ts`, which this file tests.
- Imports the type `WebhookSecretRingEntry` from `src/modules/webhooks/model.ts` to type ring arrays.

## Notes
- The tests use the real encryption and a real mint. Nothing is mocked, so they depend on the key set in the shared test setup.
- The 24-hour overlap window is tested only through its default. No test overrides it.
- Time-based tests pass an explicit `now` and fixed dates (`2026-10-06T00:00:00.000Z`) so they are deterministic.
