---
source: tests/unit/kernel/credential-marks.test.ts
source_sha256: ec25c0ec6ff68ee22f9bbd61a39220f608c56cce809d74dfc11eea0d84faabb7
context_sha256: 9e6f468457832e68e866b26a429fe4baab94251a0305caf68af6523de7ccaf64
generated_at: 2026-12-24T04:37:20.568097+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/credential-marks.test.ts

## Purpose
Unit tests for `mayHoldOnCredential`, the check a credential module (API key or personal token maker) uses to decide whether a given kind of credential may hold a given permission rule. The file exercises each of the five refusal conditions on its own. The real rule set has no rules carrying the relevant marks, so the test builds them by overriding `findRule`.

## Key elements
- **`jest.mock('@kernel/permissions', ...)`**: keeps the real module and wraps `findRule`. It returns the real rule with one field changed per a `variants` table:
  - `create:Note`: `credential: { notFor: ['api_key'] }`
  - `update:Note`: `credential: false`
  - `delete:Note`: `stepUp: 'critical'`
  - `read:Translation`: `scope: 'platform'`
  - `update:Translation`: `credential: { notFor: ['api_key', 'personal_token'] }`
- **`manager`**: a manager caller (`asManager('manager-1')`) narrowed with `callerInScope(..., 'tenant')`. The comment says it holds `read`, `create`, `update` and `delete` on `Note` and both `Translation` rules.
- **`KINDS`**: `['api_key', 'personal_token']`, which is `CredentialKind` without `'session'`.
- **Test cases**:
  - A sanity check that `findRule` returns the overridden marks and leaves `read:Note` unmarked.
  - An unmarked tenant rule the maker holds is accepted for both kinds.
  - A rule marked for one kind is refused to that kind and accepted for the other.
  - A rule marked for both kinds is refused to both.
  - `credential: false` is refused.
  - A rule with a `stepUp` tier is refused.
  - A platform-scoped rule is refused.
  - An undeclared rule (`read:Nothing`) is refused.
  - A rule the maker doesn't hold (`readAll:Note`, a staff door) is refused.

## Relationships
- `src/kernel/ability.ts`: provides `mayHoldOnCredential`, the function under test.
- `src/kernel/permissions.ts`: provides `callerInScope` (used as is) and `findRule` (partly mocked). Who holds a rule still comes from the real rules.
- `src/types/index.ts` (imported as `@types`): supplies the `CredentialKind` type. `src/types/auth-context.ts` defines the caller context these helpers use.
- `tests/support/callers.ts` (imported as `@tests/callers`): supplies the `asManager` caller factory.

## Notes
- The file starts with a `// requires-module: notes` header comment.
- The mocked rules are real rules "read differently". Only the field under test is overridden, so the other conditions come from the real rule data.
- The first test guards the mock itself, to confirm the overrides apply.
