---
source: src/modules/account/scripts/refresh-breached-passwords.ts
source_sha256: b267f15b2c94589af49b3392f683e0f7311246c3c56d81e68c7e983a15668c1c
context_sha256: b6fa11d66bbe741314cf52052d9f3e06a98f1ff48f47fe4d405c30bf1313af04
generated_at: 2026-12-14T11:18:17.644149+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/scripts/refresh-breached-passwords.ts

## Purpose
A hand-run script (`npm run tool -- refresh:breached-passwords`) that rebuilds the bundled breached-password list, `src/modules/account/rules.breached-passwords.txt`. It downloads SecLists' `Pwdb_top-10000000` corpus and keeps the first 20,000 distinct lines whose length fits `PasswordNew`'s `minLength`/`maxLength`. Those bounds are read from the bundled root `openapi.yaml`. It is not scheduled. Re-run it when `PasswordNew`'s length bounds change.

## Key elements
- `SOURCE_COMMIT` / `SOURCE_URL`: pin the corpus to a specific SecLists commit SHA, so a moved branch cannot change the result.
- `SOURCE_SHA256`: the expected digest of the corpus. It must be recomputed whenever the commit is bumped.
- `OUTPUT_PATH`: where the filtered list is written (`src/modules/account/rules.breached-passwords.txt`).
- `ROOT_CONTRACT_PATH`: the generated, gitignored root `openapi.yaml`.
- `LIST_LIMIT`: 20,000, the maximum number of distinct passwords kept.
- `passwordBoundsFromContract()`: parses the YAML and returns `{ min, max }` from `components.schemas.PasswordNew`. It throws a `TypeError` if either bound is not a number.
- `downloadCorpus()`: fetches the corpus and throws on a non-OK HTTP response. It verifies the digest with `assertCorpusDigest`, decodes with a fatal UTF-8 `TextDecoder`, splits on `\n` and strips a trailing `\r`.
- `main()`: reads the bounds, downloads the corpus and walks the lines in order. It keeps distinct lines whose code-point length is within bounds and stops at `LIST_LIMIT`. It then writes the survivors sorted, joined by `\n` with a trailing newline, and logs lines read and lines kept.
- The file ends with `void runScript(undefined, main, () => Promise.resolve())`.

## Relationships
- `scripts/run-script.ts`: `runScript` wraps `main`. It receives `undefined` for the scheduler/job-tracking argument and a no-op callback.
- `src/modules/account/scripts/corpus-digest.ts`: supplies `assertCorpusDigest(bytes, SOURCE_SHA256, SOURCE_URL)`, which checks the download before any filtering.
- `src/infrastructure/adapters/logger.ts`: the `logger` export reports the download start and the final counts.
- `src/infrastructure/config/dotenv.ts`: imported for its side effect of loading environment config.
- The PHP backend's `RefreshBreachedPasswords` command is a twin and must produce byte-identical output.

## Notes
- Length is the only filter. There is no composition rule, so `LIST_LIMIT` is what bounds the list's size.
- Length counts code points (`[...line]`), not UTF-16 units or grapheme clusters, to match the contract and the PHP twin's `mb_strlen`. The ESLint `no-misused-spread` rule is disabled on that line on purpose.
- Only a trailing `\r` is stripped. Other trailing whitespace is treated as part of the password.
- The script depends on the generated `openapi.yaml` existing. It throws if the `PasswordNew` bounds are missing, rather than falling back to defaults.
- Output is sorted with `toSorted()`. The twin must match this order and the same corpus-reading rules.
