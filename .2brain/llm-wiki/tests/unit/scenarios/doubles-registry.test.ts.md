---
source: tests/unit/scenarios/doubles-registry.test.ts
source_sha256: 816beb4660dc9652ed36fb7dc0c80be6b21ab0b4747710b0700cee6d38c4629c
context_sha256: 33298b07f51dc0d51aa40248826db6c25ed3253978646fb5401e8540cde2c3d5
generated_at: 2026-12-14T09:17:47.339145+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/doubles-registry.test.ts

## Purpose
Unit test for `registerDoubles` in `scenarios/support/doubles/register.ts`. It checks what `registerDoubles` does with the generated list of module doubles, with that list replaced by a single fake. The generator's output text is checked separately in `scenario-registry.test.ts`, so this file covers the other half.

## Key elements
- `calls`: an array that records the order of registrations (`'module doubles'`, `'mail <name>'`). It is reset on each load.
- `registerModuleDoubles`: a `jest.fn` standing in for the generated list's entry point. By default it pushes `'module doubles'` to `calls`.
- `loadDoubles()`: calls `jest.resetModules()`, then uses `jest.doMock` to replace two modules:
  - `@scenarios/support/doubles/modules.generated`, replaced by the spy.
  - `@infrastructure/adapters/mail-transports`, wrapped so that `registerMailTransport` logs `mail <name>` and then calls the real implementation.

  It then dynamically imports `registerDoubles`, the mail-transports module and `setEnvironment`, and returns all three.
- Test 1: `registerDoubles` calls the module doubles exactly once, as the first entry in `calls`, and the `mail log` and `mail outbox` transports are also registered.
- Test 2: a transport registered by the fake module's double (`fake-module`) is what `resolveMailTransport()` returns after `setEnvironment({ NODE_MAIL_TRANSPORT: 'fake-module' })`.

## Relationships
- `scenarios/support/doubles/register.ts`: the subject under test. It is re-imported after the mocks are installed.
- `src/infrastructure/adapters/mail-transports.ts`: wrapped with a spy on `registerMailTransport`. The real `resolveMailTransport` and registry are used. The `MailTransportAdapter` type comes from here.
- `tests/support/environment.ts`: imported through the `@tests/environment` alias for `setEnvironment`, which sets `NODE_MAIL_TRANSPORT`.

## Notes
- The suite's own setup has already loaded the real `register.ts`, so the modules are reloaded each time. Each test calls `loadDoubles()` for fresh module state.
- The mocks are installed with `doMock`, not `jest.mock`, so they apply only to imports made after `loadDoubles()` runs. The imports are dynamic for the same reason.
