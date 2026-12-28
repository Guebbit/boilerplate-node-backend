---
type: concept
audience: [operator]
---

# Configuration

Every environment variable is read in **one layer**, checked **once at boot**, and handed to the
rest of the code as a **typed, frozen object**.

```mermaid
flowchart LR
    Env[".env / the process environment"] -->|"read once"| Store["infrastructure/config/store.ts<br/>the only reader"]
    Over["createApp({ env }) · test overrides"] -->|"laid on top"| Store
    Store --> Slice["a slice per owner<br/>(config.ts, defineConfig)"]
    Slice -->|"typed getter"| Code["services, adapters,<br/>middleware, scripts"]
    Slice -->|"same slices"| Gate["boot gate<br/>every mistake, once"]
    Gate -->|"refuses"| Stop["createApp · runScript"]

    classDef layer fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef gate fill:#dcfce7,stroke:#16a34a,color:#111827;
    class Env,Over,Store,Slice,Code layer;
    class Gate,Stop gate;
```

## The standard

Laravel, AdonisJS, NestJS and Spring Boot all converge on it. This repo follows it on Zod 4, which
was already a dependency.

| Rule                                  | Where it is enforced here                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Read the environment in one layer     | `no-restricted-properties` on `process.env` in `src/`, off only in `config.ts`                     |
| Validate once at boot, list every one | `assertConfig` from `registerModules` and `runScript`                                              |
| Parse once, expose a frozen object    | The store snapshots `process.env` at the first read; a slice parses once per change                |
| Everything else reads that object     | A value read from another file has an exported getter; one read in one place reads the slice there |
| Tests override config through a seam  | `tests/support/environment.ts`; lint refuses a `process.env` write in a test                       |

A junk value **refuses to boot**. It never falls back to the default:
`NODE_MAX_UPLOAD_BYTES=5mb` stops the boot; it is not read as 5 MB or as the default. Blank counts as unset.

Every entry point judges the **whole** config, scripts included, never a slice of it. In development
the [development doubles](../build/test-doubles.md) load first, so `NODE_MAIL_TRANSPORT=log` is valid
in every process there.

## Who owns what

| Layer          | File                                                               | Holds                                                        |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| Seam           | `src/infrastructure/config/{fields,define,store}.ts`               | Field builders, `defineConfig`, the gate, the one env reader |
| Infrastructure | `src/infrastructure/<dir>/config.ts`                               | The adapters' variables, one slice per adapter               |
| Kernel         | `src/kernel/config.ts`                                             | Step-up windows, outbox retry                                |
| App tier       | `src/app/config.ts`                                                | Server bounds, security.txt, **the list of every slice**     |
| A module       | `src/modules/<name>/config.ts` + `config: [slice]` on the manifest | Its own variables; deleting the module deletes its gate      |

## Add a variable

1. Put it in **its owner's** `config.ts`, with a builder.
2. A value read from another file gets an exported getter in its owner's `config.ts`; a value read
   in one place reads the slice there, unit conversion included, with its why as a comment on that line.
3. A module lists the slice on its manifest (`config: [mySlice.slice]`). Infrastructure and app
   slices are listed in `src/app/config.ts`.
4. Add its line to [`.env-example`](#env-example), in the section it belongs to, unless something
   else sets it (npm, a script).

```ts
// src/modules/notes/config.ts
export const notesConfig = defineConfig({
    name: 'notes',
    shape: {
        NODE_NOTE_BODY_MAX_LENGTH: int({ default: 5000, min: 1, max: 20_000 })
    }
});
```

| Builder                        | Reads                                                                 |
| ------------------------------ | --------------------------------------------------------------------- |
| `int` / `decimal`              | A whole-string number, with `min` / `max` / `lessThan`                |
| `flag`                         | `1 true yes on` and `0 false no off`, either case                     |
| `choice`                       | One of a closed set (a function for a registry filled later)          |
| `text` / `secret`              | Trimmed text; `secret` is never echoed and can carry a presence rule  |
| `timeZone`                     | An IANA zone name, stored canonical; a fixed offset is refused        |
| `currency`                     | An ISO-4217 code, stored upper-case; an unknown code is refused       |
| `locale` / `locales`           | A BCP 47 tag (or list), stored canonical (`pt-BR`); malformed refused |
| `csv`                          | A comma-separated list, blank members dropped                         |
| `ints`                         | Rising whole numbers from 1, comma-separated; `0` is the empty list   |
| `keyRing` / `versionedKeyRing` | A rotation ring, newest first; `version:key` for the second           |

## `.env-example`

Hand-written, and the one list of variables an operator reads: `npm run setup` copies it into
`.env`. It carries what a slice cannot: sections, `MUST SET` warnings, invented values, who else
reads a variable. Nothing checks it against the slices. A required variable it forgets still
refuses boot, by name.

## First run: `npm run setup`

One command takes a fresh clone to a `.env` the boot gate accepts. Source: `scripts/setup/`.

```mermaid
flowchart TD
    Start["npm run setup"] --> Has{".env exists?"}
    Has -->|no| Copy[".env-example copied to .env<br/><i>never overwrites</i>"]
    Has -->|yes| Read
    Copy --> Read["read .env"]
    Read --> Fill["fill each KEY=placeholder line<br/><i>exact match only</i>"]
    Fill --> Any{"anything filled?"}
    Any -->|yes| Write[".env rewritten<br/><i>temp file + rename, mode 0600</i>"]
    Any -->|no| Skip[".env left untouched"]
    Write --> Token
    Skip --> Token["NODE_METRICS_TOKEN mirrored to<br/>tmp/secrets/prometheus-metrics-token"]
```

- **Which keys.** Read off the enabled modules' config slices and the app tier, not a list kept
  here. A new module's secret is covered the day it declares one. Only keys an operator generates (a rule
  with `minBytes`): RabbitMQ's `guest` login is refused in a deployment, but it is no key to fill.
- **Exact match only.** A line is replaced when it reads exactly `KEY=<placeholder>`. A value
  already filled, or set to anything else, is never touched.
- **Left to the operator.** A field with no placeholder (`NODE_URL`, `NODE_CORS_ORIGIN`) names no
  wrong value to replace, only a missing one.
- **Metrics token file.** Always written, even when `.env` needed nothing, so the Prometheus bind
  mount finds a real file. An absent one is silently created as a directory by Docker/Podman.
- **Output.** Key names are printed, never values.
- **Re-running.** Once nothing reads a placeholder, `.env` is left as it is; the token file is
  rewritten with the same value.

`tests/unit/scripts/setup/first-run.test.ts` fills the same keys (placeholders with `minBytes`; the
broker login is refused, never filled) straight from `.env-example`, and checks the app boots.

## Two kinds of rule

| Kind         | Example                                        | Applied                                  |
| ------------ | ---------------------------------------------- | ---------------------------------------- |
| **Shape**    | Is it a number? Is it in the set?              | Every read, every environment, tests too |
| **Presence** | Length, still the placeholder, production-only | At boot, skipped under `NODE_ENV=test`   |

Presence is not a shape rule because an unset secret is a correct state on a developer machine.
`isRelaxedEnvironment()` (development or test, nothing else) decides who is a developer.

Cross-field rules (an SMTP
host needs its credentials) are a slice's `check`, and run at boot with the parsed values.

A check that needs ANOTHER slice's variable reads it through that slice's `readIn(environment)`
(`mailConfig.readIn(environment)`), never through the raw variables: one variable, one parser. It
answers `undefined` for a value its own slice refuses, and that slice reports the refusal.

A **provider selector** (`NODE_ANTIBOT_PROVIDER`, `NODE_ANALYTICS_PROVIDER`, …) is plain text in its
slice, because the valid names live in a registry that imports the slice. A shape-less
`…ProviderProbe` slice, next to the registry, runs the resolver once at boot instead.

## Read once, override on top

The store copies `process.env` the **first** time anything asks, and never again. What changes the
answer afterwards is an **override**: a layer of names and values on top of that copy. A slice
parses its variables once and keeps the result until the store changes.

```mermaid
flowchart TD
    Dotenv["config/dotenv<br/>loads .env"] -->|"retakes the snapshot"| Snap["snapshot of process.env"]
    Snap --> Merge["snapshot + overrides"]
    Over["overrides"] --> Merge
    Merge -->|"version moved?"| Slice["slice: parse again"]
    Merge -->|"same version"| Keep["slice: keep the parsed values"]
```

| Who writes an override          | How                                                            |
| ------------------------------- | -------------------------------------------------------------- |
| `createApp({ env })`            | `installEnvironment`: for the life of the process              |
| The demo and scenario launchers | `installEnvironment`, before the app is imported               |
| A test                          | `tests/support/environment.ts`, below; undone after every case |

`createApp({ env })` is the injection point: the variables are laid over the process environment,
pass through the same parser and boot gate, and `process.env` is never written. The slices are
process-wide, so the last app built wins. A setting read at **import** time (a rate limiter's
budget) only sees it if it was installed before the first import of `src/app.ts`, which is why the
launchers install theirs first.

Every entry point imports `config/dotenv` instead of `dotenv/config`. It loads `.env` and tells the
store, so a read that happened earlier (tracing, a launcher) does not freeze a snapshot without it.

## Secrets as files

`NODE_X_FILE=/run/secrets/x` stands in for `NODE_X=<the secret>`. A secret in the environment shows in
`docker inspect` and in every child process; a file mounted into one container does neither. The
store resolves it while it builds the merged environment, so every slice, presence rule and
cross-field check sees the value and nothing downstream knows a file existed.

```mermaid
flowchart LR
    Merge["snapshot + overrides"] --> Files["NODE_X_FILE read into NODE_X"]
    Files --> Urls["password merged into its URL"]
    Urls --> Slice["slices, presence rules, checks"]
    Merge -. "never written back" .-> Proc["process.env"]
```

| Rule                     | Why                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------ |
| The file wins            | Both set is a deployment mid-move, not a mistake worth refusing                      |
| An empty file is unset   | A managed service has no secret to put in a file compose insists on mounting         |
| A trailing newline goes  | Only the one `echo` or an editor adds; any other whitespace is the secret's          |
| `NODE_*` only            | `GIT_INDEX_FILE` and friends name a file for another tool, not a secret for this app |
| Never into `process.env` | That would hand the value to every child process again                               |
| An unreadable file stops | The error names the variable and path, never a value                                 |

**Why files are enough, with no vault.** ASVS 13.3.1 asks for a secrets manager such as a key vault;
mounted files are a deviation from it. The stack is one host, each file is mounted only into the
services that need it, and nothing ties it to a hosting provider. Not every secret is a file on the
bundled stack. Garage reads its key secret only from the environment, so `MEDIA_SECRET_KEY` sits in
the client `.env`, which compose passes to Garage and also loads as the app's `env_file`. An admin
key, where the tier has one, sits in that `.env` too: the compose file mounts no file for it.

**Connection URLs carry no password.** The URL stays in plain config; each password is its own
variable, and the loader merges it into the URL, replacing any it carried:

| URL                         | Password                         | Its file form                         |
| --------------------------- | -------------------------------- | ------------------------------------- |
| `NODE_DB_URI`               | `NODE_DB_PASSWORD`               | `NODE_DB_PASSWORD_FILE`               |
| `NODE_REDIS_URL`            | `NODE_REDIS_PASSWORD`            | `NODE_REDIS_PASSWORD_FILE`            |
| `NODE_RABBITMQ_URL`         | `NODE_RABBITMQ_PASSWORD`         | `NODE_RABBITMQ_PASSWORD_FILE`         |
| `NODE_RATE_LIMIT_REDIS_URL` | `NODE_RATE_LIMIT_REDIS_PASSWORD` | `NODE_RATE_LIMIT_REDIS_PASSWORD_FILE` |

The merge uses a standard parser, not hand-written parsing. A Mongo URI (`mongodb://`,
`mongodb+srv://`) goes through `mongodb-connection-string-url`, the parser the `mongodb` driver
itself uses: the WHATWG `URL` refuses a multi-host replica-set string
(`mongodb://a:27017,b:27017/db`). Every other URL goes through Node's `URL`. Both percent-encode
the password, keep the user the URL names, and a URL that does not parse is left as it was.

Every `NODE_*` secret has a file form, `NODE_MEDIA_S3_SECRET_ACCESS_KEY_FILE` among them; the media
driver's own variables are listed in [image processing](../understand/image-processing.md#configuration).
How the production stack uses this:
[docs/operate/first-deploy.md](first-deploy.md).

## In tests

`tests/support/setup-environment.ts` gives every worker a set of `??=` defaults. It is the first
import of `setup.ts`, so they land before the store's first read. Jest gives each test **file** its
own copy of `process.env`, so a file starts from the same snapshot whatever ran before it.

A test never writes `process.env`: the store would not see it. `no-restricted-syntax` refuses an
assignment, a `delete` or an `Object.assign` onto it in `tests/` and every `src/modules/*/tests/`,
and names the helper. Overrides last **one case**: a `setupFilesAfterEnv` hook resets them after
every test, back to what the file began with (the file sandbox's directories).

| Helper                                            | Use                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `setEnvironment({ NAME: 'x', OTHER: undefined })` | Override for the rest of the case; `undefined` unsets                                  |
| `withEnvironmentOverrides({ NAME: 'x' }, body)`   | Override for a body (`undefined` unsets), restore after; resolves to what `body` does  |
| `withoutEnvironmentInThisFile(keys)`              | Unset before every case of the file                                                    |
| `setProcessEnvironment({ NAME: 'x' })`            | The REAL `process.env`, for a script or library that reads it; restored after the case |
| `slice.slice.inspect(env)`                        | Judge a plain object against a slice, no process                                       |
| `assertConfigIn(slices, env)`                     | The whole gate against a plain object                                                  |

Set a value in a `beforeEach`, not a `beforeAll`: the reset runs after the first case. A suite that
re-imports a module (`jest.resetModules()`) keeps its overrides, because the store's state lives on
`globalThis`, not in the module.

## Libraries

| Library                 | Why                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [Zod](https://zod.dev/) | Already the validation library. `z.stringbool`, `z.preprocess` and aggregated issues cover what envalid or t3-env would add. |

envalid and t3-env are maintained but each is a thin wrapper; t3-env parses at import, which is the
side effect `createApp()` removed. Fail-closed environment switches are
[Security](../understand/security.md#one-environment-switch).

## Read next

- [Getting Started — Production](./first-deploy.md#secrets)
- [Deploy and rollback](./deploy-and-rollback.md)
