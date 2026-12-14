---
source: scripts/setup/environment-file.ts
source_sha256: ca3326bde153b99d417be63b593b5c58f7591711f9220f890f4f79a0dab18628
context_sha256: 2a1b2a7fd3d41a1ee50d640d29b931715413f4aaa936290eba362fff2aa02850
generated_at: 2026-12-14T07:25:47.307023+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/environment-file.ts

## Purpose
Pure, text-level helpers for editing a dotenv file during setup: it fills only lines that still read exactly `KEY=<placeholder>` with a generated secret. It does no filesystem access. Reading, writing (temp file + rename, mode 0600) and copying `.env-example` on first run belong to `scripts/setup/index.ts`.

## Key elements
- `generateSecret()` — returns a fresh 32-byte random hex string (`randomBytes(32).toString('hex')`). Hex output never contains `,` or `:`, the key-ring separators a filled value must avoid.
- `FillResult` — interface with `content` (the text after replacement) and `filled` (keys whose line actually changed, in the order `keys` were given).
- `fillPlaceholders(content, keys, secretOf?)` — splits the content on `\n` and, for each `{ key, placeholder }` in `keys`, replaces every line exactly equal to `KEY=placeholder` with `KEY=<secret>`. It returns `{ content, filled }`. `secretOf` defaults to `generateSecret`, and tests override it for deterministic values.

## Relationships
- `scripts/setup/required-keys.ts` — supplies the `FillableKey` type (`key` and `placeholder`) that `fillPlaceholders` iterates over.
- `scripts/setup/index.ts` — the caller that owns the file I/O around these pure functions. Per the module doc, it reads the file, writes it back atomically and copies `.env-example` on first run.
- `tests/unit/scripts/setup/environment-file.test.ts` and `tests/unit/scripts/setup/first-run.test.ts` — unit tests that exercise this module's behavior.

## Notes
- Matching is by whole-line equality, not substring. A line with a different value (already filled, or set to something else) is never touched, so a second run is a no-op.
- Because of the exact match, a placeholder line with trailing whitespace or a `\r` (CRLF files) will not match. Nothing in the file normalizes line endings.
- A key with no matching line is skipped and left out of `filled`.
- The module doc also mentions reading one key's current value back out, but only `generateSecret`, `FillResult` and `fillPlaceholders` appear in the visible content.
