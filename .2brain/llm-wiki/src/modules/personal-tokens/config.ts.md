---
source: src/modules/personal-tokens/config.ts
source_sha256: ce736923dae5bbedb8d3fc25644a125f78c64bc58153376fded9ea05bc0c87cb
context_sha256: 8aa4485276adf3905ed279603f26cde6eb954b9061d959ccec9ce38d4a6054f1
generated_at: 2026-12-29T06:32:06.345552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/config.ts

## Purpose
Defines the `personal-tokens` module's configuration: where its emails link to in the paired frontend. It declares one environment setting for the link template and exposes a helper that builds the final link for a given locale.

## Key elements
- `LINKS` (module-private): built with `ownLinkRows('links', { personalTokens: linkTemplate })`. It is this module's row of the shared link file. Per the comment, a missing or misspelt row stops the boot.
- `personalTokensConfig`: created with `defineConfig` under the name `personal-tokens`. Its shape has one field, `NODE_FRONTEND_LINK_PERSONAL_TOKENS`, a `text` field whose default is `LINKS.personalTokens`.
- `personalTokensLink(locale)`: reads `NODE_FRONTEND_LINK_PERSONAL_TOKENS` from the config and passes it with `locale` to `frontendLink`. The result is a link to the reader's own tokens page. It only opens the page and does nothing by itself.

## Relationships
- `@infrastructure/config/define` supplies `defineConfig`, which builds `personalTokensConfig`.
- `@infrastructure/config/fields` supplies the `text` field type.
- `@infrastructure/http/frontend-link` supplies `ownLinkRows`, `linkTemplate` and `frontendLink`. They load the link row and render the final URL.
- `src/infrastructure/config/shared-rules/frontend-links.ts` is a neighbor in the graph. This file does not import it. The `ownLinkRows` / shared link file mechanism is presumably related to it.
- `emails.ts` is a neighbor in the graph. The link helper's purpose is to point the module's mails at the frontend, so the emails presumably use `personalTokensLink`.
- `module.ts` is a neighbor in the graph. The module presumably registers or uses this config.
- `tests/unit/config.test.ts` holds the unit tests for this file.

## Notes
- The default for the env var comes from the shared link file, not from a literal in this file.
- `personalTokensConfig` is called as a function (`personalTokensConfig()`) to read values.
- The module's docs pointer is `docs/operate/configuration.md#who-owns-what`.
