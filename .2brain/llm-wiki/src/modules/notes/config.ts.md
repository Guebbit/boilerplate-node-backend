---
source: src/modules/notes/config.ts
source_sha256: 6944cb59865692bad95a6ed62c63566b716fc1c76384845c77105bdf546dcdc8
context_sha256: 700748b39f96640ac7985e28846099ee9c4934f8fbf418b512752e031825a021
generated_at: 2026-12-14T11:57:58.565726+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/config.ts

## Purpose
Declares the environment variables the notes module reads, once, with types and validation checked at boot. By the project convention stated in the file, no other file reads `process.env`. The only setting here is the maximum length of a note body.

## Key elements
- `notesConfig`: the notes module's config slice, built with `defineConfig({ name: 'notes', shape: {...} })`.
  - `NODE_NOTE_BODY_MAX_LENGTH`: an `int` field with default `5000`, minimum `1` and maximum `20_000`. It is the longest body a note may have.

## Relationships
- `src/infrastructure/config/define.ts`: supplies `defineConfig`, which builds the config object.
- `src/infrastructure/config/fields.ts`: supplies the `int` field helper used to declare and constrain the variable.
- `src/modules/notes/module.ts` and `src/modules/notes/services/crud.ts`: graph neighbors of this file. The file's content doesn't show how either uses `notesConfig`.

## Notes
- Adding a new notes-related environment variable means adding it to `shape` here. Don't read `process.env` directly elsewhere.
- The file's header points to `docs/operate/configuration.md#who-owns-what` for the config ownership rules.
