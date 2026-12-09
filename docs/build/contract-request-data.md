---
type: concept
audience: [developer]
---

# Contract-Derived Request Data

Does the API accept every payload its contract allows, and reject what it forbids? Data is generated from the contract itself.

[Contract Testing](./contract-testing.md) answers "does the _response_ match `openapi.yaml`?" This page is the mirror image, and structurally different rather than just "the same idea applied to requests": for every write endpoint, does the API accept every payload its own contract declares legal, and reject exactly what it declares illegal? Neither question can be answered by hand-written factories (`tests/support/factories/*`) — they encode one known-good scenario each. This layer generates data **from the contract itself**, so it can ask "for _any_ legal input", not "for this one".

## Tools

| Tool                                                                                   | Role                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/support/contract-data.ts`                                                       | An in-repo zod v4 AST walker — `validPayload(schema)` / `invalidPayloads(schema)`                                                                                                                                                             |
| `tests/contract/request-contract.test.ts`                                              | Two top-level `describe`s: the invalid-query walk, and [the walk over every write operation](#every-write-operation); the endpoint-specific glue lives here as data tables (`FIELD_OVERRIDES`, `NEEDS_STATE_OR_SIGNATURE`), not in the walker |
| `tests/support/spec-world.ts`                                                          | The seeded rows a templated path names (`{id}`, `{app}`, ...), shared with the fuzz suite; [how it picks them](#the-world)                                                                                                                    |
| zod v4's `_zod.def`                                                                    | Zod's own typed, public introspection surface (not an implementation-detail hack) — see `node_modules/zod/v4/core/schemas.d.ts`                                                                                                               |
| A hand-rolled Mulberry32 PRNG                                                          | Deterministic, seeded, reproducible fixture values — see "Why not `@faker-js/faker`"                                                                                                                                                          |
| [Jest](https://jestjs.io/) + [orval](https://orval.dev/)'s strict response Zod schemas | Same runner and response-shape judge as [Contract Testing](./contract-testing.md)                                                                                                                                                             |

Required headers are walked too, from the other side: the walks above send every required header, and one more case (`every operation that requires an Idempotency-Key`) sends none to each operation that requires it and expects 400 `IDEMPOTENCY_KEY_REQUIRED`, so a do-not-retry route cannot be mounted with the optional key.

## Why an in-repo walker instead of a library

`zod-fixture` and `@anatine/zod-mock` both exist for exactly this purpose. Both lag zod majors, and this project is on zod v4 — a dependency-version-lag risk not worth taking for what's really about 150 lines of schema-AST traversal. `_zod.def` is zod v4's own typed introspection surface, so the walker isn't reading private internals; it's reading the same shape zod itself exposes.

## Why not `@faker-js/faker`

Tried first, and worth documenting because the failure is instructive. `@faker-js/faker@10` ships **ESM-only**. This project's Jest setup (`ts-jest`, `module: "node16"`, no `transformIgnorePatterns` override — see [Unit Testing](./unit-testing.md)) can't load it:

```
SyntaxError: Cannot use import statement outside a module
    at tests/support/contract-data.ts:22:1
    import { faker } from '@faker-js/faker';
```

Fixing that means teaching Jest to transform an ESM dependency inside `node_modules` — a config change with a much larger blast radius than this file's actual requirement, which is only "deterministic, reproducible-by-seed values", not faker's realism. A ~10-line Mulberry32 generator has no such problem and pulls in zero new dependencies.

```ts
const createRandom = (seed: number) => {
    let state = seed >>> 0;
    return (): number => {
        state = (state + 0x6d_2b_79_f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
};
```

## Architecture

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 55, 'rankSpacing': 70}}}%%
flowchart TB
    Schema["api.generated/schemas.zod.ts\ne.g. CreateNoteBody"] --> Walk["buildValue(schema)\nwalks _zod.def recursively"]
    Seed["RANDOM_DATA_SEED\nor a fresh value, printed once"] --> PRNG["Mulberry32\nseeded once per process"]
    PRNG --> Walk
    Walk --> Valid["validPayload()\nevery field populated,\nincluding optional ones"]
    Walk --> Base["one base valid payload"]
    Base --> Mutate["mutate exactly one field\nper case"]
    Mutate --> Invalid["invalidPayloads()\nmissing / too short / too long /\nwrong format / wrong type"]

    Valid --> Send["POST the real endpoint"]
    Invalid --> Send
    Send --> Result{"status?"}
    Result -->|"valid → 2xx"| Pass1["validator honours its contract"]
    Result -->|"valid → non-2xx"| Tight["validator TIGHTER than spec —\nreal finding, see below"]
    Result -->|"invalid → 422"| Pass2["validator enforces its contract"]
    Result -->|"invalid → 2xx"| Lax["validator LAXER than spec —\nreal finding, see below"]

    classDef schema fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef gen fill:#ddd6fe,stroke:#7c3aed,color:#111827;
    classDef req fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef good fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef bad fill:#fee2e2,stroke:#dc2626,color:#111827;
    class Schema,Seed schema;
    class Walk,PRNG,Valid,Base,Mutate,Invalid gen;
    class Send,Result req;
    class Pass1,Pass2 good;
    class Tight,Lax bad;
```

## The two entry points

```ts
export const validPayload = <T = Record<string, unknown>>(schema: ZodType): T => {
    /* every field, valid */
};
export const invalidPayloads = (schema: ZodType): InvalidPayloadCase[] => {
    /* one violation each */
};
```

`validPayload()` walks the schema and, for every zod node type it understands (`string`, `number`, `boolean`, `literal`, `enum`, `array`, `object`, `optional`/`nullable`/`default`, `record`, `union`), produces a value satisfying that node's own `checks` (`min_length`, `max_length`, `greater_than`, `less_than`, and the `email`/`url`/`datetime`/`uuid` string formats). Numbers are always generated as whole numbers — a deliberate choice: a schema field like `CreateOrderBody`'s `items[].quantity` is `zod.number().min(1)` with no explicit `.int()`, but `openapi.yaml` declares it `type: integer`; generating an integer satisfies both, a float would only satisfy the first.

`invalidPayloads()` builds one `validPayload()` result, then for every field produces one payload per constraint it can violate:

- a required field, **missing**
- a string shorter than its `min_length`, or longer than its `max_length`
- a string that isn't a valid email / URL where the schema declares that format
- a number below its minimum, or above its maximum
- an array with fewer than its minimum item count
- anything else: a wrong-typed value, as a fallback

Both are seeded once per process — not reseeded per call — from `RANDOM_DATA_SEED` or a fresh value, printed to the console the first time either function runs. Repeated calls in one test file draw different-but-reproducible values from the same seeded stream (so, e.g., two generated users get distinct emails), and a flaky-looking failure reproduces exactly by re-running with the printed `RANDOM_DATA_SEED=<n>`.

### Why `RANDOM_DATA_SEED` and not a name of its own

The name is deliberately generic rather than backend-specific: seeded generation is a thing either repo may want, and a seed printed by a failing nightly run is only reproducible if both sides read the same variable to set it.

The frontend's `<paired-frontend>/tests/support/unit/contract-data.ts` is a declared fork of this generator, pointed at its own Zod schemas and not kept in step. The PRNG streams stay separate, so one seed does not give both sides the same values. That is intended: what the shared name buys is a shared vocabulary, a seed quoted in a failure report that both repos know how to act on.

## Every write operation

No write endpoint is listed by hand. The write surface is **walked**, not listed: `listOperations()` yields every `POST`, `PUT`
and `PATCH` with a JSON body, and each gets the same four kinds of case, so a write
added to the spec is covered on the next run.

| Case                                        | Asserts                                                                                        |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| a legal body                                | never refused as a validation failure (422) or a wrong content type (415), never 5xx           |
| a legal body, `null` in each nullable field | same — `null` is a value the contract permits, and `nullish` vs `nullable` drift shows up here |
| the same, as `application/merge-patch+json` | every `PATCH` that declares that variant is sent it too                                        |
| each violation `invalidPayloads()` derives  | exactly 422                                                                                    |

"Not refused" rather than "2xx" is deliberate. Without a scenario behind each operation a legal
body may still meet a business rule (a mail token, a webhook signature). Those
are named in `NEEDS_STATE_OR_SIGNATURE` with the reason, and skip the legal cases. The fields the
contract cannot generate honestly (an `Id` is an ObjectId to the database) are `FIELD_OVERRIDES`, per operation, never applied to the field a case is about.
Both tables are checked to name only operations that exist.

`contract.ts`'s shared `afterEach` judges each response too, so an undocumented status fails here as
it does everywhere. That is how the walk found a write answering an
undeclared 409.

## Endpoint-specific glue

The walker only knows what a zod schema can express. Three things it structurally can't, and the
glue for each is **data**, not a `describe` per endpoint: the file has two top-level `describe`s
(the query-parameter walk and the write-operation walk), and the endpoint-specific parts are tables
in the request-contract test (`FIELD_OVERRIDES` relinks a field per operation; `NEEDS_STATE_OR_SIGNATURE`
names the operations a legal body cannot reach a 2xx on, with the reason):

- **Cross-field rules.** A schema with a "must match" pair (a field and its confirmation) carries no `.refine()`: the rule lives in application code, not the schema. `FIELD_OVERRIDES` relinks the confirmation to the field after generating, and skips the relink only for the test case where the confirmation itself is the field under test.
- **Strings for an arbitrary `pattern`.** Producing a value from a regex is a whole library's worth of work, and not worth it for a handful of patterns. `tests/support/pattern-samples.ts` holds a hand-written sample per tricky pattern, keyed on the regex source, and `satisfyPattern()` **throws** when a pattern has no entry — because ignoring the `pattern` would hand the endpoint a payload the contract forbids, and the resulting 422 would read as an endpoint bug rather than a generator gap. The fuzz generator reads the same table; see [Fuzz Testing](./fuzz-testing.md#the-tripwires-on-itself).
- **Referential validity.** A body id is an opaque string to the schema — nothing in `openapi.yaml` can say "must reference a real document". The test file creates the real rows first (the `world`) and `FIELD_OVERRIDES` patches their ids in, skipping the patch for whichever field a given `invalidPayloads()` case is actually testing (skipping it wrongly would silently "fix" every one of that field's own violation cases).

## The world

A templated path needs rows for `{id}` to name, or a handler never gets past its 404. `seedWorld(owner, path)` in `tests/support/spec-world.ts` seeds them, per request, because every test starts on an empty database.

- **A path seeds only what it names.** A contribution is named by one of its `parameters` appearing in the path, or by one of its `pathPrefixes` matching it, and brings the rows it `needs` along. `/notes/{id}` seeds a note; `GET /notes` seeds nothing.
- **A body can name more.** A body field `FIELD_OVERRIDES` relinks to a row (a body that names a parent row) is listed per operation in `ROWS_THE_BODY_NAMES`, and passed as the third argument.
- **No path, every row.** A sweep that must not prove less than the whole surface calls `seedWorld(owner)`: both fuzz files do, because a fuzzed body draws its ids from the world and a list read should answer something, not an empty page. The sweeps that scope by path are the request-contract walk, the soft-delete restore walk, `malformed-ids` and `method-not-allowed`.
- **The parameter's name beats the URL's prefix.** `{noteId}` under a prefix that names another resource is a note, so `buildUrl` asks for an exact `parameters` match before it tries a prefix.
- **Each module ships its own.** `src/modules/<module>/tests/spec-world.ts`, found from disk: the module owns the row it seeds, and a removed module takes its seeder along.
- **A 404 or 409 is covered elsewhere.** An operation that answers 404 or 409 in the sweep (a lookup with no row to find, a state that needs setting up) is covered by its module's 2xx tests; the sweep proves only the schema check for it.

## Real findings, left as findings

When this layer finds drift between `openapi.yaml` and a hand-written validator, the test is not
bent to dodge it. Closing a spec/validator gap means loosening the spec or tightening the
validator, and that is a call for whoever owns the endpoint.

The usual source is a model that `.extend()`s a generated body. `.extend()` REPLACES a field outright, so an override that forgets
a constraint silently drops it. The models restate each bound for that reason, and this layer is
what fails when one is missed.

### A finding in the generator itself

Adding `default: true` to `active` on the create bodies broke two of these tests, and the defect was here rather than in the API. `isOptionalField` asked `defOf(schema).type === 'optional'`, but a field declared `default:` in `openapi.yaml` generates `zod.boolean().default(…)`, whose `_zod.def` type is `'default'`. So the walker called it required and `invalidPayloads()` emitted a "missing required field" case for it — asserting a 422 the API can never give, since omitting the field is the entire purpose of a default.

The check now accepts `'optional'` and `'default'`. It still rejects `'nullable'` on purpose: a nullable field must be present and may only hold `null`, so folding it in would silently delete real coverage.

Worth remembering when extending the walker: `unwrapField` had handled `'default'` correctly from the start. The two functions disagreed about what a wrapper meant, and nothing compared them — the bug only surfaced when a spec first used the feature.

## File map

| Path                                      | Contents                                                                                                                                                                                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/support/contract-data.ts`          | The walker: `validPayload`, `invalidPayloads`, the PRNG, the zod introspection helpers                                                                                                                                                        |
| `tests/contract/request-contract.test.ts` | Two top-level `describe`s: the invalid-query walk, and [the walk over every write operation](#every-write-operation); the endpoint-specific glue lives here as data tables (`FIELD_OVERRIDES`, `NEEDS_STATE_OR_SIGNATURE`), not in the walker |
| `tests/support/spec-world.ts`             | The seeded rows a templated path names (`{id}`, `{app}`, ...), shared with the fuzz suite; [how it picks them](#the-world)                                                                                                                    |
| `api.generated/schemas.zod.ts`            | The generated `*Body` schemas this file walks                                                                                                                                                                                                 |

## Commands

Runs as part of the contract suite — no separate script:

| Command                                      | Effect                                                |
| -------------------------------------------- | ----------------------------------------------------- |
| `npm run test:contract`                      | `jest tests/contract --runInBand`, includes this file |
| `RANDOM_DATA_SEED=<n> npm run test:contract` | Reproduce a specific run's generated data             |

Excluded from [Mutation Testing](./mutation-testing.md) the same way the rest of `tests/contract/` is — Stryker's `testPathIgnorePatterns` already covers the whole directory, so this file needed no extra configuration to stay out of the mutation run.

## Read next

- [Contract Testing](./contract-testing.md) — the response-shape mirror of this page
- [Testing](./testing-and-docs.md) — suite overview
- [Unit Testing](./unit-testing.md) — the `tsconfig.jest.json` note this page's ESM finding builds on
