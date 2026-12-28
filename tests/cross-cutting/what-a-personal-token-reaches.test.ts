// requires-module: personal-tokens, notes, users, locales, webhooks, audit-logs
/**
 * @module
 * What a personal token reaches, for each kind of owner: one token holding EVERY rule that owner
 * may put on one, sent to every mounted route that has an identity guard or a permission.
 *
 * - **Reached** (any answer but 401 and 403, as `authorization-contract.test.ts` judges) must equal a
 *   list written here by hand per owner, `METHOD /path`. A route that opens or closes for a token
 *   changes a list on purpose.
 * - **Closed** routes are named below by reason: session-only (account security, keys, tokens), a
 *   step-up rule (erase a user, assign or revoke a role) and a platform rule. A route in neither
 *   list is a failure that asks for a decision.
 *
 * The Account group (`read:Account`, `write:Account`) is in every owner's reached list: the ten
 * routes of the person's own account, which every audience holds.
 *
 * @see docs/understand/security-m2m.md#a-personal-token-is-you
 */

import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAsRole } from '@tests/http';
import { everyMountedRoute } from '@tests/contract-routes';
import { identityGuardIndex } from '@tests/routes';
import { callerAs } from '@tests/callers';
import { accessService, DEPLOYMENT_TENANT_SLUG } from '@modules/access';
import { userRepository } from '@modules/users/tests/factories';
import { PERMISSION_RULES } from '@kernel/permissions';
import { mayHoldOnCredential } from '@kernel/ability';
import { personalTokenFor, personalTokensModule } from '@modules/personal-tokens/tests/factories';

setupTestDb();
personalTokensModule.onRegistered?.();

beforeEach(async () => {
    await accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, 'Personal token sweep site');
});

/** Every note route: a token holding the four own-rows rules on `Note`. */
const NOTES = [
    'POST /notes/search',
    'GET /notes/',
    'POST /notes/',
    'PUT /notes/:id',
    'PATCH /notes/:id',
    'POST /notes/:id/publish',
    'POST /notes/:id/archive',
    'POST /notes/:id/unarchive',
    'DELETE /notes/:id',
    'PUT /notes/:id/cover'
];

/** Every locale and translation route: a token holding `create`, `update` and `delete` on `Locale` and `read`, `update` on `Translation`. */
const LOCALES = [
    'POST /locales/',
    'PUT /locales/:locale',
    'PATCH /locales/:locale',
    'POST /locales/:locale/activate',
    'POST /locales/:locale/deactivate',
    'DELETE /locales/:locale',
    'GET /locales/:locale/entries',
    'GET /locales/:locale/apps/:app/entries',
    'POST /locales/:locale/apps/:app/entries',
    'PUT /locales/:locale/apps/:app/entries',
    'PATCH /locales/:locale/apps/:app/entries',
    'GET /locales/:locale/apps/:app/entries/:entryId',
    'PUT /locales/:locale/apps/:app/entries/:entryId',
    'DELETE /locales/:locale/apps/:app/entries/:entryId',
    'GET /locales/translations/:entityType/:id',
    'PUT /locales/translations/:entityType/:id',
    'PATCH /locales/translations/:entityType/:id'
];

/** Every webhook route: a token holding `read`, `create`, `update` and `delete` on `WebhookSubscription`. */
const WEBHOOKS = [
    'GET /webhooks/subscriptions',
    'POST /webhooks/subscriptions',
    'GET /webhooks/subscriptions/:id',
    'PUT /webhooks/subscriptions/:id',
    'PATCH /webhooks/subscriptions/:id',
    'DELETE /webhooks/subscriptions/:id',
    'POST /webhooks/subscriptions/:id/enable',
    'POST /webhooks/subscriptions/:id/disable',
    'POST /webhooks/subscriptions/:id/secrets',
    'DELETE /webhooks/subscriptions/:id/secrets/:secretId',
    'GET /webhooks/deliveries',
    'GET /webhooks/deliveries/:id',
    'POST /webhooks/deliveries/:id/replay',
    'GET /webhooks/events'
];

/** The user routes `read:User` and `update:User` open: search, list, read one, replace and patch. */
const USERS_READ_UPDATE = [
    'POST /users/search',
    'GET /users/',
    'GET /users/:id',
    'PUT /users/:id',
    'PATCH /users/:id'
];

/** Every user route a token can hold the rule for: the above, plus `create:User` and `ban:User`. */
const USERS_NO_STEP_UP = [
    ...USERS_READ_UPDATE,
    'POST /users/',
    'POST /users/:id/activate',
    'POST /users/:id/deactivate'
];

/** The routes `read:Account` and `write:Account` open: the owner's own profile, sessions, export status, email doors and consultations. */
const ACCOUNT_GROUP = [
    'GET /account/',
    'PUT /account/',
    'PATCH /account/',
    'DELETE /account/email-change',
    'POST /account/email-change/resend',
    'GET /account/sessions',
    'GET /account/sessions/:sessionId',
    'POST /account/email-verification/resend',
    'GET /account/export',
    'GET /account/consultations'
];

/** What each kind of owner's token reaches, written out per owner and never read back from a run. */
const REACHED: Record<string, readonly string[]> = {
    // `read:Locale` is the one rule a stranger holds and no route asks for.
    unverified: [...ACCOUNT_GROUP],
    customer: [...ACCOUNT_GROUP],
    // A staff role counts only with an authenticator app armed: this manager has none, so holds the customer's rules and nothing more.
    'manager without an app': [...ACCOUNT_GROUP],
    manager: [...ACCOUNT_GROUP, ...NOTES, ...LOCALES, ...WEBHOOKS],
    support: [...ACCOUNT_GROUP, ...NOTES, ...USERS_READ_UPDATE],
    editor: [...ACCOUNT_GROUP, ...NOTES, ...LOCALES],
    moderator: [...ACCOUNT_GROUP, ...NOTES, ...USERS_NO_STEP_UP],
    admin: [...ACCOUNT_GROUP, ...NOTES, ...LOCALES, ...WEBHOOKS, ...USERS_NO_STEP_UP, 'GET /audit/']
};

/** Routes a session reaches and a token never does: account security, keys and tokens. */
const CLOSED_SESSION_ONLY = [
    'POST /account/email-change',
    'DELETE /account/',
    'POST /account/password',
    'GET /account/reauth',
    'POST /account/reauth',
    'POST /account/reauth/methods/:method/send',
    'DELETE /account/sessions',
    'POST /account/sessions/current/touch',
    'DELETE /account/sessions/:sessionId',
    'POST /account/export',
    'GET /account/export/file',
    'GET /account/2fa',
    'POST /account/2fa/disable',
    'POST /account/2fa/methods/:method/setup',
    'POST /account/2fa/methods/:method/send',
    'POST /account/2fa/methods/:method/confirm',
    'POST /account/2fa/methods/:method/remove',
    'POST /account/2fa/backup-codes',
    'GET /account/oauth/links',
    'POST /account/oauth/links/:provider',
    'DELETE /account/oauth/links/:provider',
    'GET /api-keys/',
    'GET /api-keys/:id',
    'POST /api-keys/',
    'DELETE /api-keys/:id',
    'GET /account/personal-tokens',
    'GET /account/personal-tokens/options',
    'GET /account/personal-tokens/:id',
    'POST /account/personal-tokens',
    'DELETE /account/personal-tokens/:id',
    'GET /personal-tokens/',
    'DELETE /personal-tokens/:id',
    'GET /webhooks/subscriptions/:id/secrets/:secretId'
];

/** Routes whose rule carries a step-up tier, which a token can never hold: erasing a user, and the role door. */
const CLOSED_STEP_UP = [
    'DELETE /users/:id',
    'POST /users/:id/restore',
    'DELETE /users/:id/hard',
    'POST /users/:id/assign-role',
    'POST /users/:id/revoke-role'
];

/** Routes whose rule is a platform rule, which a token never holds. */
const CLOSED_PLATFORM = [
    'GET /observability/health',
    'GET /observability/metrics/overview',
    'GET /observability/audit'
];

/** Every route a token could be sent to: one with an identity guard or a permission. */
const routes = everyMountedRoute().filter(
    (route) => identityGuardIndex(route.guards) >= 0 || route.permissions.length > 0
);

/** A route as the lists spell it. */
const keyOf = ({ method, path }: { method: string; path: string }): string => `${method} ${path}`;

/** A well-formed id no record has, so a route is reached without a real resource. */
const fillParams = (path: string): string =>
    path.replaceAll(/:[^/]+/g, () => '000000000000000000000000');

/** The owners swept: both audiences and every tenant role, plus a manager whose app is gone. */
const OWNERS = Object.keys(REACHED);

describe('the lists name every route', () => {
    const named = [
        ...Object.values(REACHED).flat(),
        ...CLOSED_SESSION_ONLY,
        ...CLOSED_STEP_UP,
        ...CLOSED_PLATFORM
    ];

    it('sweeps the whole route table, not an empty one', () => {
        expect(routes.length).toBeGreaterThan(90);
    });

    it('leaves no mounted route in neither a reached list nor a closed one', () => {
        expect(routes.map((route) => keyOf(route)).filter((key) => !named.includes(key))).toEqual(
            []
        );
    });

    it('names no route that is not mounted, and none both reached and closed', () => {
        const mounted = new Set(routes.map((route) => keyOf(route)));
        const reached = new Set(Object.values(REACHED).flat());
        const closed = [...CLOSED_SESSION_ONLY, ...CLOSED_STEP_UP, ...CLOSED_PLATFORM];

        expect(named.filter((key) => !mounted.has(key))).toEqual([]);
        expect(closed.filter((key) => reached.has(key))).toEqual([]);
    });
});

describe.each(OWNERS)('a personal token of a %s owner', (owner) => {
    it('reaches exactly the routes listed for it, and is refused on every other', async () => {
        const role = owner === 'manager without an app' ? 'manager' : owner;
        const { user } = await authenticateAsRole(role);
        // Every rule the owner may put on a token, asked of the same function `create` asks.
        const holdable = PERMISSION_RULES.map((rule) => rule.id).filter((id) =>
            mayHoldOnCredential(id, 'personal_token', callerAs(role))
        );
        const token = await personalTokenFor(user.id, holdable);
        if (owner === 'manager without an app')
            await userRepository.updateMany(
                { _id: user.id },
                { $unset: { authenticatorEnabledAt: 1 } }
            );

        // Alive first: a dead token is refused 401 everywhere and would pass for an empty list.
        const alive = await api().get('/notes/').set('Authorization', `Bearer ${token.secret}`);
        expect(alive.status).not.toBe(401);

        const reached: string[] = [];
        for (const route of routes) {
            const response = await api()
                [route.method.toLowerCase() as 'get'](fillParams(route.path))
                .set('Authorization', `Bearer ${token.secret}`);
            if (response.status !== 401 && response.status !== 403) reached.push(keyOf(route));
        }

        expect(holdable.length).toBeGreaterThan(0);
        expect(reached.toSorted()).toEqual([...REACHED[owner]].toSorted());
    });
});
