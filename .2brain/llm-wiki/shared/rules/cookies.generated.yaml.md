---
source: shared/rules/cookies.generated.yaml
source_sha256: dbb67871ee483e574b9d46825826d31a8a19384cd04cdb2bc63d08066c623836
context_sha256: 38436cd42064e7862b6c6da137a32f4d196535287dd914786bde4acddf3da677
generated_at: 2026-12-24T23:27:28.968660+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/cookies.generated.yaml

## Purpose
A generated registry of every cookie the backend sets that no module owns. It currently holds the session cookie and the sign-in hint cookie. Code that sets cookies reads it for each cookie's name and lifetime. The log scrubber reads it to find the `secret` cookies. The file is built by `npm run regenerate` from `shared/rules/cookies.root.yaml` and each module's own cookie declarations. Do not edit it by hand.

## Key elements
Everything sits under the top-level `cookies:` map. Each key is the row id in camelCase, and the frontend uses it as the translation key for the purpose text. Each row has these fields: `name`, `setter`, `kind`, `purpose`, `necessity`, `secret` and `lifetime`.

- `session`
  - Name `__Host-session`.
  - Setter `backend`, kind `cookie`, necessity `necessary`, `secret: true`, lifetime `sessionTier`.
  - It is the httpOnly credential. It carries the refresh token in `jwt` mode and the session id in `cookie` mode.
  - Its name is also the contract's `cookieAuth.name`. A cross-cutting test keeps the two equal.
- `isAuth`
  - Name `isAuth`.
  - Setter `backend`, kind `cookie`, necessity `necessary`, `secret: false`, lifetime `sessionTier`.
  - It is a signed-in flag for the client, not a credential. It is set beside the session cookie with the same lifetime. The frontend only reads it and clears it at sign-out.

## Relationships
- **`shared/rules/log-redaction.yaml`**: the effective log-redaction set is that file's names plus every cookie here with `secret: true`. Currently that adds `__Host-session`. The header says the twin implementation must do the same.
- **`shared/contracts/openapi.root.yaml`**: the root contract's `cookieAuth` security scheme takes its cookie name from the `session` row, and a test checks that the two match.
- **`shared/cases/log-redaction.cases.yaml`**: it sits next to this file in the graph through the log-redaction rules. The file content shows no direct reference to it.

## Notes
- Edit `shared/rules/cookies.root.yaml` or a module's own cookie declarations, then regenerate. Direct edits are overwritten.
- `cookies.root.yaml` holds only rows that no module owns. A module that sets cookies declares them in its own cookie declarations rather than here.
- The paired frontend uses the same format for the browser storage it manages itself.
- `docs/understand/data-protection.md` links to this file.
- `lifetime` holds a tier name (`sessionTier`), not a duration. This file does not define what the tier means.
