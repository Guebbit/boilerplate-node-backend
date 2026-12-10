/**
 * @module
 * Integration coverage for `auditLogRepository`, against the in-memory Mongo `setupTestDb` wires up.
 * Covers append/search behaviour, filter combinations, and the deep-paging case a capped read
 * fails without the fix in the `deep paging` describe block below.
 */

import { asStub } from '@tests/stub';
import { setupTestDb } from '@tests/setup-test-db';
import { auditLogRepository, AUDIT_SORT } from '@modules/audit-logs/repository';
import {
    auditLogService,
    OWN_ENTRIES_PAGE,
    setStaffReadPurposes
} from '@modules/audit-logs/service';
import { coreAuditActions, type AuditEntry } from '@infrastructure/observability/audit';
import type { AuditLogDocument } from '@modules/audit-logs/model';
import { auditLogsConfig } from '@modules/audit-logs/config';
import { UNSCOPED } from '@infrastructure/persistence/create-repository';

setupTestDb();

/**
 * The fixture dates, moved by whole days to end a week ago.
 *
 * Mongo's TTL monitor runs on mongod's own clock, which no fake timer reaches. Fixed dates would be
 * deleted once they pass the retention window; a shift keeps them inside it, spacing intact.
 */
const SHIFT_MS =
    Math.floor((Date.now() - Date.parse('2026-08-08T00:00:00.000Z')) / 86_400_000 - 7) * 86_400_000;

/** Moves one fixture date by {@link SHIFT_MS}. */
const at = (iso: string): Date => new Date(Date.parse(iso) + SHIFT_MS);

/** A complete entry, shaped exactly as `emitAuditEvent` hands one to the sink. */
const makeEntry = (overrides: Partial<AuditEntry> = {}): Partial<AuditLogDocument> => ({
    actorUserId: 'user-1',
    actorRole: 'user',
    actorScope: 'tenant',
    action: coreAuditActions.SECURITY_REAUTH_REQUIRED,
    outcome: 'success',
    timestamp: at('2026-08-01T10:00:00.000Z'),
    level: 'info',
    ...overrides
});

/**
 * Every fixture below uses `coreAuditActions`, never a domain's.
 *
 * The action vocabulary is a union assembled from the enabled modules, so a spec that reaches for
 * `admin.product.created` stops compiling the day `products` is deleted — and this module has no
 * opinion about products. Core's three security actions are the only ones guaranteed to exist in
 * any build, which makes them the right sample data for the module that merely stores them.
 */
/**
 * The repository exposes the BASE `search` — the same three arguments every other collection
 * takes. `since`, `until` and the sort are policy the service applies, so they are passed explicitly here
 * rather than assumed.
 */
const search = (
    filters: Parameters<typeof auditLogRepository.search>[0] = {},
    since?: Date,
    until?: Date
) => auditLogRepository.search(filters, auditLogRepository.windowScope(since, until), AUDIT_SORT);

describe('auditLogRepository', () => {
    describe('create', () => {
        it('stores an entry with every optional context field', async () => {
            const stored = await auditLogRepository.create(
                makeEntry({
                    ip: '203.0.113.4',
                    userAgent: 'Mozilla/5.0',
                    requestId: 'req-1',
                    traceId: 'trace-1',
                    targetType: 'session',
                    targetId: 'sess-9',
                    metadata: { hardDelete: true }
                })
            );

            expect(stored.ip).toBe('203.0.113.4');
            expect(stored.targetId).toBe('sess-9');
            expect(stored.metadata?.hardDelete).toBe(true);
        });

        it('keeps the api-key behind an entry, through the stored row and the search', async () => {
            await auditLogRepository.create(makeEntry({ actorCredentialId: 'sk_a1b2c3d4' }));

            const found = await search();

            expect(found.items[0]?.actorCredentialId).toBe('sk_a1b2c3d4');
        });

        it('rejects an entry missing a required field', async () => {
            const incomplete = asStub<Partial<AuditLogDocument>>({
                action: coreAuditActions.SECURITY_REAUTH_REQUIRED
            });

            await expect(auditLogRepository.create(incomplete)).rejects.toThrow();
        });
    });

    describe('search', () => {
        beforeEach(async () => {
            await auditLogRepository.create(
                makeEntry({ timestamp: at('2026-08-01T10:00:00.000Z') })
            );
            await auditLogRepository.create(
                makeEntry({
                    actorUserId: 'user-2',
                    action: coreAuditActions.SECURITY_RATE_LIMIT_HIT,
                    outcome: 'failure',
                    level: 'warn',
                    timestamp: at('2026-08-02T10:00:00.000Z')
                })
            );
            await auditLogRepository.create(
                makeEntry({
                    actorUserId: 'user-2',
                    action: coreAuditActions.SECURITY_FORBIDDEN,
                    targetType: 'user',
                    targetId: 'target-9',
                    timestamp: at('2026-08-03T10:00:00.000Z')
                })
            );
        });

        it('returns every entry newest first when unfiltered', async () => {
            const { items, meta } = await search();

            expect(meta.totalItems).toBe(3);
            expect(items.map((item) => item.action)).toEqual([
                coreAuditActions.SECURITY_FORBIDDEN,
                coreAuditActions.SECURITY_RATE_LIMIT_HIT,
                coreAuditActions.SECURITY_REAUTH_REQUIRED
            ]);
        });

        it('filters by actor', async () => {
            const { items, meta } = await search({ actor: 'user-2' });

            expect(meta.totalItems).toBe(2);
            expect(items.every((item) => item.actorUserId === 'user-2')).toBe(true);
        });

        it('filters by action and by outcome', async () => {
            const byAction = await search({
                action: coreAuditActions.SECURITY_RATE_LIMIT_HIT
            });
            expect(byAction.meta.totalItems).toBe(1);

            const byOutcome = await search({ outcome: 'failure' });
            expect(byOutcome.meta.totalItems).toBe(1);
            expect(byOutcome.items[0].action).toBe(coreAuditActions.SECURITY_RATE_LIMIT_HIT);
        });

        it('filters by target, matched verbatim like actor and action', async () => {
            const { items, meta } = await search({ target: 'target-9' });

            expect(meta.totalItems).toBe(1);
            expect(items[0].action).toBe(coreAuditActions.SECURITY_FORBIDDEN);
        });

        describe('an id typed in capitals', () => {
            const ID = '65dc8a99604c307b702b5ccc';
            const CAPITALS = ID.toUpperCase();

            beforeEach(async () => {
                // Written from stored ids, as every writer does.
                await auditLogRepository.create(
                    makeEntry({
                        actorUserId: ID,
                        targetType: 'user',
                        targetId: ID,
                        subjectId: ID,
                        timestamp: at('2026-08-07T10:00:00.000Z')
                    })
                );
            });

            it.each(['actor', 'target', 'subject'] as const)(
                'finds the row through `%s`, also with spaces around it',
                async (filter) => {
                    expect(CAPITALS).not.toBe(ID);
                    // The control: the stored spelling finds the row, so a miss below is the case.
                    const control = await search({ [filter]: ID });
                    expect(control.meta.totalItems).toBe(1);

                    const typed = await search({ [filter]: CAPITALS });
                    const spaced = await search({ [filter]: `  ${CAPITALS} ` });

                    expect(typed.meta.totalItems).toBe(1);
                    expect(spaced.meta.totalItems).toBe(1);
                }
            );

            it('does not lower-case text that is not an id: the page and the count keep its case', async () => {
                const own = await search({ target: 'target-9' });
                const other = await search({ target: 'Target-9' });

                expect(own.meta.totalItems).toBe(1);
                expect(other.meta.totalItems).toBe(0);
                expect(other.items).toEqual([]);
            });
        });

        describe('credential', () => {
            beforeEach(async () => {
                await auditLogRepository.create(
                    makeEntry({
                        actorCredentialId: 'sk_a1b2c3d4',
                        action: coreAuditActions.SECURITY_FORBIDDEN,
                        timestamp: at('2026-08-04T10:00:00.000Z')
                    })
                );
                await auditLogRepository.create(
                    makeEntry({
                        actorCredentialId: 'sk_a1b2c3d4',
                        action: coreAuditActions.SECURITY_RATE_LIMIT_HIT,
                        timestamp: at('2026-08-05T10:00:00.000Z')
                    })
                );
                // One character longer: a prefix match on `sk_a1b2c3d4` would wrongly take it.
                await auditLogRepository.create(
                    makeEntry({
                        actorCredentialId: 'sk_a1b2c3d45',
                        timestamp: at('2026-08-06T10:00:00.000Z')
                    })
                );
            });

            it('matches the key verbatim, never by prefix, and never a row without one', async () => {
                const { items, meta } = await search({ credential: 'sk_a1b2c3d4' });

                expect(meta.totalItems).toBe(2);
                expect(items.every((item) => item.actorCredentialId === 'sk_a1b2c3d4')).toBe(true);
            });

            it('combines with another filter', async () => {
                const { items, meta } = await search({
                    credential: 'sk_a1b2c3d4',
                    action: coreAuditActions.SECURITY_RATE_LIMIT_HIT
                });

                expect(meta.totalItems).toBe(1);
                expect(items[0]?.action).toBe(coreAuditActions.SECURITY_RATE_LIMIT_HIT);
            });
        });

        it('applies `since` as an exclusive lower bound on timestamp', async () => {
            /**
             * Exactly the second entry's own timestamp — it must be excluded, matching the `>`
             * the ring buffer uses, so paging by "the newest timestamp I already have" cannot
             * return that entry a second time.
             */
            const { items, meta } = await search({}, at('2026-08-02T10:00:00.000Z'));

            expect(meta.totalItems).toBe(1);
            expect(items[0].action).toBe(coreAuditActions.SECURITY_FORBIDDEN);
        });

        it('keeps the `since` bound a Date rather than coercing it with Number()', async () => {
            /**
             * The reason `since` rides in `scope`: the search spec's ranges coerce their bounds
             * with `Number()`, which turns a Date into a timestamp Mongo will not compare.
             */
            const { meta } = await search({}, at('2026-07-01T00:00:00.000Z'));

            expect(meta.totalItems).toBe(3);
        });

        it('applies `until` as an inclusive upper bound on timestamp', async () => {
            // Exactly the second entry's own timestamp: `$lte` keeps it, `$lt` would lose it.
            const { items, meta } = await search({}, undefined, at('2026-08-02T10:00:00.000Z'));

            expect(meta.totalItems).toBe(2);
            expect(items.map((item) => item.action)).toContain(
                coreAuditActions.SECURITY_RATE_LIMIT_HIT
            );
        });

        it('leaves out the row one millisecond after `until`', async () => {
            const { meta } = await search({}, undefined, at('2026-08-02T09:59:59.999Z'));

            expect(meta.totalItems).toBe(1);
        });

        it('keeps only the middle row when `since` and `until` meet on both of its sides', async () => {
            const { items, meta } = await search(
                {},
                at('2026-08-01T10:00:00.000Z'),
                at('2026-08-02T10:00:00.000Z')
            );

            expect(meta.totalItems).toBe(1);
            expect(items[0].action).toBe(coreAuditActions.SECURITY_RATE_LIMIT_HIT);
        });

        it('reads every row once across two windows that meet at T', async () => {
            const meeting = at('2026-08-02T10:00:00.000Z');

            const older = await search({}, undefined, meeting);
            const newer = await search({}, meeting);

            const seen = [...older.items, ...newer.items].map((item) => item.timestamp);
            expect(seen).toHaveLength(3);
            expect(new Set(seen).size).toBe(3);
        });

        it('combines filters rather than replacing them', async () => {
            const { meta } = await search({ actor: 'user-2', outcome: 'success' });

            expect(meta.totalItems).toBe(1);
        });

        it('counts every match while returning only the requested page', async () => {
            /**
             * The distinction the admin dashboard renders as "1 of 3": a page size must not
             * silently become the reported total.
             */
            const { items, meta } = await search({ pageSize: 1 });

            expect(items).toHaveLength(1);
            expect(meta).toEqual({ page: 1, pageSize: 1, totalItems: 3, totalPages: 3 });
        });

        it('drops _id and __v, and returns timestamp as an ISO-8601 string', async () => {
            const { items } = await search({ pageSize: 1 });
            const item = asStub<Record<string, unknown>>(items[0]);

            expect(item._id).toBeUndefined();
            expect(item.__v).toBeUndefined();
            /**
             * `format: date-time` in openapi.yaml — a raw Date would serialize the same over JSON,
             * but the admin table reads this field directly.
             */
            expect(item.timestamp).toBe(at('2026-08-03T10:00:00.000Z').toISOString());
        });

        it('returns an empty page and a zero total when nothing matches', async () => {
            const { items, meta } = await search({ actor: 'nobody' });

            expect(items).toEqual([]);
            expect(meta.totalItems).toBe(0);
        });
    });

    /**
     * A trail that counts what it cannot serve is not a trail.
     *
     * This read was capped at 200 rows while still reporting the true total, so a deployment with
     * 3,412 entries rendered "200 of 3,412" and no request returned the 201st. These cases fail
     * against any read that caps instead of pages.
     */
    describe('deep paging', () => {
        const TOTAL = 205;
        const EPOCH = at('2026-08-01T00:00:00.000Z').getTime();

        beforeEach(async () => {
            /**
             * Distinct timestamps a minute apart, so "newest first" has one right answer and the
             * request id says which row a page actually returned.
             */
            await Promise.all(
                Array.from({ length: TOTAL }, (_, index) =>
                    auditLogRepository.create(
                        makeEntry({
                            requestId: `entry-${index}`,
                            timestamp: new Date(EPOCH + index * 60_000)
                        })
                    )
                )
            );
        });

        it('serves row 201 and reports how many pages remain', async () => {
            const { items, meta } = await auditLogRepository.search(
                { page: 21, pageSize: 10 },
                {},
                AUDIT_SORT
            );

            expect(meta).toEqual({ page: 21, pageSize: 10, totalItems: TOTAL, totalPages: 21 });
            /**
             * Newest first, so rows 201-205 are the five oldest entries — the ones the capped
             * read counted and refused to send.
             */
            expect(items.map((item) => item.requestId)).toEqual([
                'entry-4',
                'entry-3',
                'entry-2',
                'entry-1',
                'entry-0'
            ]);
        });

        it('never returns the same entry on two pages', async () => {
            /**
             * `timestamp` alone is not unique across a bulk write; `AUDIT_SORT` adds `_id` so the
             * count and the page cannot disagree about the tie order.
             */
            const pages = await Promise.all(
                [1, 2, 3].map((page) =>
                    auditLogRepository.search({ page, pageSize: 100 }, UNSCOPED, AUDIT_SORT)
                )
            );
            const seen = pages.flatMap(({ items }) => items.map((item) => item.requestId));

            expect(seen).toHaveLength(TOTAL);
            expect(new Set(seen).size).toBe(TOTAL);
        });
    });
});

/** Walk every page of an actor's trail the way the export does. */
const walk = async (actor: string, limit: number) => {
    const collected: string[] = [];
    let after: Parameters<typeof auditLogRepository.ownEntriesPage>[1];
    let pages = 0;
    do {
        const page = await auditLogRepository.ownEntriesPage(actor, after, limit);
        collected.push(...page.items.map((item) => item.requestId ?? ''));
        after = page.next;
        pages += 1;
    } while (after);
    return { collected, pages };
};

/** The target ids of a page, in a fixed order. */
const targetsOf = (items: { targetId?: string }[]) => items.map((item) => item.targetId).toSorted();

describe('auditLogService.search — the flag filter', () => {
    beforeEach(async () => {
        await auditLogRepository.create(
            makeEntry({ targetId: 'own', metadata: { ownOrder: true } })
        );
        await auditLogRepository.create(
            makeEntry({ targetId: 'other', metadata: { amount: '3.00' } })
        );
        await auditLogRepository.create(makeEntry({ targetId: 'bare' }));
    });

    it('keeps only the entries carrying the named flag', async () => {
        const { items } = await auditLogService.search({ flag: 'ownOrder' });

        expect(targetsOf(items)).toEqual(['own']);
    });

    it('keeps both when the filter is absent', async () => {
        const { items } = await auditLogService.search({});

        expect(targetsOf(items)).toEqual(['bare', 'other', 'own']);
    });
});

describe('reading an actor’s own trail by cursor', () => {
    const AT = at('2026-08-01T10:00:00.000Z');

    /** `count` entries for one actor, all at the same instant: the worst case for a cursor. */
    const tied = (actor: string, count: number, prefix: string) =>
        Array.from({ length: count }, (_, index) =>
            makeEntry({
                actorUserId: actor,
                requestId: `${prefix}-${String(index)}`,
                timestamp: AT
            })
        );

    it('returns every entry exactly once even when a page boundary splits entries at one instant', async () => {
        await Promise.all(tied('ada', 7, 'tied').map((entry) => auditLogRepository.create(entry)));

        const { collected, pages } = await walk('ada', 3);

        expect(collected.toSorted()).toEqual(
            Array.from({ length: 7 }, (_, index) => `tied-${String(index)}`).toSorted()
        );
        expect(pages).toBe(3);
    });

    it('reads newest first across different instants', async () => {
        for (const [index, minutes] of [0, 5, 10, 15].entries())
            await auditLogRepository.create(
                makeEntry({
                    actorUserId: 'ada',
                    requestId: `at-${String(index)}`,
                    timestamp: new Date(AT.getTime() + minutes * 60_000)
                })
            );

        const { collected } = await walk('ada', 2);

        expect(collected).toEqual(['at-3', 'at-2', 'at-1', 'at-0']);
    });

    it('starts the next page right after the oldest entry of the last one, however many a page holds', async () => {
        for (const [index, minutes] of [0, 5, 10, 15, 20, 25].entries())
            await auditLogRepository.create(
                makeEntry({
                    actorUserId: 'ada',
                    requestId: `spread-${String(index)}`,
                    timestamp: new Date(AT.getTime() + minutes * 60_000)
                })
            );

        const first = await auditLogRepository.ownEntriesPage('ada', undefined, 3);
        const { collected } = await walk('ada', 3);

        expect(first.next?.timestamp).toEqual(new Date(AT.getTime() + 15 * 60_000));
        expect(collected).toEqual([
            'spread-5',
            'spread-4',
            'spread-3',
            'spread-2',
            'spread-1',
            'spread-0'
        ]);
    });

    it('never reads another actor’s entries', async () => {
        await auditLogRepository.create(makeEntry({ actorUserId: 'ada', requestId: 'mine' }));
        await auditLogRepository.create(makeEntry({ actorUserId: 'grace', requestId: 'theirs' }));

        const { collected } = await walk('ada', 10);

        expect(collected).toEqual(['mine']);
    });

    it('reports no next page when the trail ends inside one, and when it is empty', async () => {
        await auditLogRepository.create(makeEntry({ actorUserId: 'ada' }));

        const short = await auditLogRepository.ownEntriesPage('ada', undefined, 5);
        const none = await auditLogRepository.ownEntriesPage('nobody', undefined, 5);

        expect(short.next).toBeUndefined();
        expect(none).toEqual({ items: [], next: undefined });
    });

    it('findOwnAuditEntries returns the whole trail, past one page', async () => {
        const total = OWN_ENTRIES_PAGE + 1;
        await Promise.all(tied('ada', total, 'e').map((entry) => auditLogRepository.create(entry)));
        await auditLogRepository.create(makeEntry({ actorUserId: 'grace' }));

        const entries = await auditLogService.findOwnAuditEntries('ada');

        expect(entries).toHaveLength(total);
        expect(entries.every((entry) => entry.actorUserId === 'ada')).toBe(true);
    });
});

describe('the rows that name a person', () => {
    const DAY_MS = 86_400_000;
    const now = Date.now();
    const daysAgo = (days: number) => new Date(now - days * DAY_MS);
    // A staff read, written as the sink writes it: a consultation action naming the subject.
    const read = (overrides: Partial<AuditLogDocument> = {}): Partial<AuditLogDocument> => ({
        ...makeEntry({ actorUserId: 'staff-1', timestamp: daysAgo(1) }),
        action: 'security.forbidden',
        targetType: 'order',
        targetId: 'o-1',
        subjectId: 'mario',
        ...overrides
    });

    it('`subject` filters a search to the rows about one person', async () => {
        await auditLogRepository.create(read());
        await auditLogRepository.create(read({ subjectId: 'luisa' }));
        await auditLogRepository.create(makeEntry());

        const page = await search({ subject: 'mario' });

        expect(page.items.map((item) => item.subjectId)).toEqual(['mario']);
    });

    it('lists the consultations of one person inside the window, newest first, without the actor', async () => {
        await auditLogRepository.create(read({ targetId: 'old', timestamp: daysAgo(3) }));
        await auditLogRepository.create(read({ targetId: 'new', timestamp: daysAgo(1) }));
        await auditLogRepository.create(read({ targetId: 'out', timestamp: daysAgo(200) }));
        await auditLogRepository.create(read({ subjectId: 'luisa', targetId: 'other-person' }));
        await auditLogRepository.create(
            read({ action: 'security.unauthorized', targetId: 'not-a-read' })
        );

        const rows = await auditLogRepository.consultationsOf(
            'mario',
            ['security.forbidden'],
            daysAgo(180)
        );

        expect(rows.map((row) => row.targetId)).toEqual(['new', 'old']);
        expect(Object.keys(rows[0] ?? {}).toSorted()).toEqual([
            'action',
            'targetId',
            'targetType',
            'timestamp'
        ]);
    });

    it('pages the same consultations: one page, the total, newest first, the oldest on the last page', async () => {
        for (const [targetId, days] of [
            ['a', 1],
            ['b', 2],
            ['c', 3]
        ] as const)
            await auditLogRepository.create(read({ targetId, timestamp: daysAgo(days) }));
        await auditLogRepository.create(read({ targetId: 'out', timestamp: daysAgo(200) }));
        await auditLogRepository.create(read({ subjectId: 'luisa', targetId: 'other-person' }));

        const first = await auditLogRepository.consultationsPage(
            'mario',
            ['security.forbidden'],
            daysAgo(180),
            { page: 1, pageSize: 2 }
        );
        const last = await auditLogRepository.consultationsPage(
            'mario',
            ['security.forbidden'],
            daysAgo(180),
            { page: 2, pageSize: 2 }
        );

        expect(first.rows.map((row) => row.targetId)).toEqual(['a', 'b']);
        expect(first.meta).toEqual({ page: 1, pageSize: 2, totalItems: 3, totalPages: 2 });
        expect(last.rows.map((row) => row.targetId)).toEqual(['c']);
        expect(Object.keys(first.rows[0] ?? {}).toSorted()).toEqual([
            'action',
            'targetId',
            'targetType',
            'timestamp'
        ]);
    });

    it('keeps an equal timestamp in one stable order across pages', async () => {
        const same = daysAgo(1);
        for (const targetId of ['t1', 't2', 't3'])
            await auditLogRepository.create(read({ targetId, timestamp: same }));

        const seen: string[] = [];
        for (const page of [1, 2, 3]) {
            const answer = await auditLogRepository.consultationsPage(
                'mario',
                ['security.forbidden'],
                daysAgo(180),
                { page, pageSize: 1 }
            );
            seen.push(...answer.rows.map((row) => row.targetId));
        }

        expect(seen.toSorted()).toEqual(['t1', 't2', 't3']);
    });
});

describe('auditLogService.listConsultationsOf', () => {
    beforeAll(() => {
        setStaffReadPurposes({ [coreAuditActions.SECURITY_FORBIDDEN]: 'handling a refusal' });
    });

    afterAll(() => {
        setStaffReadPurposes({});
    });

    it('answers the window, a purpose per entry and the page meta, never an actor', async () => {
        await auditLogRepository.create({
            ...makeEntry({ actorUserId: 'staff-1', timestamp: new Date() }),
            action: coreAuditActions.SECURITY_FORBIDDEN,
            targetType: 'session',
            targetId: 's-7',
            subjectId: 'mario'
        });

        const answer = await auditLogService.listConsultationsOf('mario', {});

        expect(answer).toEqual({
            windowDays: auditLogsConfig().NODE_AUDIT_RETENTION_DAYS,
            items: [
                {
                    timestamp: expect.any(String) as string,
                    targetType: 'session',
                    targetId: 's-7',
                    purpose: 'handling a refusal'
                }
            ],
            meta: expect.objectContaining({ page: 1, totalItems: 1 }) as unknown
        });
        expect(JSON.stringify(answer)).not.toContain('staff-1');
    });

    it('answers an empty page, with its window, for a person nobody looked up', async () => {
        const answer = await auditLogService.listConsultationsOf('nobody', {});

        expect(answer.items).toEqual([]);
        expect(answer.meta.totalItems).toBe(0);
    });
});

describe('auditLogService.findConsultationsOf', () => {
    // The purposes are what each module declares at boot; a core action stands in for them here.
    beforeAll(() => {
        setStaffReadPurposes({ [coreAuditActions.SECURITY_FORBIDDEN]: 'handling a refusal' });
    });

    afterAll(() => {
        setStaffReadPurposes({});
    });

    it('answers the window it covers and a purpose per entry, never an actor', async () => {
        await auditLogRepository.create({
            ...makeEntry({ actorUserId: 'staff-1', timestamp: new Date() }),
            action: coreAuditActions.SECURITY_FORBIDDEN,
            targetType: 'session',
            targetId: 's-7',
            subjectId: 'mario'
        });

        const answer = await auditLogService.findConsultationsOf('mario');

        expect(answer).toEqual({
            windowDays: auditLogsConfig().NODE_AUDIT_RETENTION_DAYS,
            entries: [
                {
                    timestamp: expect.any(String) as string,
                    targetType: 'session',
                    targetId: 's-7',
                    purpose: 'handling a refusal'
                }
            ]
        });
    });

    it('answers an empty list, with its window, for a person nobody looked up', async () => {
        const answer = await auditLogService.findConsultationsOf('nobody');

        expect(answer.entries).toEqual([]);
        expect(answer.windowDays).toBeGreaterThan(0);
    });
});
