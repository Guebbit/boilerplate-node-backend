---
source: shared/rules/cookies.root.yaml
generated_at: 2026-12-14T10:22:29.309725+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
Declares every cookie the backend sets that no module owns: the session cookie and the `isAuth` sign-in hint. Code that sets the cookies reads the name and lifetime from here, and the log scrubber reads the `secret` ones. Modules that set their own cookies declare them in their own `cookies.yaml`. The file is also linked from `docs/understand/data-protection.md`.

## Key elements
Each entry under `cookies:` is keyed by a camelCase row id, which is also the frontend's translation key for the purpose text. Fields: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret`, `lifetime`.

- `session`
  - Cookie name is `__Host-session`.
  - It is httpOnly and holds the credential. In `jwt` mode it carries the refresh token. In `cookie` mode it carries the session id.
  - It is `necessary` and `secret: true`, with lifetime `sessionTier`.
  - The name doubles as the root contract's `cookieAuth.name`. A cross-cutting test keeps the two equal.
- `isAuth`
  - Cookie name is `isAuth`.
  - It is a signed-in flag for the client and holds no credential. The frontend only reads it and clears it at sign-out.
  - It is `necessary` and `secret: false`, with the same `sessionTier` lifetime as `session`.

## Relationships
- `shared/rules/cookies.generated.yaml`: the header says this file is the source of that file's `shared/rules/cookies.root.yaml` reference. Treat this file as the one to edit, not the generated one.
- `src/modules/account/cookies.yaml`: a module-level cookie declaration that uses the same format. Module cookies live there, not here.

## Notes
- Log redaction is `log-redaction.yaml` UNION the `secret: true` names here. The paired twin implementation must apply the same rule.
- The paired frontend's own `browser-storage.yaml` uses the same format for what it stores itself.
- `isAuth` is a hint only. Authentication does not rely on it.
