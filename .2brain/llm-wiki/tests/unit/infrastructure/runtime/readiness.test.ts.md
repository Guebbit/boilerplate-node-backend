---
source: tests/unit/infrastructure/runtime/readiness.test.ts
source_sha256: b09adefac212c937c0c6bcb9ab780ab72552aebf9b01f1866813ebc1b7111ce2
context_sha256: 0651a4de066ef9e1c739eaf0004a733894d8d5b5d164669fb779788be8d6deab
generated_at: 2026-12-14T13:57:48.406608+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/readiness.test.ts

## Purpose
Unit tests for `readiness.ts`, the module behind `GET /readyz`. They check that the server counts as ready only when it is listening, the database is connected, and it has not started draining.

## Key elements
- `load()`: test helper. It calls `jest.resetModules()`, then imports fresh copies of `@infrastructure/runtime/readiness` and `@infrastructure/runtime/database`. It returns the readiness exports plus `withReadyState`.
- `withReadyState(state)`: uses `Object.defineProperty` to override the Mongoose `connection.readyState` (configurable), so no database has to be opened. The tests use `1` for connected and `0` for not connected.
- `describe('isServerReady')`: five cases.
  - False before `markServerListening()`, even with the database up.
  - True once listening and the database is connected.
  - False while listening if the database is not connected.
  - False after `markServerDraining()`, and it never returns to ready.
  - False when `markServerListening()` is called after draining has already been marked.
- `describe('isServerDraining')`: two cases.
  - False until `markServerDraining()` is called, then true.
  - Stays true if `markServerListening()` is called after draining.

## Relationships
- `src/infrastructure/runtime/readiness.ts`: the module under test. The tests use `isServerReady`, `isServerDraining`, `markServerListening` and `markServerDraining`.
- `src/infrastructure/runtime/database.ts`: provides the Mongoose `connection`. The tests stub its `readyState`, which `isServerReady` reads.

## Notes
- `readiness.ts` keeps `phase` as module-level state and has no reset export, because production never moves it backwards. Each test therefore reloads both modules to start from `booting`.
- Both modules are loaded in a single `Promise.all` after one `resetModules()`. This makes the stubbed `connection` the same instance that `readiness` reads.
- Draining wins over listening. If a shutdown signal arrives before boot finishes, a later `markServerListening()` does not make the server ready.
