/**
 * @module
 * The machinery both ownership sweeps share for LISTS: read one customer's list while another
 * customer's rows sit in the same collection, and judge that none of them show.
 *
 * What a case proves, in order:
 *   seen      A's own rows are in A's answer (so an empty answer cannot pass)
 *   absent    after B gains a row, none of B's markers are in A's answer
 *   count     A's row count, and `meta.totalItems` when the list is paged, did not move
 *   pages     with page size 1 the pages are exactly A's rows, and B's marker is on none of them
 *   filters   B's email or order number as a filter value narrows A's list, never widens it
 *
 * A marker is the id the seeder returns (random per run), so it cannot collide with a fixture.
 * The seeders are the spec-world entries, so a list has one fixture, not two.
 */
import type { Response } from 'supertest';
import type { UserDocument } from '@modules/users';
import { api } from './http';
import { seedWorld } from './spec-world';

/** A logged-in customer, as `authenticateAs` and `authenticateAsRole` answer. */
export interface Account {
    /** The stored account. */
    user: UserDocument;
    /** The `Authorization` header value. */
    bearer: string;
}

/** The query (GET) or body (POST) values a read adds to the plain list. */
export type Params = Record<string, unknown>;

/** One list route under test. */
export interface ListCase {
    /** The `OWNED_LIST` key this case covers. */
    key: string;
    /**
     * Seeds one row of `owner`'s and returns its marker, the string that shows in the answer.
     * `world(key)` is the spec-world seeder.
     */
    seed: (owner: UserDocument) => Promise<string>;
    /** Reads the list as `bearer`; `params` are query values for a GET and body values for a POST. */
    read: (bearer: string, params?: Params) => Promise<Response>;
    /** The rows of an answer; absent, `body.items`. */
    rows?: (body: Record<string, unknown>) => unknown[];
    /** The list takes `page` and `pageSize` and answers `meta`. */
    paged?: boolean;
    /** What the answer is, not a list: compared whole before and after B gains a row. */
    count?: boolean;
    /**
     * A count A's own rows move: the answer after A's rows must differ from the answer before.
     * Absent for a count a customer is shown empty (the staff work summary).
     */
    movesWithOwnRows?: boolean;
    /** More reads, as values only B's account has (B's email, B's order number). */
    filters?: (other: Account, otherMarker: string) => Promise<Params[]>;
}

/** The spec-world seeder of one world key, as a case's `seed`. */
export const world =
    (key: string) =>
    (owner: UserDocument): Promise<string> =>
        // An empty path names no row, so only `key` and what it needs are seeded.
        seedWorld(owner, '', [key]).then((seeded) => seeded[key]);

/**
 * The rows of an answer.
 * @throws {TypeError} when the answer holds no array of rows
 */
const rowsOf = (one: ListCase, response: Response): unknown[] => {
    const rows = (one.rows ?? ((body) => body.items as unknown[]))(
        response.body as Record<string, unknown>
    );
    // A list that answers something else must fail by name, not by a TypeError.
    if (!Array.isArray(rows))
        throw new TypeError(
            `${one.key}: no rows in ${JSON.stringify(response.body).slice(0, 200)}`
        );
    return rows;
};

/** The answer as text, for a marker to be looked for in. */
const textOf = (response: Response): string => JSON.stringify(response.body);

/**
 * `GET`s and `POST … /search`es: `params` go where the verb puts them.
 *
 * @param method - the verb of the route
 * @param path - the route as mounted
 */
export const reader =
    (method: 'GET' | 'POST', path: string) =>
    (bearer: string, params: Params = {}): Promise<Response> =>
        method === 'GET'
            ? Promise.resolve(api().get(path).set('Authorization', bearer).query(params))
            : Promise.resolve(api().post(path).set('Authorization', bearer).send(params));

/**
 * Runs one list case.
 *
 * @param one - the case
 * @param own - customer A, whose list is read
 * @param other - customer B, whose rows must not show
 * @returns what went wrong, one line each; empty when the case holds
 */
export const judgeList = async (one: ListCase, own: Account, other: Account): Promise<string[]> => {
    const problems: string[] = [];
    const say = (what: string) => problems.push(`${one.key}: ${what}`);

    const empty = await one.read(own.bearer);
    const markers = [await one.seed(own.user), await one.seed(own.user)];
    const before = await one.read(own.bearer);
    if (before.status !== 200) return [`${one.key}: A's own read answered ${before.status}`];

    const otherMarker = await one.seed(other.user);
    const after = await one.read(own.bearer);

    if (after.status !== 200) say(`A's read answered ${after.status} once B had a row`);
    if (one.count === true) {
        if (textOf(before) !== textOf(after)) say('A’s answer changed when B gained a row');
        if (one.movesWithOwnRows === true && textOf(empty) === textOf(before))
            say('A’s own rows did not change A’s answer, so the case proves nothing');
        return problems;
    }
    for (const marker of markers)
        if (!textOf(after).includes(marker)) say(`A's own row ${marker} is not in A's list`);
    if (textOf(after).includes(otherMarker)) say('B’s row is in A’s list');
    const rows = rowsOf(one, after).length;
    if (rows !== rowsOf(one, before).length) say('A’s row count moved when B gained a row');
    if (one.paged === true) {
        const { meta } = after.body as { meta: { totalItems: number } };
        if (meta.totalItems !== rows) say(`meta.totalItems is ${meta.totalItems}, A has ${rows}`);
        const first = await one.read(own.bearer, { page: 1, pageSize: 1 });
        const { totalPages } = (first.body as { meta: { totalPages: number } }).meta;
        if (totalPages !== rows) say(`page size 1 gave ${totalPages} pages, A has ${rows} rows`);
        if (textOf(first).includes(otherMarker)) say('B’s row is on A’s first page');
    }
    for (const params of (await one.filters?.(other, otherMarker)) ?? []) {
        const filtered = await one.read(own.bearer, params);
        // A refused filter (422) shows no rows, so it must not read as "none of B's".
        if (filtered.status !== 200)
            say(`A's list filtered by ${JSON.stringify(params)} answered ${filtered.status}`);
        else if (textOf(filtered).includes(otherMarker))
            say(`B’s row is in A’s list filtered by ${JSON.stringify(params)}`);
    }
    return problems;
};

/** One write with no id in its path, which acts on "all of mine". */
export interface WriteCase {
    /** The `OWNED_WRITE` key this case covers. */
    key: string;
    /** Seeds one row of `owner`'s for the write to act on, and returns its marker. */
    seed: (owner: UserDocument) => Promise<string>;
    /** Sends the write as `bearer`. */
    act: (bearer: string) => Promise<Response>;
    /** Reads, as `bearer`, what the write must leave alone when it is someone else's. */
    watch: (bearer: string) => Promise<unknown>;
}

/**
 * Runs one write case: A acts, and B's rows read back as they were.
 *
 * @param one - the case
 * @param own - customer A, who sends the write
 * @param other - customer B, whose rows must not move
 * @returns what went wrong, one line each; empty when the case holds
 */
export const judgeWrite = async (
    one: WriteCase,
    own: Account,
    other: Account
): Promise<string[]> => {
    await one.seed(own.user);
    const marker = await one.seed(other.user);
    const before = JSON.stringify(await one.watch(other.bearer));
    const response = await one.act(own.bearer);
    const after = JSON.stringify(await one.watch(other.bearer));

    const problems: string[] = [];
    if (response.status >= 300)
        problems.push(`${one.key}: A's own write answered ${response.status}`);
    // Two identical error bodies would agree: B's row has to be in what is watched.
    if (!before.includes(marker))
        problems.push(`${one.key}: B's row ${marker} is not in what B reads`);
    if (before !== after) problems.push(`${one.key}: B's rows changed when A wrote`);
    return problems;
};
