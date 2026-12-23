/**
 * The two shared artefacts are internally consistent, and every preset role is expressible.
 *
 * The conformance suite next door proves the two backends AGREE. This proves the files they both
 * read are not nonsense in the first place — a preset role naming a set nobody declares seeds a
 * shop whose staff silently cannot work, and the shape of that failure is a role that looks
 * populated and grants nothing.
 *
 * `assertDeclared` is the runtime half of the same rule and refuses the mistake where the grant is
 * MADE. This is the half that catches it before anyone runs anything.
 */

import { isDeepStrictEqual } from 'node:util';

import {
    AUDIENCE_NAMES,
    AUDIENCE_ROLES,
    assertDeclared,
    findRule,
    IMPLIED_ACTIONS,
    isUnrestrictedRole,
    PERMISSION_RULES,
    PERMISSION_SETS,
    PRESET_ROLES,
    ruleId,
    type RoleLookup
} from '@kernel/permissions';
import { BEARER_CREDENTIAL_KINDS, type BearerCredentialKind } from '@kernel/authentication';
import { ERROR_CODES } from '@api/error-codes';

/** Every permission rule id the code declares. */
const declared = new Set(PERMISSION_RULES.map((rule) => rule.id));

/** One role lookup per audience name. */
const audiences: RoleLookup[] = AUDIENCE_NAMES.map((name) => ({
    name,
    scope: 'tenant',
    permissions: AUDIENCE_ROLES[name].permissions
}));

/** Every role whose permission keys must be declared: presets plus audiences. */
const roles: RoleLookup[] = [...PRESET_ROLES, ...audiences];

describe('the declared rules', () => {
    it('are unique by action and subject', () => {
        expect(declared.size).toBe(PERMISSION_RULES.length);
    });

    it('carry an id that is their action and subject', () => {
        for (const rule of PERMISSION_RULES) {
            expect(rule.id).toBe(`${rule.action}:${rule.subject}`);
        }
    });

    it('have a PascalCase subject and a lower-case action that may end in All, because ids are stored in credentials', () => {
        for (const rule of PERMISSION_RULES) {
            expect(rule.subject).toMatch(/^[A-Z][A-Za-z]*$/);
            expect(rule.action).toMatch(/^[a-z]+(All)?$/);
        }
    });

    it('never put self or any in a name', () => {
        for (const rule of PERMISSION_RULES) {
            expect(rule.id).not.toMatch(/\b(self|any)\b/i);
        }
    });

    it('name a deniedCode some module actually declares', () => {
        const undeclared = PERMISSION_RULES.filter(
            ({ deniedCode }) => deniedCode && !Object.hasOwn(ERROR_CODES, deniedCode)
        );

        expect(undeclared.map(({ id }) => id)).toEqual([]);
    });

    it('has staff actions ending in All, each implying the plain action it extends', () => {
        const staffActions = Object.entries(IMPLIED_ACTIONS).filter(
            ([action]) => action !== 'write'
        );

        expect(staffActions.length).toBeGreaterThan(0);
        for (const [staff, plain] of staffActions) {
            expect(staff).toMatch(/^[a-z]+All$/);
            expect(plain).toEqual([staff.replace(/All$/, '')]);
        }
    });
});

/** The rule fields the `write` invariant reads; a fixture row needs no more. */
interface WriteCheckRule {
    id: string;
    action: string;
    subject: string;
    conditions?: Record<string, unknown>;
    credential?: false | { notFor: BearerCredentialKind[] };
}

/** Subjects whose plain `read` is a staff "every row" check, which `holds` answers without conditions. */
const STAFF_READ_SUBJECTS = new Set(['Return', 'TaxRule', 'Translation', 'InvoicingSetting']);

/** The credential kinds a rule's mark refuses: all of them for `false`, the named ones for `notFor`, none unmarked. */
const refusedKinds = (rule: WriteCheckRule): readonly BearerCredentialKind[] =>
    rule.credential === false ? BEARER_CREDENTIAL_KINDS : (rule.credential?.notFor ?? []);

/**
 * The ids of the `write` rules that break the verb's contract: no `read` beside it with the same
 * conditions, no own-rows condition, a subject whose plain `read` is a staff check, or a `write` that
 * does not refuse every kind its `read` refuses (the implied `read` would reach it).
 *
 * @param rules - the rules to check
 * @returns the offending rule ids, in order
 */
const brokenWriteRules = (rules: readonly WriteCheckRule[]): string[] =>
    rules
        .filter(({ action }) => action === 'write')
        .filter((rule) => {
            const read = rules.find((other) => other.id === `read:${rule.subject}`);

            return (
                !read ||
                !isDeepStrictEqual(read.conditions, rule.conditions) ||
                rule.conditions?.userId !== '$caller.id' ||
                STAFF_READ_SUBJECTS.has(rule.subject) ||
                refusedKinds(read).some((kind) => !refusedKinds(rule).includes(kind))
            );
        })
        .map(({ id }) => id);

describe('a `write` rule', () => {
    it('answers its own `read` with the same conditions, on an own-rows subject, marked as that `read` is', () => {
        expect(brokenWriteRules(PERMISSION_RULES)).toEqual([]);
    });

    it('is caught by each of the ways it can be wrong (a canary, so the real check cannot pass empty)', () => {
        const own = { userId: '$caller.id' };
        const rules: WriteCheckRule[] = [
            { id: 'read:Good', action: 'read', subject: 'Good', conditions: own },
            { id: 'write:Good', action: 'write', subject: 'Good', conditions: own },
            { id: 'write:NoRead', action: 'write', subject: 'NoRead', conditions: own },
            {
                id: 'read:OtherConditions',
                action: 'read',
                subject: 'OtherConditions',
                conditions: { active: true }
            },
            {
                id: 'write:OtherConditions',
                action: 'write',
                subject: 'OtherConditions',
                conditions: own
            },
            { id: 'read:NoOwner', action: 'read', subject: 'NoOwner' },
            { id: 'write:NoOwner', action: 'write', subject: 'NoOwner' },
            { id: 'read:Return', action: 'read', subject: 'Return', conditions: own },
            { id: 'write:Return', action: 'write', subject: 'Return', conditions: own },
            {
                id: 'read:Marked',
                action: 'read',
                subject: 'Marked',
                conditions: own,
                credential: false
            },
            { id: 'write:Marked', action: 'write', subject: 'Marked', conditions: own },
            {
                id: 'read:KeyOnly',
                action: 'read',
                subject: 'KeyOnly',
                conditions: own,
                credential: { notFor: ['api_key'] }
            },
            { id: 'write:KeyOnly', action: 'write', subject: 'KeyOnly', conditions: own },
            {
                id: 'read:KeyOnlyBoth',
                action: 'read',
                subject: 'KeyOnlyBoth',
                conditions: own,
                credential: { notFor: ['api_key'] }
            },
            {
                id: 'write:KeyOnlyBoth',
                action: 'write',
                subject: 'KeyOnlyBoth',
                conditions: own,
                credential: { notFor: ['api_key'] }
            },
            {
                id: 'read:WrongKind',
                action: 'read',
                subject: 'WrongKind',
                conditions: own,
                credential: { notFor: ['api_key'] }
            },
            {
                id: 'write:WrongKind',
                action: 'write',
                subject: 'WrongKind',
                conditions: own,
                credential: { notFor: ['personal_token'] }
            },
            {
                id: 'read:WholeThenPart',
                action: 'read',
                subject: 'WholeThenPart',
                conditions: own,
                credential: false
            },
            {
                id: 'write:WholeThenPart',
                action: 'write',
                subject: 'WholeThenPart',
                conditions: own,
                credential: { notFor: ['api_key'] }
            },
            {
                id: 'read:MarkedBoth',
                action: 'read',
                subject: 'MarkedBoth',
                conditions: own,
                credential: false
            },
            {
                id: 'write:MarkedBoth',
                action: 'write',
                subject: 'MarkedBoth',
                conditions: own,
                credential: false
            }
        ];

        expect(brokenWriteRules(rules)).toEqual([
            'write:NoRead',
            'write:OtherConditions',
            'write:NoOwner',
            'write:Return',
            'write:Marked',
            'write:KeyOnly',
            'write:WrongKind',
            'write:WholeThenPart'
        ]);
    });
});

describe('the permission sets', () => {
    it('are named once, in PascalCase', () => {
        const names = PERMISSION_SETS.map((set) => set.name);

        expect(new Set(names).size).toBe(names.length);
        for (const name of names) expect(name).toMatch(/^[A-Z][A-Za-z]+$/);
    });

    it("bundle only rules some module declares, and each rule of the set's own module", () => {
        for (const set of PERMISSION_SETS) {
            for (const id of set.rules) {
                expect(findRule(id)?.module).toBe(set.module);
            }
        }
    });

    it('leave no declared rule outside every set, since a rule no set bundles grants nothing', () => {
        const bundled = new Set(PERMISSION_SETS.flatMap((set) => set.rules));

        expect([...declared].filter((id) => !bundled.has(id))).toEqual([]);
    });
});

describe('the preset roles', () => {
    it.each(roles.map((role) => [role.name, role] as const))(
        '%s holds only rules some module declares',
        (_name, role) => {
            for (const id of role.permissions) {
                const [action, subject] = id.split(':', 2);
                expect(() => assertDeclared(action, subject)).not.toThrow();
            }
        }
    );

    it.each(roles.map((role) => [role.name, role] as const))(
        '%s holds only rules from its own scope',
        (_name, role) => {
            for (const id of role.permissions) {
                expect(findRule(id)?.scope).toBe(role.scope);
            }
        }
    );

    it('include exactly two unrestricted TENANT roles: admin, and the system actor that aliases it', () => {
        const unrestricted = PRESET_ROLES.filter(
            (role) => role.scope === 'tenant' && isUnrestrictedRole(role.name, role.scope)
        );

        /**
         * `system` lists `admin`'s own sets via a YAML alias in `authorization-roles.generated.yaml`, so it
         * is unrestricted for the identical reason and can never drift from it — see
         * `kernel/permissions.ts`'s `SYSTEM_ACTOR`.
         */
        expect(unrestricted.map((role) => role.name)).toEqual(['admin', 'system']);
    });

    /**
     * "Unrestricted" is a derived fact — holds every rule its own scope currently declares — not
     * a token, so it can be trivially true where a scope declares very few rules. `operator` is
     * the honest example: platform scope has exactly one declared rule today
     * (`read:ObservabilitySnapshot`), so holding it alone already satisfies "every platform
     * rule". That is NOT the same claim as "operator is a super-admin" — `operator` still holds no
     * tenant rule, so it cannot touch a single site's content, which is the invariant that
     * actually matters and is asserted elsewhere (`shared/rules/authorization-roles.generated.yaml`'s own
     * description, and the contract suite). This pins today's fact so a second platform rule being
     * declared — which would make it false — is a deliberate change to notice, not a surprise.
     */
    it('marks operator unrestricted in platform scope, today — one declared platform rule', () => {
        const platformRules = PERMISSION_RULES.filter((rule) => rule.scope === 'platform');
        expect(platformRules).toHaveLength(1);
        expect(isUnrestrictedRole('operator', 'platform')).toBe(true);
    });
});

describe('assertDeclared', () => {
    it('refuses a rule no module declares', () => {
        expect(() => assertDeclared('publish', 'Product')).toThrow(/not declared/);
    });

    it('refuses a plausible near-miss rather than guessing', () => {
        expect(() => assertDeclared('read', 'Products')).toThrow(/not declared/);
    });

    it('returns the declared rule for one that exists', () => {
        expect(assertDeclared('read', 'Note').id).toBe(ruleId('read', 'Note'));
    });
});
