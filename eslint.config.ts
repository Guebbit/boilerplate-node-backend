import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import configPrettier from 'eslint-config-prettier';
import pluginUnicorn from 'eslint-plugin-unicorn';
import pluginBoundaries from 'eslint-plugin-boundaries';
import pluginJsdoc from 'eslint-plugin-jsdoc';
import pluginRegexp from 'eslint-plugin-regexp';
import pluginJest from 'eslint-plugin-jest';
import pluginStylistic from '@stylistic/eslint-plugin';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import { defineConfig, globalIgnores } from 'eslint/config';
import path from 'node:path';
import localRules from './scripts/eslint';

/**
 * What the blank-line rule counts as a top-level declaration: the file's own `const`, function,
 * class, type, interface and enum, exported or not. Imports are left out on purpose, and so are
 * bare `export { a }` and `export * from` lines: they are not declarations of ours.
 *
 * Scoped by selector (`Program > …`), not by statement kind: `padding-line-between-statements`
 * otherwise applies inside every block, and a body's own consecutive `const`s are the author's
 * call. Factory bodies and `setup()` stay with the reviewer.
 *
 * @see docs/build/code-comments.md#code-layout
 */
const TOP_LEVEL_DECLARATION =
    'Program > :matches(VariableDeclaration, FunctionDeclaration, ClassDeclaration, TSInterfaceDeclaration, TSTypeAliasDeclaration, TSEnumDeclaration, TSModuleDeclaration, ExportNamedDeclaration[declaration], ExportDefaultDeclaration)';

/** Any statement at the file's top level: the other side of a {@link TOP_LEVEL_DECLARATION} pair. */
const TOP_LEVEL_STATEMENT = 'Program > *';

/**
 * A function overload signature, bare or exported. Overloads and their implementation are one
 * declaration written in several lines, so no blank line is asked between them.
 */
const TOP_LEVEL_OVERLOAD =
    'Program > :matches(TSDeclareFunction, ExportNamedDeclaration:has(> TSDeclareFunction))';

/**
 * `x as unknown as T` — the double cast that erases the type system's objection instead of
 * answering it — is banned everywhere, tests included. `no-restricted-syntax` does not merge
 * across configs (the nearest match REPLACES the list), so every block that configures that
 * rule spreads this in, or the ban would silently lift for exactly those files.
 */
const bannedDoubleCasts = [
    {
        selector: 'TSAsExpression > TSAsExpression[typeAnnotation.type="TSUnknownKeyword"]',
        message:
            '`as unknown as T` erases the type error instead of answering it. Type the source honestly (`.lean<T>()`, a typed factory) — or, for a hand-built test stub, use the one sanctioned seam: `asStub<T>()` from tests/support/stub.ts.'
    },
    {
        selector: 'TSAsExpression > TSAsExpression[typeAnnotation.type="TSAnyKeyword"]',
        message:
            '`as any as T` erases the type error instead of answering it. Type the source honestly — or, for a hand-built test stub, use `asStub<T>()` from tests/support/stub.ts.'
    }
];

/**
 * A write to `process.env` — assignment, `delete`, or `Object.assign` onto it — in a test.
 *
 * The config store reads the process environment once, so such a write is not seen by any slice
 * that has already read: a test would change nothing and fail far from the cause. A test overrides
 * through `tests/support/environment.ts`. `no-restricted-syntax` does not merge across configs, so
 * every block that configures it for tests spreads this in.
 */
const bannedEnvironmentWrites = [
    {
        selector:
            'AssignmentExpression[left.type="MemberExpression"][left.object.object.name="process"][left.object.property.name="env"]',
        message:
            'Do not write process.env in a test: the config store reads it once and never sees the write. Use setEnvironment / withEnvironment from @tests/environment (setProcessEnvironment for a script that reads the real one).'
    },
    {
        selector: 'AssignmentExpression[left.object.name="process"][left.property.name="env"]',
        message:
            'Do not replace process.env in a test: the config store reads it once. Use setEnvironment / withEnvironment from @tests/environment.'
    },
    {
        selector:
            'UnaryExpression[operator="delete"] > MemberExpression[object.object.name="process"][object.property.name="env"]',
        message:
            'Do not delete from process.env in a test: the config store reads it once. Use setEnvironment({ NAME: undefined }) from @tests/environment.'
    },
    {
        selector:
            'CallExpression[callee.object.name="Object"][callee.property.name="assign"][arguments.0.object.name="process"][arguments.0.property.name="env"]',
        message:
            'Do not assign onto process.env in a test: the config store reads it once. Use setEnvironment from @tests/environment.'
    }
];

/**
 * The `TryStatement` ban — a production try/catch is allowed only where a throwing API has no
 * safe wrapper and the failure has a local answer. `no-restricted-syntax` does not merge across
 * configs (the nearest match REPLACES the list), so every block that configures that rule lists
 * this, or the ban would silently lift for exactly those files.
 */
const bannedTryCatch = {
    selector: 'TryStatement',
    message:
        'try/catch in production code is for the rare spot where a throwing API has no safe wrapper and the failure has a local answer. Prefer returning a verdict or letting the rejection reach the pipeline’s handler; if this spot truly needs one, disable this rule on the line with a description of what is being contained.'
};

/**
 * `x as never` fits every parameter and field, so it switches the check off at that spot. Refused in
 * production code and scripts, not in tests. `no-restricted-syntax` does not merge across configs
 * (see `bannedDoubleCasts` above), so every such block lists this.
 */
const bannedNeverCast = {
    selector: 'TSAsExpression[typeAnnotation.type="TSNeverKeyword"]',
    message:
        '`as never` fits anything, so nothing is checked here any more. Type the source honestly, or narrow it with a check.'
};

/**
 * `module.exports` in a TypeScript file: the code is ES modules only, and `no-require-imports`
 * covers `require()` alone. The `.js` and `.cjs` tool configs stay CommonJS, so no block that
 * reaches them lists this; every TypeScript block that sets `no-restricted-syntax` does.
 */
const bannedModuleExports = {
    selector: 'MemberExpression[object.name="module"][property.name="exports"]',
    message: 'TypeScript here is ES modules only: use `export`, not `module.exports`.'
};

/**
 * A `factories.ts` builder import — any specifier whose last segment is `factories`: `./factories`,
 * `../factories`, a sibling module's `@modules/<name>/factories` and the generic helpers at
 * `@infrastructure/persistence/factories` alike. The production image deletes every
 * `src/**\/factories.ts`, so a production file that imports one would crash at boot there.
 * `no-restricted-imports` does not merge across configs (see `bannedDoubleCasts` above), so every
 * block covering production files spreads this in, or the ban would silently lift for whichever
 * of those files that block's `no-restricted-imports` entry also configures.
 */
const factoriesImportPattern = {
    regex: '(^|/)factories$',
    message:
        'A factories.ts builder is for tests and scenarios/, not production code — it writes past the domain rules a service enforces, and the production image does not ship it.'
};

/**
 * The message for a side-effect import banned outside the service layer.
 * @param what - the action, in plain words
 * @returns the lint message
 */
const sideEffectMessage = (what: string): string =>
    `A controller, repository or model does not ${what}: that fact belongs to the service that knows it, so a job or sibling module calling the service inherits it. See docs/understand/layers.md.`;

/**
 * The whole lint configuration, as a flat-config array: ignores first, then the shared rule set,
 * then scoped blocks that adjust it, then Prettier's off-switch last.
 * `defineConfig` only types and flattens its arguments (it also resolves `extends`); it replaces
 * `tseslint.config`, which typescript-eslint deprecated in its favour.
 * https://eslint.org/docs/latest/use/configure/configuration-files#configuration-file
 */
export default defineConfig(
    /**
     * Excluded files — GENERATED OR FOREIGN ONLY.
     *
     * The bar for an entry here: linting it is impossible or meaningless, not merely
     * inconvenient. Tool configs and CLI scripts fall outside the `tsconfig` project but still
     * belong to us, so they are linted through the scoped blocks near the bottom, which switch
     * off the type-aware program instead of the whole linter.
     */
    globalIgnores([
        /**
         * The k6 load scenarios. They are JavaScript, but not this project's JavaScript: they run
         * inside the k6 Go runtime and import from `k6/http`, a module specifier that resolves
         * only there. Linting them means resolving imports that cannot resolve and enforcing
         * rules written for the app on a file the app never loads.
         */
        'tests/load/**',
        /**
         * Mongo's own init convention: a script mongosh runs directly against `db`, a global
         * that mongosh injects and this project never defines. Same shape as the k6 scripts
         * above — foreign runtime, not this project's JavaScript.
         */
        'docker/mongo-init.js',
        '**/node_modules/**',
        '**/dist/**',
        /**
         * The built docs site and its build cache; the authored source under `docs/` is markdown,
         * and the VitePress config is linted through the tool-config block below.
         */
        'docs/.vitepress/dist/**',
        'docs/.vitepress/cache/**',
        /**
         * `tmp/` holds every run's throwaway output: jest coverage, mutation reports, Stryker's
         * own per-run sandbox copy of the whole project, and the per-run in-memory Mongo data
         * directories (`tests/support/global-setup.ts`). Without this, `npm run lint` fails with
         * one parser error per file in a Stryker sandbox the moment a mutation run is in flight —
         * or forever, if a crashed run left one behind — because those copies sit outside the
         * `tsconfig` project `parserOptions.project` resolves against. `jest.config.js` ignores
         * the same path for the same reason; see the note in `stryker.json`.
         */
        'tmp/**',
        // Generated by orval — do not lint generated output
        'api.generated/**',
        // Generated by `npm run gen:asyncapi`, same as `api.generated` above
        'src/types/asyncapi.generated.ts',
        '.prism/**',
        '.dev/**',
        /**
         * A working directory that belongs to tooling rather than to this codebase — `.claude/`
         * holds git WORKTREES, whole copies of this project sitting outside the `tsconfig`
         * project `parserOptions.project` resolves against. Same failure as `tmp/**` above and
         * the same fix: without it every typed rule throws the moment one exists, and
         * `npm run lint` fails on a copy of code that is already linted where it lives.
         * `.prettierignore` carries the matching list.
         */
        '.claude/**',
        /**
         * Local tooling output that is not this codebase: `.2brain/` holds the generated repo map
         * (`.mjs` files outside the `tsconfig` project) and `.work/` the crew's plan files.
         * Same failure and same fix as `.claude/**` above. An ignore list
         * is used rather than `includeIgnoreFile`, which would also stop linting the
         * gitignored `*.generated.ts` files under `src/` and `scenarios/`.
         */
        '.2brain/**',
        '.work/**'
    ]),

    /**
     * Base eslint + typescript presets.
     *
     * The three type-checked tiers are the point of setting `parserOptions.project` at all:
     * the type information is already being built for the parser, so the rules that consume it
     * (`no-floating-promises`, `no-misused-promises`, `no-unnecessary-condition`, …) cost almost
     * nothing extra and catch the bugs a syntax-only pass cannot see.
     */
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,

    /**
     * Off: new in typescript-eslint 8.74's strict preset, and it flags every Mongoose schema-options
     * literal and every structural stand-in for a class (`Logger`, `ServerResponse`) as "not created
     * by its constructor". Those are the shapes the code and tests use on purpose.
     * https://typescript-eslint.io/rules/no-unsafe-class-instance-assignment
     */
    {
        rules: {
            '@typescript-eslint/no-unsafe-class-instance-assignment': 'off'
        }
    },

    /**
     * Unicorn plugin
     */
    pluginUnicorn.configs.recommended,

    /**
     * Regular expressions: ReDoS-prone and useless patterns, unreadable classes and escapes.
     * https://ota-meshi.github.io/eslint-plugin-regexp/
     */
    pluginRegexp.configs['flat/recommended'],

    /**
     * `unicorn/recommended` rules that are OFF here, in three groups, rather than exempted site
     * by site. Every rule not listed either passes as-is or was fixed where it fired.
     *
     * Contradicts a rule this repo already has:
     *   prefer-await                     — CLAUDE.md prefers `.then` chains for one or two awaits.
     *   single-line-block-comment-style  — docblocks are the house comment shape.
     *   prefer-then-catch                — `.then(ok, fail)` and `.then(ok).catch(fail)` differ: the
     *                                      second also catches `ok` throwing. A rewrite, not a style.
     *
     * Deliberate in this codebase:
     *   prefer-https                     — tests use `http://` on purpose (SSRF guard, localhost).
     *   no-error-property-assignment     — tests build error stubs by setting `name`.
     *   no-exports-in-scripts            — `scripts/` files export for their own unit tests.
     *   prefer-string-repeat             — rewrites `'    '` as `' '.repeat(4)`, which reads worse.
     *   prefer-combined-guards           — folds separate early exits into one long condition,
     *                                      losing the one-line-per-reason shape.
     *
     * Opinion, no bug behind it — hundreds of hits, each a judgement call:
     *   no-top-level-side-effects, no-top-level-assignment-in-function, consistent-boolean-name,
     *   consistent-conditional-object-spread, prefer-ternary, max-nested-calls,
     *   no-unreadable-for-of-expression, require-array-sort-compare (`tsc` already types the
     *   comparator), prefer-iterator-to-array, no-computed-property-existence-check,
     *   prefer-simple-condition-first, no-non-function-verb-prefix, prefer-promise-try,
     *   prefer-promise-with-resolvers, prefer-logical-operator-over-ternary, prefer-minimal-ternary,
     *   prefer-else-if, prefer-includes-over-repeated-comparisons, prefer-number-is-safe-integer,
     *   no-return-array-push, no-this-outside-of-class, no-duplicate-loops,
     *   no-break-in-nested-loop, no-unsafe-promise-all-settled-values,
     *   no-declarations-before-early-exit, prefer-number-coercion,
     *   no-incorrect-template-string-interpolation, no-global-object-property-assignment,
     *   consistent-class-member-order, prefer-queue-microtask, prefer-smaller-scope,
     *   prefer-unicode-code-point-escapes, prefer-iterator-helpers, prefer-set-methods.
     */
    {
        rules: {
            'unicorn/prefer-await': 'off',
            'unicorn/single-line-block-comment-style': 'off',
            'unicorn/prefer-then-catch': 'off',
            'unicorn/prefer-https': 'off',
            'unicorn/no-error-property-assignment': 'off',
            'unicorn/no-exports-in-scripts': 'off',
            'unicorn/prefer-string-repeat': 'off',
            'unicorn/prefer-combined-guards': 'off',
            'unicorn/no-top-level-side-effects': 'off',
            'unicorn/no-top-level-assignment-in-function': 'off',
            'unicorn/consistent-boolean-name': 'off',
            'unicorn/consistent-conditional-object-spread': 'off',
            'unicorn/prefer-ternary': 'off',
            'unicorn/max-nested-calls': 'off',
            'unicorn/no-unreadable-for-of-expression': 'off',
            'unicorn/require-array-sort-compare': 'off',
            'unicorn/prefer-iterator-to-array': 'off',
            'unicorn/no-computed-property-existence-check': 'off',
            'unicorn/prefer-simple-condition-first': 'off',
            'unicorn/no-non-function-verb-prefix': 'off',
            'unicorn/prefer-promise-try': 'off',
            'unicorn/prefer-promise-with-resolvers': 'off',
            'unicorn/prefer-logical-operator-over-ternary': 'off',
            'unicorn/prefer-minimal-ternary': 'off',
            'unicorn/prefer-else-if': 'off',
            'unicorn/prefer-includes-over-repeated-comparisons': 'off',
            'unicorn/prefer-number-is-safe-integer': 'off',
            'unicorn/no-return-array-push': 'off',
            'unicorn/no-this-outside-of-class': 'off',
            'unicorn/no-duplicate-loops': 'off',
            'unicorn/no-break-in-nested-loop': 'off',
            'unicorn/no-unsafe-promise-all-settled-values': 'off',
            'unicorn/no-declarations-before-early-exit': 'off',
            'unicorn/prefer-number-coercion': 'off',
            'unicorn/no-incorrect-template-string-interpolation': 'off',
            'unicorn/no-global-object-property-assignment': 'off',
            'unicorn/consistent-class-member-order': 'off',
            'unicorn/prefer-queue-microtask': 'off',
            'unicorn/prefer-smaller-scope': 'off',
            'unicorn/prefer-unicode-code-point-escapes': 'off',
            'unicorn/prefer-iterator-helpers': 'off',
            'unicorn/prefer-set-methods': 'off'
        }
    },

    /**
     * `unicorn/recommended` rules that arrived with unicorn 77-80 and still fire here, OFF. Every
     * other one of them is ON: it had zero hits. Turning one of these on is its own decision, one
     * reason each below. Counts are from the run that set this list.
     */
    {
        rules: {
            // 12,313 hits: it would strip the leading asterisk from every docblock line, the house shape.
            'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
            // 94 hits: the machine check of "no parameter without a caller"; a clean-up lane of its own.
            'unicorn/no-unnecessary-parameters': 'off',
            // 42 hits: positional arguments that mirror a library's own signature.
            'unicorn/prefer-options-parameter': 'off',
            // 80 reports the `flatMap((x) => cond ? [v] : [])` filter-and-map idiom (38 sites): one pass, and the types narrow.
            'unicorn/no-unnecessary-array-flat-map': 'off',
            // 80 reports `param ?? fallback` as a default parameter; a default fires on `undefined` only, so the rewrite is not null-safe.
            'unicorn/prefer-default-parameters': 'off'
        }
    },

    /**
     * Every `eslint-disable` must say why. The two project-local rules and the `TryStatement`
     * restriction below are deliberately annoying; a bare disable comment converts "deliberately
     * annoying" into "silently ignored", and the description requirement is what keeps each
     * exemption an argument instead of a shrug.
     */
    comments.recommended,

    /**
     * All global rules
     */
    {
        languageOptions: {
            parserOptions: {
                project: path.resolve('./tsconfig.json')
            },
            // A server: `process`, `Buffer` and friends are the environment, `window` is not.
            globals: {
                ...globals.node
            },
            ecmaVersion: 'latest',
            sourceType: 'module'
        },

        plugins: {
            local: { rules: localRules },
            boundaries: pluginBoundaries
        },

        rules: {
            'no-console': 'warn',
            'no-debugger': 'warn',
            'no-restricted-syntax': ['error', ...bannedDoubleCasts],
            /**
             * `as X` narrows a value that exists; an object literal cast to a type claims fields it
             * may not have. Type a variable, or use `satisfies`, so the compiler checks the literal.
             */
            '@typescript-eslint/consistent-type-assertions': [
                'error',
                { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' }
            ],
            /**
             * `void p` is checked like `p`: `void` alone hides a rejection.
             * Handle it at the site, or opt out on the line with a reason.
             */
            '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
            /**
             * A comment naming a `.ts` file that is gone, a file under `.work/`, or an untracked
             * all-capitals `.md` is refused: each leaves a dangling pointer. A plan or audit doc is
             * deleted when its change lands.
             */
            'local/comment-links': 'error',
            /**
             * Three levels of nested blocks, counted THROUGH callbacks (ESLint's own `max-depth`
             * restarts inside every function). The callback half follows.
             * A chain nests one `.then` deeper per step, so 4 is the line: past it, name the step.
             * Tests get a limit of their own, and no callback cap — `describe` > `describe` >
             * `it` > `expect` callbacks are the shape of a spec, not a smell.
             * @see docs/build/code-comments.md#nesting-depth
             */
            'local/max-depth-through-closures': ['error', { max: 3 }],
            'max-nested-callbacks': ['error', 4],
            /**
             * `!` is allowed where a value has ALREADY been proven present by something the
             * compiler cannot follow — the `isAdmin` middleware guaranteeing `request.authContext`,
             * a `.some(x => !x)` guard proving the `.map` below it finds no `undefined`. The
             * alternative is a cast, which `no-restricted-syntax` above bans for being the same
             * claim in a form that also silences type errors. The claim itself is the same either
             * way; `!` is the spelling that stays narrow.
             */
            '@typescript-eslint/no-non-null-assertion': 'off',
            '@typescript-eslint/use-unknown-in-catch-callback-variable': 'off',
            'no-nested-ternary': 'off',
            'unicorn/no-nested-ternary': 'off',
            'unicorn/prefer-top-level-await': 'off',

            /**
             * Four unicorn rules turned off rather than exempted seventeen times.
             *
             * Each was being disabled inline wherever it fired, which is the signal that the rule
             * disagrees with the stack rather than with the code:
             *
             *   no-null            — Mongo and Express both use `null` with meaning. `deletedAt:
             *                        null` is not `undefined`, and `res.json(null)` is a body.
             *   no-useless-undefined — an explicit `return undefined` is this codebase's stated
             *                        convention for "looked, found nothing" (see the union-return
             *                        note in `infrastructure/http/response.ts`).
             *   no-process-exit    — this is a server with a shutdown path; `server-lifecycle.ts`
             *                        exits deliberately, four times, after draining.
             *   prefer-module      — it flags every `__dirname`, and `__dirname` is how this
             *                        stack actually runs: tsx and jest both execute the TS as
             *                        CommonJS, so `import.meta.dirname` would be `undefined` at
             *                        runtime. Fifty findings, every one a rename into a crash.
             *
             * A rule that needs this many exemptions is not catching bugs, it is collecting
             * signatures.
             */
            'unicorn/no-null': 'off',
            'unicorn/no-useless-undefined': 'off',
            'unicorn/no-process-exit': 'off',
            'unicorn/prefer-module': 'off',

            '@typescript-eslint/restrict-plus-operands': [
                'error',
                {
                    allowNumberAndString: true
                }
            ],

            /**
             * strictTypeChecked's default rejects numbers in template literals, which turns every
             * log line and metric label into a `String()` ceremony. Numbers stringify one way;
             * the risk the rule guards against is objects and `undefined`, which stay banned.
             */
            '@typescript-eslint/restrict-template-expressions': [
                'error',
                {
                    allowNumber: true
                }
            ],

            /**
             * `value || fallback` on a STRING is this codebase's idiom for "empty means unset" —
             * the `host` npm script deliberately sets `NODE_DB_URI=` to blank, and a blank
             * feedback name falls back to translated copy. For everything non-string, `??` stays
             * the required spelling.
             */
            '@typescript-eslint/prefer-nullish-coalescing': [
                'error',
                {
                    ignorePrimitives: { string: true }
                }
            ],

            /**
             * `(request, response) => response.json(body)` is the shape of half the controllers
             * in an Express app; the "confusing" void return is Express's own idiom, and the
             * fixer's `{ response.json(body); }` says nothing the shorthand does not.
             */
            '@typescript-eslint/no-confusing-void-expression': [
                'error',
                {
                    ignoreArrowShorthand: true
                }
            ],

            /**
             * An underscore prefix is the deliberate spelling of "unused on purpose" — a handler
             * signature that must take `(error, request, response, next)` to be an error handler,
             * a destructuring that drops a key. Everything unprefixed stays an error.
             */
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_'
                }
            ],

            /**
             * `const { name } = user` over `const name = user.name` — one read of the object per
             * binding site instead of a scatter of member accesses. Only for declarations that
             * read a property into a same-named variable; assignments and arrays are exempt
             * because `[first] = parts` hides which index is being read.
             */
            'prefer-destructuring': 'off',
            '@typescript-eslint/prefer-destructuring': [
                'error',
                {
                    VariableDeclarator: { array: false, object: true },
                    AssignmentExpression: { array: false, object: false }
                }
            ],

            '@typescript-eslint/naming-convention': [
                'error',
                /**
                 * `allowSingleOrDouble`, not `allow`. A single leading underscore was permitted
                 * and a double one was not, which is the entire reason this rule was being
                 * disabled inline nineteen times: `__esModule` (the flag every `jest.mock`
                 * factory must set) and `__v` (Mongo's version key) are both fixed spellings
                 * owned by other ecosystems, not names this codebase gets to choose.
                 */
                {
                    selector: 'default',
                    format: ['camelCase', 'PascalCase'],
                    leadingUnderscore: 'allowSingleOrDouble',
                    trailingUnderscore: 'allow'
                },
                // Allow any format for identifiers that require quotes (e.g. dotted AsyncAPI channel names)
                {
                    selector: ['objectLiteralProperty', 'typeProperty'],
                    modifiers: ['requiresQuotes'],
                    format: null
                },
                {
                    selector: 'variable',
                    format: ['camelCase', 'UPPER_CASE'],
                    leadingUnderscore: 'allowSingleOrDouble',
                    trailingUnderscore: 'allow'
                },
                {
                    selector: ['class', 'typeLike', 'enum'],
                    format: ['PascalCase']
                },
                {
                    selector: ['function'],
                    format: ['camelCase'],
                    leadingUnderscore: 'allow'
                },
                {
                    selector: 'interface',
                    format: ['PascalCase'],
                    custom: {
                        regex: '^I[A-Z]',
                        match: false
                    }
                },
                {
                    selector: 'typeAlias',
                    format: ['PascalCase'],
                    custom: {
                        regex: '^[TI][A-Z]',
                        match: false
                    }
                },
                {
                    selector: 'enum',
                    format: ['PascalCase'],
                    custom: {
                        regex: '^E[A-Z]',
                        match: false
                    }
                },
                {
                    selector: 'typeParameter',
                    format: ['PascalCase'],
                    custom: {
                        regex: '^T[A-Z]?',
                        match: true
                    }
                },
                /**
                 * `snake_case` is in the list because wire formats decide these names, not this
                 * codebase: analytics properties (`order_id`) and header-shaped keys are both read by
                 * something outside the repo.
                 */
                {
                    selector: ['memberLike', 'enumMember'],
                    format: ['camelCase', 'PascalCase', 'UPPER_CASE', 'snake_case'],
                    leadingUnderscore: 'allowSingleOrDouble',
                    trailingUnderscore: 'allow'
                }
            ],

            // https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/consistent-destructuring.md
            'unicorn/consistent-destructuring': 'error',

            /**
             * https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/filename-case.md
             * Every file is kebab-case
             */
            'unicorn/filename-case': [
                'error',
                {
                    case: 'kebabCase'
                }
            ],

            // https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/catch-error-name.md
            'unicorn/catch-error-name': [
                'error',
                {
                    name: 'error'
                }
            ],

            // https://github.com/sindresorhus/eslint-plugin-unicorn/blob/main/docs/rules/name-replacements.md
            'unicorn/name-replacements': [
                'error',
                {
                    replacements: {
                        i: false,
                        e: false,
                        len: false,
                        prop: false,
                        props: false,
                        prev: false,
                        opts: {
                            options: true
                        },
                        ref: {
                            reference: false
                        },
                        /**
                         * 76 added `repository -> repo` and `configuration -> config`. This
                         * codebase spells both out on purpose: `repository` is a DDD term with a
                         * rules section of its own in CLAUDE.md, and `config` is ambiguous here.
                         */
                        repository: false,
                        configuration: false,
                        /**
                         * 80 added the reverse, `repo -> repository`, and it covers file names
                         * (`repo-references.ts`). `repo` is this codebase's own short form in tests
                         * and tooling, which is as readable as `prop` and `opts` above.
                         */
                        repo: false
                    }
                }
            ],

            // A bare `eslint-disable` is an unexplained hole in every rule above.
            '@eslint-community/eslint-comments/require-description': 'error'
        }
    },

    /**
     * The two bans above, for every TypeScript file. The blocks below replace this list for their
     * own files, so each of them repeats what still applies there.
     */
    {
        files: ['**/*.{ts,mts,cts}'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...bannedDoubleCasts,
                bannedNeverCast,
                bannedModuleExports
            ]
        }
    },

    /**
     * The project-local rule — defined in `scripts/eslint/`, unit-tested in
     * `tests/unit/scripts/eslint/` — plus the try/catch restriction.
     *
     * Scoped to `src/`, deliberately: a test asserting what the reject envelope does with a
     * string is not shipping user-facing copy, and `tests/unit/infrastructure/http/response.test.ts` passes
     * a dozen literals for exactly that reason. Likewise a test may try/catch freely to assert on
     * what was thrown, and a CLI script's try around an optional read is its error handling.
     *
     * The `TryStatement` restriction is a speed bump, not a wall: production code prefers typed
     * verdicts and promise rejection into the pipeline's handlers, and each surviving try/catch
     * carries an `eslint-disable` whose description (enforced above) says what it is protecting.
     */
    {
        files: ['src/**/*.ts'],
        rules: {
            'local/no-hardcoded-user-text': 'error',
            'no-restricted-syntax': [
                'error',
                ...bannedDoubleCasts,
                bannedNeverCast,
                bannedModuleExports,
                bannedTryCatch
            ]
        }
    },

    /**
     * A module's audit vocabulary: every action value is dotted lower snake_case, 2 to 4 segments
     * (`order.refunded`). Staff search the audit log by that name, so a stray spelling hides an entry.
     *
     * The same shape is checked on `rules.yaml` actions (`rules.schema.ts`) and on the core
     * `security.*` ones (`shared-rules/audit-actions.ts`). This block REPEATS the `src/` bans
     * because `no-restricted-syntax` replaces, never merges, between blocks.
     */
    {
        files: ['src/modules/*/audit.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...bannedDoubleCasts,
                bannedNeverCast,
                bannedModuleExports,
                bannedTryCatch,
                {
                    selector: String.raw`Property > Literal.value:not([value=/^[a-z][\d_a-z]*(\.[a-z][\d_a-z]*){1,3}$/])`,
                    message:
                        'An audit action is dotted lower snake_case, 2 to 4 segments (`order.refunded`): staff search the audit log by this name.'
                }
            ]
        }
    },

    /**
     * The environment is read in ONE layer: each owner's `config.ts` (a `defineConfig` slice) and the
     * store beneath them. Everything else asks a slice for a typed value.
     *
     * `no-restricted-properties` is core ESLint and covers the destructured spelling too
     * (`const { env } = process`). `no-process-env` is deprecated, and its replacement lives in
     * `eslint-plugin-n`, which this repo does not install.
     *
     * A test may not WRITE `process.env` either — see `bannedEnvironmentWrites` above, and
     * docs/operate/configuration.md.
     */
    {
        files: ['src/**/*.ts'],
        ignores: [
            'src/**/config.ts',
            'src/infrastructure/config/store.ts',
            'src/modules/*/tests/**/*.ts'
        ],
        rules: {
            'no-restricted-properties': [
                'error',
                {
                    object: 'process',
                    property: 'env',
                    message:
                        'Read the environment through your owner’s config.ts (defineConfig), never process.env — see docs/operate/configuration.md.'
                }
            ]
        }
    },

    /**
     * Every top-level declaration carries a docblock, and what the docblock says is checked.
     *
     * Presence:   a function, class, variable, type, interface, enum or class member at the top of
     *             a file has a docblock. `enableFixer` is off on purpose: `lint:fix` must never
     *             insert an empty stub that passes this rule and says nothing.
     * Accuracy:   `@param` names match the signature, tag names are real ones, a thrown error is
     *             declared, and a description is never just the name it describes.
     * Scope:      every linted file, tests and scripts included: a top-level declaration has no
     *             exemption in the comment rules.
     * Severity:   `error`. `lint` runs with `--max-warnings 0`, so a warning already failed.
     *
     * @see docs/build/code-comments.md#the-form-at-a-glance
     * https://github.com/gajus/eslint-plugin-jsdoc
     */
    {
        files: ['**/*.{ts,mts,cts,js,mjs,cjs}'],

        plugins: {
            jsdoc: pluginJsdoc
        },

        // TypeScript mode: types live in the signature, so the tags are not asked to repeat them.
        settings: {
            jsdoc: {
                mode: 'typescript',
                // A tag with a message and no `replacement` is refused by `check-tag-names`.
                tagNamePreference: {
                    deprecated: {
                        message:
                            'Our own code is not deprecated: change the callers and replace it directly.'
                    }
                }
            }
        },

        rules: {
            'jsdoc/require-jsdoc': [
                'error',
                {
                    publicOnly: false,
                    enableFixer: false,
                    require: {
                        FunctionDeclaration: false,
                        ArrowFunctionExpression: false,
                        FunctionExpression: false,
                        ClassDeclaration: false
                    },
                    // Top-level selectors, not `require`: that would also flag every nested arrow.
                    contexts: [
                        'Program > FunctionDeclaration',
                        'Program > ClassDeclaration',
                        // `const x = require(…)` is an import, not a declaration of ours: only a
                        // declaration whose FIRST initialiser is the call itself, or the call cast with `as`, is exempt.
                        'Program > VariableDeclaration:not([declarations.0.init.callee.name="require"]):not([declarations.0.init.expression.callee.name="require"])',
                        'Program > TSInterfaceDeclaration',
                        'Program > TSTypeAliasDeclaration',
                        'Program > TSEnumDeclaration',
                        // No enum exists today; this keeps a first one from arriving undocumented.
                        'TSEnumMember',
                        // The docblock sits above `export`, so the plugin reads it from this node.
                        'Program > ExportNamedDeclaration[declaration]',
                        'Program > ExportDefaultDeclaration',
                        'Program > ClassDeclaration > ClassBody > MethodDefinition',
                        'Program > ClassDeclaration > ClassBody > PropertyDefinition',
                        'Program > ClassDeclaration > ClassBody > TSAbstractMethodDefinition',
                        'Program > ClassDeclaration > ClassBody > TSAbstractPropertyDefinition',
                        'Program > ExportNamedDeclaration > ClassDeclaration > ClassBody > MethodDefinition',
                        'Program > ExportNamedDeclaration > ClassDeclaration > ClassBody > PropertyDefinition',
                        'Program > ExportNamedDeclaration > ClassDeclaration > ClassBody > TSAbstractMethodDefinition',
                        'Program > ExportNamedDeclaration > ClassDeclaration > ClassBody > TSAbstractPropertyDefinition',
                        // `export default class`: its members sit one node deeper than a named one.
                        'Program > ExportDefaultDeclaration > ClassDeclaration > ClassBody > MethodDefinition',
                        'Program > ExportDefaultDeclaration > ClassDeclaration > ClassBody > PropertyDefinition',
                        'Program > ExportDefaultDeclaration > ClassDeclaration > ClassBody > TSAbstractMethodDefinition',
                        'Program > ExportDefaultDeclaration > ClassDeclaration > ClassBody > TSAbstractPropertyDefinition'
                    ]
                }
            ],
            'jsdoc/informative-docs': 'error',
            /**
             * docs/build/code-comments.md asks for the tags "as needed", and no rule can read that word. So the
             * checks here are about truth, not presence:
             *
             * Not set:                    `require-param`, `require-returns` — they would demand
             *                             a row per parameter across the codebase, mostly
             *                             restating a typed signature.
             * disableMissingParamChecks:  document the one parameter that needs a word, skip the
             *                             three that do not — but never name one that is not there.
             * checkDestructured: false:   an options bag is documented on its interface, not one
             *                             `@param` row per property at every call site.
             */
            'jsdoc/check-param-names': [
                'error',
                { checkDestructured: false, disableMissingParamChecks: true }
            ],
            'jsdoc/check-tag-names': 'error',
            'jsdoc/require-param-description': 'error',
            'jsdoc/require-returns-description': 'error',
            'jsdoc/require-throws': 'error'
        }
    },

    /**
     * Controllers, and the one rule that is only theirs.
     *
     * A fire-and-forget promise chain is legitimate in an adapter — `enqueueEmail` deliberately
     * does not block a response on SMTP — and is not legitimate in a request handler, which owes
     * the caller an answer and owes the system its cleanup. So the rule is scoped here rather
     * than run repo-wide, which is exactly the distinction the old source-scanning test drew by
     * only ever looking inside `controllers/` directories.
     *
     * `infrastructure/http/middlewares/**` and `infrastructure/surfaces/**` owe the same answer:
     * a middleware sits in front of every controller behind it, and a surface factory generates
     * one outright — the same obligation, one level removed.
     */
    {
        files: [
            'src/modules/*/controllers/**/*.ts',
            'src/infrastructure/http/middlewares/**/*.ts',
            'src/infrastructure/surfaces/**/*.ts'
        ],
        rules: {
            'local/controller-chain-must-catch': 'error'
        }
    },

    /**
     * ── THE REPOSITORY IS THE ONLY DOOR ───────────────────────────────────────────────────────
     *
     * A collection is reached through `repository.ts` and nowhere else. That file owns the query
     * shapes, the lean/hydrated decision and the mapping from a document to plain data, and it
     * owns them so that a schema change has ONE place to land. Every other holder of a module's model
     * is a second door: the rename in `model.ts` becomes a hunt through callers, and an
     * `updateOne` runs from a service with none of the repository's guards around it.
     *
     * This block is the general rule and applies to a module's whole tree, minus the two files
     * that are the exception by definition — `model.ts` declares the schema, `repository.ts` is
     * the door — and minus `tests/**`, where reaching the model directly is how a schema contract
     * gets asserted at all.
     *
     * Only `Model` bindings, deliberately. A service holding its module's repository is the intended
     * design, not a violation; the wall this block defends is the one between a module and the
     * raw mongoose handle. Controllers get the stricter reading in the block below.
     */
    {
        files: ['src/modules/**/*.ts'],
        ignores: [
            'src/modules/*/model.ts',
            'src/modules/*/repository.ts',
            'src/modules/**/tests/**'
        ],
        rules: {
            'local/no-persistence-imports': ['error', { bindings: ['Model'], paths: false }]
        }
    },

    /**
     * No production file imports a test builder, wherever in `src/` it lives.
     *
     * The module-wide blocks below repeat the same pattern for their own globs (they replace this
     * block's options for those files, so each spreads it in). This one reaches what they do not:
     * `src/infrastructure/`, `src/kernel/` and `src/app/`. A module's own `factories.ts` is the
     * builder itself, and tests are where builders belong.
     */
    {
        files: ['src/**/*.ts'],
        ignores: ['src/**/tests/**', 'src/**/factories.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [factoriesImportPattern] }]
        }
    },

    /**
     * Controllers, where the same rule is absolute.
     *
     * A controller reads the request, calls one service, and turns a verdict into a status code.
     * It has no business holding a repository either: the moment it does, the transaction
     * boundary and the domain rules that the service was carrying are bypassed by the HTTP layer
     * itself, and the same operation now behaves differently depending on whether it was reached
     * through the controller or through the service a job calls. So here BOTH suffixes are
     * refused, and so is any import whose path is the persistence file — including `import type
     * { OrderDocument } from '../model'`, which puts the storage layout into a signature that is
     * supposed to be about HTTP.
     *
     * Stated AFTER the general block on purpose. A rule's options do not merge across configs any
     * more than `no-restricted-syntax`'s list does — for a file matching both blocks the LAST
     * match wins outright — so this one has to come second or controllers would silently inherit
     * the lax `{ bindings: ['Model'], paths: false }` above and stop reporting `userRepository`.
     */
    {
        files: ['src/modules/*/controllers/**/*.ts'],
        rules: {
            'local/no-persistence-imports': [
                'error',
                { bindings: ['Repository', 'Model'], paths: true }
            ]
        }
    },

    /**
     * `@infrastructure/http/controller` is for controllers, and the name is the whole argument.
     *
     * That file's own docblock opens "The four steps every CONTROLLER repeats". Four services
     * nevertheless imported `validationErrors` from it — a pure `ZodError → ResponseErrorItem[]`
     * mapping with nothing HTTP about it, which they need because they validate with translated
     * messages before answering. Neither side was wrong: the helper was simply filed under a
     * layer rather than beside the shape it builds, and the import line read as a service reaching
     * into the controller layer every time somebody opened it.
     *
     * The helper moved to `./response`, next to the `ResponseErrorItem` it returns, and this wall
     * is what stops the next one landing back here. Everything left in `controller.ts` takes an
     * express `Response`, so a non-controller importing it is now a real finding rather than an
     * ambiguous one.
     *
     * Scoped by `ignores` rather than by listing every non-controller folder: a new file anywhere
     * under `src/modules` is covered the day it is written, which is the property a glob-listed
     * wall never has.
     *
     * `factoriesImportPattern` rides along in the same `patterns` array for the same reason it
     * rides along everywhere else this rule is configured: the nearest matching block REPLACES
     * `no-restricted-imports`'s options rather than merging them, and this block's `files` glob
     * is the one that would otherwise silently win for every non-controller, non-test module file.
     */
    {
        files: ['src/modules/**/*.ts'],
        ignores: ['src/modules/*/controllers/**/*.ts', 'src/modules/**/tests/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: '@infrastructure/http/controller',
                            message:
                                'Everything here takes an express Response, so only a controller can use it. A service that needs to turn a ZodError into the contract’s error list wants `validationErrors` from `@infrastructure/http/response`, which is where that shape is defined.'
                        }
                    ],
                    patterns: [factoriesImportPattern]
                }
            ]
        }
    },

    /**
     * A module's own `factories.ts` is itself a builder, so the one thing it may import is the
     * generic helpers it is built from. Another builder — its own or a sibling's — is still
     * refused: a factory that reaches into another module's factory couples two modules' seeds.
     */
    {
        files: ['src/modules/*/factories.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            regex: String.raw`^(\.{1,2}/factories|@modules/[^/]+/factories)$`,
                            message:
                                'A factory may use the generic helpers in `@infrastructure/persistence/factories`, not another module’s builder.'
                        }
                    ]
                }
            ]
        }
    },

    /**
     * The other two corners `factoriesImportPattern` above does not reach: a module's own
     * controllers (excluded there so the `@infrastructure/http/controller` exemption above could
     * be stated once, by `ignores`, rather than by listing every non-controller folder) and
     * `scripts/ops/`'s deployment scripts, which have no more business seeding through a test
     * builder than a controller does.
     */
    {
        files: ['src/modules/*/controllers/**/*.ts', 'scripts/ops/**/*.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [factoriesImportPattern] }]
        }
    },

    /**
     * The four side-effect calls belong to the service layer (docs/understand/layers.md).
     *
     * A queued mail, an audit record, an analytics event and a domain event each report a fact
     * about the DOMAIN. Published from a service, a second caller (a job, a sibling module)
     * inherits it; published from a controller, a job path silently skips it. Repositories and
     * models are persistence and know no such fact either.
     *
     * Stated AFTER the controllers block above, and `factoriesImportPattern` rides along, because
     * the last matching `no-restricted-imports` block replaces the others' options.
     */
    {
        files: [
            'src/modules/*/controllers/**/*.ts',
            'src/modules/*/repository.ts',
            'src/modules/*/model.ts'
        ],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: '@infrastructure/adapters/mailer',
                            importNames: ['enqueueEmail'],
                            message: sideEffectMessage('queue a mail')
                        },
                        {
                            name: '@infrastructure/observability/audit',
                            importNames: ['recordAudit'],
                            message: sideEffectMessage('record an audit entry')
                        },
                        {
                            name: '@infrastructure/observability/analytics',
                            importNames: ['emitAnalyticsEvent'],
                            message: sideEffectMessage('emit an analytics event')
                        },
                        {
                            name: '@kernel/events',
                            importNames: ['emitDomainEvent'],
                            message: sideEffectMessage('emit a domain event')
                        }
                    ],
                    patterns: [factoriesImportPattern]
                }
            ]
        }
    },

    /**
     * THE TIER WALLS — which tier may depend on which, stated once as a graph instead of six
     * times as file globs. Arrows point one way: `infrastructure` reaches nothing above it,
     * `kernel` knows modules exist but never which, a `module` may not reach the tier that
     * assembles the app, and `domain` reaches nothing at all.
     *
     * Why a plugin and not `no-restricted-imports`, and why the door is a file:
     * docs/understand/strategic-ddd.md#how-the-tier-walls-are-enforced
     */
    {
        settings: {
            /**
             * `src/` and `scenarios/`. The tiers live here, and this is the tree `no-unknown-files`
             * is meant to hold exhaustively — `tests/`, `scripts/` and `shared/` have no tier and
             * would each need a descriptor for the sake of being ignored.
             */
            'boundaries/include': ['src/**/*.ts', 'scenarios/**/*.ts'],

            /**
             * Every wall below is stated in terms of the FILE an import resolves to, so an
             * unresolved specifier is a silent pass: `@modules/products` reads as an npm package,
             * belongs to no element, and matches no policy. The TypeScript resolver reads the
             * `paths` map out of `tsconfig.json`, which is where `@modules`, `@kernel`,
             * `@infrastructure` and `@app` are actually defined.
             */
            'import/resolver': {
                typescript: { alwaysTryTypes: true, project: './tsconfig.json' }
            },

            /**
             * Anchored at the repo root (`partialMatch: false`) rather than matched right-to-left.
             * The default tries progressively longer suffixes, so a bare `modules/*` would also
             * claim `src/infrastructure/modules/anything` — the anchored form says where each tier
             * lives, which is the fact being stated.
             *
             * ORDER IS SIGNIFICANT: the first descriptor that matches wins, so `domain` must be
             * declared before the `module` that contains it.
             */
            'boundaries/elements': [
                {
                    type: 'domain',
                    pattern: 'src/modules/*/domain',
                    capture: ['module'],
                    partialMatch: false
                },
                {
                    type: 'module',
                    pattern: 'src/modules/*',
                    capture: ['module'],
                    partialMatch: false
                },
                { type: 'kernel', pattern: 'src/kernel', partialMatch: false },
                /**
                 * Our own pure code that every tier — `domain/` included — may import: generic
                 * (Money). It reaches npm and
                 * `@types` and nothing else, so sharing it loosens no wall.
                 * See `docs/understand/layers.md`.
                 */
                {
                    type: 'domain-primitives',
                    pattern: 'src/domain-primitives',
                    partialMatch: false
                },
                { type: 'infrastructure', pattern: 'src/infrastructure', partialMatch: false },
                { type: 'app', pattern: 'src/app', partialMatch: false },
                { type: 'types', pattern: 'src/types', partialMatch: false },
                /**
                 * Outside `src/` entirely, on purpose. A scenario file imports a module's
                 * repository, model and factories directly, which is wider access than the
                 * one-door rule below grants a sibling module; the trade is that nothing under
                 * `src/` may import `scenarios` back (see the policies below), so a production
                 * image can omit this folder outright.
                 */
                { type: 'scenarios', pattern: 'scenarios', partialMatch: false }
            ],

            /**
             * The file layer, for the files that are a tier each on their own — an element
             * descriptor matches folders, and these have no folder.
             *
             * Named one by one rather than as `src/*.ts`, deliberately: the whole point of
             * `no-unknown-files` is that something new has to be classified before it can be
             * imported, and a wildcard here would wave through the next file to land beside them.
             */
            'boundaries/files': [
                { pattern: 'src/app.ts', category: 'composition-root' },
                { pattern: 'src/main.ts', category: 'process-entry' },
                { pattern: 'src/worker.ts', category: 'process-entry' },
                { pattern: 'src/serve.ts', category: 'server-entry' },
                { pattern: 'src/modules.ts', category: 'registry' },
                { pattern: 'src/modules.generated.ts', category: 'registry' },
                { pattern: 'src/globals.d.ts', category: 'ambient' },
                { pattern: 'src/modules/*/tests/**/*.ts', category: 'spec' }
            ]
        },
        rules: {
            /**
             * The uncovered check. A file under `src/` that matches no element and no category is
             * an error here, one commit before it can quietly import anything it likes.
             */
            'boundaries/no-unknown-files': 'error',

            'boundaries/dependencies': [
                'error',
                {
                    default: 'disallow',
                    message:
                        '{{from.element.type}} may not depend on {{to.element.type}} — see docs/understand/layers.md.',
                    /**
                     * The plugin skips same-element imports by default (`isInternalDependency`) —
                     * without this, the own-barrel disallow below and the spec-vs-own-index split
                     * never run, since both are same-module (same captured element) edges.
                     * https://github.com/javierbrea/eslint-plugin-boundaries#dependencies-rule
                     */
                    checkInternals: true,
                    policies: [
                        /**
                         * ── What is permitted ─────────────────────────────────────────────────
                         *
                         * The default is `disallow`, so this half is not decoration: an edge no
                         * policy names is refused. That is the property `--fail-on-uncovered` gives
                         * the PHP twin's deptrac one level up — `no-unknown-files` refuses a FILE
                         * no descriptor claims, and denying by default refuses an EDGE no policy
                         * claims. With `allow` as the default, adding a tier to the element list
                         * and forgetting to write its rules leaves it able to import anything, and
                         * nothing says so.
                         *
                         * Read top to bottom: the last matching policy wins, so these open the
                         * legitimate arrows and the walls below close the illegitimate ones.
                         */
                        {
                            /**
                             * npm. The graph being described is this repository's, and a package
                             * belongs to no tier of it.
                             */
                            allow: { to: { module: { origin: 'external' } } }
                        },
                        {
                            /**
                             * Downward, which is what the tiers are for: everything may reach the
                             * substrate below it, and `types` is erased at compile time.
                             */
                            allow: { to: { element: { type: ['infrastructure', 'types'] } } }
                        },
                        {
                            /**
                             * `domain-primitives` is the Shared Kernel: generic, npm only, so every tier
                             * may take from it — `domain` included, which is the reason it exists.
                             */
                            from: {
                                element: {
                                    type: [
                                        'module',
                                        'domain',
                                        'app',
                                        'kernel',
                                        'infrastructure',
                                        'scenarios'
                                    ]
                                }
                            },
                            allow: { to: { element: { type: 'domain-primitives' } } }
                        },
                        {
                            from: { element: { type: 'domain-primitives' } },
                            allow: { to: { element: { type: 'domain-primitives' } } }
                        },
                        {
                            // `kernel` is the module system, reachable by what sits above it.
                            from: { element: { type: ['module', 'domain', 'app'] } },
                            allow: { to: { element: { type: 'kernel' } } }
                        },
                        {
                            /**
                             * `app` assembles the application and is the one tier allowed to know
                             * which domains exist.
                             */
                            from: { element: { type: 'app' } },
                            allow: { to: { element: { type: ['app', 'module'] } } }
                        },
                        {
                            /**
                             * A tier reaches its own files freely — that is what makes it a tier
                             * rather than a pile of files that happen to share a folder.
                             */
                            from: { element: { type: 'infrastructure' } },
                            allow: { to: { element: { type: 'infrastructure' } } }
                        },
                        {
                            from: { element: { type: 'kernel' } },
                            allow: { to: { element: { type: 'kernel' } } }
                        },
                        {
                            /**
                             * The four files that are a tier each — `app.ts` composes,
                             * `main.ts` and `worker.ts` are the process entries, `serve.ts` starts what `app.ts` composed
                             * and wires it to the process signals, `modules.ts` IS the
                             * registry and is the one caller allowed to import
                             * `@modules/<name>/module`. They have no element (an element
                             * descriptor matches folders), so they are named by the file
                             * categories declared above.
                             */
                            from: {
                                file: {
                                    categories: [
                                        'composition-root',
                                        'process-entry',
                                        'server-entry',
                                        'registry'
                                    ]
                                }
                            },
                            allow: { to: { element: { type: '*' } } }
                        },
                        {
                            /**
                             * …including each other: `main.ts` imports `serve.ts`, `serve.ts`
                             * imports `app.ts`, and none of them belongs to an element, so each
                             * edge is named by category on both ends.
                             */
                            from: {
                                file: {
                                    categories: [
                                        'composition-root',
                                        'process-entry',
                                        'server-entry',
                                        'registry'
                                    ]
                                }
                            },
                            allow: {
                                to: {
                                    file: {
                                        categories: [
                                            'composition-root',
                                            'process-entry',
                                            'server-entry',
                                            'registry'
                                        ]
                                    }
                                }
                            }
                        },

                        {
                            /**
                             * The registry is readable by the tier that composes the application
                             * and by any spec that needs the real module list — `app/routes.ts`
                             * mounts what it enumerates, and a co-located spec asserting
                             * cross-module cleanup has to run the registry rather than a stand-in.
                             *
                             * Not by `infrastructure` or `kernel`: those sit below the domains, and
                             * reading the list of them is knowing which ones exist.
                             */
                            from: [
                                { element: { type: 'app' } },
                                { file: { categories: ['spec'] } }
                            ],
                            allow: { to: { file: { categories: ['registry'] } } }
                        },

                        /**
                         * ── What is refused ───────────────────────────────────────────────────
                         */
                        {
                            from: { element: { type: 'domain-primitives' } },
                            disallow: {
                                to: {
                                    element: {
                                        type: [
                                            'infrastructure',
                                            'kernel',
                                            'module',
                                            'domain',
                                            'app',
                                            'types'
                                        ]
                                    }
                                }
                            },
                            message:
                                'Shared Kernel: generic, npm only. domain-primitives is below every tier so that domain/ can use it; one import of a tier, of @types or of a module would hand that reach back to whoever imports it.'
                        },
                        {
                            from: { element: { type: 'infrastructure' } },
                            disallow: {
                                to: { element: { type: ['kernel', 'module', 'domain', 'app'] } }
                            },
                            message:
                                'infrastructure is the bottom of the dependency graph. It may not reach up into application code — that inversion is what turned the old src/utils/ into a dumping ground.'
                        },
                        {
                            from: { element: { type: 'kernel' } },
                            disallow: { to: { element: { type: ['module', 'domain', 'app'] } } },
                            message:
                                'kernel IS the module system: it knows that modules exist but never which ones. One import of a named module would make the mechanism depend on a thing it carries, and "delete a domain, delete a folder" would stop being true.'
                        },
                        {
                            from: { element: { type: ['module', 'domain'] } },
                            disallow: { to: { element: { type: 'app' } } },
                            message:
                                'A module may not reach the app tier. `app` assembles the application and is allowed to know every domain; reaching back would point the arrow both ways. A guard every module needs belongs in @kernel behind a port — see kernel/authentication.ts.'
                        },

                        /**
                         * The one door. A sibling is reachable through `index.ts` — its runtime
                         * API — and nothing else; every other file of it is internal.
                         */
                        {
                            from: { element: { type: ['module', 'domain'] } },
                            disallow: { to: { element: { type: ['module', 'domain'] } } },
                            message:
                                'Import through @modules/<name>. A model TYPE is already there via `export type *` — if what you need is a repository, the model’s runtime value, or wiring instead, ask the module’s service for it; none of those are ever published. Reaching internals directly is what makes a module stop being deletable.'
                        },
                        {
                            from: { element: { type: ['module', 'domain'] } },
                            allow: {
                                to: { element: { type: 'module', fileInternalPath: 'index.ts' } }
                            }
                        },

                        /**
                         * Friend files. A module's `friends/<sibling>.ts` is the one file that
                         * sibling may import besides the barrel; the owner publishes it for ONE
                         * named friend, and the template lets only that module in. A friend uses
                         * only its friend object: the sibling may not also import the public one.
                         */
                        {
                            from: { element: { type: 'module' } },
                            allow: {
                                to: {
                                    element: {
                                        type: 'module',
                                        fileInternalPath:
                                            'friends/{{ from.element.captured.module }}.ts'
                                    }
                                }
                            }
                        },
                        {
                            from: {
                                element: {
                                    type: 'module',
                                    captured: { module: 'account' },
                                    fileInternalPath: '!tests/**'
                                }
                            },
                            dependency: { specifiers: ['userService'] },
                            disallow: {
                                to: {
                                    element: {
                                        type: 'module',
                                        captured: { module: 'users' },
                                        fileInternalPath: 'index.ts'
                                    }
                                }
                            },
                            message:
                                'account uses `accountUserService` from @modules/users/friends/account, never the public `userService`. Not caught (deliberate evasion, unused today): `import * as users`, `export *`, dynamic `import()`.'
                        },

                        /**
                         * `scenarios/` reaches down into every tier: a scenario file imports its
                         * module's repository, model and factories directly, which is wider than
                         * the one door above grants a sibling module — see the element descriptor
                         * above for why that trade is fine here specifically. It also reaches its
                         * own files freely, the same way `infrastructure` and `kernel` do below —
                         * `scenarios/furnished.scenario.ts` reads `scenarios/module-fixtures.ts` directly.
                         */
                        {
                            from: { element: { type: 'scenarios' } },
                            allow: {
                                to: {
                                    element: {
                                        type: [
                                            'scenarios',
                                            'module',
                                            'domain',
                                            'kernel',
                                            'domain-primitives',
                                            'infrastructure',
                                            'types'
                                        ]
                                    }
                                }
                            }
                        },

                        /**
                         * `scenarios/apply.ts` (the CLI), `scenarios/run-server.ts` (the
                         * demo-profile server) and `scenarios/run-live.ts` (the live e2e server)
                         * are the files under `scenarios/` that are not data: they boot the real app
                         * (`scenarios/run-server.ts`, `scenarios/run-live.ts`) and read the module registry
                         * (`scenarios/apply.ts`) the way only the
                         * composition root and the registry's own file-layer categories otherwise
                         * may. Scoped to exactly these paths so the data files above stay unable
                         * to reach either.
                         */
                        {
                            from: {
                                element: {
                                    type: 'scenarios',
                                    fileInternalPath: ['apply.ts', 'run-server.ts', 'run-live.ts']
                                }
                            },
                            allow: {
                                to: [
                                    { element: { type: 'app' } },
                                    { file: { categories: ['composition-root', 'registry'] } }
                                ]
                            }
                        },

                        /**
                         * A module reaches its own files freely — a service imports its repository,
                         * a controller imports its service — so "the same module" is compared by
                         * the captured name rather than listed per domain.
                         */
                        {
                            from: { element: { type: ['module', 'domain'] } },
                            allow: {
                                to: {
                                    element: {
                                        captured: { module: '{{ from.element.captured.module }}' }
                                    }
                                }
                            }
                        },

                        /**
                         * A module never imports its own barrel. `index.ts` re-exports every file
                         * the barrel allows with `export *`, so a file inside the module reaching
                         * back through it risks a load-order cycle the same way any `export *`
                         * self-import would — and the real thing is always one relative import
                         * away. Placed after the same-module allow above so it overrides that
                         * allow for this one path; a sibling's `index.ts` stays reachable, since
                         * this only matches the module's OWN captured name.
                         */
                        {
                            from: { element: { type: 'module' } },
                            disallow: {
                                to: {
                                    element: {
                                        type: 'module',
                                        fileInternalPath: 'index.ts',
                                        captured: { module: '{{ from.element.captured.module }}' }
                                    }
                                }
                            },
                            message:
                                'A module does not import its own barrel — the export is one relative import away from the real file. Importing a SIBLING’S index.ts is the one door; importing your own is a self-import that risks a load-order cycle under `export *`. See docs/understand/strategic-ddd.md §5.'
                        },

                        /**
                         * The domain layer: plain TypeScript over plain data. It is the only tier
                         * whose rule is about what it may TOUCH rather than which tier it may
                         * reach — no framework, no tier, no sibling, and not even the outer files
                         * of its own module, so the arrow points inward only.
                         *
                         * `@types` is the one thing it may take, and always could: those are
                         * ambient declarations, erased at compile time, so importing one adds no
                         * edge to the runtime graph at all.
                         *
                         * Its own folder stays reachable, which the same-module allow above
                         * already grants and the disallow here must not take back — hence the
                         * final policy restoring it.
                         */
                        {
                            from: { element: { type: 'domain' } },
                            disallow: {
                                to: {
                                    element: {
                                        type: ['infrastructure', 'kernel', 'app', 'module']
                                    }
                                }
                            },
                            message:
                                'The domain layer imports nothing but plain TypeScript — no tier, no sibling module, and none of the outer files of its own module. If a rule needs i18n it is returning a message where it should return a verdict; if it needs a repository it is doing the job of the service layer.'
                        },
                        {
                            from: { element: { type: 'domain' } },
                            allow: {
                                to: {
                                    element: {
                                        type: 'domain',
                                        captured: { module: '{{ from.element.captured.module }}' }
                                    }
                                }
                            }
                        },

                        /**
                         * Co-located specs, and the two reaches they are allowed that production
                         * code is not.
                         *
                         * A spec is deleted with the module it belongs to, so it cannot leave
                         * coupling behind that outlives either one — and it legitimately needs two
                         * things production code must not have: its own module's internals (a unit
                         * test of `service.ts` tests `service.ts`, not the barrel's view of it) and
                         * a sibling's `module.ts` manifest, because asserting cross-module cleanup
                         * means running the real registry.
                         *
                         * `index.ts` is deliberately left off this list: a sibling's barrel is
                         * already open through the one door above, and a spec reaching its OWN
                         * module's barrel is exactly the self-import the disallow above exists to
                         * block — tests included, per docs/understand/strategic-ddd.md §5.
                         *
                         * Stated last so it overrides the module walls above for spec files only.
                         */
                        {
                            from: { file: { categories: ['spec'] } },
                            allow: {
                                to: {
                                    element: {
                                        type: ['module', 'domain'],
                                        fileInternalPath: ['module.ts', 'tests/**', 'friends/**']
                                    }
                                }
                            }
                        },

                        /**
                         * The doubles, and only the doubles. A module's own test drives a payment
                         * through the fake PSP (and spies on it), but the fake is not in `src/` —
                         * production has none — so the spec reaches out to where it lives.
                         * Nothing else under `scenarios/` is open to a spec: a seed is not a
                         * module's business.
                         */
                        {
                            from: { file: { categories: ['spec'] } },
                            allow: {
                                to: {
                                    element: {
                                        type: 'scenarios',
                                        fileInternalPath: 'support/doubles/**'
                                    }
                                }
                            }
                        }
                    ]
                }
            ]
        }
    },

    /**
     * The barrel's deny-list (`docs/understand/strategic-ddd.md` §5) holds only if a barrel's
     * `export *` cannot reach a repository, the model's runtime or a wiring file by
     * naming a source the deny-list never considered. `boundaries/dependencies` above answers
     * "which module may a FILE import"; this is the question one level up — which of a module's
     * OWN files its `index.ts` is allowed to publish everything from.
     */
    {
        files: ['src/modules/*/index.ts'],
        rules: {
            'local/barrel-allowed-sources': 'error'
        }
    },

    /**
     * What the domain layer may not TOUCH, as opposed to which tier it may reach.
     *
     * Left with `no-restricted-imports` on purpose: `mongoose` and `express` are external
     * packages, not tiers, so they are not a boundary question and stating them as one would mean
     * describing npm in the element graph. `factoriesImportPattern` rides along for the reason
     * given where it is declared — this glob is a subset of the module-wide block above, and would
     * otherwise silently lose that ban for the one tier least likely to ever need it argued for.
     */
    {
        files: ['src/modules/*/domain/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: 'mongoose',
                            message:
                                'The domain layer may not know how anything is stored. Take the data as a plain argument and let the repository do the reading.'
                        },
                        {
                            name: 'express',
                            message:
                                'The domain layer may not know it is being called over HTTP. Return a verdict; the controller turns it into a status code.'
                        }
                    ],
                    patterns: [factoriesImportPattern]
                }
            ]
        }
    },
    /**
     * CLI tooling and seeders: node programs inside the `tsconfig` project, so they keep the
     * type-aware rules — but a script's interface is the terminal and its exit code, so
     * `no-console` would flag every line of output it exists to produce.
     *
     * `scripts/eslint/**` is excluded: those files are rule DEFINITIONS the linter loads, not a
     * program with a terminal interface, and the block below already covers what they actually
     * need relaxed. A stray `console.log` left in one is exactly what `no-console` should still
     * catch here.
     */
    {
        files: ['scripts/**/*.ts', 'scenarios/run-server.ts', 'scenarios/tools/**/*.ts'],
        ignores: ['scripts/eslint/**/*.ts'],
        languageOptions: {
            globals: {
                ...globals.node
            }
        },
        rules: {
            'no-console': 'off'
        }
    },

    /**
     * The local rule definitions. In the `tsconfig` project so their tests can import them, but
     * an ESLint rule walks an untyped AST — `context` and every node come in as `any`, and typing
     * them properly means depending on `@types/estree` for two rules with their own unit tests.
     * The `no-unsafe-*` family follows `no-explicit-any` out for the same reason: every node
     * access in an AST walk is "unsafe" to a checker that has no ESTree types to check against.
     */
    {
        files: ['scripts/eslint/**/*.ts'],
        languageOptions: {
            globals: {
                ...globals.node
            }
        },
        rules: {
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-unsafe-assignment': 'off',
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-call': 'off',
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-unsafe-return': 'off'
        }
    },

    /**
     * Tool configs at the repo root, and the VitePress config: TypeScript, but OUTSIDE the
     * `tsconfig` project, so the type-aware program is switched off — for these files it would be
     * a parser error, not a finding. Everything syntax-level still applies.
     *
     * the three `.dependency-cruiser*.cjs` configs are CommonJS rather than
     * TypeScript, and are here for the same reason: outside the project, so type-aware rules
     * cannot run on them.
     */
    {
        files: [
            'eslint.config.ts',
            'orval.config.ts',
            'knip.config.ts',
            '.dependency-cruiser.cjs',
            '.dependency-cruiser.modules.cjs',
            '.dependency-cruiser.bootstrap.cjs',
            'jest.config.replicas.js',
            'jest.config.broker.js',
            'jest.config.storage.js',
            'docs/.vitepress/**/*.{ts,mts}',
            // `.mts` because the parser it loads is ES-module only; outside the `tsconfig` project like the config above.
            'scripts/ci/*.mts'
        ],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: {
            globals: {
                ...globals.node
            }
        },
        rules: {
            'no-console': 'off',
            // `props`, `env`, `dir`: the VitePress/orval config surface spells its own keys.
            'unicorn/name-replacements': 'off',
            /**
             * dependency-cruiser and jest both read CommonJS configs; `module.exports` and
             * `require` are their interface, not a style choice.
             */
            'unicorn/prefer-module': 'off',
            '@typescript-eslint/no-require-imports': 'off'
        }
    },

    /**
     * Plain CommonJS tooling: jest's configs (a `.js` because their settings need an explanation
     * attached, and JSON cannot carry a comment) and commitlint.
     * Outside the `tsconfig` project, so the type-aware program is off; CommonJS, so the
     * ESM-preference rules yield.
     */
    {
        files: ['jest.config.js', 'jest.config.mutation.js', 'commitlint.config.cjs'],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: {
            sourceType: 'commonjs',
            globals: {
                ...globals.node
            }
        },
        rules: {
            'no-console': 'off',
            '@typescript-eslint/no-require-imports': 'off',
            // `moduleNameMapper` is jest's own key: these files spell what their tools spell.
            'unicorn/name-replacements': 'off'
        }
    },

    /**
     * "Special" files names are better to be left untouched
     */
    {
        files: ['tests/**/*', '**/*.spec.ts', '**/*.test.ts', '**/*.d.ts'],
        rules: {
            'unicorn/filename-case': 'off',
            'unicorn/name-replacements': 'off'
        }
    },

    /**
     * Type-aware relief for test code, and only the relief the mocking idiom actually needs.
     *
     * `jest.mock` factories, `jest.requireActual`, and every `expect.any(...)` shape come back
     * `any` — the `no-unsafe-*` family would demand a cast ceremony on top of each one that
     * asserts nothing the test does not already assert. `no-unnecessary-condition` reads
     * `?.`-probing of a payload as redundant, but probing IS the assertion in a test; and a test
     * legitimately deletes `process.env` keys (`no-dynamic-delete`) and passes `() => {}` as the
     * callback it is not exercising (`no-empty-function`). Everything else — including the
     * deprecation and floating-promise checks — stays on.
     */
    {
        files: ['tests/**/*.ts', 'src/modules/*/tests/**/*.ts'],
        rules: {
            '@typescript-eslint/no-unsafe-assignment': 'off',
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-call': 'off',
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-unsafe-return': 'off',
            '@typescript-eslint/no-unnecessary-condition': 'off',
            '@typescript-eslint/no-dynamic-delete': 'off',
            '@typescript-eslint/no-empty-function': 'off',
            /**
             * `expect(mock.method)` hands the method around unbound by design,
             * and a test try/catches to assert on what was thrown. The double-cast ban stays:
             * tests are where that idiom bred.
             */
            '@typescript-eslint/unbound-method': 'off',
            'no-restricted-syntax': [
                'error',
                ...bannedDoubleCasts,
                bannedModuleExports,
                ...bannedEnvironmentWrites
            ]
        }
    },

    /**
     * The three files that ARE the seam: the worker's defaults (written before the store's first
     * read), the helpers behind `setProcessEnvironment`, and the main-process setup that hands the
     * workers their Mongo address through the real environment.
     */
    {
        files: [
            'tests/support/setup-environment.ts',
            'tests/support/environment.ts',
            'tests/support/global-setup.ts'
        ],
        rules: { 'no-restricted-syntax': ['error', ...bannedDoubleCasts, bannedModuleExports] }
    },

    /**
     * The unit layer does not boot the application, and does not open a database.
     *
     * "Unit" here means two things: no HTTP, and no Mongo, real or in-memory. The second is what
     * mutation testing costs: Stryker re-runs every related spec once per mutant, so a database a
     * unit spec opens at setup is paid thousands of times over for a check that needs none. A spec
     * that needs a database belongs in its module's `tests/integration/`, where the layer's name
     * says what it costs — see docs/build/mutation-testing.md#per-file-setup-costs — and
     * `unit-layer-stays-database-free` in `.dependency-cruiser.cjs` is
     * what keeps one from drifting back in. That rule is stated as REACHABILITY, so it also
     * catches the way it actually arrives: a spec importing a helper that already had the database.
     * The bans below give the direct form at lint time, in the editor, for the two entry points
     * that are clean import names.
     *
     * `@app/*` is deliberately NOT banned. `tests/unit/app/process-error-handlers.test.ts` unit
     * tests a file that lives in the app tier, which is the tier being tested rather than the
     * application being started; the composition root is `src/app.ts`, and that is what the pattern
     * below names.
     *
     * This block sits after the module-spec exemption above, which switches `no-restricted-imports`
     * off wholesale — flat config gives the last match, so the order is what makes this apply to
     * co-located unit specs at all.
     */
    {
        files: ['tests/unit/**/*.ts', 'src/modules/*/tests/unit/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: 'supertest',
                            message:
                                'A unit test that sends a request is an integration test. Move it to tests/integration/, where the app is booted once for the whole suite.'
                        },
                        {
                            name: '@tests/http',
                            message:
                                '`api()` mounts src/app.ts — every module, every middleware — to exercise one function. Move the spec to tests/integration/, or call the unit under test directly.'
                        },
                        {
                            name: '@tests/api',
                            message:
                                '`api()` mounts src/app.ts — every module, every middleware — to exercise one function. Move the spec to tests/integration/, or call the unit under test directly.'
                        },
                        {
                            name: '@tests/setup-test-db',
                            message:
                                'A unit test that opens a database is an integration test. Move it to tests/integration/, where Stryker does not rerun it once per mutant.'
                        },
                        {
                            name: '@tests/database',
                            message:
                                'A unit test that opens a database is an integration test. Move it to tests/integration/, where Stryker does not rerun it once per mutant.'
                        },
                        {
                            name: 'mongodb-memory-server',
                            message:
                                'A unit test that boots an in-memory mongod is an integration test. Move it to tests/integration/, where Stryker does not rerun it once per mutant.'
                        }
                    ],
                    patterns: [
                        {
                            group: ['**/src/app'],
                            message:
                                'The composition root starts the application. A unit test importing it pays for the whole registry on every mutant Stryker runs.'
                        }
                    ]
                }
            ]
        }
    },

    {
        files: ['**/*.d.ts'],
        rules: {
            '@typescript-eslint/naming-convention': 'off'
        }
    },

    /**
     * One blank line between top-level declarations, and between class members, so the docblock
     * above each one visibly belongs to the thing below it. The rule is the `--fix`: it puts the
     * blank line BEFORE the docblock. Later entries win, so the overload entries lift the
     * requirement for a signature and its implementation.
     *
     * https://eslint.style/rules/padding-line-between-statements
     * https://eslint.style/rules/lines-between-class-members
     * @see docs/build/code-comments.md#code-layout
     */
    {
        files: ['**/*.{ts,mts,cts,js,mjs,cjs}'],

        plugins: {
            '@stylistic': pluginStylistic
        },

        rules: {
            '@stylistic/padding-line-between-statements': [
                'error',
                {
                    blankLine: 'always',
                    prev: { selector: TOP_LEVEL_DECLARATION },
                    next: { selector: TOP_LEVEL_STATEMENT }
                },
                {
                    blankLine: 'always',
                    prev: { selector: TOP_LEVEL_STATEMENT },
                    next: { selector: TOP_LEVEL_DECLARATION }
                },
                {
                    blankLine: 'any',
                    prev: { selector: TOP_LEVEL_OVERLOAD },
                    next: { selector: TOP_LEVEL_STATEMENT }
                },
                {
                    blankLine: 'any',
                    prev: { selector: TOP_LEVEL_STATEMENT },
                    next: { selector: TOP_LEVEL_OVERLOAD }
                }
            ],
            '@stylistic/lines-between-class-members': ['error', 'always']
        }
    },

    /**
     * Jest's globals, for the standalone suites and the co-located module specs alike.
     */
    {
        files: ['tests/**/*', 'src/modules/*/tests/**/*'],

        plugins: {
            jest: pluginJest
        },

        languageOptions: {
            globals: {
                ...globals.jest
            }
        },

        rules: {
            /**
             * Pass rate is 100%, always. A focused spec turns the suite green while running a
             * fraction of it, and a disabled one reads as green having run none — both are the
             * same failure, a gate that reports success it did not earn.
             *
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/no-focused-tests.md
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/no-disabled-tests.md
             */
            /**
             * The plugin's recommended set. `no-conditional-expect` is the one that bites: a check
             * inside an `if` is skipped when the branch is, and the test stays green.
             * See `docs/reference/tests.md`, "A test never checks inside a branch".
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/no-conditional-expect.md
             */
            ...pluginJest.configs['flat/recommended'].rules,
            'jest/no-focused-tests': 'error',
            'jest/no-disabled-tests': 'error',
            /**
             * A blank line around each `it` / `describe`, so a spec reads as separate cases.
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/padding-around-test-blocks.md
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/padding-around-describe-blocks.md
             */
            'jest/padding-around-test-blocks': 'error',
            'jest/padding-around-describe-blocks': 'error',
            /**
             * `expect-expect`: the helpers that assert on a spec's behalf count as an `expect`.
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/expect-expect.md
             */
            'jest/expect-expect': [
                'error',
                {
                    assertFunctionNames: [
                        'expect',
                        'expect*',
                        'assert*',
                        'asSuccess',
                        'asReject',
                        'fuzzAs',
                        'runRow',
                        'accepts',
                        'refuses',
                        'request.**.expect',
                        'api.**.expect'
                    ]
                }
            ],
            /**
             * `no-standalone-expect`: `describeCases` registers `it`s, so an `expect` in its callback is in a test.
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/no-standalone-expect.md
             */
            'jest/no-standalone-expect': [
                'error',
                { additionalTestBlockFunctions: ['describeCases'] }
            ],
            /**
             * `valid-title`: a `describe` named by a variable (a module or route name) is fine.
             * https://github.com/jest-community/eslint-plugin-jest/blob/main/docs/rules/valid-title.md
             */
            'jest/valid-title': ['error', { ignoreTypeOfDescribeName: true }],
            /**
             * One level more than production code gets. A spec that walks a table exhaustively —
             * every actor against every from-status against every to-status — is at four levels by
             * the third `for`, and flattening it into `flatMap` hides the very shape the case is
             * asserting. The limit still holds where nesting is logic rather than enumeration.
             */
            'local/max-depth-through-closures': ['error', { max: 4 }],
            // Specs nest `describe` > `describe` > `it` > `expect` callbacks by shape.
            'max-nested-callbacks': 'off'
        }
    },

    /**
     * Support helpers register `it`s and export them for suites to call: both rules read a file
     * that is not itself a suite as a mistake.
     */
    {
        files: ['tests/support/**'],
        rules: {
            'jest/no-export': 'off',
            'jest/expect-expect': 'off'
        }
    },

    /**
     * Disable conflicts with prettier
     */
    configPrettier
);
