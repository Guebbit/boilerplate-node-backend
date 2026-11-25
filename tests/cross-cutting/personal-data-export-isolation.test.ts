// requires-any-module
/**
 * @module
 * The personal-data export holds only the caller's rows, for every module at once.
 *
 * The export is a list of everything one account holds, so it is swept like one: two accounts,
 * each with a row in every section that has a seeder, A's export downloaded, and nothing of B's
 * in it. The seeders are the spec-world entries tagged with their `personalData` section, so a
 * module adds a section to the export and a seeder in one place, or says why it has none.
 *
 *   completeness   every section the enabled modules export has a tagged seeder or a reason here
 *   absent         none of B's ids or B's email is anywhere in A's export
 *   canary         every seeded section holds A's own marker, so an empty section cannot pass
 *
 * @see docs/understand/defences/authorization.md#object-level-whose-row-is-it
 */
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { authenticateAs, authenticateAsRole } from '@tests/http';
import { requestAndDownloadExport } from '@tests/account-export';
import { emptyFileSandbox } from '@tests/file-sandbox';
import { textOf } from '@tests/erasure-sweep';
import { loadContributions, seedWorld } from '@tests/spec-world';
import { settleInlineExports } from '@modules/account/services/export';
import { enabledModules } from '../../src/modules';

setupTestDb();

// A requested export is built in the background and written to the sandbox: wait, then sweep.
afterEach(() => settleInlineExports().then(emptyFileSandbox));

/**
 * Export sections with no seeder, each with the reason. An entry is an argument: a section added
 * here is a decision not to prove it, not a way to quiet the completeness check.
 */
const NOT_SEEDED = {
    accountExports: 'the export request itself: this test creates it',
    erasureLedger: 'holds erased accounts only, never a live one, and exports nothing',
    roles: 'the account’s own memberships, made with the account',
    profile: 'the account document: the one row each account has, never a second',
    signInMethods: 'read off the account document, like the profile',
    orderTimeline: 'hangs on an order: B’s order ids are searched for in the whole export',
    purchaseHold: 'hangs on an order: B’s order ids are searched for in the whole export',
    invoicing: 'hangs on an order: B’s order ids are searched for in the whole export',
    shipments: 'hangs on an order: B’s order ids are searched for in the whole export',
    staffNotifications: 'staff work notices: a customer holds none',
    tasks: 'staff to-dos, owned by staff',
    systemTasks: 'staff to-dos, owned by staff',
    apiKeys: 'staff keys, out of scope of the customer sweeps',
    webhookOwnership: 'staff subscriptions, out of scope of the customer sweeps',
    auditLog: 'the trail of staff acts, kept for the audit window',
    consultations: 'staff reads of the account, kept for the audit window',
    translationAttribution: 'staff translation work, owned by staff',
    zammad: 'the helpdesk link of staff accounts'
} as const satisfies Record<string, string>;

/** Every `personalData` section the enabled modules export. */
const exportedSections = enabledModules
    .flatMap(({ personalData }) => (personalData === 'none' ? [] : personalData))
    .map(({ section }) => section);

describe('the personal-data export of one account holds nothing of another’s', () => {
    it('has a seeder, or a reason, for every section a module exports', async () => {
        const all = await loadContributions();
        const seeded = all.flatMap(({ personalData }) => personalData ?? []);
        const reasons: readonly string[] = Object.keys(NOT_SEEDED);

        expect(exportedSections.filter((s) => !seeded.includes(s) && !reasons.includes(s))).toEqual(
            []
        );
        expect(reasons.filter((s) => !exportedSections.includes(s))).toEqual([]);
        expect(seeded.filter((s) => !exportedSections.includes(s))).toEqual([]);
    });

    it('carries A’s marker in every seeded section and none of B’s anywhere', async () => {
        const all = await loadContributions();
        const tagged = all.filter(
            ({ personalData }) =>
                personalData !== undefined && exportedSections.includes(personalData)
        );
        const keys = tagged.map(({ key }) => key);
        const own = await authenticateAs('user');
        const other = await authenticateAsRole('customer');
        const ownWorld = await seedWorld(own.user, '', keys);
        const otherWorld = await seedWorld(other.user, '', keys);

        const { data } = await requestAndDownloadExport(own.bearer);

        const text = textOf(data);
        const strangers = [other.user.id, other.user.email, ...Object.values(otherWorld)];
        expect(strangers.filter((marker) => text.includes(marker.toLowerCase()))).toEqual([]);
        const missing = tagged
            .filter(
                ({ key, personalData }) =>
                    !textOf(data[personalData ?? '']).includes(ownWorld[key].toLowerCase())
            )
            .map(({ personalData }) => personalData);
        expect(missing).toEqual([]);
    });
});
