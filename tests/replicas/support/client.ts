/**
 * @module
 * A small JSON client for the multi-copy cases: plain `fetch` against a base URL, and the admin
 * key every copy is started with, which is the one way in on the empty tier.
 *
 * @see docs/build/replicas-testing.md#the-multi-copy-suite
 */

/** What a call answered. */
export interface Answer {
    /** HTTP status. */
    status: number;
    /** The `Idempotent-Replayed` header, when the answer was a replay. */
    replayed: boolean;
    /** The `Set-Cookie` lines. */
    setCookie: string[];
    /** The parsed JSON body, `undefined` for an empty one. */
    body: unknown;
}

/**
 * One call. A fresh connection is not forced: the proxy decides which copy answers.
 *
 * @param base - base URL, a copy or the proxy
 * @param path - request path
 * @param init - `fetch` options
 */
export const call = (base: string, path: string, init: RequestInit = {}): Promise<Answer> =>
    fetch(base + path, init).then((response) =>
        response.text().then((text) => ({
            status: response.status,
            replayed: response.headers.get('idempotent-replayed') === 'true',
            setCookie: response.headers.getSetCookie(),
            // Narrowing: every body this suite reads is JSON or empty.
            body: text === '' ? undefined : (JSON.parse(text) as unknown)
        }))
    );

/** JSON headers, plus an optional bearer. */
export const jsonHeaders = (bearer?: string): Record<string, string> => ({
    'content-type': 'application/json',
    ...(bearer ? { authorization: `Bearer ${bearer}` } : {})
});

/** The admin key every copy runs with (`NODE_ADMIN_KEY`): 32 bytes as hex, the shortest accepted. */
export const ADMIN_KEY = 'ab'.repeat(32);
