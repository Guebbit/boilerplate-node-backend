---
source: shared/rules/cookies.root.yaml
source_sha256: ffb32396e06658893df65a93d5f238a6b514fadbd21b00587ee67f86b6aa439e
context_sha256: 270fa87b0a20afb4e1689824dc3a36082794db543f1c91cc06d3bb43497e0566
generated_at: 2026-12-29T05:59:07.352763+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
A single declarative registry of the cookies the backend sets that no module owns. It is read by the code that sets each cookie (for its name and lifetime) and by the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it, and the paired frontend's `browser-storage.yaml` uses the same format for what the frontend stores itself.

## Key elements
Everything sits under a top-level `cookies:` map. Each key is a camelCase row id, which is also the frontend's translation key for the purpose text. Each row has these fields: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- **`session`** is named `__Host-session`.
  - It holds the credential: the refresh token in `jwt` mode, or the session id in `cookie` mode.
  - It is httpOnly, `necessary` and `secret: true`, with lifetime `sessionTier`.
- **`isAuth`** is named `__Host-isAuth`.
  - It is a signed-in flag for the client, not a credential. The frontend only reads it and clears it at sign-out.
  - It is `necessary` and `secret: false`, with lifetime `sessionTier`. It is set beside the session cookie and has the same lifetime.

## Relationships
- **`src/modules/account/module.ts`**: the `session` cookie's `name` is also the account module's `cookieAuth.name`. The file comments say that module's test keeps the two equal. The kernel and the `cookieAuth` code also read the session cookie.
- **Log scrubber**: log redaction is `log-redaction.yaml` UNION the `secret: true` names here. The file says the frontend twin must do the same.
- **Module `cookies.yaml` files**: modules that set their own cookies declare them in their own `cookies.yaml`. This root file only holds the rows no module owns.

## Notes
- The header comment says `shared/rules/cookies.root.yaml` is the source for this file.
- Changing a cookie name here means the account module's `cookieAuth.name` must change too, or its test fails.
- Marking a cookie `secret: true` is what gets it redacted from logs. Do not set it to `false` for anything that carries a credential.
