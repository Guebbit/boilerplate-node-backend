#!/usr/bin/env tsx
/**
 * The EFFECTIVE role matrix in `docs/understand/authorization.md`: which rules a role actually holds, per
 * role, per module; and on every module's own page, the "who can do what" table of that module's
 * rules. Same shape as `generate-module-graph.ts`: markers in the page, prose around them
 * untouched, `--check` in `complete`.
 *
 * Tables:  ONE per page, and only generated ones. What a role DECLARES is hand-written prose from
 *          `shared/rules/authorization-roles.generated.yaml`'s own `title` and `description`; that file
 *          documents itself, and a generated copy of its set lists said less than the descriptions
 *          it ignored.
 * Why:     what it answers cannot be written by hand. `admin` alone holds most declared tenant
 *          sets, spelled out by name, and every signed-in caller is a customer first (see
 *          `keysInScope` in `kernel/permissions.ts`): many cells nobody derives reliably by eye.
 * Asked:   through `heldRules`, not by re-expanding the sets here. A second expander is a second
 *          answer to "what may this role do", and the one in the docs would be the one nobody runs.
 */

import path from 'node:path';
import {
    AUDIENCE_NAMES,
    IMPLIED_ACTIONS,
    PERMISSION_RULES,
    PERMISSION_SETS,
    PRESET_ROLES,
    assembleCaller,
    keysInScope,
    type AudienceName,
    type CallerPlacement
} from '@kernel/permissions';
import { heldRules } from '@kernel/ability';
import { applyMarkerBlocks } from './marker-block';
import type { AuthorizationScope, Caller } from '@types';
import { REPO_ROOT as ROOT } from '../modules-on-disk';
import { hasFlag } from '../cli';
import { failScript } from '../fail-script';

/** Report drift instead of rewriting the page — what `complete` runs. */
const checkOnly = hasFlag('check');

/** The page the tables live in. */
const PAGE = path.join(ROOT, 'docs/understand/authorization.md');

/** Opening marker of the role matrix block the generator rewrites in place. */
const START = '<!-- role-matrix:start -->';

/** Closing marker of the role matrix block the generator rewrites in place. */
const END = '<!-- role-matrix:end -->';

/** One row of the table: a stored staff role (or none) and the audience the request is in. */
interface Persona {
    /** The row's label in the table. */
    name: string;
    /** Whether the persona acts at platform or tenant level. */
    scope: AuthorizationScope;
    /** The stored staff role it holds; `null` for none. */
    role: string | null;
    /** The audience the request arrives in. */
    audience: AudienceName;
}

/**
 * The audience roles first, then the staff presets in the order the file declares them, each as a
 * verified account — a staff member is a customer too.
 *
 * `guest` and `unverified` are included though nobody holds them as a role: they are the baseline
 * every other row is measured against, and a reader comparing a role to "logged out" needs the
 * comparison in the same table. `system` is excluded: it is `admin`'s own permission list under an
 * alias (see `authorization-roles.generated.yaml`), so its row would repeat `admin`'s exactly, and this page
 * documents roles an OPERATOR assigns — `system` is never one of them.
 */
const personas: Persona[] = [
    ...AUDIENCE_NAMES.map((name): Persona => ({
        name,
        scope: 'tenant',
        role: null,
        audience: name
    })),
    ...PRESET_ROLES.filter((role) => role.name !== 'system').map((role): Persona => ({
        name: role.name,
        scope: role.scope,
        role: role.name,
        audience: 'customer'
    }))
];

/** Every module that declares a rule, in declaration order — the table's columns. */
const modules = [...new Set(PERMISSION_RULES.map((rule) => rule.module))];

/**
 * The caller a persona resolves to, as the evaluator sees it.
 *
 * Built here rather than through `callerInScope`, which needs an `AuthContext` this script has no
 * request to build one from. The two agree on the part that matters — `permissions` — because both
 * read `keysInScope`.
 *
 * @param persona - the row to resolve
 */
const callerFor = (persona: Persona): Caller => {
    const permissions = keysInScope(persona.role, persona.scope, persona.audience);

    /**
     * Never `system` — this generates the DOCUMENTED role matrix, and `system` is not a role a
     * deployment assigns or a reader looks up by name.
     */
    const placement: CallerPlacement =
        persona.scope === 'platform'
            ? { scope: 'platform', tenantId: null }
            : { scope: 'tenant', tenantId: 'generated' };
    return assembleCaller(
        persona.audience === 'guest' ? null : 'generated',
        placement,
        permissions
    );
};

/** One-letter action codes, so a ten-column table still fits a page. */
const codes: Record<string, string> = {
    read: 'r',
    create: 'c',
    update: 'u',
    delete: 'd',
    checkout: 'x',
    sweep: 's',
    override: 'o'
};

/**
 * The actions a caller holds in one module, each flagged true when a rule for it carries no
 * condition (every row, not only the caller's own). An action also counts for the ones it implies:
 * `readAll` and `write` bring `read`.
 *
 * @param caller - the persona's resolved caller
 * @param module - the module asked about
 */
const heldActions = (caller: Caller, module: string): Map<string, boolean> => {
    const heldByCaller = heldRules(caller);
    const held = PERMISSION_RULES.filter(
        (rule) => rule.module === module && heldByCaller.has(rule.id)
    );
    const actions = new Map<string, boolean>();

    for (const rule of held) {
        for (const action of [rule.action, ...(IMPLIED_ACTIONS[rule.action] ?? [])]) {
            actions.set(action, (actions.get(action) ?? false) || rule.conditions === undefined);
        }
    }

    return actions;
};

/**
 * What a role may do in one module: one code letter per action it holds, UPPERCASE when a rule
 * for it carries no condition (every row, not only the caller's own), lowercase when a condition
 * narrows it, and an em dash for nothing. An action with no code letter is written out whole.
 *
 * @param caller - the persona's resolved caller
 * @param module - the module asked about
 */
const cell = (caller: Caller, module: string): string => {
    const actions = heldActions(caller, module);

    if (actions.size === 0) return '—';

    return [...actions]
        .map(([action, wide]) => {
            const code = codes[action] ?? action;

            return wide ? code.toUpperCase() : code;
        })
        .join('');
};

/**
 * The key to the table, naming only what the table prints: the code letters in use, then the
 * actions that appear as whole words. A tier whose modules hold no `checkout` has no `x` in it.
 */
const legend = (): string => {
    const shown = new Set(
        personas.flatMap((persona) =>
            modules.flatMap((module) => [...heldActions(callerFor(persona), module).keys()])
        )
    );
    const coded = Object.entries(codes)
        .filter(([action]) => shown.has(action))
        .map(([action, code]) => `\`${code}\` ${action}`);
    const spelled = [...shown].filter((action) => !(action in codes));

    return [
        'UPPERCASE — a rule with no condition, every row',
        'lowercase — narrowed to the caller’s own or the published rows',
        ...coded,
        ...(spelled.length > 0
            ? [`${spelled.map((action) => `\`${action}\``).join(' ')} written out in full`]
            : []),
        '— nothing'
    ].join(' · ');
};

/** The effective table: which rules `heldRules` answers, per module. */
const effectiveTable = (): string =>
    [
        `| Role | ${modules.join(' | ')} |`,
        `| --- |${' --- |'.repeat(modules.length)}`,
        ...personas.map((persona) => {
            const caller = callerFor(persona);

            return `| \`${persona.name}\` | ${modules
                .map((module) => cell(caller, module))
                .join(' | ')} |`;
        })
    ].join('\n');

/** The table and its legend, as the block that replaces whatever sits between the markers. */
const body = (): string =>
    [
        'The roles after the evaluator has had them, the `customer` audience folded into every',
        'signed-in row. This is what a route guard and a listing actually answer.',
        '',
        effectiveTable(),
        '',
        legend(),
        '',
        'Read down a column to see who touches one part of the app; read across a row to see one',
        'person’s whole job. `operator` is the only row outside the tenant entirely: it runs the',
        'installation and reads no tenant’s rows, which is why its row is empty everywhere else and',
        'why `admin` — unrestricted **inside one tenant** — cannot reach observability either.'
    ].join('\n');

/** The marker pair a module page carries around its generated "who can do what" table. */
const MODULE_START = '<!-- permissions:start -->';

/** Closing marker of the permissions block the generator rewrites in place. */
const MODULE_END = '<!-- permissions:end -->';

/**
 * The docs page of a module's rules. `core`'s translation rules are documented with `notes`, the
 * one domain this tier has that writes translated fields.
 *
 * @param module - the `module` a rule declares
 * @returns the page's name under `docs/modules/`
 */
const pageOf = (module: string): string => (module === 'core' ? 'notes' : module);

/** The modules whose rules a page documents, keyed by that page. */
const modulesByPage = (): Map<string, string[]> => {
    const pages = new Map<string, string[]>();

    for (const module of modules) {
        const page = pageOf(module);
        pages.set(page, [...(pages.get(page) ?? []), module]);
    }

    return pages;
};

/** How a step-up tier is written in a cell: critical or sensitive. */
const STEP_UP_MARKS = { critical: ' ⚡c', sensitive: ' ⚡s' } as const;

/**
 * One persona's cell for one rule: a tick when the persona holds it, `own` when a condition pins it
 * to the caller's own rows, and the step-up tier when the rule demands a freshly proved session.
 *
 * @param rule - the rule asked about
 * @param caller - the persona's resolved caller
 */
const ruleCell = (rule: (typeof PERMISSION_RULES)[number], caller: Caller): string => {
    if (!heldRules(caller).has(rule.id)) return '—';

    const own = JSON.stringify(rule.conditions ?? {}).includes('$caller') ? ' own' : '';
    const tier = rule.stepUp === undefined ? '' : STEP_UP_MARKS[rule.stepUp];

    return `✅${own}${tier}`;
};

/**
 * The "who can do what" block for a page: one row per rule of its modules, the sets that bundle
 * it, and one column per role as the evaluator answers it.
 *
 * @param pageModules - the modules whose rules the page documents
 */
const moduleBody = (pageModules: readonly string[]): string => {
    const callers = personas.map((persona) => callerFor(persona));
    const rows = PERMISSION_RULES.filter((rule) => pageModules.includes(rule.module)).map(
        (rule) => {
            const sets = PERMISSION_SETS.filter((set) => set.rules.includes(rule.id))
                .map((set) => `\`${set.name}\``)
                .join(', ');
            const holdable = rule.scope === 'tenant' && rule.stepUp === undefined;
            // `notFor` names the kinds that may not hold the rule; the cell says which, never the ones that may.
            const credential =
                !holdable || rule.credential === false
                    ? '—'
                    : `✅${rule.credential ? ` not \`${rule.credential.notFor.join('`, `')}\`` : ''}`;

            return `| \`${rule.id}\` | ${sets} | ${callers
                .map((caller) => ruleCell(rule, caller))
                .join(' | ')} | ${credential} | ${rule.description} |`;
        }
    );

    return [
        `| Rule | Set | ${personas.map((persona) => `\`${persona.name}\``).join(' | ')} | Credential | What it lets them do |`,
        `| --- | --- |${' --- |'.repeat(personas.length + 1)} --- |`,
        ...rows,
        '',
        '✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·',
        'Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in',
        '`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the',
        'evaluator — [Authorization](../understand/authorization.md) explains the model.'
    ].join('\n');
};

/** Every page this script owns a block on, matrix first. */
const pages = [
    { file: PAGE, blocks: [{ start: START, end: END, body: body() }], label: 'role-matrix' },
    ...[...modulesByPage()].map(([page, pageModules]) => ({
        file: path.join(ROOT, 'docs', 'modules', `${page}.md`),
        blocks: [{ start: MODULE_START, end: MODULE_END, body: moduleBody(pageModules) }],
        label: `role-matrix:${page}`
    }))
];

/**
 * Writes (or checks) every page in turn, so one stale page does not hide another.
 *
 * @returns the worst exit code any page answered
 */
const run = async (): Promise<number> => {
    let worst = 0;

    for (const page of pages) {
        const code = await applyMarkerBlocks({
            ...page,
            root: ROOT,
            checkOnly,
            driftSubject: 'the permission model'
        });
        worst = Math.max(worst, code);
    }

    return worst;
};

run()
    .then((code) => {
        process.exitCode = code;
    })
    .catch(failScript);
