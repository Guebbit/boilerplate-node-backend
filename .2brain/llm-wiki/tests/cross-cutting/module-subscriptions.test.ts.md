---
source: tests/cross-cutting/module-subscriptions.test.ts
source_sha256: 305d0dce52e66325ef4c3e13da1a29436c750276d465f20290087674f575e0e7
context_sha256: 958fdb9d408462cd760c6b05b724b3d96c325360294416cdb55b85df9628183b
generated_at: 2026-12-14T08:30:22.192441+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/module-subscriptions.test.ts

## Purpose
A cross-cutting Jest suite that checks every enabled module's `subscribe()` hook. A subscription exists only as a side effect of calling the hook at boot, so an emptied or broken hook is otherwise invisible: the module still registers and serves routes but silently stops reacting to events. This suite catches that.

## Key elements
- **`jest.mock('@kernel/events', ...)`**: keeps the real exports but replaces `onDomainEvent` with a `jest.fn()`. Hooks can then be called and their registrations read without running handlers or leaking subscriptions into other suites.
- **`subscribers()`**: returns the entries of `enabledModules` that declare a `subscribe` hook.
- **`subscriptionsOf(appModule)`**: clears the mock, calls `appModule.subscribe!()`, and returns the event names passed to `onDomainEvent`.
- **`beforeEach`**: clears the `onDomainEvent` mock.
- **Test: "registers at least one handler per declared hook"**: fails for any module whose `subscribe()` registers nothing.
- **Test: "registers a handler for every event it names"**: fails if the second argument to `onDomainEvent` is not a function. A missing handler would only fail at emit time, inside a try/catch that logs and continues, so it would otherwise be a silent no-op.
- **Test: "names each event at most once per module"**: fails if a module subscribes to the same event name more than once.

Each test collects human-readable messages (for example `<module> subscribes to <event> more than once`) and asserts the list equals `[]`.

## Relationships
- `src/modules.ts`: provides `enabledModules`, the list under test.
- `src/kernel/events.ts`: provides `onDomainEvent` (mocked here) and `emitDomainEvent`, which the comments reference. The rest of the module is spread through from the real implementation.
- `src/kernel/registry.ts`: provides the `AppModule` type, including the optional `subscribe` and `name` fields.

## Notes
- Only the module's own `subscribe()` is executed. Handlers are never invoked, so this suite does not test what handlers do.
- Modules without a `subscribe` hook are skipped, so a module that should subscribe but declares no hook is not caught here.
- The comments say `app.ts` calls each hook once at boot.
