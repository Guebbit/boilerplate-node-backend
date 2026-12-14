---
source: tests/unit/infrastructure/runtime/readiness.test.ts
source_sha256: b09adefac212c937c0c6bcb9ab780ab72552aebf9b01f1866813ebc1b7111ce2
context_sha256: 0651a4de066ef9e1c739eaf0004a733894d8d5b5d164669fb779788be8d6deab
generated_at: 2026-12-14T09:13:50.236365+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/readiness.test.ts

## Purpose
Unit tests for `readiness.ts`, the module whose state `GET /readyz` reads. They verify the lifecycle of server readiness (booting → listening → draining) and that readiness also depends on the Mongoose connection state.

## Key elements
- `load()`: helper that calls `jest.resetModules()` and re-imports `@infrastructure/runtime/readiness` and `@infrastructure/runtime/database` from the same module registry. This gives each test a fresh `readiness` module starting in the `booting` phase. It returns the readiness exports plus `withReadyState`.
- `withReadyState(state)`: uses `Object.defineProperty` to override `connection.readyState` (configurable), so tests can simulate a DB state (`1` connected, `0` disconnected) without opening a database.
- `describe('isServerReady')` covers these cases:
  - false before `markServerListening()`, even with the DB up;
  - true when listening and the DB is connected;
  - false when listening but the DB is not connected;
  - false once draining, even with the DB up;
  - stays false if `markServerListening()` is called after `markServerDraining()`.
- `describe('isServerDraining')` covers these cases:
  - false until `markServerDraining()`, then true;
  - stays true if `markServerListening()` is called after draining.

## Relationships
- `src/infrastructure/runtime/readiness.ts`: the module under test. It exposes `isServerReady`, `isServerDraining`, `markServerListening` and `markServerDraining`.
- `src/infrastructure/runtime/database.ts`: provides the Mongoose `connection` whose `readyState` the tests override, because readiness reads it.

## Notes
- `phase` in `readiness.ts` is module-level state with no reset export, since production never moves it backwards. Tests get isolation by reloading the module through `load()`, not through a reset function.
- Draining is terminal. A late `markServerListening()` (boot finishing after a shutdown signal) does not revert it.
- `readyState` must be set on the `connection` instance from the same `load()` call, so both modules come from one registry.
