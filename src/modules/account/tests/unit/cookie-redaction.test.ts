/**
 * @module
 * The cookies this module sets stay out of the logs: every `secret` row of its own `cookies.yaml`
 * has its value replaced by the logger's redaction walk. The shared case file only names the
 * session cookie, which every tier carries.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { redactSensitiveFields } from '@infrastructure/adapters/logger';
import { cookieData } from '@infrastructure/http/cookies.generated';

/** The part of a cookie row this test reads. */
interface CookieRow {
    /** The wire name. */
    name: string;
    /** Whether the log scrubber hides the value. */
    secret: boolean;
}

/** The rows of this module's own `cookies.yaml`, by id. */
const { cookies: ownRows } = parse(
    readFileSync(path.join(__dirname, '..', '..', 'cookies.yaml'), 'utf8')
) as { cookies: Record<string, CookieRow> };

describe("the account module's cookies in a log line", () => {
    const secrets = Object.entries(ownRows).filter(([, row]) => row.secret);

    it('has secret rows to check, and the joined inventory carries each of them', () => {
        expect(secrets.length).toBeGreaterThan(0);
        for (const [id, row] of Object.entries(ownRows))
            expect(cookieData).toHaveProperty([id, 'name'], row.name);
    });

    it.each(secrets.map(([id, row]) => [id, row.name]))('%s (%s) is redacted', (_id, name) => {
        const result = redactSensitiveFields({ [name]: 'a-secret-value' }) as Record<
            string,
            unknown
        >;

        expect(result[name]).not.toBe('a-secret-value');
    });
});
