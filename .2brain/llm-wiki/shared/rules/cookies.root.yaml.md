---
source: shared/rules/cookies.root.yaml
source_sha256: ffb32396e06658893df65a93d5f238a6b514fadbd21b00587ee67f86b6aa439e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:12:08.832491+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
Declares every cookie the backend sets that no module owns, in one place. The code that sets each cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. `docs/understand/data-protection.md` links to this file. The frontend's `browser-storage.yaml` uses the same format for what the frontend stores itself.

## Key elements
Each entry sits under the top-level `cookies:` map. The key is the row id in camelCase, and the frontend uses it as the translation key for the purpose text. Each row has these fields: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- **`session`**
  - Name `__Host-session`, set by the backend.
  - Holds the refresh token in `jwt` mode and the session id in `cookie` mode.
  - It is httpOnly and not readable by script.
  - `necessity: necessary`, `secret: true`, `lifetime: sessionTier`.
- **`isAuth`**
  - Name `__Host-isAuth`, set by the backend.
  - A signed-in flag for the client, not a credential.
  - The frontend only reads it and clears it at sign-out.
  - It is set beside the session cookie with the same lifetime (`sessionTier`).
  - `necessity: necessary`, `secret: false`.

## Relationships
No graph neighbors. Interactions come from the file's own comments:
- The kernel and the `account` module's `cookieAuth` read the session cookie. `cookieAuth.name` must equal the `session` name, and that module's test enforces this.
- Modules that set their own cookies declare them in their own `cookies.yaml`, not here.
- The log scrubber redacts the union of `log-redaction.yaml` and the `secret: true` names here. The twin must do the same.
- The frontend shell reads the `isAuth` hint.

## Notes
- The comments say this file is the source for `shared/rules/cookies.root.yaml`, which is its own path. The comment looks self-referential.
- Both names use the `__Host-` prefix.
- `lifetime: sessionTier` is a symbolic value. This file doesn't define what it resolves to.
