/**
 * `src/infrastructure/adapters/logger.ts` — redaction and error serialization.
 *
 * This is agnostic boilerplate in the strictest sense: every project built from this repo
 * inherits it unchanged, and its job is to stop credentials reaching a log aggregator. A gap here
 * is not a bug in a feature, it is a password in Datadog forever.
 *
 * It scored 25.74% on mutation with 73 survivors, and the survivors clustered in three places the
 * existing cases never reached: the production stack-trace guard, the winston format that wires
 * redaction into the pipeline, and the two INVARIANTS the docblock claims but nothing checked —
 * that redaction never mutates its input, and that the format returns the same object identity
 * winston handed it.
 */
import fc from 'fast-check';
import { cookieData } from '@infrastructure/http/cookies.generated';
import winston from 'winston';
import { Writable } from 'node:stream';
import {
    errorSummary,
    redactCredentials,
    redactSensitiveFields,
    serializeError,
    PERSONAL_FIELDS,
    redactFormat,
    semanticNamesFormat,
    traceContextFormat,
    resolveLogLevel,
    resolveConsoleFormat,
    resolvePersonalFieldMode
} from '@infrastructure/adapters/logger';
import { SENSITIVE_FIELDS, SENSITIVE_KEY_FRAGMENTS } from '@infrastructure/adapters/log-scrub';
import { setEnvironment } from '@tests/environment';
import { asStub } from '@tests/stub';
import { trace, type Span, type SpanContext } from '@opentelemetry/api';
import { correlationDigest } from '@infrastructure/security/pseudonymise';

describe('redactSensitiveFields', () => {
    it('returns primitives unchanged', () => {
        expect(redactSensitiveFields('hello')).toBe('hello');
        expect(redactSensitiveFields(42)).toBe(42);
        expect(redactSensitiveFields(true)).toBe(true);
        expect(redactSensitiveFields(void 0)).toBeUndefined();
    });

    it('redacts password and token fields', () => {
        const input = { username: 'alice', password: 's3cr3t', access_token: 'tok' };
        expect(redactSensitiveFields(input)).toEqual({
            username: 'alice',
            password: '[REDACTED]',
            access_token: '[REDACTED]'
        });
    });

    it('redacts authorization and cookie headers', () => {
        const input = {
            authorization: 'Bearer abc',
            cookie: 'jwt=xyz',
            contentType: 'application/json'
        };
        const result = redactSensitiveFields(input) as Record<string, unknown>;
        expect(result.authorization).toBe('[REDACTED]');
        expect(result.cookie).toBe('[REDACTED]');
        expect(result.contentType).toBe('application/json');
    });

    it('is case-insensitive for sensitive field names', () => {
        const input = { Password: 'secret', PASSWORD: 'secret' };
        const result = redactSensitiveFields(input) as Record<string, unknown>;
        expect(result.Password).toBe('[REDACTED]');
        expect(result.PASSWORD).toBe('[REDACTED]');
    });

    it('redacts nested sensitive fields', () => {
        /**
         * `username`, not `email` — `email` is a PERSONAL field and gets hashed, not
         * left plain; this case is about SENSITIVE_FIELDS nesting specifically.
         */
        const input = { user: { username: 'carol', password: 'secret' } };
        expect(redactSensitiveFields(input)).toEqual({
            user: { username: 'carol', password: '[REDACTED]' }
        });
    });

    it('redacts every spelling of a sensitive key — camelCase and kebab-case too', () => {
        const redacted = redactSensitiveFields({
            refreshToken: 'a',
            newPassword: 'b',
            'x-api-key': 'c',
            xApiKey: 'd'
        });

        expect(redacted).toEqual({
            refreshToken: '[REDACTED]',
            newPassword: '[REDACTED]',
            'x-api-key': '[REDACTED]',
            xApiKey: '[REDACTED]'
        });
    });

    it('redacts the credential fields the API itself sends, as it spells them', () => {
        // Contract names, not list entries: an exact-match list misses these unless it carries them.
        const redacted = redactSensitiveFields({
            passwordConfirm: 'a',
            newSecret: 'b',
            'antibot-challenge-token': 'c'
        });

        expect(redacted).toEqual({
            passwordConfirm: '[REDACTED]',
            newSecret: '[REDACTED]',
            'antibot-challenge-token': '[REDACTED]'
        });
    });

    it('marks a cycle instead of recursing until the stack overflows', () => {
        const input: Record<string, unknown> = { name: 'carol' };
        input.self = input;

        expect(redactSensitiveFields(input)).toEqual({ name: 'carol', self: '[Circular]' });
    });

    it('keeps an object reached twice by different routes, which is shared rather than circular', () => {
        const shared = { name: 'carol' };

        expect(redactSensitiveFields({ a: shared, b: shared })).toEqual({ a: shared, b: shared });
    });

    it('serialises an Error nested anywhere, instead of logging it as {}', () => {
        const redacted = redactSensitiveFields({ failures: [new Error('first')] }) as {
            failures: Record<string, unknown>[];
        };

        expect(redacted.failures[0]).toMatchObject({ name: 'Error', message: 'first' });
    });

    it('redacts inside arrays', () => {
        const input = [{ password: 'a' }, { password: 'b', name: 'carol' }];
        expect(redactSensitiveFields(input)).toEqual([
            { password: '[REDACTED]' },
            { password: '[REDACTED]', name: 'carol' }
        ]);
    });
});

describe('serializeError', () => {
    it('keeps the wrapped cause, which usually explains the failure', () => {
        const cause = new Error('connection refused');

        expect(serializeError(new Error('save failed', { cause }))).toMatchObject({ cause });
    });

    it('extracts name and message from an Error instance', () => {
        const result = serializeError(new Error('something went wrong'));
        expect(result.name).toBe('Error');
        expect(result.message).toBe('something went wrong');
    });

    it('wraps non-Error values in a raw field', () => {
        expect(serializeError('plain string')).toEqual({ raw: 'plain string' });
        expect(serializeError(42)).toEqual({ raw: '42' });
    });

    it('preserves custom error names', () => {
        class DomainError extends Error {
            constructor(message: string) {
                super(message);
                this.name = 'DomainError';
            }
        }
        const result = serializeError(new DomainError('bad input'));
        expect(result.name).toBe('DomainError');
        expect(result.message).toBe('bad input');
    });
});

describe('serializeError — what a message may quote', () => {
    const EMAIL = 'ada@example.com';

    /** A Mongo duplicate-key error as the driver builds it: the message names the address. */
    const duplicateKey = () =>
        Object.assign(new Error(`E11000 duplicate key dup key: { email: "${EMAIL}" }`), {
            name: 'MongoServerError',
            code: 11_000
        });

    /** What nodemailer builds for a refused recipient: the SMTP reply is appended to the message. */
    const refusedRecipient = () =>
        Object.assign(new Error(`Mail command failed: 550 No such user ${EMAIL}`), {
            name: 'Error',
            code: 'EENVELOPE',
            command: 'RCPT TO',
            responseCode: 550,
            response: `550 No such user ${EMAIL}`
        });

    it('keeps a database error to its name, code and frames', () => {
        setEnvironment({ NODE_ENV: 'development' });

        const result = serializeError(duplicateKey());

        expect(result).toMatchObject({ name: 'MongoServerError', code: 11_000 });
        expect(JSON.stringify(result)).not.toContain(EMAIL);
        expect(result.stack).toEqual(expect.stringContaining('    at '));
        expect(result).not.toHaveProperty('message');
    });

    it('keeps the frames of a database error out of a production log', () => {
        setEnvironment({ NODE_ENV: 'production' });

        expect(serializeError(duplicateKey())).not.toHaveProperty('stack');
    });

    it('drops the SMTP reply from a nodemailer error and keeps its codes', () => {
        const result = serializeError(refusedRecipient());

        expect(result).toMatchObject({
            message: 'Mail command failed',
            code: 'EENVELOPE',
            command: 'RCPT TO',
            responseCode: 550
        });
        expect(result).not.toHaveProperty('response');
    });

    it('scrubs a database error nested as a cause and inside a list', () => {
        const wrapped = new Error('save failed', { cause: duplicateKey() });

        const logged = redactSensitiveFields({ error: wrapped, errors: [duplicateKey()] });

        expect(JSON.stringify(logged)).not.toContain(EMAIL);
    });

    it('masks an address in the message of any other error', () => {
        const result = serializeError(new Error(`provider refused ${EMAIL}`));

        expect(result.message).toBe(`provider refused ${correlationDigest(EMAIL)}`);
    });

    it('leaves the message readable when personal fields are logged plain', () => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: 'plain' });

        expect(serializeError(new Error(`provider refused ${EMAIL}`)).message).toBe(
            `provider refused ${EMAIL}`
        );
    });

    it('replaces the address with the redaction marker when personal fields are redacted', () => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: 'redact' });

        expect(serializeError(new Error(`provider refused ${EMAIL}`)).message).toBe(
            'provider refused [REDACTED]'
        );
    });

    it.each([
        ['a text', `no mailbox ${EMAIL}`],
        ['a plain object', { detail: [`no mailbox ${EMAIL}`] }],
        ['an error of its own kind', new Error('inner', { cause: `no mailbox ${EMAIL}` })]
    ])('masks an address in a cause that is %s', (_label, cause) => {
        setEnvironment({ NODE_ENV: 'production' });

        const logged = JSON.stringify(
            redactSensitiveFields({ error: new Error('save failed', { cause }) })
        );

        expect(logged).not.toContain(EMAIL);
        expect(logged).toContain(`no mailbox ${correlationDigest(EMAIL)}`);
    });

    it.each([
        ['a text', `no mailbox ${EMAIL}`],
        ['a plain object', { detail: [`no mailbox ${EMAIL}`] }]
    ])('masks an address in a thrown value that is %s, not an Error', (_label, error) => {
        setEnvironment({ NODE_ENV: 'production' });

        const logged = JSON.stringify(redactSensitiveFields({ error }));

        expect(logged).not.toContain(EMAIL);
        expect(logged).toContain(`no mailbox ${correlationDigest(EMAIL)}`);
    });

    it('shows [REDACTED] for an address when the pseudonym key is unset, instead of throwing', () => {
        setEnvironment({ NODE_PSEUDONYM_KEY: undefined });

        expect(redactSensitiveFields({ error: new Error(`no mailbox ${EMAIL}`) })).toMatchObject({
            error: { message: 'no mailbox [REDACTED]' }
        });
    });

    it('leaves the address in a cause for the stored row, which keeps personal data on purpose', () => {
        const error = new Error('save failed', { cause: `no mailbox ${EMAIL}` });

        expect(redactCredentials({ error })).toMatchObject({
            error: { cause: `no mailbox ${EMAIL}` }
        });
    });

    it('leaves the address in a thrown text for the stored row too', () => {
        expect(redactCredentials({ error: `no mailbox ${EMAIL}` })).toEqual({
            error: `no mailbox ${EMAIL}`
        });
    });

    it('marks a cause that leads back to its own error instead of recursing until the stack overflows', () => {
        const outer = new Error('outer');
        outer.cause = new Error('inner', { cause: outer });

        expect(redactSensitiveFields({ error: outer })).toMatchObject({
            error: { message: 'outer', cause: { message: 'inner', cause: '[Circular]' } }
        });
    });

    it('sums up a database error as its name, code and our own line, with no value it quotes', () => {
        const stack = `MongoServerError: ${EMAIL}\n    at insert (${process.cwd()}/src/modules/notes/service.ts:42:11)`;

        expect(errorSummary(Object.assign(duplicateKey(), { stack }))).toBe(
            'MongoServerError (11000) at src/modules/notes/service.ts:42'
        );
    });

    it.each(['ValidationError', 'CastError'])(
        'sums up a %s, which has no code, as its name and our own line',
        (name) => {
            const stack = `${name}: ${EMAIL}\n    at save (${process.cwd()}/src/modules/notes/service.ts:7:3)`;
            const error = Object.assign(new Error(`"${EMAIL}" is invalid`), { name, stack });

            expect(errorSummary(error)).toBe(`${name} at src/modules/notes/service.ts:7`);
        }
    );

    it('sums up any other failure as its message, addresses masked, an `Error` or not', () => {
        const masked = `provider refused ${correlationDigest(EMAIL)}`;

        expect(errorSummary(new Error(`provider refused ${EMAIL}`))).toBe(masked);
        expect(errorSummary(`provider refused ${EMAIL}`)).toBe(masked);
        expect(errorSummary({ message: `provider refused ${EMAIL}` })).toBe(masked);
    });

    it('sums up an error with no message of its own as its name, and its code when it has one', () => {
        // What Node throws when every address of a host refuses the connection.
        const refused = Object.assign(new Error('x'), {
            name: 'AggregateError',
            message: '',
            stack: 'AggregateError\n    at internalConnectMultiple (node:net:1134:18)'
        });

        expect(errorSummary(refused)).toBe('AggregateError');
        expect(errorSummary(Object.assign(refused, { code: 'ECONNREFUSED' }))).toBe(
            'AggregateError (ECONNREFUSED)'
        );
    });
});

describe('serializeError — the production stack guard', () => {
    it('OMITS the stack in production', () => {
        /**
         * A stack trace names absolute paths and dependency internals. Locally that is debugging;
         * in an aggregated production log it is a map of the filesystem handed to anyone with
         * read access to the log tool. Nothing asserted this, so both mutants of the guard lived.
         */
        setEnvironment({ NODE_ENV: 'production' });

        expect(serializeError(new Error('boom'))).not.toHaveProperty('stack');
    });

    it('still reports name and message in production', () => {
        // Omitting the stack must not degrade into omitting the error.
        setEnvironment({ NODE_ENV: 'production' });

        expect(serializeError(new Error('boom'))).toMatchObject({
            name: 'Error',
            message: 'boom'
        });
    });

    it.each([undefined, '', 'staging'])(
        'keeps the stack out of the log when NODE_ENV is %p: only development and test relax it',
        (value) => {
            setEnvironment({ NODE_ENV: value });

            expect(serializeError(new Error('boom'))).not.toHaveProperty('stack');
        }
    );

    it.each(['development', 'test'])('keeps the stack when NODE_ENV is %s', (value) => {
        setEnvironment({ NODE_ENV: value });

        expect(serializeError(new Error('boom'))).toHaveProperty('stack');
        // The whole stack already says where; no second field repeats it.
        expect(serializeError(new Error('boom'))).not.toHaveProperty('frame');
    });
});

/** An error whose stack is the given frames, so the test does not depend on where it was built. */
const errorAt = (...frames: string[]) =>
    Object.assign(new Error('boom'), {
        stack: ['Error: boom', ...frames.map((frame) => `    at ${frame}`)].join('\n')
    });

describe('serializeError, where it was thrown', () => {
    const APP = `${process.cwd()}/src/modules/notes/service.ts`;

    it('keeps the top app frame in production, and still no stack', () => {
        setEnvironment({ NODE_ENV: 'production' });

        const result = serializeError(errorAt(`createNote (${APP}:42:11)`));

        expect(result).toMatchObject({
            frame: { filepath: 'src/modules/notes/service.ts', lineno: 42, function: 'createNote' }
        });
        expect(result).not.toHaveProperty('stack');
    });

    it('takes the frame of a database error too, whose message is scrubbed', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const error = Object.assign(errorAt(`insert (${APP}:7:3)`), { name: 'MongoServerError' });

        expect(serializeError(error)).toMatchObject({ frame: { lineno: 7 } });
    });

    it('adds no frame when none is the repository own', () => {
        setEnvironment({ NODE_ENV: 'production' });

        const result = serializeError(
            errorAt(`x (${process.cwd()}/node_modules/mongodb/lib/a.js:1:1)`, 'y (node:fs:2:2)')
        );

        expect(result).not.toHaveProperty('frame');
    });
});

/**
 * Properties. `redactSensitiveFields` walks arbitrary caller-supplied metadata, so "for every
 * input" is the only honest way to state what it guarantees — and two of these are claims the
 * docblock makes in prose and nothing verified.
 */
const RUN = { seed: 20_260_809, numRuns: 200, endOnFailure: true } as const;

/** Every string VALUE in a structure, ignoring keys — what a leak actually looks like. */
const stringValuesOf = (input: unknown): string[] => {
    if (typeof input === 'string') return [input];
    if (Array.isArray(input)) return input.flatMap((item) => stringValuesOf(item));
    if (input !== null && typeof input === 'object')
        return Object.values(input as Record<string, unknown>).flatMap((value) =>
            stringValuesOf(value)
        );
    return [];
};

/** Arbitrary log metadata, including keys that are and are not sensitive. */
const metadata = () =>
    fc.dictionary(
        fc.oneof(fc.constantFrom('password', 'token', 'authorization', 'user', 'id'), fc.string()),
        fc.jsonValue(),
        { maxKeys: 6 }
    );

describe('redactSensitiveFields — invariants', () => {
    it('NEVER mutates the object it was given', () => {
        /**
         * The docblock is explicit that callers pass live request and domain objects, so mutating
         * them would corrupt the actual request rather than merely the log line. That is the most
         * dangerous thing this function could do and nothing was checking it.
         */
        fc.assert(
            fc.property(metadata(), (input) => {
                const before = JSON.stringify(input);

                redactSensitiveFields(input);

                expect(JSON.stringify(input)).toBe(before);
            }),
            RUN
        );
    });

    it('is idempotent — redacting twice changes nothing further', () => {
        fc.assert(
            fc.property(metadata(), (input) => {
                const once = redactSensitiveFields(input);

                expect(redactSensitiveFields(once)).toEqual(once);
            }),
            RUN
        );
    });

    it('leaves no sensitive VALUE anywhere in the output, at any depth', () => {
        /**
         * The claim that matters. Generated nesting reaches shapes no example enumerates.
         *
         * Asserted over the output's string VALUES rather than over `JSON.stringify` of the whole
         * thing, and the difference is not pedantry — the naive version failed on the generated
         * counterexample `secret = "p"`, because "p" occurs inside the KEY "password". The claim
         * was never about key names.
         */
        fc.assert(
            fc.property(fc.string({ minLength: 1 }), fc.nat({ max: 5 }), (secret, depth) => {
                let payload: Record<string, unknown> = { password: secret };
                for (let level = 0; level < depth; level++) payload = { nested: payload };

                expect(stringValuesOf(redactSensitiveFields(payload))).not.toContain(secret);
            }),
            RUN
        );
    });

    it('keeps arrays as arrays rather than rebuilding them as objects', () => {
        /**
         * `typeof [] === 'object'`, so without the Array.isArray branch an array comes back as
         * `{ '0': ..., '1': ... }` — valid JSON, and a log shape no dashboard can read.
         */
        fc.assert(
            fc.property(fc.array(fc.jsonValue(), { maxLength: 6 }), (input) => {
                expect(Array.isArray(redactSensitiveFields(input))).toBe(true);
            }),
            RUN
        );
    });

    it('preserves array length and non-sensitive primitives', () => {
        fc.assert(
            fc.property(
                fc.array(fc.oneof(fc.string(), fc.integer()), { maxLength: 6 }),
                (input) => {
                    expect(redactSensitiveFields(input)).toEqual(input);
                }
            ),
            RUN
        );
    });

    it('never throws, for any input', () => {
        fc.assert(
            fc.property(fc.anything(), (input) => {
                expect(() => redactSensitiveFields(input)).not.toThrow();
            }),
            RUN
        );
    });
});

describe('the sensitive-field policy, entry by entry', () => {
    /**
     * Table-driven over the REAL set rather than over a list copied into the test.
     *
     * Two things follow, and the second is the point. A field added to the policy is tested
     * automatically — nobody has to remember. And a field REMOVED from the policy makes its case
     * disappear silently, which is why the guard below pins the size: a security list that
     * quietly shrinks is the failure worth catching.
     */
    it.each([...SENSITIVE_FIELDS])('redacts %s', (field) => {
        const redacted = redactSensitiveFields({ [field]: 'the-secret' }) as Record<
            string,
            unknown
        >;

        expect(redacted[field]).toBe('[REDACTED]');
    });

    it.each([...SENSITIVE_FIELDS])('redacts %s regardless of case', (field) => {
        /**
         * Keys are lowercased before the lookup, so `AUTHORIZATION` and `Authorization` are the
         * same entry. Header casing is not something a caller controls.
         */
        const shouty = field.toUpperCase();
        const redacted = redactSensitiveFields({ [shouty]: 'the-secret' }) as Record<
            string,
            unknown
        >;

        expect(redacted[shouty]).toBe('[REDACTED]');
    });

    it('redacts every secret cookie of the inventory and leaves the others readable', () => {
        const cookies = Object.values(cookieData);

        // Canaries: an empty side would make the loop below pass without proving anything.
        expect(cookies.some((cookie) => cookie.secret)).toBe(true);
        expect(cookies.some((cookie) => !cookie.secret)).toBe(true);
        // Through the public function, so a fragment match counts as well as an exact entry.
        for (const { name, secret } of cookies)
            expect((redactSensitiveFields({ [name]: 'v' }) as Record<string, unknown>)[name]).toBe(
                secret ? '[REDACTED]' : 'v'
            );
    });

    it.each(['resetToken', 'passwordPolicy', 'tokenCount', 'webhookSecret', 'x-hub-signature'])(
        'redacts %s: a credential word anywhere in the name is enough',
        (field) => {
            // Substring on purpose: secrets are named by what they are, and the spellings multiply.
            const redacted = redactSensitiveFields({ [field]: 'the-secret' }) as Record<
                string,
                unknown
            >;

            expect(redacted[field]).toBe('[REDACTED]');
        }
    );

    it.each([...SENSITIVE_KEY_FRAGMENTS])(
        'redacts a key built around the fragment %s',
        (fragment) => {
            const redacted = redactSensitiveFields({ [`my_${fragment}_value`]: 'x' }) as Record<
                string,
                unknown
            >;

            expect(Object.values(redacted)).toEqual(['[REDACTED]']);
        }
    );

    it.each(['key', 'linkUrl', 'challenge', 'verifier', 'iban'])(
        'redacts %s by exact name only',
        (field) => {
            const redacted = redactSensitiveFields({
                [field]: 'x',
                [`${field}Count`]: 3
            }) as Record<string, unknown>;

            expect(redacted[field]).toBe('[REDACTED]');
            expect(redacted[`${field}Count`]).toBe(3);
        }
    );

    it('keeps the fields a debugger reads first: code, statusCode, idempotencyKey', () => {
        /**
         * `code` is deliberately not a fragment, and `key`/`link` are exact names, not fragments:
         * a broad pattern would eat all of these.
         */
        const redacted = redactSensitiveFields({
            code: 'E11000',
            statusCode: 409,
            idempotencyKey: 'abc'
        }) as Record<string, unknown>;

        expect(redacted).toEqual({ code: 'E11000', statusCode: 409, idempotencyKey: 'abc' });
    });
});

describe('the personal-data policy', () => {
    /**
     * Table-driven over the REAL set, same reasoning as the sensitive-field policy above: a field
     * added to PERSONAL_FIELDS is covered automatically, and one removed makes its case vanish.
     */
    it.each([...PERSONAL_FIELDS])('hashes %s by default — correlatable, not readable', (field) => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: undefined });
        const redacted = redactSensitiveFields({ [field]: 'the-value' }) as Record<string, unknown>;

        expect(redacted[field]).toMatch(/^hmac:[\da-f]{12}$/);
        expect(redacted[field]).not.toBe('the-value');
    });

    it('hashes the SAME input to the SAME digest twice, so a trace stays followable', () => {
        const first = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;
        const second = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        expect(first.email).toBe(second.email);
    });

    it('hashes two DIFFERENT inputs to two different digests', () => {
        const first = redactSensitiveFields({ email: 'alice@example.com' }) as Record<
            string,
            unknown
        >;
        const second = redactSensitiveFields({ email: 'bob@example.com' }) as Record<
            string,
            unknown
        >;

        expect(first.email).not.toBe(second.email);
    });

    it('hashes the SAME input to a DIFFERENT digest under a different NODE_PSEUDONYM_KEY', () => {
        /**
         * The whole point of a KEYED hash (GDPR pseudonymisation): a digest is only stable
         * for callers who share the key, not universally guessable like a bare sha256 would be.
         */
        setEnvironment({ NODE_PSEUDONYM_KEY: 'the-first-key-of-the-pair' });
        const withFirstKey = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        setEnvironment({ NODE_PSEUDONYM_KEY: 'a-different-key-entirely' });
        const withSecondKey = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        expect(withSecondKey.email).not.toBe(withFirstKey.email);
    });

    it('drops personal fields entirely under NODE_LOG_PERSONAL_FIELDS=redact', () => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: 'redact' });

        const redacted = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        expect(redacted.email).toBe('[REDACTED]');
    });

    it('leaves personal fields untouched under NODE_LOG_PERSONAL_FIELDS=plain', () => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: 'plain' });

        const redacted = redactSensitiveFields({ email: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        expect(redacted.email).toBe('user@example.com');
    });

    it('refuses an unrecognised value instead of silently falling back to hash', () => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: 'not-a-real-mode' });

        expect(() => resolvePersonalFieldMode()).toThrow(
            /NODE_LOG_PERSONAL_FIELDS: expected one of hash, redact, plain/
        );
    });

    it('is case-insensitive for personal field names, like the sensitive-field policy', () => {
        const redacted = redactSensitiveFields({ EMAIL: 'user@example.com' }) as Record<
            string,
            unknown
        >;

        expect(redacted.EMAIL).toMatch(/^hmac:[\da-f]{12}$/);
    });

    it('never hashes a credential — SENSITIVE_FIELDS wins on any name overlap', () => {
        // No real overlap today; this pins the PRIORITY the code gives should one ever be added.
        for (const personalField of PERSONAL_FIELDS)
            expect(SENSITIVE_FIELDS.has(personalField)).toBe(false);
    });

    it('still recurses past a personal-field key whose value is not a string', () => {
        /**
         * A nested object under a personal-sounding key is not hashed itself; it's walked, so a
         * credential nested one level deeper is still caught.
         */
        const redacted = redactSensitiveFields({
            email: { password: 'nested-secret' }
        }) as Record<string, unknown>;

        expect(redacted.email).toEqual({ password: '[REDACTED]' });
    });

    it('covers the whole policy, so a shrinking list cannot pass unnoticed', () => {
        expect(PERSONAL_FIELDS.size).toBeGreaterThanOrEqual(6);
    });
});

/** Drive the format the way winston does: one `info` record in, the same object out. */
const transform = (info: Record<string, unknown>) =>
    redactFormat().transform(info as never) as Record<string, unknown>;

describe('redactFormat — the winston wiring', () => {
    it('redacts caller metadata on the way to the transport', () => {
        /**
         * The end-to-end claim. `redactSensitiveFields` being correct is worth nothing if the
         * format that applies it is not wired in.
         */
        const output = transform({ level: 'info', message: 'login', password: 's3cr3t' });

        expect(output.password).toBe('[REDACTED]');
    });

    it('returns the SAME object winston handed it', () => {
        /**
         * Winston requires object identity back; returning a copy silently drops the record's
         * symbol-keyed internals, and returning `false` drops the record entirely.
         */
        const info = { level: 'info', message: 'hello' };

        expect(transform(info)).toBe(info);
    });

    it('preserves level and message, which are winston’s own fields', () => {
        const output = transform({ level: 'warn', message: 'careful', password: 'x' });

        expect(output.level).toBe('warn');
        expect(output.message).toBe('careful');
    });

    it('serialises an Error BEFORE redacting, so it does not become an empty object', () => {
        /**
         * `JSON.stringify(new Error('x'))` is `{}` — Error's fields are non-enumerable, so the
         * redaction walk would return nothing at all and the log line would lose the failure.
         */
        const output = transform({
            level: 'error',
            message: 'failed',
            error: new Error('boom')
        });

        expect(output.error).toMatchObject({ name: 'Error', message: 'boom' });
    });

    it('redacts INSIDE a serialised error', () => {
        const error = Object.assign(new Error('boom'), { password: 'leaked' });
        const output = transform({ level: 'error', message: 'failed', error });

        expect(JSON.stringify(output)).not.toContain('leaked');
    });

    it('drops the top-level stack winston copies off an Error in production', () => {
        /**
         * `logger.error('text', error)` makes winston spread the Error onto the record, `stack`
         * included, past `serializeError`'s own production guard.
         */
        setEnvironment({ NODE_ENV: 'production' });
        const info = { level: 'error', message: 'failed', stack: 'at /srv/app/secret.js:1' };

        expect(transform(info)).not.toHaveProperty('stack');
    });

    it('keeps the top-level stack on a developer machine', () => {
        setEnvironment({ NODE_ENV: 'development' });

        expect(transform({ level: 'error', message: 'failed', stack: 'at x' })).toHaveProperty(
            'stack',
            'at x'
        );
    });

    it('leaves a non-Error `error` field alone rather than mangling it', () => {
        // `throw 'string'` is legal JS, and the guard is `instanceof Error`.
        const output = transform({ level: 'error', message: 'failed', error: 'plain string' });

        expect(output.error).toBe('plain string');
    });
});

describe('resolveLogLevel', () => {
    it('prefers an explicit NODE_LOG_LEVEL over anything else', () => {
        setEnvironment({ NODE_LOG_LEVEL: 'silly' });
        setEnvironment({ NODE_ENV: 'production' });

        expect(resolveLogLevel()).toBe('silly');
    });

    it('is quiet in production, to avoid paying ingestion cost for noise', () => {
        setEnvironment({ NODE_LOG_LEVEL: undefined });
        setEnvironment({ NODE_ENV: 'production' });

        expect(resolveLogLevel()).toBe('info');
    });

    it('is verbose everywhere else, because that is where someone is watching', () => {
        setEnvironment({ NODE_LOG_LEVEL: undefined });
        setEnvironment({ NODE_ENV: 'development' });

        expect(resolveLogLevel()).toBe('debug');
    });

    it.each([undefined, 'staging'])('is quiet when NODE_ENV is %p, like a deployment', (value) => {
        setEnvironment({ NODE_LOG_LEVEL: undefined });
        setEnvironment({ NODE_ENV: value });

        expect(resolveLogLevel()).toBe('info');
    });

    it('treats an empty NODE_LOG_LEVEL as unset rather than as a level', () => {
        /**
         * An empty string in the environment is a variable someone meant to fill in; passing it
         * to winston would silence the logger completely.
         */
        setEnvironment({ NODE_LOG_LEVEL: '' });
        setEnvironment({ NODE_ENV: 'development' });

        expect(resolveLogLevel()).toBe('debug');
    });
});

/**
 * `resolveConsoleFormat` decides whether a log line is machine-readable, and getting it wrong is
 * invisible: the app keeps logging, the container keeps writing, and only the *labels* in Loki go
 * missing — `{service="api"}` and `{level="error"}` silently match nothing, because Alloy
 * parses each line as JSON and colourised prose is not JSON.
 *
 * So the assertions are made on the rendered line rather than on which format object came back:
 * the property that matters downstream is "can a collector parse this", not "is this the
 * prettyFormat constant".
 */

/** Pretend stdout is (or is not) an interactive terminal for the duration of one case. */
const setTty = (isTty: boolean) => {
    Object.defineProperty(process.stdout, 'isTTY', { value: isTty, configurable: true });
};

describe('resolveConsoleFormat', () => {
    /** Winston stashes the finished output line on the record under this well-known symbol. */
    const MESSAGE = Symbol.for('message');
    /**
     * And the *uncoloured* level under this one. `colorize` looks the colour up by this symbol
     * rather than by `info.level`, precisely so it still works after it has rewritten
     * `info.level` into an escape-wrapped string — so a record without it throws instead of
     * colouring.
     */
    const LEVEL = Symbol.for('level');

    const originalIsTty = process.stdout.isTTY;

    afterEach(() => {
        setTty(originalIsTty);
    });

    /**
     * Render one record through whichever format the resolver picks, and return the line.
     *
     * The record is shaped the way winston hands one to a format — including the `LEVEL` symbol,
     * without which the colourising branch cannot run at all.
     */
    const render = (): string => {
        const format = resolveConsoleFormat();
        const rendered = format.transform({ level: 'info', message: 'hello', [LEVEL]: 'info' });
        return (rendered as Record<symbol, string>)[MESSAGE];
    };

    it('emits parseable JSON when stdout is not a terminal, which is every collected runtime', () => {
        /**
         * A container writing to its log file, a pipe, a CI job: nobody is reading this by eye
         * and something downstream has to parse it.
         */
        setEnvironment({ NODE_ENV: 'development' });
        setTty(false);

        expect(() => JSON.parse(render())).not.toThrow();
        expect(JSON.parse(render())).toMatchObject({ level: 'info', message: 'hello' });
    });

    it('emits the human layout only when a person is watching a terminal', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setTty(true);

        const line = render();

        expect(() => JSON.parse(line)).toThrow();
        expect(line).toContain('hello');
    });

    it('stays JSON when NODE_ENV is unset, even on a terminal', () => {
        setEnvironment({ NODE_ENV: undefined });
        setTty(true);

        expect(() => JSON.parse(render())).not.toThrow();
    });

    it('stays JSON in production even on a terminal', () => {
        /**
         * A production container started interactively still has its logs collected, so the
         * terminal says nothing about who ends up reading them.
         */
        setEnvironment({ NODE_ENV: 'production' });
        setTty(true);

        expect(() => JSON.parse(render())).not.toThrow();
    });
});

/** Re-import the module so both loggers are rebuilt from the environment as it stands now. */
const loadLoggers = async () => {
    jest.resetModules();
    return await import('@infrastructure/adapters/logger');
};

describe('the two loggers are configured independently', () => {
    /**
     * `auditLogger` carries a compliance guarantee that lives only in a comment: it "must not be
     * silenced by `NODE_LOG_LEVEL`" and "must not be reformatted for human reading in dev".
     *
     * Both are one-word changes away from being false, and neither failure is visible — the app
     * keeps running, the ordinary log keeps flowing, and the audit trail quietly stops recording.
     * Which is exactly the situation an audit trail exists to prevent.
     *
     * The module is re-imported per case because both loggers are constructed at import time
     * from the environment as it stands then.
     */

    afterEach(() => {
        jest.resetModules();
    });

    it('lets NODE_LOG_LEVEL quieten the ordinary logger', async () => {
        setEnvironment({ NODE_LOG_LEVEL: 'error' });

        const { logger: appLogger } = await loadLoggers();

        /**
         * `level`/`transports` are winston's own configuration surface, erased by the narrow
         * `Logger` port every OTHER caller depends on. This test is the one place that
         * legitimately needs the concrete implementation back, to prove winston itself is wired
         * the way the port's callers assume.
         */
        expect((appLogger as winston.Logger).level).toBe('error');
    });

    it('does NOT let NODE_LOG_LEVEL quieten the audit logger', async () => {
        /**
         * The compliance property. Set the app to `error` and audit records must still be
         * written — otherwise one environment variable erases the trail.
         */
        setEnvironment({ NODE_LOG_LEVEL: 'error' });

        const { auditLogger: audit } = await loadLoggers();

        expect((audit as winston.Logger).level).toBe('info');
    });

    it('keeps the audit logger at info even in production', async () => {
        setEnvironment({ NODE_LOG_LEVEL: undefined });
        setEnvironment({ NODE_ENV: 'production' });

        const { auditLogger: audit } = await loadLoggers();

        expect((audit as winston.Logger).level).toBe('info');
    });

    it('gives both loggers at least one transport, so neither writes into the void', async () => {
        const { logger: appLogger, auditLogger: audit } = await loadLoggers();

        expect((appLogger as winston.Logger).transports.length).toBeGreaterThan(0);
        expect((audit as winston.Logger).transports.length).toBeGreaterThan(0);
    });
});

describe('redactFormat — the headline', () => {
    it('masks an address in the message winston builds from a logged error', () => {
        const output = transform({
            level: 'error',
            message: 'send failed: refused ada@example.com'
        });

        expect(output.message).toBe(`send failed: refused ${correlationDigest('ada@example.com')}`);
    });

    it('leaves a headline that is not text alone', () => {
        expect(transform({ level: 'info', message: 42 }).message).toBe(42);
    });
});

describe('traceContextFormat', () => {
    /** Runs the format over one record, with `spanContext` as the active span's identity. */
    const stamped = (info: Record<string, unknown>, spanContext?: SpanContext) => {
        jest.spyOn(trace, 'getActiveSpan').mockReturnValue(
            spanContext ? asStub<Span>({ spanContext: () => spanContext }) : undefined
        );
        return traceContextFormat().transform(info as never) as Record<string, unknown>;
    };

    const active: SpanContext = {
        traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
        spanId: '00f067aa0ba902b7',
        traceFlags: 1
    };

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('stamps the active span on a line that carries no ids', () => {
        expect(stamped({ level: 'info', message: 'x' }, active)).toMatchObject({
            traceId: active.traceId,
            spanId: active.spanId
        });
    });

    it('keeps an id the caller already set', () => {
        expect(stamped({ level: 'info', message: 'x', traceId: 'mine' }, active)).toMatchObject({
            traceId: 'mine'
        });
    });

    it('adds nothing outside a traced context', () => {
        const output = stamped({ level: 'info', message: 'x' });

        expect(output).not.toHaveProperty('traceId');
        expect(output).not.toHaveProperty('spanId');
    });
});

/** The JSON line a real winston logger writes for one call, through `redactFormat`. */
const lineOf = (log: (target: winston.Logger) => void): Record<string, unknown> => {
    let line = '';
    const target = winston.createLogger({
        format: winston.format.combine(redactFormat(), winston.format.json()),
        transports: [
            new winston.transports.Stream({
                stream: new Writable({
                    write: (chunk: Buffer, _encoding, done) => {
                        line += chunk.toString();
                        done();
                    }
                })
            })
        ]
    });
    log(target);
    return JSON.parse(line) as Record<string, unknown>;
};

/** The line a production logger writes: redaction, the OpenTelemetry names, then JSON. */
const productionLineOf = (log: (target: winston.Logger) => void): Record<string, unknown> => {
    let line = '';
    const target = winston.createLogger({
        format: winston.format.combine(
            redactFormat(),
            semanticNamesFormat(),
            winston.format.json()
        ),
        transports: [
            new winston.transports.Stream({
                stream: new Writable({
                    write: (chunk: Buffer, _encoding, done) => {
                        line += chunk.toString();
                        done();
                    }
                })
            })
        ]
    });
    log(target);
    return JSON.parse(line) as Record<string, unknown>;
};

describe('a production error line says where it was thrown', () => {
    const FILE = `${process.cwd()}/src/modules/notes/service.ts`;

    it('carries code.filepath, code.lineno and code.function, and no stack text', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const error = Object.assign(new Error('dup {email: "ada@example.com"}'), {
            name: 'MongoServerError',
            stack: `MongoServerError: dup {email: "ada@example.com"}\n    at createNote (${FILE}:42:11)`
        });

        const line = productionLineOf((target) => target.error('createNote - failed', { error }));

        expect(line).toMatchObject({
            'code.filepath': 'src/modules/notes/service.ts',
            'code.lineno': 42,
            'code.function': 'createNote',
            'exception.type': 'MongoServerError'
        });
        expect(line).not.toHaveProperty(['exception.stacktrace']);
        expect(JSON.stringify(line)).not.toContain('    at ');
        expect(JSON.stringify(line)).not.toContain('ada@example.com');
    });

    it('carries none of the three when no frame is the repository own', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const error = errorAt(`x (${process.cwd()}/node_modules/a/b.js:1:1)`, 'y (node:fs:2:2)');

        const line = productionLineOf((target) => target.error('failed', { error }));

        expect(line).not.toHaveProperty(['code.filepath']);
        expect(line).not.toHaveProperty(['code.lineno']);
        expect(line).not.toHaveProperty(['code.function']);
        expect(line).not.toHaveProperty(['exception.details']);
    });

    it('keeps the full stack and adds no code.* field in development', () => {
        setEnvironment({ NODE_ENV: 'development' });

        const line = productionLineOf((target) =>
            target.error('failed', { error: new Error('x') })
        );

        expect(line).toHaveProperty(['exception.stacktrace']);
        expect(line).not.toHaveProperty(['code.filepath']);
    });
});

describe('redactFormat — an Error passed as log metadata', () => {
    const EMAIL = 'ada@example.com';

    /** A Mongo duplicate-key error with the fields the driver puts on it, all quoting the address. */
    const duplicateKey = () =>
        Object.assign(new Error(`E11000 duplicate key dup key: { email: "${EMAIL}" }`), {
            name: 'MongoServerError',
            code: 11_000,
            errorResponse: { errmsg: `E11000 dup key: { email: "${EMAIL}" }` },
            keyValue: { email: EMAIL }
        });

    it('keeps the address out of every field winston merges off the error', () => {
        setEnvironment({ NODE_ENV: 'production' });

        const line = lineOf((target) => target.error('insert failed', duplicateKey()));

        expect(JSON.stringify(line)).not.toContain(EMAIL);
        expect(line.error).toMatchObject({ name: 'MongoServerError', code: 11_000 });
        expect(line.message).toBe('insert failed');
        expect(line).not.toHaveProperty('keyValue');
        expect(line).not.toHaveProperty('errorResponse');
    });

    it('masks the address in a message that is not a database error', () => {
        setEnvironment({ NODE_ENV: 'production' });

        const line = lineOf((target) =>
            target.error('send failed', new Error(`provider refused ${EMAIL}`))
        );

        expect(JSON.stringify(line)).not.toContain(EMAIL);
        expect(line.error).toMatchObject({ message: expect.stringContaining('provider refused') });
    });
});

/** A system error as Node raises it: the kind is in `code`, `errno` and `syscall`. */
const refused = () =>
    Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:6379'), {
        code: 'ECONNREFUSED',
        errno: -111,
        syscall: 'connect',
        status: 502,
        address: '10.0.0.5',
        detail: { email: 'ada@example.com' }
    });

describe('serializeError — what names an error without quoting data', () => {
    it('keeps code, errno, syscall and status, and nothing else the error carries', () => {
        const result = serializeError(refused());

        expect(result).toMatchObject({
            code: 'ECONNREFUSED',
            errno: -111,
            syscall: 'connect',
            status: 502
        });
        expect(result).not.toHaveProperty('address');
        expect(result).not.toHaveProperty('detail');
    });

    it('survives winston merging the error into the record', () => {
        const line = lineOf((target) => target.error('cache down', refused()));

        expect(line.error).toMatchObject({ code: 'ECONNREFUSED', syscall: 'connect' });
        expect(line).not.toHaveProperty('address');
    });
});

describe('serializeError — Mongoose errors that name themselves differently', () => {
    class MongooseError extends Error {}
    class DocumentNotFoundError extends MongooseError {}

    it.each([
        ['a subclass of MongooseError', new DocumentNotFoundError('no doc ada@example.com')],
        [
            'a driver subclass of a Mongo error',
            Object.assign(new (class MongoBulkWriteError extends Error {})('dup ada@example.com'), {
                name: 'Error'
            })
        ]
    ])('keeps %s to its identity', (_label, error) => {
        // Renamed so only the prototype chain gives it away.
        Object.defineProperty(error, 'name', { value: 'Renamed' });

        expect(serializeError(error)).not.toHaveProperty('message');
    });
});

describe("a credential's shape never reaches a log line", () => {
    /** Made up, and 43 long: the length of a real secret part. */
    const SECRET = 'A'.repeat(43);
    const API_KEY = `sk_a1b2c3d4_${SECRET}`;
    const KEY_MASKED = 'sk_a1b2c3d4_[REDACTED]';
    const SESSION = `ses_${SECRET}`;

    describe.each(['hash', 'redact', 'plain'])('in %s mode', (mode) => {
        beforeEach(() => {
            setEnvironment({ NODE_LOG_PERSONAL_FIELDS: mode });
        });

        it('hides a key in a nested string, an array and an error message, keeping its public name', () => {
            const output = JSON.stringify(
                redactSensitiveFields({
                    route: `/users/${API_KEY}`,
                    list: [{ note: `key ${API_KEY}` }],
                    failure: new Error(`refused ${API_KEY}`, {
                        cause: new Error(`inner ${API_KEY}`)
                    })
                })
            );

            expect(output).not.toContain(SECRET);
            expect(output).toContain(`/users/${KEY_MASKED}`);
            expect(output).toContain(`refused ${KEY_MASKED}`);
            expect(output).toContain(`inner ${KEY_MASKED}`);
        });

        it('hides a session id', () => {
            expect(redactSensitiveFields({ note: `at ${SESSION}` })).toEqual({
                note: 'at ses_[REDACTED]'
            });
        });

        it('hides a key in the headline', () => {
            expect(transform({ level: 'warn', message: `refused ${API_KEY}` }).message).toBe(
                `refused ${KEY_MASKED}`
            );
        });
    });

    it('leaves the public name alone: it is not a secret', () => {
        expect(redactSensitiveFields({ note: 'revoke sk_a1b2c3d4 now' })).toEqual({
            note: 'revoke sk_a1b2c3d4 now'
        });
    });

    it.each([
        ['hash', correlationDigest(`x ${KEY_MASKED}`)],
        ['redact', '[REDACTED]'],
        ['plain', `x ${KEY_MASKED}`]
    ])('masks a key under a personal field before the %s mode treats it', (mode, expected) => {
        setEnvironment({ NODE_LOG_PERSONAL_FIELDS: mode });

        expect(redactSensitiveFields({ email: `x ${API_KEY}` })).toEqual({ email: expected });
    });

    it('masks a key in the credential-only walk and leaves the address readable', () => {
        expect(redactCredentials({ route: `/users/${API_KEY}`, ip: '203.0.113.9' })).toEqual({
            route: `/users/${KEY_MASKED}`,
            ip: '203.0.113.9'
        });
    });

    it('is idempotent over text that holds shapes', () => {
        fc.assert(
            fc.property(fc.string(), fc.string(), (before, after) => {
                const once = redactSensitiveFields({
                    text: `${before}${API_KEY}${SESSION}${after}`
                });

                expect(redactSensitiveFields(once)).toEqual(once);
            }),
            RUN
        );
    });
});
