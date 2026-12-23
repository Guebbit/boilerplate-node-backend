/**
 * @module
 * The declared permission rules and sets, and the preset roles, read from the two shared artefacts
 * that the PHP twin reads byte-for-byte identically — `shared/authorization-keys.generated.yaml` and
 * `shared/rules/authorization-roles.generated.yaml`.
 *
 * Three layers, the CanCan model as Solidus uses it: a RULE is one action on one subject, a SET
 * is a named bundle of rules, a ROLE is a list of sets. A rule's id is `<action>:<subject>`.
 *
 * ROLES ARE DATA, PERMISSIONS ARE CODE. What a role holds is fixed by these two files, the same
 * for every deployment; a deployment may never invent a rule, because a rule nothing checks grants
 * nothing while looking like it grants something. `assertDeclared` is where that stops being a
 * sentence.
 *
 * Read once at import, not per request: the file is small, it cannot change while the process
 * lives, and parsing it per request would put YAML on the hot path of every authorization
 * decision. A malformed file throws here, at boot, rather than on the first request that needs a
 * rule — see `module-config.ts` for the same stance about configuration.
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import type {
    AuthContext,
    AuthorizationScope,
    Caller,
    CallerContext,
    PlatformCaller,
    TenantCaller
} from '@types';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { BEARER_CREDENTIAL_KINDS, type BearerCredentialKind } from '@kernel/authentication';
import {
    AUTHORIZATION_SCOPES,
    PERMISSION_ACTIONS,
    PERMISSION_SET_NAMES,
    PERMISSION_SUBJECTS as DECLARED_SUBJECTS,
    STEP_UP_TIERS,
    type PermissionAction,
    type PermissionRuleId,
    type PermissionSetName,
    type PermissionSubject,
    type StepUpTier
} from '@api/permission-vocabulary';

/**
 * The id of the rule that does `action` to `subject`: `readAll:Note`.
 *
 * The one spelling every list of rules uses — a role's expanded permissions, a credential's
 * `permissions`, an audit row's `permission`, the conformance fixtures. No two declared rules
 * share an id; that is checked when the file is read.
 *
 * @param action - a declared action, e.g. `readAll`
 * @param subject - the CASL subject the rule is about, e.g. `Note`
 */
export const ruleId = (action: string, subject: string): string => `${action}:${subject}`;

/**
 * The action vocabulary a declared RULE may carry, generated from `shared/authorization-keys.generated.yaml`'s
 * `actions:` so the type and the Zod schema below draw on the one list. `manage` is deliberately
 * absent: there is no wildcard of any kind, so nothing declares it as ITS action.
 *
 * @see docs/reference/permission-vocabulary.md#one-list-generated-twice
 */
export type {
    ActionOn,
    PermissionAction,
    PermissionRuleId,
    PermissionSetName,
    PermissionSubject,
    StepUpTier
} from '@api/permission-vocabulary';

/**
 * Runtime validator for {@link StepUpTier}, applied to the shared YAML's `stepUp` fields.
 * Circular at runtime: the generated list IS the YAML's `stepUp:` keys, so it narrows the type
 * and cannot refuse a tier the YAML declares.
 */
const stepUpTierSchema = z.enum(STEP_UP_TIERS);

/**
 * One declared rule: an action on a subject, narrowed by its conditions.
 *
 * `subject` is the CASL subject type — the concrete thing a rule is about. A module's folder is
 * plural; the subject is the singular type, so `readAll:Note` is a permission and `Note` is a
 * thing.
 */
export interface PermissionRule {
    /** The module that owns the rule; the one whose fragment declares it. */
    module: string;
    subject: PermissionSubject;
    action: PermissionAction;
    scope: AuthorizationScope;
    description: string;
    /**
     * Whether this rule demands a recently proved session, and how recently.
     *
     * On the RULE rather than on a route because the tier is a property of what the action IS:
     * erasing somebody's account deserves a fresh session wherever it is reached from, and a
     * second route reaching the same rule would otherwise have to remember. Absent for almost
     * everything — a challenge people learn to dismiss protects nothing.
     */
    stepUp?: StepUpTier;
    /**
     * The ABAC half: a filter fragment that must ALSO hold of the row, in the shape both
     * repositories already spread into a query. `$caller.<field>` is substituted from the
     * resolved caller; there is no expression language beyond that.
     */
    conditions?: Record<string, unknown>;
    /**
     * The `errors[].code` a refusal of THIS rule answers, in place of `requirePermission`'s generic
     * `FORBIDDEN`. Absent for almost every rule — a generic "you do not have permission" is the
     * right answer everywhere the caller genuinely lacks a role. A rule names its own code only where
     * the refusal has a more actionable reason than a missing permission (for example, a caller who
     * holds a staff role, just not this rule). The message is looked up as
     * `generic.error-<code, kebab-cased>` — the same locale key `FORBIDDEN` itself resolves to via
     * that same rule.
     * Checked against the generated error-code catalogue by
     * `tests/cross-cutting/authorization-keys.test.ts`, not here: this module is read at BOOT,
     * before `npm run regenerate`'s own `contracts:bundle` step (which loads this module
     * transitively, to build the sample client collections) has produced `@api/error-codes` yet —
     * a plain `string` here breaks that ordering cycle.
     */
    deniedCode?: string;
    /**
     * Which credentials may hold the rule. `false` for a rule no route a credential reaches asks
     * for, so one minted with it would hold something that grants nothing: no credential at all.
     * `{ notFor }` names the kinds that may not, and every other kind may. Absent means every kind
     * may — unless it is a platform rule or carries a `stepUp` tier, which a credential can never
     * satisfy.
     */
    credential?: false | { notFor: BearerCredentialKind[] };
}

/** Runtime shape for one entry of `shared/authorization-keys.generated.yaml`'s `rules` list. */
const permissionRuleSchema = z.object({
    module: z.string(),
    // Circular at runtime (the list is the YAML's own subjects); it only narrows the type.
    subject: z.enum(DECLARED_SUBJECTS),
    action: z.enum(PERMISSION_ACTIONS),
    scope: z.enum(AUTHORIZATION_SCOPES),
    description: z.string(),
    stepUp: stepUpTierSchema.optional(),
    conditions: z.record(z.string(), z.unknown()).optional(),
    deniedCode: z.string().optional(),
    credential: z
        .union([
            z.literal(false),
            z.object({ notFor: z.array(z.enum(BEARER_CREDENTIAL_KINDS)).min(1) }).strict()
        ])
        .optional()
}) satisfies z.ZodType<PermissionRule>;

/**
 * A named bundle of rules, declared by the module that owns them — a Solidus-style permission set (`NoteDisplay`).
 * A role lists sets and never a rule, so granting access reads as a decision about a job and
 * not about an action.
 */
export interface PermissionSet {
    name: PermissionSetName;
    module: string;
    description: string;
    /** The ids (`readAll:Note`) of the rules the set bundles. */
    rules: readonly string[];
}

/** Runtime shape for one entry of `shared/authorization-keys.generated.yaml`'s `sets` list. */
const permissionSetSchema = z.object({
    // Circular at runtime (the list is the YAML's own set names); it only narrows the type.
    name: z.enum(PERMISSION_SET_NAMES),
    module: z.string(),
    description: z.string(),
    rules: z.array(z.string())
}) satisfies z.ZodType<PermissionSet>;

/** A role the seeders create: the sets it lists, and the rules those sets expand to. Roles are data; the rules they name are not. */
export interface PresetRole {
    name: string;
    scope: AuthorizationScope;
    title: string;
    description: string;
    /** The names of the permission sets the role lists, as `shared/rules/authorization-roles.generated.yaml` writes them. */
    sets: readonly string[];
    /** The ids of every rule the role's sets bundle, expanded once when the file is read. */
    permissions: readonly string[];
    /**
     * `false` for a role no request may hand to an account — `system`, the actor background work
     * runs as. Absent means assignable.
     */
    assignable?: boolean;
}

/** Runtime shape for one entry of `shared/rules/authorization-roles.generated.yaml`'s `roles` list, before its sets are expanded. */
const presetRoleSchema = z.object({
    name: z.string(),
    scope: z.enum(AUTHORIZATION_SCOPES),
    title: z.string(),
    description: z.string(),
    sets: z.array(z.string()),
    assignable: z.boolean().optional()
});

/**
 * The three audience roles, in the order a request can grow out of them.
 *
 * Never stored and never granted: {@link audienceOf} picks one per request from the session and
 * the account's `verifiedAt`.
 */
export const AUDIENCE_NAMES = ['guest', 'unverified', 'customer'] as const;

/** One of {@link AUDIENCE_NAMES}. */
export type AudienceName = (typeof AUDIENCE_NAMES)[number];

/** An audience role as `shared/rules/authorization-roles.generated.yaml` declares it: a name for a list of sets. */
export interface AudienceRole {
    title: string;
    description: string;
    sets: readonly string[];
    /** The ids of every rule the audience's sets bundle, expanded once when the file is read. */
    permissions: readonly string[];
}

/** Runtime shape for one entry of `shared/rules/authorization-roles.generated.yaml`'s `audience` block, before its sets are expanded. */
const audienceRoleSchema = z.object({
    title: z.string(),
    description: z.string(),
    sets: z.array(z.string())
});

/**
 * The full shape of `shared/authorization-keys.generated.yaml`. `version` and `scopes` are validated for
 * shape (a malformed one should still fail loudly) even though only the rest is read downstream.
 * Exported so a unit test can assert on malformed fixtures directly, rather than reaching for the
 * private `readShared`/filesystem path this module resolves at import.
 */
export const keysDocumentSchema = z
    .object({
        version: z.number(),
        // The declared list may name an action no rule carries; the type lists only the carried ones.
        actions: z.array(z.string()),
        // Strings, like `actions`: an implying action no rule carries any more is harmless. A typo is
        // still refused, by the check below against the document's own `actions:` list.
        implies: z.record(z.string(), z.array(z.string())),
        scopes: z.record(z.enum(AUTHORIZATION_SCOPES), z.string()),
        rules: z.array(permissionRuleSchema),
        sets: z.array(permissionSetSchema)
    })
    .superRefine((document, context) => {
        for (const [staff, plain] of Object.entries(document.implies)) {
            for (const action of [staff, ...plain]) {
                if (!document.actions.includes(action))
                    context.addIssue({
                        code: 'custom',
                        path: ['implies', staff],
                        message: `implies names "${action}", which \`actions:\` does not declare`
                    });
            }
        }
    });

/** The full shape of `shared/rules/authorization-roles.generated.yaml`, before its sets are expanded. See {@link keysDocumentSchema}. */
export const rolesDocumentSchema = z.object({
    version: z.number(),
    roles: z.array(presetRoleSchema),
    // Built from AUDIENCE_NAMES and strict: an audience the code does not know is refused, not silently dropped.
    audience: z.strictObject(
        Object.fromEntries(AUDIENCE_NAMES.map((name) => [name, audienceRoleSchema])) as Record<
            AudienceName,
            typeof audienceRoleSchema
        >
    )
});

/** The repo-root `shared/` directory every authorization YAML file lives under. */
const SHARED = path.join(__dirname, '..', '..', 'shared');

/**
 * Parse one shared authorization file against `schema`, failing loudly and specifically.
 * A YAML syntax error surfaces
 * from `parse` itself; a shape error surfaces here, naming the file, the offending path and what
 * was expected, via {@link z.prettifyError}.
 * @param file - the filename under `shared/`
 * @param schema - the Zod schema the parsed document must satisfy
 * @throws Error naming `file` and every issue `schema` found
 */
const readShared = <T>(file: string, schema: z.ZodType<T>): T => {
    const parsed: unknown = parse(readFileSync(path.join(SHARED, file), 'utf8'));
    const result = schema.safeParse(parsed);

    if (!result.success) {
        throw new Error(
            `[permissions] shared/${file} does not match its schema:\n${z.prettifyError(result.error)}`
        );
    }

    return result.data;
};

/** The parsed, validated `authorization-keys.generated.yaml`. */
const keysDocument = readShared('authorization-keys.generated.yaml', keysDocumentSchema);

/** The parsed, validated `authorization-roles.generated.yaml`, its sets not yet expanded. */
const rolesDocument = readShared('rules/authorization-roles.generated.yaml', rolesDocumentSchema);

/** A declared rule together with its id — what every lookup below hands back. */
export interface DeclaredRule extends PermissionRule {
    /** `<action>:<subject>`, see {@link ruleId}. */
    id: PermissionRuleId;
}

/** Every declared rule, in the order the shared file lists them. */
export const PERMISSION_RULES: readonly DeclaredRule[] = keysDocument.rules.map((rule) => ({
    ...rule,
    /**
     * A string until the pair is looked up: the generated id list is the YAML's own, so no schema
     * could say more than this cast does. `tests/cross-cutting/permission-vocabulary.test.ts` pins it.
     */
    id: ruleId(rule.action, rule.subject) as PermissionRuleId
}));

/** Every declared rule, indexed by its id for {@link findRule}'s O(1) lookup. */
const byId = new Map<string, DeclaredRule>(PERMISSION_RULES.map((rule) => [rule.id, rule]));

if (byId.size !== PERMISSION_RULES.length) {
    throw new Error(
        '[permissions] shared/authorization-keys.generated.yaml declares two rules with one action and subject.'
    );
}

/** Every declared permission set, in the order the shared file lists them. */
export const PERMISSION_SETS: readonly PermissionSet[] = keysDocument.sets;

/** Every declared set, indexed by name for {@link expandSets}. */
const setsByName = new Map<string, PermissionSet>(PERMISSION_SETS.map((set) => [set.name, set]));

for (const set of PERMISSION_SETS) {
    const undeclared = set.rules.filter((id) => !byId.has(id));

    if (undeclared.length > 0) {
        throw new Error(
            `[permissions] set "${set.name}" lists rules no module declares: ${undeclared.join(', ')}.`
        );
    }
}

/**
 * Which plain actions an action also answers — the `implies:` block of
 * `shared/authorization-keys.generated.yaml`: a staff action its plain one, and a customer's
 * `write` its `read`. The ability emits the implied rule beside the declared one, so one query
 * serves a customer's own rows and a staff member's every row, while a route guard asking for the
 * staff action is still not opened by the own-rows rule.
 */
export const IMPLIED_ACTIONS: Readonly<Record<string, readonly string[]>> = keysDocument.implies;

/**
 * The rule ids a list of set names expands to, each once.
 *
 * @param owner - what lists the sets (a role name), for the error message
 * @param names - the permission sets, as the roles file writes them
 * @throws Error when a name is not a declared set — a typo would otherwise read as a role that
 *   grants nothing
 */
const expandSets = (owner: string, names: readonly string[]): string[] => [
    ...new Set(
        names.flatMap((name) => {
            const set = setsByName.get(name);

            if (!set) {
                throw new Error(
                    `[permissions] "${owner}" lists the set "${name}", which no module declares.`
                );
            }

            return set.rules;
        })
    )
];

/**
 * A fingerprint of a permission-rule set, for the abilities' cache-busting `version`.
 *
 * A plain COUNT (the previous version of this) cannot tell "the same 40 rules" from "40 DIFFERENT
 * rules" — a rule rename or a rule-for-rule swap leaves the length untouched, so a client's cached
 * rules would silently go stale. Hashing the sorted rule names instead catches any change to the
 * SET: sorted first, so declaring the same rules in a different order (a YAML edit that reorders
 * without adding or removing anything) is not itself a version bump.
 *
 * `sha256`, node's own — not reimplemented — over the newline-joined, sorted names; the first 4
 * bytes of the digest, read as an unsigned integer, are enough entropy for a cache key that only
 * ever needs to change or not, never to be collision-proof against an adversary.
 * https://nodejs.org/api/crypto.html#cryptocreatehashalgorithm-options
 *
 * @param ids - the declared rules' ids
 * @returns a non-negative integer, stable under reordering, that changes when the SET changes
 */
export const permissionModelVersion = (ids: readonly string[]): number => {
    const digest = createHash('sha256').update(ids.toSorted().join('\n')).digest();
    return digest.readUInt32BE(0);
};

/** Every preset role, read once at import — fixed data, not a runtime-editable set; see this module's own docblock. */
export const PRESET_ROLES: readonly PresetRole[] = rolesDocument.roles.map((role) => ({
    ...role,
    permissions: expandSets(role.name, role.sets)
}));

/**
 * The audience roles, read once at import. The rules every request holds before a staff role is
 * added: a stranger's, a signed-in account's with an unproven address, and one with a proven one.
 */
export const AUDIENCE_ROLES: Readonly<Record<AudienceName, AudienceRole>> = {
    guest: {
        ...rolesDocument.audience.guest,
        permissions: expandSets('guest', rolesDocument.audience.guest.sets)
    },
    unverified: {
        ...rolesDocument.audience.unverified,
        permissions: expandSets('unverified', rolesDocument.audience.unverified.sets)
    },
    customer: {
        ...rolesDocument.audience.customer,
        permissions: expandSets('customer', rolesDocument.audience.customer.sets)
    }
};

/**
 * Is `name` one of the computed audience roles rather than a stored staff role? A staff role is
 * what a membership holds; an audience is never granted, so this is how a grant or a test persona
 * tells the two apart.
 *
 * @param name - a role or audience name
 */
export const isAudienceName = (name: string): name is AudienceName =>
    (AUDIENCE_NAMES as readonly string[]).includes(name);

/**
 * Which audience a request belongs to.
 *
 * Computed, never stored: no session is a `guest`, a session whose account has no `verifiedAt` is
 * `unverified`, and one that has it is a `customer` — staff included.
 *
 * @param context - the resolved session, or `undefined` for a request with none
 */
export const audienceOf = (context: Pick<AuthContext, 'verified'> | undefined): AudienceName => {
    if (!context) return 'guest';

    return context.verified ? 'customer' : 'unverified';
};

/** What every caller of {@link findRole} actually reads off its result. */
export type RoleLookup = Pick<PresetRole, 'name' | 'scope' | 'permissions' | 'assignable'>;

/** Every preset role, indexed by name for {@link findRole}'s O(1) lookup. */
const byRoleName = new Map<string, RoleLookup>(PRESET_ROLES.map((role) => [role.name, role]));

/**
 * A preset role by name, or `undefined` — a plain lookup, not an assertion.
 *
 * Left as `undefined` here rather than thrown, because the two callers need different errors:
 * {@link permissionsOfRole} throws a name-only message, a grants service's `validateGrant`
 * throws a scope-aware one. Neither treats a miss as anything but a mistake — roles are fixed
 * data (see this module's own docblock), so an unknown name is never a role this deployment
 * simply hasn't heard of yet.
 */
export const findRole = (name: string): RoleLookup | undefined => byRoleName.get(name);

/**
 * The rules a role holds, by id.
 *
 * @throws Error when no role of that name is declared — a caller resolved to a role nothing
 *   defines would be denied everything, which reads as a permissions bug and is really a typo.
 */
export const permissionsOfRole = (name: string): readonly string[] => {
    const role = findRole(name);

    if (!role) {
        throw new Error(
            `[permissions] "${name}" is not a declared role. ` +
                `Declare it in a module's authorization-roles.yaml or in shared/rules/authorization-roles.root.yaml, then run npm run regenerate; or correct the caller's role.`
        );
    }

    return role.permissions;
};

/**
 * The caller a request with no session is evaluated as.
 *
 * A value in the model rather than a null branch: `guest` is an audience role like any other,
 * declared in `shared/rules/authorization-roles.generated.yaml`, so "what may a stranger do" is answered in the
 * same file and by the same evaluator as every other role. Tenant scope, because an
 * unauthenticated request never acts over the installation — a stranger still browses the one
 * site, `DEPLOYMENT_TENANT_ID`.
 */
export const anonymousCaller = (): Caller => ({
    id: null,
    tenantId: DEPLOYMENT_TENANT_ID,
    scope: 'tenant',
    permissions: AUDIENCE_ROLES.guest.permissions,
    unrestricted: false,
    system: false
});

/** A declared rule by id, or `undefined`. Wildcards are not declared rules and never resolve. */
export const findRule = (id: string): DeclaredRule | undefined => byId.get(id);

/**
 * Narrows a stored or computed string to a declared rule id. For the data boundary: a database
 * row or a joined string reaching the typed {@link heldRules} set, which refuses a plain `string`.
 *
 * @param id - any string
 */
export const isRuleId = (id: string): id is PermissionRuleId => byId.has(id);

/**
 * Refuse a rule no module declares — on ASSIGNMENT and at route mount, not at check time.
 *
 * At check time an undeclared rule is merely inert, which reads as a role that grants nothing and
 * looks like a role that grants something. Failing where the grant or the guard is written is the
 * only place the mistake is still attached to whoever made it.
 *
 * @param action - the action the guard or grant asks for
 * @param subject - the subject it asks about
 * @returns the declared rule
 * @throws Error when no module declares a rule for that action and subject
 */
export const assertDeclared = (action: string, subject: string): DeclaredRule => {
    const declared = byId.get(ruleId(action, subject));

    if (declared) {
        return declared;
    }

    throw new Error(
        `[permissions] "${ruleId(action, subject)}" is not declared in shared/authorization-keys.generated.yaml. ` +
            `Roles are data; permissions are code — declare the rule beside its module's routes first.`
    );
};

/**
 * Every rule a caller holds in a scope: their audience's, plus their staff role's.
 *
 * Tenant:   the audience role's rules UNIONED with the staff role's — signing in may only ever
 *           widen what a person can see. Without the union a role is free to hold nothing a visitor
 *           holds, and `accessibleBy` then compiles an empty-result filter for a collection the
 *           same person could read while logged out: a public list disappearing on login,
 *           reported as an empty list rather than as a refusal.
 * Platform: the platform role's rules alone. Folding bare tenant rules into a PLATFORM caller is the
 *           privilege confusion the two-scope split exists to prevent — an operator administers
 *           the installation and reads no site's rows.
 *
 * Exported for a credential module's own checks — the one at creation and the one after its
 * owner's role changes: both re-derive what the role grants rather than trust a cached list, the
 * same "never trust a cached list" shape this file's own callers already need.
 *
 * @param roleName - the staff role held in this scope, or `null` for none
 * @param scope - which world the rules are for
 * @param audience - the request's audience; `guest` when none is given, which is the baseline every credential gets
 */
export const keysInScope = (
    roleName: string | null,
    scope: AuthorizationScope,
    audience: AudienceName = 'guest'
): readonly string[] => {
    const held = roleName ? permissionsOfRole(roleName) : [];

    if (scope !== 'tenant') {
        return held;
    }

    return [...new Set([...AUDIENCE_ROLES[audience].permissions, ...held])];
};

/**
 * `SYSTEM_ACTOR`'s id — hoisted above its own declaration so {@link assembleCaller} can compute
 * `Caller.system` without forward-referencing the constant it belongs to.
 */
const SYSTEM_ACTOR_ID = 'system';

/**
 * Assemble a `Caller` from its raw fields, `unrestricted` computed rather than trusted —
 * the one shape `callerInScope`'s two branches below build, and a credential resolver
 * builds for a key on every use.
 *
 * @param id - who they are, `null`/`undefined` for a stranger
 * @param tenantId - the site this caller acts in, or `null` for a platform caller
 * @param scope - which of the two worlds this caller acts in
 * @param permissions - every rule this caller currently holds in `scope`
 */
export const assembleCaller = (
    id: string | null | undefined,
    tenantId: string | null,
    scope: AuthorizationScope,
    permissions: readonly string[]
): Caller => {
    const assembled = {
        id,
        tenantId,
        scope,
        permissions,
        unrestricted: holdsEveryDeclaredRule(scope, permissions),
        system: id === SYSTEM_ACTOR_ID
    };
    /**
     * `tenantId` and `scope` are correlated by every caller of this function (`null` only ever
     * paired with 'platform', a site id only ever paired with 'tenant') — a correlation runtime
     * code guarantees but the type checker cannot see across four independent parameters.
     */
    return assembled as Caller;
};

/**
 * The `Caller` an `AuthContext` becomes in a named scope — the primitive {@link callerForSubject}
 * resolves through.
 *
 * Overloaded on `scope`, because the argument already decides the arm: a literal `'tenant'` gets a
 * `TenantCaller` whose `tenantId` is a `string`, so a caller built for a site needs no narrowing
 * back. A `scope` only known at runtime still gets the union.
 *
 * @param context - the resolved session
 * @param scope - which of the two worlds this request acts in
 */
export function callerInScope(context: AuthContext, scope: 'tenant'): TenantCaller;
export function callerInScope(context: AuthContext, scope: 'platform'): PlatformCaller;
export function callerInScope(context: AuthContext, scope: AuthorizationScope): Caller;
export function callerInScope(context: AuthContext, scope: AuthorizationScope): Caller {
    /**
     * Platform scope is tenant-less by definition; carrying a tenantId here would let a platform
     * rule be narrowed by a site it does not belong to.
     */
    const tenantId = scope === 'platform' ? null : context.tenantId;
    const held = scope === 'platform' ? context.roles.platform : context.roles.tenant;
    /**
     * A staff role grants nothing until an authenticator app is armed: the account keeps what its
     * audience holds (a customer's own rows) and can enrol, nothing more.
     */
    const owned = keysInScope(staffRoleWithheld(context) ? null : held, scope, audienceOf(context));
    return assembleCaller(context.id, tenantId, scope, cappedByToken(context, scope, owned));
}

/**
 * A personal token's rules: what its owner holds right now, intersected with what the token was
 * made with, plus the baseline every credential gets (the guest rules). The one place the cap is
 * applied, so a guard and a read rebuilding the caller per subject both see it. Rule ids are
 * compared literally, the test creation makes (`heldRules`). A token never acts over the
 * installation, so platform scope is empty.
 *
 * @param context - the resolved context; a session has no `tokenRules` and keeps `owned` whole
 * @param scope - which of the two worlds the caller is built for
 * @param owned - every rule the owner holds in `scope` at this moment
 */
const cappedByToken = (
    context: AuthContext,
    scope: AuthorizationScope,
    owned: readonly string[]
): readonly string[] => {
    const { tokenRules } = context;
    if (tokenRules === undefined) return owned;
    if (scope === 'platform') return [];
    return [
        ...new Set([...owned.filter((id) => tokenRules.includes(id)), ...keysInScope(null, scope)])
    ];
};

/**
 * Whether the account's staff role is switched off for want of an authenticator app.
 *
 * Staff means a role in either scope (the same test the session idle check uses). Every staff role
 * reads customer personal data, so password-only staff is the gap NIST 800-53 IA-2(1) and ASVS
 * 6.3.3 close. The role is read fresh with the factor on every request: a role granted to an
 * account without one is withheld on its very next request, and no session needs revoking.
 * Email codes do not count (ASVS 6.3.6). The system actor is no person.
 *
 * @param context - the resolved session
 */
export const staffRoleWithheld = (
    context: Pick<AuthContext, 'id' | 'roles' | 'authenticatorArmed'>
): boolean =>
    context.id !== SYSTEM_ACTOR_ID &&
    !context.authenticatorArmed &&
    (context.roles.tenant !== null || context.roles.platform !== null);

/**
 * Which scope a SUBJECT's rows live in, read from the rules that declare it.
 *
 * A scope-narrowing rule knows its subject (`Note`, `Locale`) but no single rule, so this is how
 * it reaches a caller. Defaults to `tenant` for a subject nothing declares — the narrower of the
 * two, so an unknown subject is restricted rather than opened.
 */
const scopeOfSubject = (subject: PermissionSubject): AuthorizationScope =>
    // `Object.is`, not `===`: with one subject declared (a build with no module) `===` is a constant.
    PERMISSION_RULES.find((entry) => Object.is(entry.subject, subject))?.scope ?? 'tenant';

/** The `Caller` an `AuthContext` becomes for a SUBJECT's rows — see {@link scopeOfSubject}. */
export const callerForSubject = (context: AuthContext, subject: PermissionSubject): Caller =>
    callerInScope(context, scopeOfSubject(subject));

/**
 * Every rule declared in one scope that a role has to hold itself — the set a caller must hold
 * entirely to count as unrestricted, now that no single wildcard token stands in for it. The
 * `customer` audience's rules are left out: every signed-in account gets them from its audience, so
 * a role listing them would say nothing, and an `admin` whose address is unproven must not stop
 * being unrestricted. Computed once: `PERMISSION_RULES` is fixed for the process's lifetime.
 */
const declaredRulesOfScope = new Map<AuthorizationScope, readonly string[]>(
    AUTHORIZATION_SCOPES.map((scope) => [
        scope,
        PERMISSION_RULES.filter(
            (entry) =>
                entry.scope === scope && !AUDIENCE_ROLES.customer.permissions.includes(entry.id)
        ).map((entry) => entry.id)
    ])
);

/**
 * Holds every rule a scope declares — the property "unrestricted" actually tests, independent of
 * any particular `Caller` shape. `assembleCaller` calls this directly (a `Caller` isn't built yet
 * at that point — this is what its own `unrestricted` field is filled from). Role names are data a
 * deployment may rename, so the audit trail and domain code read `caller.unrestricted` rather
 * than comparing a name.
 */
const holdsEveryDeclaredRule = (
    scope: AuthorizationScope,
    permissions: readonly string[]
): boolean => {
    const held = new Set(permissions);
    const declared = declaredRulesOfScope.get(scope) ?? [];
    /**
     * A scope with nothing declared makes nobody unrestricted — `every` over an empty list is
     * vacuously true, which would mark every caller in it as an admin.
     */
    return declared.length > 0 && declared.every((key) => held.has(key));
};

/**
 * The application acting on nobody's behalf — a sweep, a job, a domain event with no request
 * behind it.
 *
 * Unrestricted inside the site, because that is what these jobs do: an inactive account
 * is reaped regardless of whose it is, and narrowing the read to "own rows" would
 * make the sweep find nothing and report success. Its id is `system` rather than a user's, which
 * is the same word the audit trail already uses for the actor on these paths.
 *
 * Its role is its own, `system`, not `admin`, so a background job's audit row never reads as an
 * admin's. `system` in `authorization-roles.generated.yaml` aliases `admin`'s permission list through a YAML
 * anchor, unrestricted for the same reason and kept from drifting by construction, while staying an
 * identity `isSystemActor` can name apart from a real one.
 *
 * It is a value here rather than a caller assembled at each site because that is exactly the kind
 * of thing that gets assembled slightly differently the third time.
 */
export const SYSTEM_ACTOR: AuthContext = {
    id: SYSTEM_ACTOR_ID,
    email: 'system@localhost',
    username: 'system',
    roles: { tenant: 'system', platform: null },
    tenantId: DEPLOYMENT_TENANT_ID,
    authTime: 0,
    amr: [],
    twoFactorArmed: false,
    authenticatorArmed: false,
    verified: true
};

/**
 * Is this caller the application acting on nobody's behalf, rather than a real account?
 *
 * `SYSTEM_ACTOR` carries `roles.tenant: 'system'`, unrestricted like `admin` — a caller asking "is
 * this a REQUEST a human made" (a lifecycle rule narrower for a background job than for an admin,
 * an audit trail distinguishing "an operator did this" from "a sweep did") needs the identity
 * question, not the scope one: the `system` ROLE is only ever unrestricted the same way `admin` is,
 * never proof of anything on its own. `id` alone: nothing
 * else on `SYSTEM_ACTOR` is unique to it, and a real account's id never collides with the literal
 * `'system'`.
 * @param caller - the caller to ask about, or `undefined` for an unauthenticated request
 */
export const isSystemActor = (caller: AuthContext | undefined): boolean =>
    caller?.id === SYSTEM_ACTOR_ID;

/**
 * The {@link CallerContext} a cron job hands `recordAudit` for a write nobody at the keyboard
 * asked for — a reaper's own hard delete, not an admin's. `caller` is {@link SYSTEM_ACTOR}'s, so
 * the resulting row's `actorRole` reads the same "unrestricted" way an admin's would; nothing
 * else on `CallerContext` is filled in, since a cron job has no IP, user agent or request id.
 *
 * @param subject - the entity being audited, e.g. `'User'` — picks tenant or platform scope the
 * same way {@link callerForSubject} does for the write itself
 */
export const systemCallerContext = (subject: PermissionSubject): CallerContext => ({
    caller: callerForSubject(SYSTEM_ACTOR, subject),
    // Nobody answered: a job is not a person who said no (a lost event emits from here).
    analyticsConsent: undefined
});

/**
 * Is this ROLE unrestricted in its scope — the audit trail's word for "admin"?
 *
 * Roles are data a deployment may rename or add to; the trail's vocabulary is closed and its
 * values outlive them. So the question asked of a role name is never "is it called admin" but
 * "does it hold every rule its scope declares", which stays true through any renaming.
 *
 * @param name - a role name, or `null`/`undefined` for an account with none in that scope
 * @param scope - which world the question is about; the site unless stated
 */
export const isUnrestrictedRole = (
    name: string | null | undefined,
    scope: AuthorizationScope = 'tenant'
): boolean => (name ? holdsEveryDeclaredRule(scope, permissionsOfRole(name)) : false);
