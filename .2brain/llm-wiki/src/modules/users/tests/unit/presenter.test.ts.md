---
source: src/modules/users/tests/unit/presenter.test.ts
source_sha256: b89f49f900f428b3452d57aa1bf63cce973fab084877b99750cee49fb8dece80
context_sha256: b44700abbac18be3623e08056c657c0a70608a63390a499ded0ee26e220a583e
generated_at: 2026-12-14T12:31:35.205846+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/presenter.test.ts

## Purpose
Unit tests for how `presentAccount` handles a user's stored, encrypted phone. A readable phone is shown in plain text. An undecryptable phone is left out of the account view, logged without its value, and counted. This means one bad phone doesn't fail the whole account page.

## Key elements
- `ID`: the hex user id (`507f1f77bcf86cd799439011`) used by every case. The phone's encryption binding is derived from it.
- `accountWith(phone)`: builds an unsaved `userModel` document with the fixed id, email `ada@example.com`, username `ada` and the given stored phone.
- `unreadableCount()`: reads `usersPhoneUnreadableTotal` and returns its first value, or 0 if there is none.
- `describe('presentAccount, the phone')`, with three cases:
  - **Readable phone:** a phone encrypted with `encryptPii` and `phoneAad(ID)` comes back as `+39 333 1234567`.
  - **Unreadable phone:** a phone sealed with `phoneAad('another')` (the wrong account binding) produces these results:
    - `phone` is absent, while `email` is still present.
    - The unreadable counter goes up by 1.
    - The logger's warning is called with an object containing `userId: ID`.
    - The logged call arguments never contain the stored ciphertext.
  - **No phone:** `phone` is absent and the counter does not change.

## Relationships
- `../../presenter`: `presentAccount` is the function under test. It is called as `presentAccount(doc, null)`.
- `../../model`: provides `userModel` and the `UserDocument` type, used to build documents. It also provides `phoneAad`, which derives the AAD that binds a phone to an account id.
- `@infrastructure/security/pii-encryption`: `encryptPii` creates the stored phone values the tests feed in.
- `../../metrics`: `usersPhoneUnreadableTotal` is the counter checked before and after each case.
- `@infrastructure/adapters/logger`: the `logger` export is spied on (its `warn` method is mocked) to check what gets logged.

## Notes
- The unreadable-phone case forces failure by encrypting with a different AAD (`phoneAad('another')`), not by corrupting the data.
- The counter assertions compare against a "before" reading, so they don't depend on the counter's absolute value.
- The spy's `mockRestore()` is called at the end of the unreadable-phone case. It is not in an `afterEach`, so a failed assertion earlier in that test would skip it.
