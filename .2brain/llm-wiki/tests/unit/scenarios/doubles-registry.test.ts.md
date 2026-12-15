---
source: tests/unit/scenarios/doubles-registry.test.ts
source_sha256: 816beb4660dc9652ed36fb7dc0c80be6b21ab0b4747710b0700cee6d38c4629c
context_sha256: 33298b07f51dc0d51aa40248826db6c25ed3253978646fb5401e8540cde2c3d5
generated_at: 2026-12-14T14:02:49.919140+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/doubles-registry.test.ts

## Purpose
Unit test for `registerDoubles` in `scenarios/support/doubles/register.ts`. It checks what `registerDoubles` does with the generated list of module doubles, with that list replaced by one fake module's double. The text the generator writes is covered separately by `scenario-registry.test.ts`.

## Key elements
- `calls`: a module-level array recording the order in which things were registered (`'module doubles'`, `'mail <name>'`).
- `registerModuleDoubles`: a `jest.fn` standing in for the generated list's export. By default it pushes `'module doubles'` to `calls`.
- `loadDoubles()`: resets modules and `calls`, then uses `jest.doMock` to:
  - replace `@scenarios/support/doubles/modules.generated` with the spy;
  - wrap `@infrastructure/adapters/mail-transports` so each `registerMailTransport(name, transport)` is noted as `mail <name>` and then passed to the real implementation.

  It then dynamically imports `register`, the mail transports module and `@tests/environment`, and returns `registerDoubles`, `mailTransports` and `setEnvironment`.
- Test 1: `registerDoubles` calls the module doubles exactly once, and first (index 0). The `mail log` and `mail outbox` registrations also appear in `calls`.
- Test 2: a module double that registers a `fake-module` transport is visible to the application. With `NODE_MAIL_TRANSPORT=fake-module`, `resolveMailTransport()` returns that same transport object.

## Relationships
- `scenarios/support/doubles/register.ts`: the code under test, freshly imported in each `loadDoubles()` call.
- `src/infrastructure/adapters/mail-transports.ts`: partially mocked, with the real module wrapped so registrations are recorded. Test 2 uses its `registerMailTransport`, `resolveMailTransport` and the `MailTransportAdapter` type.
- `tests/support/environment.ts`: imported through the `@tests/environment` alias. Its `setEnvironment` sets `NODE_MAIL_TRANSPORT` in test 2.

## Notes
- The suite's own setup has already loaded the real `register.ts`. That is why `loadDoubles()` calls `jest.resetModules()` and re-imports everything after the mocks are installed.
- Every module that must see the mocks (`register`, `mail-transports`, `environment`) is imported after `jest.doMock`, in the same module registry.
- `registerModuleDoubles` is reset and re-implemented on each load, so test 2 can override it without affecting other tests.
