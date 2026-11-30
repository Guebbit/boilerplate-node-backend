/**
 * @module
 * Whether a path a comment cites still exists in this repo — the shared machinery behind
 * `check-references.ts` (every `docs/*.md` page) and `local/comment-links`'s `.ts`/`.tsx` half
 * (every source comment), so the two checkers agree on what counts as a real path instead of each
 * growing its own opinion of one.
 *
 * The two callers still differ on purpose: a markdown page resolves a `./relative` token against
 * VitePress's own routing and a bare `boilerplate-vue-frontend/...` token against the paired repo,
 * neither of which apply to a `.ts` comment — so those two policies stay with `check-references.ts`
 * and `scripts/eslint/comment-links.ts` respectively, each on top of the primitives here.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gitEnvironment } from '../git-base';
import { REPO_ROOT as ROOT } from '../modules-on-disk';

export { gitEnvironment } from '../git-base';

/** Why the shop-tier rows below are exempt. */
const SHOP_TIER = 'shop tier: present on demo-shop and main only';

/**
 * The modules the `core` tier does not carry. The docs and comments still name their files,
 * spelled in full (`src/modules/cart/`), from `modules/` or from the module's own name
 * (`cart/store.ts`).
 */
const SHOP_MODULES = [
    'addresses',
    'analytics',
    'browser',
    'cart',
    'delivery',
    'inventory',
    'invoicing',
    'notifications',
    'orders',
    'payments',
    'products',
    'returns',
    'shop',
    'shop-tasks',
    'sitemap',
    'stats',
    'stock-alerts',
    'tasks',
    'wishlist',
    'zammad'
] as const;

/**
 * Files of those modules, their tests and the scenarios the strip deletes, which the docs and
 * comments name by a bare name or by a path outside a module folder.
 */
const SHOP_FILES = [
    'analytics/openapi.yaml',
    'access-query.test.ts',
    'backdate.ts',
    'cancel-mail.ts',
    'cancel.ts',
    'checkout-money-reconciliation.test.ts',
    'checkout.test.ts',
    'checkout.ts',
    'cleanup.ts',
    'conditional-writes.test.ts',
    'domain/credit-shares.ts',
    'domain/rates.ts',
    'domain/status-traits.ts',
    'domain/transitions.ts',
    'etag-on-every-answer.test.ts',
    'flows/shop-history.ts',
    'get-order-invoice.ts',
    'get-orders.ts',
    'get-order.ts',
    'get-stats.ts',
    'issue-invoice.ts',
    'items.ts',
    'mailer-templates-shop.test.ts',
    'offline.ts',
    'openapi.audit-logs.yaml',
    'override.ts',
    'ownership-shop.contract.test.ts',
    'payment-races.test.ts',
    'place.ts',
    'refund-webhook.test.ts',
    'render.ts',
    'reorder.ts',
    'respond.ts',
    'scenarios/demo-restore.test.ts',
    'scenarios/flows/backdate.ts',
    'scenarios/flows/shop-history.ts',
    'scenarios/product-ids.ts',
    'scenarios/products.ts',
    'scenarios/shop.scenario.ts',
    'scenarios/support/doubles/payments/fake.ts',
    'scenarios/wishlist.ts',
    'send-pdf.ts',
    'services/credit-breakdown.ts',
    'services/override.ts',
    'services/status.ts',
    'settlement.ts',
    'shop.contract.test.ts',
    'shop-history.ts',
    'shop.test.ts',
    'src/modules/locales/tests/integration/translations.test.ts',
    'src/modules/users/tests/integration/minimise-addresses.test.ts',
    'src/modules/users/tests/integration/minimise-orders.test.ts',
    'staff-reads-shop.test.ts',
    'status.ts',
    'step-up-auth-routes-shop.test.ts',
    'tests/contract/etag-on-every-answer.test.ts',
    'tests/contract/write-methods-shop.test.ts',
    'tests/cross-cutting/step-up-auth-routes-shop.test.ts',
    'tests/cross-cutting/webhook-event-producers.test.ts',
    'tests/integration/concurrency/cart-races.test.ts',
    'tests/integration/concurrency/payment-races.test.ts',
    'tests/integration/conditional-writes.test.ts',
    'tests/integration/draft-language-never-leaks.test.ts',
    'tests/integration/draft-language-preview.test.ts',
    'tests/integration/erasure-shop.test.ts',
    'tests/integration/idempotency-caller-scope-shop.test.ts',
    'tests/integration/locale-shop.test.ts',
    'tests/integration/ops-webhook-retry-job-shop.test.ts',
    'tests/integration/scenarios/shop.test.ts',
    'tests/integration/staff-reads-shop.test.ts',
    'tests/integration/stale-bearer-public-routes-shop.test.ts',
    'tests/integration/translation-cache-invalidation.test.ts',
    'tests/replicas/support/write-notification.ts',
    'tests/support/checkout-as.ts',
    'tests/unit/infrastructure/adapters/mailer-templates-shop.test.ts',
    'tests/unit/kernel/access-query.test.ts',
    'tests/unit/scenarios/rate-limits-shop.test.ts',
    'totals.ts',
    'translations.contract.test.ts',
    'view.ts'
] as const;

/**
 * Paths that legitimately do not exist in a clean checkout, each with the reason it is exempt.
 * Prefix match. An entry here is an argument, not a mute button — a path with no reason to be
 * absent belongs in the findings.
 */
export const ALLOWED: { prefix: string; reason: string }[] = [
    {
        prefix: 'tmp/',
        reason:
            "every run's throwaway output — coverage, test/mutation reports, Stryker's own " +
            'sandbox, per-run Mongo data — absent in a clean checkout until one happens'
    },
    { prefix: 'node_modules/', reason: 'a dependency path, cited to locate one — not our tree' },
    {
        prefix: '.claude/worktrees',
        reason: "Claude Code's local worktree checkouts, gitignored — cited where a runner must skip them"
    },
    { prefix: 'ipaddr.js', reason: "an npm package's name, which happens to end in .js" },
    {
        prefix: 'docs/modules/tasks.md',
        reason: 'named by CLAUDE.md; present on demo-shop and main only'
    },
    {
        prefix: 'docs/modules/shop-tasks.md',
        reason: 'named by CLAUDE.md; present on demo-shop and main only'
    },
    { prefix: 'api.generated/', reason: 'generated by gen:api, gitignored' },
    {
        prefix: 'error-codes.ts',
        reason: 'api.generated/error-codes.ts, generated by gen:api, cited by its bare name'
    },
    { prefix: 'src/types/asyncapi.generated.ts', reason: 'generated by gen:asyncapi, gitignored' },
    { prefix: 'asyncapi.generated.ts', reason: 'the same file, cited by its bare name' },
    {
        prefix: 'stryker-incremental.json',
        reason: "Stryker's own incremental cache under tmp/reports/, cited by its bare name"
    },
    {
        prefix: 'mutation.json',
        reason: "Stryker's report, cited by its bare name — written under tmp/, or inside a CI artifact"
    },
    {
        prefix: 'summary.md',
        reason: "the mutation sweep's run-page summary, inside its CI artifact"
    },
    {
        prefix: 'contract.generated.bruno.yml',
        reason: 'a client collection, generated by contracts:bundle'
    },
    { prefix: '.env', reason: 'a deployment writes it; only .env-example is tracked' },
    { prefix: 'docs/.vitepress/dist/', reason: 'the built site, written by docs:build' },
    { prefix: 'docs/.vitepress/cache/', reason: "vitepress's own scratch space" },
    { prefix: 'dist/', reason: 'the build output, written by build' },
    { prefix: 'public/images/seed/', reason: SHOP_TIER },
    ...SHOP_MODULES.flatMap((name) =>
        // No bare `analytics/`: the kept `observability/analytics/` infra folder has that name.
        [
            `src/modules/${name}/`,
            `modules/${name}/`,
            ...(name === 'analytics' ? [] : [`${name}/`])
        ].map((prefix) => ({ prefix, reason: SHOP_TIER }))
    ),
    ...SHOP_FILES.map((prefix) => ({ prefix, reason: SHOP_TIER }))
];

/**
 * Gitignored outputs a citation may end in, whichever tail of the path it spells: a docs page
 * writes `jobs.generated.ts` as often as `src/app/jobs.generated.ts`, so a prefix cannot name
 * them. Absent from a clean checkout until `postinstall` runs.
 */
const GENERATED_SUFFIXES: readonly string[] = ['.generated.ts', 'asyncapi.public.yaml'];

/**
 * Whether an allowlist entry covers this token — the directory itself as well as what is under
 * it and any directory on the way to one, since a page naming `tmp` and a page naming
 * `tmp/reports/mutation/` make the same claim.
 */
export const allowed = (token: string): boolean =>
    GENERATED_SUFFIXES.some((suffix) => token.endsWith(suffix)) ||
    ALLOWED.some(
        ({ prefix }) =>
            token === prefix.replace(/\/$/, '') ||
            token.startsWith(prefix) ||
            prefix.startsWith(`${token}/`)
    );

/**
 * A filename: a non-empty stem and a known extension. `package.json` qualifies with no `/` in it;
 * a bare `.ts` naming the language does not — and neither does a dot-led suffix CONVENTION like
 * `.visual.cy.ts`, which is what `claimsAPath` below relies on to leave it alone.
 */
const FILENAME = /^[^.][^/]*\.(?:ts|tsx|js|cjs|mjs|json|ya?ml|md|vue|sql|sh|css|scss|conf|lock)$/;

/**
 * Characters that mean this span is prose, a glob, a type or a command — never one real path.
 * `…` included: eliding the middle of a path is illustrating a shape, not citing a file. `<`/`>`
 * included: a `<placeholder>` segment is the author saying "this part varies", not naming one.
 */
export const NOT_A_PATH = /[\s!"'()*,<=>?[\]`{|}…]/;

/**
 * Every tail of every path git tracks, plus every directory on the way to one and ITS tails.
 *
 * Precomputed rather than matched with `endsWith` per token: a sweep asks thousands of questions
 * against thousands of files across a dozen candidate spellings each, and a set lookup turns that
 * from tens of millions of string comparisons into one hash per question.
 */
export const trackedTargets = (root: string): { targets: Set<string>; roots: Set<string> } => {
    const files = execFileSync('git', ['ls-files'], {
        cwd: root,
        encoding: 'utf8',
        env: gitEnvironment()
    })
        .split('\n')
        /**
         * `.2brain/` mirrors every source file as `<path>.md`, and the `.md` spelling below would
         * let a stale mirror page vouch for a source file that no longer exists.
         */
        .filter((file) => file !== '' && !file.startsWith('.2brain/'))
        // `git ls-files` still lists a file deleted from the tree but not yet staged: it is no target.
        .filter((file) => existsSync(path.join(root, file)));
    const targets = new Set<string>();
    /**
     * What actually sits at the root, taken from the file list rather than from `targets` — that
     * set holds every TAIL, so `orders/model.ts` would make `orders` look top-level.
     */
    const roots = new Set(files.map((file) => file.split('/', 1)[0]));

    const addTails = (candidate: string) => {
        const segments = candidate.split('/');
        for (let index = 0; index < segments.length; index += 1)
            targets.add(segments.slice(index).join('/'));
    };

    for (const file of files) {
        addTails(file);
        // Directories are claims too — `src/infrastructure/` names no file and must still resolve.
        const segments = file.split('/');
        for (let index = 1; index < segments.length; index += 1)
            addTails(segments.slice(0, index).join('/'));
    }

    return { targets, roots };
};

/**
 * How a citation may spell a path it means without an extension. Both callers cite TypeScript
 * module specifiers as often as files — `@api` resolves to `contracts/rest.generated/index`, and
 * `src/infrastructure/http/request` names `request.ts` — so an extensionless token is checked
 * against what it would import.
 */
const SPELLINGS = [
    '',
    '.ts',
    '.tsx',
    '.js',
    '.vue',
    '.json',
    '.yaml',
    '.yml',
    '.md',
    '/index.ts',
    '/index.js'
];

/** Whether any spelling of this token is the tail of something git tracks. */
export const resolves = (targets: Set<string>, token: string): boolean =>
    SPELLINGS.some((suffix) => targets.has(token + suffix));

/**
 * Whether this token is claiming a path in THIS repo at all.
 *
 * A slash alone does not mean a path — `text/event-stream`, `grafana/loki`, `prom/prometheus`,
 * `unicorn/name-replacements` and `try/catch` are all a MIME type, two container images, a
 * lint rule and a language feature. So a token qualifies two ways only: it ends in a real
 * filename, or its first segment is something that actually sits at the root of the repo. The
 * second half is read from the tree rather than listed, so a new top-level directory needs no
 * edit here.
 */
export const claimsAPath = (roots: Set<string>, token: string): boolean =>
    /**
     * Anchored on the LAST segment, so `.visual.cy.ts` — a suffix convention, not a file — is not
     * read as one because a filename happens to sit inside it.
     */
    FILENAME.test(token.split('/').at(-1) ?? '') || roots.has(token.split('/', 1)[0]);

/**
 * `tsconfig`'s path aliases, as `@modules/` → `src/modules/`, read rather than transcribed — a
 * second copy of this table is exactly the kind of fact that goes stale silently.
 *
 * Comments are stripped before parsing: `tsconfig.json` is JSONC, and `JSON.parse` refuses them.
 */
export const readAliases = (): { prefix: string; target: string }[] => {
    const raw = readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8').replaceAll(
        /^\s*\/\/.*$/gm,
        ''
    );
    /**
     * Our own `tsconfig.json` (comments stripped above); only `compilerOptions.paths` is read,
     * every level optional.
     */
    const paths = (JSON.parse(raw) as { compilerOptions?: { paths?: Record<string, string[]> } })
        .compilerOptions?.paths;

    return Object.entries(paths ?? {}).map(([alias, [target]]) => ({
        prefix: alias.replace(/\*$/, ''),
        target: target.replace(/^\.\//, '').replace(/\*$/, '')
    }));
};

/**
 * Rewrite a `@alias/…` token to the path it actually names, or drop it when no alias claims it —
 * an unclaimed `@scope/name` is an npm package, and this repo's tree says nothing about it.
 */
export const throughAliases = (
    aliases: { prefix: string; target: string }[],
    token: string
): string | undefined => {
    if (!token.startsWith('@')) return token;

    /**
     * A wildcard alias (`@modules/*`) keeps its trailing slash and matches a prefix; a bare one
     * (`@types`) must match whole, or `@types` would claim `@typescript-eslint/parser`.
     */
    const alias = aliases.find((entry) =>
        entry.prefix.endsWith('/') ? token.startsWith(entry.prefix) : token === entry.prefix
    );
    if (!alias) return undefined;

    return alias.target + token.slice(alias.prefix.length);
};
