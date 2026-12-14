---
source: shared/rules/cookies.root.yaml
generated_at: 2026-12-14T07:32:44.926313+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
Single source of truth for the cookies the backend sets that no module owns: the session cookie and the sign-in hint cookie. The code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. `docs/understand/data-protection.md` links to this file.

## Key elements
Top-level `cookies:` map. The key is the row id in camelCase, which is also the frontend's translation key for the purpose text. Each row has `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- `session`
  - Cookie name `__Host-session`.
  - httpOnly credential. It holds the refresh token in `jwt` mode and the session id in `cookie` mode.
  - `necessary`, `secret: true`, lifetime `sessionTier`.
  - Its name is also the root contract's `cookieAuth.name`.
- `isAuth`
  - Cookie name `isAuth`.
  - A signed-in flag for the client, not a credential. The frontend only reads it and clears it at sign-out.
  - `necessary`, `secret: false`, lifetime `sessionTier`.
  - Set beside the session cookie with the same lifetime.

## Relationships
- `shared/rules/cookies.generated.yaml` is the graph neighbor. The header comment names this file as its source, so treat the generated file as derived from this one and don't edit it by hand. Its contents are not shown here.

## Notes
- Log redaction is `log-redaction.yaml` UNION the `secret: true` names here. The twin implementation must apply the same rule.
- A cross-cutting test keeps the `session` cookie name equal to the contract's `cookieAuth.name`. Renaming one requires renaming the other.
- Cookies owned by a module are declared in that module's own `cookies.yaml`, not here. The frontend's `browser-storage.yaml` uses the same format for what the frontend stores itself.
- Lifetimes are symbolic (`sessionTier`), not durations.
