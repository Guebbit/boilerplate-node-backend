---
source: shared/rules/cookies.generated.yaml
source_sha256: dbb67871ee483e574b9d46825826d31a8a19384cd04cdb2bc63d08066c623836
context_sha256: 68c9b6d54afe2efc4447f4458de178646601858f7d4b1f6c4d1e790205089ff7
generated_at: 2026-12-14T07:32:35.134860+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.generated.yaml

## Purpose
A generated catalog of every cookie the backend sets, declared once. The code that sets a cookie reads its name and lifetime from here, and the log scrubber reads the `secret` entries to know what to redact. This file holds only the rows no module owns: the session cookie and the sign-in hint. Modules declare their own cookies in their own module-level cookie files. Do not edit it by hand: change a source file and run `npm run regenerate`.

## Key elements
Each entry under `cookies:` is keyed by a camelCase row id, which is also the frontend's translation key for the purpose text. The fields are `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- `session` (`__Host-session`): the httpOnly credential. In `jwt` mode it carries the refresh token. In `cookie` mode it carries the session id. It is `necessary`, `secret: true`, with lifetime `sessionTier`. Its name is also the contract's `cookieAuth.name`.
- `isAuth` (`isAuth`): a signed-in flag for the frontend. The frontend only reads it and clears it at sign-out. It is not a credential, so `secret: false`. It is `necessary` and has the same `sessionTier` lifetime as the session cookie.

## Relationships
- `shared/rules/cookies.root.yaml` is this file's source, together with every module's own cookie declarations. Edits go there, followed by a regenerate.
- `shared/rules/log-redaction.yaml` works together with this file. Log redaction is that file's list unioned with the `secret: true` names here. The twin implementation must apply the same union.

## Notes
- A cross-cutting test keeps the `session` name equal to the contract's `cookieAuth.name`.
- The kernel and the root contract's `cookieAuth` read the session cookie. The frontend shell reads `isAuth`.
- Both rows use `setter: backend` and `kind: cookie`.
- `lifetime` holds a named tier (`sessionTier`), not a duration. This file does not define what the tier means.
