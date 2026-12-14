---
source: scenarios/support/development-doubles.ts
source_sha256: 2a92a9dccdb68c9b4ff66c83d8f384922165791414a8b3c6cfaaab8b71fb1687
context_sha256: 7af874d4b443b06f55609a212bea2e4c497087a2b73e92b92526590b9651ccab
generated_at: 2026-12-14T07:05:05.751487+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/development-doubles.ts

## Purpose
The entry point that gives a development process its test doubles (fake payment provider, mail log, OAuth stand-in) before it serves. Production does not contain these doubles, so a process that wants them loads this file for its side effects. It loads `.env`, applies defaults for two variables, and registers the doubles.

## Key elements
- **Side-effect import of `@infrastructure/config/dotenv`**: it comes first, so `.env` is loaded into the process environment before anything else runs. "Unset" below therefore means unset in `.env` too.
- **`DEV_DEFAULTS`**: a read-only map of defaults for `NODE_MAIL_TRANSPORT` (`'log'`) and `NODE_PSEUDONYM_KEY` (a fixed hex key). The key is deliberately not secret. It is fixed so digests stay stable between runs.
- **Defaults loop**: assigns each default to the environment only when the variable is unset or blank.
- **`refreshEnvironment()`**: re-snapshots the environment into the config store so the defaults are visible to it.
- **`registerDoubles()`**: registers the doubles into the registries the application resolves from.
- **`registerModuleDevelopmentDoubles()`**: registers the doubles each module supplies in its own development file. It is imported from `./doubles/development.generated`, which is produced by `npm run regenerate`.

The file has no exports. Everything happens at import time.

## Relationships
- `src/infrastructure/config/dotenv.ts` (`@infrastructure/config/dotenv`): imported first to load `.env`.
- `src/infrastructure/config/store.ts` (`@infrastructure/config/store`): provides `refreshEnvironment`, which is called after the defaults are set because the store only snapshots the environment once.
- `scenarios/support/doubles/register.ts` (`./doubles/register`): provides `registerDoubles`, the core registration step.
- `scenarios/apply.ts` and `scenarios/run-server.ts`: per the header comments, the `demo` and `scenario:apply` entry points load this file by static import, and each forces its own environment. This page does not confirm that these two files are those entry points.

## Notes
- Order matters: `.env` load, then defaults, then `refreshEnvironment()`, then registration. Moving the defaults after the refresh would leave the config store without them.
- The file imports no module directly. Module-specific doubles reach it only through the generated file, so adding a module's development doubles requires re-running `npm run regenerate`.
- Under `NODE_ENV=development`, a separate application-level loader runs this file at boot; `demo` and `scenario:apply` import it statically instead.
