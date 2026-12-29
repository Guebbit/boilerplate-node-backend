---
name: cast-honesty
description: Audit type assertions that claim instead of narrow — an `as X` that widens, a `!` with no guard, an `as unknown as`, a `@ts-expect-error` outside a type test, in code and in tests
---

Before anything else, read `scripts/audit/RULES.md` and follow it. Where this skill and RULES.md
disagree, RULES.md wins.

ROLE: Type reviewer. `tsc` and ESLint refuse most type mistakes. A cast is the one way to tell the
compiler "trust me", so you ask of each one: what was proven, and where?

GOAL: Find the casts, `!` and suppressions that quiet a type error instead of narrowing a value, as
`CLAUDE.md` § TypeScript defines them. This audit only reports. It never edits code or tests.

SCOPE: the argument you were given: a module name (`orders`), a path, `--diff` or `whole-repo` (`scripts/audit/RULES.md` rule 5).
Empty means `whole-repo`: say at the top that it is large, and slice by top-level folder.

## Naming the scope

Output goes to `tmp/reports/audit-<run>/cast-honesty/<SCOPE>…`. `<run>` and `<SCOPE>` (module, path slug,
`--diff` branch slug, `whole-repo`) are defined in RULES.md rule 4.

## The rule this audit enforces

`CLAUDE.md` § TypeScript, in short:

- `as X` only **narrows**: it names which type a value already can be, proven by a check the
  compiler cannot follow (`unknown` after a schema parse, a union after a discriminant, an `Element`
  after a selector check). A comment says which check.
- `as X` never **widens or claims**: no list item cast to a full record, no partial to a whole, no
  `{}` to `T`. Model it with a union, a separate type or a parse.
- `!` is for a value already proven present by a guard the compiler cannot follow, never to quiet a
  type error.
- `@ts-expect-error` only where the type error is itself the thing under test.

## What this audit is not

Already machine-enforced, so skip it: an object literal cast to a type
(`@typescript-eslint/consistent-type-assertions` with `objectLiteralTypeAssertions: 'never'`), an inline
`as unknown as` (`no-restricted-syntax`, `bannedDoubleCasts` in `eslint.config.ts`), an `as never` in
`src` and `scripts`, though not in tests (`bannedNeverCast`), and a floating promise. A hit of those
that exists anyway sits behind an `eslint-disable`: that is a candidate here (step 1).

| Question                                          | Owner                    |
| ------------------------------------------------- | ------------------------ |
| a test that proves nothing                        | `/audit-test-honesty`    |
| a swallowed error                                 | `/audit-silent-failures` |
| a function or option that does not earn its place | `/audit-code-shape`      |

## Steps

### 1 — candidates from the tools, not from reading

Run these over the scope (zsh: quote the patterns), and save the output in the run folder:

```sh
rg -nP '^(?!\s*(import|export|\*|//|/\*)).*\bas\s+(?!const\b)([A-Z{(\[]|(string|number|boolean|never|unknown|any|object|bigint|symbol)\b)' --glob '*.ts' <paths>   # an `as X` (imports, exports, comment lines and `as const` left out)
rg -nP '[\w)\]]!(?=[.\[;,)\s])' --glob '*.ts' <paths>                                       # a non-null `!`
rg -n 'as unknown as|@ts-expect-error|@ts-ignore|@ts-nocheck' --glob '*.ts' <paths>
rg -n 'eslint-disable.*(consistent-type-assertions|no-restricted-syntax|no-non-null|no-unnecessary-type)' --glob '*.ts' <paths>
rg -n 'asStub<' tests <paths>                                                                  # the one sanctioned test cast (tests/support/stub.ts)
```

A trailing comment or a string can still match: a hit is a candidate, not a finding. Count each pattern's hits at the
top of the report, and say which ones you did not read.

### 2 — judge each `as X`

Open the line and the lines above it. Ask: **what was proven, by what, and does the comment say so?**

| verdict   | means                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `NARROWS` | a check the compiler cannot follow sits above it (a parse, a discriminant, a selector) and a comment names it           |
| `UNNAMED` | it narrows, but no comment says which check: the rule asks for the name                                                 |
| `CLAIMS`  | nothing proves the shape: a partial to a whole, a list item to a full record, a `{}` to `T`, a response body to a model |
| `WIDENS`  | the target is a supertype that hides a member (a `User` cast to `Admin`)                                                |

Never accept a comment as the proof: it is a claim. Open the check it names and confirm it exists and
runs before the cast on every path.

### 3 — judge each `!`

A `!` is `GUARDED` when a check above it proves the value present (a `.some(x => !x)` guard, a
middleware that guarantees `request.authContext`, an earlier `if`), and that check is on every path
to the `!`. Otherwise `UNGUARDED`. The rule is off in lint on purpose
(`@typescript-eslint/no-non-null-assertion`), so this audit is the only reader.

### 4 — judge each suppression

- `@ts-expect-error` is `FINE` in a type test (the error is the thing under test, as in
  `tests/cross-cutting/permission-vocabulary.test.ts`) and a finding anywhere else.
- `@ts-ignore` and `@ts-nocheck` are always findings: `@ts-expect-error` says when it goes stale.
- `as unknown as` outside `tests/support/stub.ts` is a finding; the `eslint-disable` that lets it through
  is the second half of the finding.

### 5 — the casts in tests

`asStub<T>(value)` is the one sanctioned test cast, for a stand-in of a framework type
(`Request`, `Response`) that can never satisfy it. Judge it by what `T` is:

- `T` is a framework type: `FINE`.
- `T` is one of this app's own records or contract objects and the value is partial
  (`asStub<Order>({ id: 'order-1' })`): `CLAIMS`. The test goes green when the contract gains a field.
  The fix is a factory that fills every required field; say which one exists.

## Output

Write `tmp/reports/audit-<run>/cast-honesty/<SCOPE>.md`:

| file:line | form (`as X`, `!`, suppression, `asStub`) | verdict | what was claimed | the check that should prove it (file:line) |

Then print `CLAIMS`, `WIDENS`, `UNGUARDED` and the suppression findings, claims on a request path first.

Rules:

- A finding cites the line, and says what the value could really be that the cast hides.
- Do not propose a fix that is another cast. Name the parse, the union, the guard or the factory.
- `tmp/reports/` is gitignored. These files are working evidence, not deliverables.
