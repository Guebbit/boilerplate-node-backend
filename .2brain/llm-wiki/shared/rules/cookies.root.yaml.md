---
source: shared/rules/cookies.root.yaml
source_sha256: 7026fbcf32d2554ba8f328b2a75d2208b01536a6f46a71341a326ed3aeece7fd
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:27:39.607870+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
A single declarative registry of the cookies the backend sets that no module owns. It is read by the code that sets each cookie (for its name and lifetime) and by the log scrubber (for the `secret` ones). `docs/understand/data-protection.md` links to it. A module that sets its own cookies declares them in its own per-module cookie file. The frontend uses the same format for what it stores itself.

## Key elements
Everything sits under a top-level `cookies:` map. Each key is a camelCase row id, which doubles as the frontend's translation key for the purpose text. Each row has these fields: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret`, `lifetime`.

- **`session`**
  - Cookie name `__Host-session`. It is httpOnly and never readable by script.
  - It holds the refresh token in `jwt` mode and the random session id in `cookie` mode.
  - It is `necessary` and `secret: true`, with lifetime `sessionTier`.
  - The kernel and the root contract read it.
- **`isAuth`**
  - Cookie name `isAuth`. It is a signed-in flag for the client and holds no credential.
  - The frontend only reads it and clears it at sign-out.
  - It is set beside the session cookie with the same lifetime. It is `necessary` and `secret: false`.

## Relationships
No graph neighbors are listed. By the file's own comments:
- The setting code, the log scrubber, and the frontend shell consume it.
- The session cookie's `name` must equal the root contract's cookie-auth name. A cross-cutting test enforces this.
- Cookies owned by a module are declared in that module's own file, not here.
- A paired "twin" backend must apply the same redaction rule.

## Notes
- Log redaction is `log-redaction.yaml` UNION every `secret: true` name in this file. The twin must do the same.
- The comments call this file the source for itself (`shared/rules/cookies.root.yaml`).
- `lifetime: sessionTier` is a symbolic value, not a duration. This file doesn't show how it resolves.
