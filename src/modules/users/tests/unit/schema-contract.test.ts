/**
 * @module
 * The user schema's contract. The most security-sensitive schema in the codebase: `select: false`
 * on `password` keeps it out of ordinary reads, `omit` on the transform repeats the guarantee at
 * serialization, and the `pre('save')`
 * hook hashes only when `password` is modified so a profile update can't re-hash an existing hash.
 */
import { hashPassword, verifyPassword } from '../../password-hash';
import { userSchema, applyUserTransform } from '@modules/users/model';
import { asStub } from '@tests/stub';
import { PLAIN_PASSWORD } from '@modules/users/factories';
import {
    defaultOf,
    indexOptionSpecs,
    indexSpecs,
    optionsOf,
    pathOptions,
    requiredPaths,
    subSchema,
    typeOf
} from '@tests/schema';
import { setEnvironment } from '@tests/environment';
import { currentEnvironment } from '@infrastructure/config/store';

describe('userSchema — what a user must carry', () => {
    it('requires an address and a name, but not a password — an OAuth-only signup has none', () => {
        expect(requiredPaths(userSchema)).toEqual(['email', 'username']);
    });

    it('constrains the email to something that can be delivered to', () => {
        /**
         * The schema's own `match`, exercised through the compiled pattern rather than restated:
         * this is the last line of defence for accounts created outside the Zod-validated route
         * (OAuth signup — see `account/services/oauth.ts`), and every account-recovery flow
         * depends on the address being reachable. Loose by design: a plus-tag and a long TLD are
         * real shapes an inbox can hold, so the pattern only refuses what could never be one.
         */
        const pattern = pathOptions(userSchema, 'email').match as RegExp;

        expect(pattern.test('ada@example.com')).toBe(true);
        expect(pattern.test('ada.lovelace@sub.example.co.uk')).toBe(true);
        expect(pattern.test('ada+shop@mail.example.photography')).toBe(true);
        expect(pattern.test('not-an-address')).toBe(false);
        expect(pattern.test('ada@example')).toBe(false);
        expect(pattern.test('@example.com')).toBe(false);
    });

    it('anchors the address, so nothing may be smuggled around it', () => {
        /**
         * `^` and `$`. Unanchored, the pattern matches a valid address ANYWHERE in the string, so
         * `"Ada" <ada@example.com> evil@attacker.test` is accepted and stored whole — a display
         * name and a second address riding along in a field every recovery email is sent to.
         */
        const pattern = pathOptions(userSchema, 'email').match as RegExp;

        expect(pattern.test('  ada@example.com')).toBe(false);
        expect(pattern.test('ada@example.com  ')).toBe(false);
        expect(pattern.test('"Ada" <ada@example.com>')).toBe(false);
        expect(pattern.test('ada@example.com,evil@attacker.test')).toBe(false);
        expect(pattern.test('ada@example.com\nBcc: evil@attacker.test')).toBe(false);
    });

    it('creates a user as active, with verification unproven', () => {
        /**
         * `verifiedAt: null` matters: a default that backdates it makes the whole email
         * verification flow decorative, since every new account would already satisfy it. The role
         * itself has no schema default: it is a membership (`@modules/access`), and `unverified` is
         * computed, never granted.
         */
        expect(defaultOf(userSchema, 'active')).toBe(true);
        expect(defaultOf(userSchema, 'verifiedAt')).toBeNull();
    });

    it('gives a new user the configured locale and no avatar', () => {
        expect(defaultOf(userSchema, 'locale')).toBe(
            currentEnvironment().NODE_DEFAULT_LOCALE ?? 'en'
        );
        // A default here would put a placeholder in the database; the client draws its own.
        expect(defaultOf(userSchema, 'imageUrl')).toBeUndefined();
    });

    /**
     * The case above can't tell a working `??` from a broken one: this checkout's env vars equal
     * the hardcoded fallbacks, so a wrong expression would still pass. Defaults are captured at
     * module load, so telling them apart means reloading the module with a different environment.
     */
    it.each([['NODE_DEFAULT_LOCALE', 'locale', 'it']])(
        'prefers %s over the built-in fallback',
        async (variable, path, configured) => {
            setEnvironment({ [variable]: configured });

            await jest.isolateModulesAsync(async () => {
                const reloaded = await import('@modules/users/model');

                expect(defaultOf(reloaded.userSchema, path)).toBe(configured);
            });
        }
    );

    it('leaves the soft-delete marker unset, and typed as a Date', () => {
        /**
         * The type is load-bearing: every visibility scope tests `deletedAt` with `$exists`, and
         * a Mixed path would accept the ISO string the contract uses on the wire — after which
         * the two representations sort and compare differently.
         */
        expect(defaultOf(userSchema, 'deletedAt')).toBeUndefined();
        expect(typeOf(userSchema, 'deletedAt')).toBe('Date');
    });

    it('keeps timestamps', () => {
        expect(optionsOf(userSchema).timestamps).toBe(true);
    });
});

describe('userSchema — the credentials never load by accident', () => {
    it('withholds the password hash from every query that does not ask for it', () => {
        /**
         * The first of the two layers. Without it, `.lean()` reads — which skip the transform
         * entirely — return the hash, and so does anything that spreads a document.
         */
        expect(pathOptions(userSchema, 'password').select).toBe(false);
    });

    it('strips the secrets again at serialization, independently of the projection', () => {
        /**
         * The second layer. `omit` runs on the way out, so a query that DID ask for the password
         * — the login path must — still cannot serialize it by accident.
         */
        const serialized = applyUserTransform({
            _id: 'abc',
            email: 'ada@example.com',
            password: '$2a$12$hash',
            oauthAccounts: [
                { provider: 'google', providerId: 'subject-1', connectedAt: new Date() }
            ]
        });

        expect(serialized.password).toBeUndefined();
        expect(serialized.oauthAccounts).toBeUndefined();
        expect(serialized.email).toBe('ada@example.com');
        // And the ordinary rename still happens, so this is the real transform and not a stub.
        expect(serialized.id).toBe('abc');
        expect(serialized._id).toBeUndefined();
    });

    it('leaks nothing through a JSON round trip of the serialized user', () => {
        /**
         * The assertion that survives a future field being added beside `password`: search the
         * rendered output for the secret itself rather than for the key it lived under.
         */
        const rendered = JSON.stringify(
            applyUserTransform({
                _id: 'abc',
                password: '$2a$12$hash'
            })
        );

        expect(rendered).not.toContain('$2a$12$hash');
    });
});

describe('userSchema — a linked OAuth identity', () => {
    it('requires the provider, its subject id, and when it was linked', () => {
        /**
         * An entry missing any of these can't be matched back by `users_oauth_identity`
         * (provider+providerId) or shown on a future "connected accounts" list (connectedAt).
         */
        expect(requiredPaths(subSchema(userSchema, 'oauthAccounts'))).toEqual([
            'connectedAt',
            'provider',
            'providerId'
        ]);
    });

    it('withholds the linked-identity list from every query that does not ask for it', () => {
        expect(pathOptions(userSchema, 'oauthAccounts').select).toBe(false);
    });

    it('starts a user with no linked identities rather than an absent list', () => {
        expect(defaultOf(userSchema, 'oauthAccounts')).toEqual([]);
    });
});

describe('userSchema — an address nobody confirms', () => {
    it('knows which of the three automatic doors soft-deleted the account', () => {
        expect(pathOptions(userSchema, 'deletedBy').enum).toEqual([
            'reaper',
            'owner',
            'unverified'
        ]);
    });

    it('stores neither date on an account that was never given one', () => {
        expect(defaultOf(userSchema, 'unverifiedDueAt')).toBeUndefined();
        expect(defaultOf(userSchema, 'unverifiedRemindersDue')).toBeUndefined();
    });

    it('never serialises the two dates: they are the job’s own bookkeeping', () => {
        const serialized = applyUserTransform({
            _id: 'abc',
            unverifiedDueAt: new Date(),
            unverifiedRemindersDue: [new Date()]
        });

        expect(Object.keys(serialized)).toEqual(['id']);
    });
});

describe('userSchema — indexes', () => {
    it('declares exactly the six documented indexes', () => {
        /**
         * `users_oauth_identity` is the OAuth callback's equivalent, keyed on (provider, providerId).
         * `users_pending_email` is the swap-time half of the `PUT /account` collision check — see
         * its own comment on the schema. `users_previous_email` answers "is this address reserved
         * for an undo", `users_purge_at` serves the purge job's due read, and
         * `users_unverified_due_at` the reads of `reap:unverified-accounts`.
         */
        expect(indexSpecs(userSchema)).toEqual([
            'users_email: email+1',
            'users_oauth_identity: oauthAccounts.provider+1, oauthAccounts.providerId+1',
            'users_pending_email: pendingEmail+1',
            'users_previous_email: previousEmail+1',
            'users_purge_at: purgeAt+1',
            'users_unverified_due_at: unverifiedDueAt+1'
        ]);
    });

    it('makes one account per email address, one per linked identity, and one per pending change, a database fact', () => {
        /**
         * Uniqueness here is an authentication invariant, not hygiene: two rows for one address
         * (or two accounts claiming the same provider identity, or two racing to claim the same
         * pending address) make "the user this credential names" ambiguous at exactly the moment
         * it is checked.
         */
        expect(indexOptionSpecs(userSchema)).toEqual([
            'users_email: unique=true',
            'users_oauth_identity: partialFilterExpression={"oauthAccounts.0":{"$exists":true}}, unique=true',
            'users_pending_email: partialFilterExpression={"pendingEmail":{"$exists":true}}, unique=true',
            // Not unique: a lapsed copy may still be stored when somebody else takes the address.
            'users_previous_email: partialFilterExpression={"previousEmail":{"$exists":true}}',
            'users_purge_at: partialFilterExpression={"purgeAt":{"$exists":true}}',
            'users_unverified_due_at: partialFilterExpression={"unverifiedDueAt":{"$exists":true}}'
        ]);
    });
});

/**
 * The hook itself, reached off the schema rather than through a real `save()`. Mongoose's
 * middleware layer keeps pre-hooks in `schema.s.hooks._pres`; reaching in avoids a database and
 * keeps this a pure-function test. If Mongoose moves this storage, the failure is a loud
 * `undefined` here rather than a silently skipped assertion.
 * @throws {Error} when the user schema holds anything but exactly one pre-save password hook
 */
const preSaveHook = (): ((this: unknown) => Promise<void> | undefined) => {
    const pres = asStub<{
        s: {
            hooks: {
                _pres: Map<string, { fn: (this: unknown) => Promise<void> | undefined }[]>;
            };
        };
    }>(userSchema).s.hooks._pres;

    /**
     * Mongoose registers its OWN pre-save hooks first, so selecting `[0]` would grab an internal
     * one that throws `this.$getAllSubdocs is not a function` on a plain object — a broken test,
     * not "wrong hook". Selecting by what the hook does avoids that.
     */
    const ours = (pres.get('save') ?? []).filter(({ fn }) =>
        fn.toString().includes("isModified('password')")
    );

    if (ours.length !== 1)
        throw new Error(
            `Expected exactly one password pre-save hook on userSchema, found ${ours.length}. ` +
                'Either it was removed — which is the regression these cases exist to catch — ' +
                'or Mongoose moved its middleware storage and this accessor needs updating.'
        );

    return ours[0].fn;
};

describe('userSchema — the pre-save password hook', () => {
    it('hashes a password that was set', async () => {
        const document = {
            password: PLAIN_PASSWORD,
            isModified: jest.fn().mockReturnValue(true)
        };

        await preSaveHook().call(document);

        expect(document.password).not.toBe(PLAIN_PASSWORD);
        // A real argon2id hash, at the cost the helper chose — not merely "something else".
        expect(document.password.startsWith('$argon2id$')).toBe(true);
        expect(await verifyPassword(PLAIN_PASSWORD, document.password)).toBe(true);
    });

    it('leaves an untouched password alone', async () => {
        /**
         * The guard that matters: without it, every profile update re-hashes the stored HASH,
         * and the account becomes unloggable-into with no error anywhere.
         */
        const stored = await hashPassword(PLAIN_PASSWORD);
        const document = { password: stored, isModified: jest.fn().mockReturnValue(false) };

        await preSaveHook().call(document);

        expect(document.password).toBe(stored);
        expect(document.isModified).toHaveBeenCalledWith('password');
    });
});
