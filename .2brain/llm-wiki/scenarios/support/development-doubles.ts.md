---
source: scenarios/support/development-doubles.ts
source_sha256: 2a92a9dccdb68c9b4ff66c83d8f384922165791414a8b3c6cfaaab8b71fb1687
context_sha256: 7af874d4b443b06f55609a212bea2e4c497087a2b73e92b92526590b9651ccab
generated_at: 2026-12-14T09:53:33.495074+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/development-doubles.ts

## Purpose
The entry point a development process loads to get test doubles (fake payment provider, mail log, OAuth stand-in) that don't exist in production code or the image. On import it loads `.env`, applies developer-machine defaults for two environment variables, and registers the doubles in the registries the application resolves from.

## Key elements
- **Side-effect import of `@infrastructure/config/dotenv`**: loads `.env` into `process.env` first, so "unset" checks see `.env` values too.
- **`DEV_DEFAULTS`**: defaults for `NODE_MAIL_TRANSPORT` (`'log'`) and `NODE_PSEUDONYM_KEY` (a fixed hex key, documented as not secret and kept stable so digests match between runs). Each is applied only if the variable is unset or blank in `process.env`.
- **`refreshEnvironment()`** (from `@infrastructure/config/store`): re-snapshots `process.env` after the defaults are written, because the store and `dotenv` each snapshot it once.
- **`registerDoubles()`** (from `./doubles/register`): registers the base doubles.
- **`registerModuleDevelopmentDoubles()`** (from `./doubles/development.generated`): registers the doubles each module supplies in its own `<module>/development.ts`, collected by `npm run regenerate`.

The file has no exports. Everything happens at module load.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported first for its side effect of loading `.env`.
- `src/infrastructure/config/store.ts`: provides `refreshEnvironment`, called after the defaults are set.
- `scenarios/support/doubles/register.ts`: provides `registerDoubles`.
- `scenarios/apply.ts` and `scenarios/run-server.ts`: the `scenario:apply` and `demo` entry points that load this file with a static import. Each forces its own environment.

## Notes
- Order matters: `.env` load, then defaults, then `refreshEnvironment()`, then registration. Reordering would leave the config store without the defaults.
- This file imports no module directly. Module doubles come only through the generated `development.generated` file, so new ones require `npm run regenerate`.
- When `NODE_ENV=development`, the application loads this file at boot and in `runScript`, per the file's own header comment.
- Further background is in `docs/understand/modules.md`.
