---
source: tests/cross-cutting/module-subscriptions.test.ts
source_sha256: d48e1b3fcf99f598187b841c57dd4a26cc03424f4ba5b2b31a18e54f0302c11f
context_sha256: 958fdb9d408462cd760c6b05b724b3d96c325360294416cdb55b85df9628183b
generated_at: 2026-12-14T12:57:58.431726+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-subscriptions.test.ts

## Purpose
A cross-cutting Jest suite that checks every enabled module's `subscribe()` hook. Subscriptions exist only as side effects of calling the hook at boot, so an emptied hook leaves the module otherwise healthy (it still registers and serves routes) but silently stops reacting to domain events. This suite catches that.

## Key elements
- **`jest.mock('@kernel/events', ...)`**: keeps the real module but replaces `onDomainEvent` with a `jest.fn()`. This lets the test read what each hook registers without running handlers or leaking subscriptions into other suites.
- **`subscribers()`**: returns the `enabledModules` that declare a `subscribe` hook.
- **`subscriptionsOf(appModule)`**: clears the mock, calls `appModule.subscribe!()`, and returns the event names passed to `onDomainEvent`.
- **`beforeEach`**: clears the `onDomainEvent` mock.
- **Tests**, in `describe('module subscriptions')`:
  - *finds modules that subscribe at all*: a canary asserting at least one subscriber exists, so a broken sweep can't pass the other tests vacuously.
  - *registers at least one handler per declared hook*: Rule 1. A hook that registers nothing is reported as `<name> declares subscribe() but registers nothing`.
  - *registers a handler for every event it names*: every registered handler must be a function. A missing handler would register `undefined`, and `emitDomainEvent` would fail at emit time inside a try/catch, so the failure is silent.
  - *names each event at most once per module*: Rule 2. Duplicate event names within one module are reported.

Each test collects violation messages into an array and asserts it equals `[]`, so a failure lists every offender.

## Relationships
- **`src/modules.ts`**: supplies `enabledModules`, the set of modules swept.
- **`src/kernel/registry.ts`**: supplies the `AppModule` type, including the optional `subscribe` hook.
- **`src/kernel/events.ts`** (imported as `@kernel/events`): provides `onDomainEvent`, which is mocked here. The real `emitDomainEvent` is described in the comments as calling registered handlers.

## Notes
- The mock spreads `jest.requireActual('@kernel/events')`, so only `onDomainEvent` is replaced.
- The test calls each `subscribe()` directly, whereas in production `app.ts` calls it once at boot.
- The rules apply per module. The duplicate check does not look across modules.
