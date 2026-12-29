/**
 * @module
 * The schema of `shared/rules/cookies.generated.yaml`: every cookie (or, in the frontend's own file, browser
 * storage item) an app sets, one format for both files.
 *
 * Relative imports only: see `src/infrastructure/config/shared-rules/load.ts`.
 */

import { z } from 'zod';

/** One cookie or storage item. Strict: an extra key is a typo, or a behaviour that belongs in code. */
const cookieRowSchema = z.strictObject({
    /** The wire name, exactly as the browser stores it. */
    name: z.string().min(1),
    /** Who sets it: this backend, the frontend, or a library the frontend loads. */
    setter: z.enum(['backend', 'frontend', 'library']),
    /** Where it lives in the browser. */
    kind: z.enum(['cookie', 'localStorage', 'sessionStorage']),
    /** What it holds and why, in one plain sentence; the GDPR table prints it. */
    purpose: z.string().min(1),
    /**
     * Why it needs no consent: `necessary` is the ePrivacy Art. 5(3) exemption.
     *
     * @see docs/understand/data-protection.md#what-this-page-is-not
     */
    necessity: z.enum(['necessary', 'preference']),
    /** A credential: the log scrubber never writes its value. */
    secret: z.boolean(),
    /** Lifetime in ms, only where code reads it from here. */
    maxAgeMs: z.int().positive().optional(),
    /** Lifetime in words, where it is not a constant: the session tier, or its challenge's expiry. */
    lifetime: z.enum(['sessionTier', 'challenge']).optional()
});

/** A row's id: camelCase, because the frontend uses it as a translation key. */
const rowId = z.string().regex(/^[a-z][A-Za-z0-9]*$/);

/**
 * Shape of a module's own `cookies.yaml`: its rows, joined into `shared/rules/cookies.generated.yaml` by
 * `npm run regenerate`. The whole-inventory rules (not empty, no repeated name) are checked on the
 * joined file by {@link cookiesSchema}, since a name can clash across two fragments.
 */
export const cookiesFragmentSchema = z.strictObject({
    /** Rows by id. */
    cookies: z.record(rowId, cookieRowSchema)
});

/** Shape of `shared/rules/cookies.generated.yaml`. */
export const cookiesSchema = z.strictObject({
    /** Rows by id. */
    cookies: z
        .record(rowId, cookieRowSchema)
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- zod 4 still takes `message`; moving every refine to `error` is its own sweep
        .refine((rows) => Object.keys(rows).length > 0, { message: 'the inventory is empty' })
        .refine(
            (rows) =>
                Object.values(rows).every(
                    (row) => row.maxAgeMs === undefined || row.lifetime === undefined
                ),
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- zod 4 still takes `message`; moving every refine to `error` is its own sweep
            { message: 'a row has both maxAgeMs and lifetime' }
        )
        .refine(
            (rows) => {
                const names = Object.values(rows).map((row) => row.name);
                return new Set(names).size === names.length;
            },
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- zod 4 still takes `message`; moving every refine to `error` is its own sweep
            { message: 'a name is listed twice' }
        )
});
