/**
 * @module
 * The two seed accounts a generated API client collection signs in with: their ids and logins.
 * Login names and states are `shared/scenarios/personas.generated.yaml`; the passwords stay PLAINTEXT, as
 * the collection must send them.
 */

import { adminKeyConfig } from '@modules/admin-key/config';
import { seedPasswords } from './config';
import { personas } from './personas-schema';

/** The demo owner's id — 24-char hex, and a real ObjectId: its leading bytes date it to February 2024. */
export const SEED_ADMIN_ID = '65dd2bdb923652b7800fe180';

/** The demo (non-admin) user's id — same format and vintage as {@link SEED_ADMIN_ID}. */
export const SEED_USER_ID = '65de646a44f861fd83c13f13';

/** What a login publishes: the address and the password. */
export interface SeedLogin {
    /** The address the account logs in with. */
    email: string;
    /** Its plain-text password: the env override or the committed default. */
    password: string;
}

/** The logins of the admin and the ordinary user, by the name the collection asks for. */
export const seedCredentials: Record<'admin' | 'user', SeedLogin> = (() => {
    const passwords = seedPasswords();
    return {
        admin: { email: personas.accounts.admin.email, password: passwords.admin },
        user: { email: personas.accounts.user.email, password: passwords.user }
    };
})();

/**
 * What `GET /__test/scenario` and `--describe-to` publish: the scenario's name, its row ids and the
 * admin key the harness signs in with. No account is seeded, so `accounts` stays empty.
 *
 * @param scenario - the scenario that was built, or `undefined` before the first build
 * @param subjects - what each guarantee name points at, by name to id
 * @returns the JSON body the paired frontend reads
 */
export const describeSeed = (
    scenario: string | undefined,
    subjects: Readonly<Record<string, string>>
): Record<string, unknown> => ({
    scenario,
    accounts: {},
    adminKey: adminKeyConfig().NODE_ADMIN_KEY,
    subjects
});
