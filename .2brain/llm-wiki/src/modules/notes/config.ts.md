---
source: src/modules/notes/config.ts
source_sha256: 6944cb59865692bad95a6ed62c63566b716fc1c76384845c77105bdf546dcdc8
context_sha256: 700748b39f96640ac7985e28846099ee9c4934f8fbf418b512752e031825a021
generated_at: 2026-12-14T08:12:09.754150+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/config.ts

## Purpose
Declares the environment variables the notes module reads, in one place, typed and validated at boot. Following the project convention noted in the file, no other file reads `process.env`. Here the only setting is the maximum length of a note body.

## Key elements
- `notesConfig`: the result of `defineConfig({ name: 'notes', shape: {...} })`, the notes module's slice of the environment.
  - `NODE_NOTE_BODY_MAX_LENGTH`: an `int` field with default `5000`, minimum `1` and maximum `20_000`. It sets the longest body a note may have.

## Relationships
- `src/infrastructure/config/define.ts`: supplies `defineConfig`, which builds `notesConfig`.
- `src/infrastructure/config/fields.ts`: supplies the `int` field helper used to declare the variable's type, default and bounds.
- `src/modules/notes/module.ts` and `src/modules/notes/services/crud.ts`: listed as graph neighbors of this file. The file does not show how they use `notesConfig`; the body-length limit is presumably consumed through it.

## Notes
- The default is 5000 characters, and values must fall within 1–20,000. The bounds are declared on the field, so the "checked at boot" validation in the module comment applies to them.
- New notes-module environment variables should be added to `shape` here instead of reading `process.env` directly.
- The header links to `docs/operate/configuration.md#who-owns-what` for the config ownership rules.
