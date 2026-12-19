---
source: shared/rules/cookies.root.yaml
source_sha256: 7026fbcf32d2554ba8f328b2a75d2208b01536a6f46a71341a326ed3aeece7fd
context_sha256: 55a14df07cd20a857b5d320f4220d773b7509b5b581ee6e2db8d8a020a479e9c
generated_at: 2026-12-19T04:36:59.032105+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.root.yaml

## Purpose
Declares the cookies the backend sets that no module owns, in one place. The code that sets each cookie reads its name and lifetime from here, and the log scrubber reads the `secret` ones. Docs (`docs/understand/data-protection.md`) link here. Modules that set their own cookies declare them in their own per-module cookie files.

## Key elements
Each map key under `cookies:` is a camelCase row id. The frontend uses it as the translation key for the row's purpose text. Every row has `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- **`session`** (`__Host-session`): the httpOnly credential. In `jwt` mode it holds the refresh token, and in `cookie` mode the session id. It is `necessary` and `secret: true`, with `lifetime: sessionTier`. Its name is also the contract's `cookieAuth.name`.
- **`isAuth`** (`isAuth`): a signed-in flag for the client. It is not a credential. The frontend only reads it and clears it at sign-out. It is `necessary` and `secret: false`, with the same `sessionTier` lifetime, and is set beside the session cookie.

## Relationships
- `shared/rules/cookies.generated.yaml` is the neighboring generated file. The header comment names this file as its source (`shared/rules/cookies.root.yaml` is this file's source), so edit here and not in the generated file.
- Consumers named in the header comments: the kernel and the root contract's `cookieAuth` (which read the session cookie), the log scrubber, and the frontend shell (which reads the sign-in hint).

## Notes
- Log redaction is `log-redaction.yaml` UNION the `secret: true` names here. The twin (paired) implementation must apply the same rule.
- A cross-cutting test keeps the `session` name equal to the contract's `cookieAuth.name`. Renaming one means renaming the other.
- `session` uses the `__Host-` prefix.
