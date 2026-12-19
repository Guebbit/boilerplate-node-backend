---
source: shared/rules/cookies.root.yaml
source_sha256: 7026fbcf32d2554ba8f328b2a75d2208b01536a6f46a71341a326ed3aeece7fd
context_sha256: a6ad2d03598f882db19ff6a78630576ff669261fe59850c840b8f1e35f2148db
generated_at: 2026-12-19T06:10:16.543375+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
Declares the cookies the backend sets that no module owns: the session cookie and the `isAuth` sign-in hint. It is the single source for each cookie's name, lifetime and secrecy. The code that sets the cookies reads it, and so does the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it, and the paired frontend uses the same format for what it stores itself.

## Key elements
Each entry under `cookies:` is keyed by a camelCase row id, which is also the frontend's translation key for the purpose text. Fields used: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret`, `lifetime`.

- **`session`**
  - Name `__Host-session`, set by the backend, `necessary`, `secret: true`, lifetime `sessionTier`.
  - It is httpOnly. In `jwt` mode it holds the refresh token, and in `cookie` mode it holds the session id.
  - Its name is also the contract's `cookieAuth.name`, and a cross-cutting test keeps the two equal.
- **`isAuth`**
  - Name `isAuth`, `necessary`, `secret: false`, lifetime `sessionTier`.
  - It is a signed-in flag, not a credential. It is set beside the session cookie with the same lifetime. The frontend only reads it and clears it at sign-out.

## Relationships
- `src/modules/account/cookies.yaml`: a module that sets cookies declares them in its own `cookies.yaml`. This file holds only the rows no module owns. The header names this file as the source of the module-level format.
- `shared/rules/cookies.generated.yaml`: the neighbor list shows it as related. Its contents aren't visible here, so this page doesn't describe how the two connect.

## Notes
- Log redaction is `log-redaction.yaml` UNION every `secret: true` name here. The twin (the paired frontend/backend counterpart) must apply the same rule.
- The session cookie's `cookieAuth` role means the kernel and the root contract read it.
