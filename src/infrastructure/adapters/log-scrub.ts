/**
 * @module
 * What of an error and of a message text may reach a log line.
 *
 * Four jobs, shared by the log line and the span:
 * - The name list: which key names are credentials ({@link isSensitiveKey}).
 * - The stand-in for a personal value ({@link personalFieldStandIn}), the one
 *   `NODE_LOG_PERSONAL_FIELDS` policy for a log line and a span.
 * - {@link scrubError}: a known error class keeps its identifying fields, never its message.
 * - Message text, which redaction by key name never reads: {@link maskMessage} (addresses) and
 *   {@link maskCredentialShapes} (a key's, personal token's or session's own shape).
 *
 * The masks are pinned by `shared/cases/log-redaction.cases.yaml` (kinds `message`, `traceUrl`),
 * the file the PHP twin runs too. The expressions are NOT shared: each backend writes its own.
 *
 * Relative imports only: `logger.ts` imports this, and it sits on jest `globalSetup`'s chain.
 * Nothing here may load winston: `otel-sdk.ts` imports this before the instrumentations patch.
 * @see docs/understand/defences/disclosure.md#logs-and-telemetry
 */

import { loadSharedRules } from '../config/shared-rules/load';
import { logRedactionSchema } from '../config/shared-rules/log-redaction';
import { cookieData } from '../http/cookies.generated';
import { loggingConfig } from '../runtime/config';
import { pseudonymConfig } from '../security/config';
import { correlationDigest } from '../security/pseudonymise';

/** Replacement marker. A fixed string (rather than deletion) keeps log shape stable for parsers. */
export const REDACTED = '[REDACTED]';

/**
 * What stands in for one personal value, by `NODE_LOG_PERSONAL_FIELDS`: `plain` the value itself,
 * `redact` {@link REDACTED}, otherwise (`hash`) its digest. With no `NODE_PSEUDONYM_KEY` there is
 * no digest and `hash` gives {@link REDACTED} too: a log call must not throw, least of all the one
 * that reports the missing key.
 *
 * `hash` is a keyed hash (`pseudonymise('log', …)`), not a bare `sha256(value)`.
 * A bare hash of an IPv4 or a common email is brute-forced in seconds (2³² addresses, or a
 * breach list); a keyed hash is reversible only by whoever holds the key. GDPR pseudonymisation:
 * Art. 4(5), EDPB Guidelines 01/2025.
 *
 * Truncated to 12 hex characters (48 bits): a LOG CORRELATION aid, not a security boundary the
 * way a password hash is — nobody needs 256 bits of collision resistance to notice "same user,
 * three log lines". `hmac:` prefixed, not `sha256:` — the algorithm name alone can't tell a
 * reader (or downstream parser) whether the digest was keyed, and this one only ever is.
 *
 * @param value - the personal value, a log field or an address
 */
export const personalFieldStandIn = (value: string): string => {
    const mode = loggingConfig().NODE_LOG_PERSONAL_FIELDS;
    if (mode === 'plain') return value;
    if (mode === 'redact' || pseudonymConfig().NODE_PSEUDONYM_KEY === undefined) return REDACTED;
    return correlationDigest(value);
};

/**
 * The redaction lists, from `shared/rules/log-redaction.yaml` — the file the PHP twin reads too.
 * Loaded once at import; a malformed file fails the boot.
 */
export const redactionRules = loadSharedRules('log-redaction', logRedactionSchema);

/**
 * Field names that must never be logged in clear text.
 *
 * A `Set`, not an array, so the recursive walk is O(1) per key. Compared after
 * {@link normalizeKey}, so one entry catches every spelling of it: `Authorization`,
 * `new_password`/`newPassword`/`new-password`, `x-api-key`/`xApiKey`. It is `log-redaction.yaml`'s
 * list plus every secret cookie name from `cookies.generated.yaml`.
 *
 * Exported so `tests/unit/infrastructure/adapters/logger.test.ts` can assert every entry
 * individually rather than sampling — a redaction list is a security policy, and the entries
 * nobody sampled are the ones that leak.
 */
export const SENSITIVE_FIELDS = new Set([
    ...redactionRules.sensitiveFields,
    // The cookie names marked `secret` in `shared/rules/cookies.generated.yaml`: the twin adds them the same way.
    ...Object.values(cookieData)
        .filter((cookie) => cookie.secret)
        .map((cookie) => cookie.name)
]);

/**
 * Fragments that make a key sensitive wherever they appear in it, after {@link normalizeKey}.
 *
 * Substring, not exact, because secrets are named by what they ARE and the spellings multiply
 * (`resetToken`, `webhookSecret`, `x-hub-signature`, `otpauthUrl`, `backupCodes`). Deliberately
 * not here: `code` (the first thing a debugger reads), and any broad `code|key|link` pattern.
 * An allowlist is the other design and is not used: it would hide every new field by default.
 *
 * Exported so the policy test can assert each entry.
 */
export const SENSITIVE_KEY_FRAGMENTS = redactionRules.sensitiveKeyFragments;

/**
 * A key as the redaction lists compare it: lowercase, with `_` and `-` dropped. The codebase
 * writes camelCase (`refreshToken`), HTTP writes kebab-case (`x-api-key`), and a list spelled one
 * way must not miss the others.
 *
 * @param key - the key as the caller wrote it
 */
export const normalizeKey = (key: string): string => key.toLowerCase().replaceAll(/[_-]/g, '');

/** {@link SENSITIVE_FIELDS}, normalised once for the lookup. */
const SENSITIVE_KEYS = new Set([...SENSITIVE_FIELDS].map((field) => normalizeKey(field)));

/**
 * Whether a normalised key is a credential: an exact entry, or one containing a fragment.
 *
 * @param normalized - the key after {@link normalizeKey}
 */
export const isSensitiveKey = (normalized: string): boolean =>
    SENSITIVE_KEYS.has(normalized) ||
    SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment));

/**
 * Names of the driver and ODM errors, by `name` rather than `instanceof`: `mongodb` and `bson`
 * are transitive dependencies and a second copy would make `instanceof` answer false.
 */
const DATABASE_ERROR_NAME =
    /^(?:Mongo\w*Error|ValidationError|ValidatorError|CastError|VersionError|DocumentNotFoundError|StrictModeError|BSONError)$/;

/**
 * Whether the error, or any class it extends, carries a database error's name. The prototype
 * chain is walked because Mongoose's subclasses (`DocumentNotFoundError`, `VersionError`, a
 * subclass of an app's own) all end in `MongooseError` yet name themselves differently.
 *
 * @param error - whatever was caught
 */
const isDatabaseError = (error: Error): boolean => {
    if (DATABASE_ERROR_NAME.test(error.name)) return true;
    let prototype: unknown = Object.getPrototypeOf(error);
    while (typeof prototype === 'object' && prototype !== null) {
        const constructorName = /**
         * `constructor` is a function or absent; only its `name` is read, and the `typeof`
         * check below keeps a non-string out.
         */
        (Reflect.get(prototype, 'constructor') as { name?: unknown } | undefined)?.name;
        if (typeof constructorName === 'string' && DATABASE_ERROR_NAME.test(constructorName))
            return true;
        prototype = Object.getPrototypeOf(prototype);
    }
    return false;
};

/**
 * The scrubbed fields of an error whose class is known to quote data in its message, or
 * `undefined` for any other error (the caller then keeps it whole).
 *
 * - Mongo/Mongoose: name, code and stack FRAMES. The message carries the offending values (a
 *   duplicate-key error names the email). The stack's leading lines are that message, so only
 *   the `    at ...` lines are kept; they name where the error came from and no data.
 * - Nodemailer: name, code, `responseCode` and `command`, and the message minus the SMTP
 *   server's reply, which echoes the recipient.
 *
 * @param error - whatever was caught
 */
export const scrubError = (error: Error): Record<string, unknown> | undefined => {
    if (isDatabaseError(error)) {
        // A message may span several lines, so frames are picked by shape, not by "drop line one".
        const frames = (error.stack ?? '')
            .split('\n')
            .filter((line) => /^\s+at /.test(line))
            .join('\n');
        return { name: error.name, code: 'code' in error ? error.code : undefined, stack: frames };
    }
    if ('command' in error && 'responseCode' in error && 'response' in error) {
        const reply = typeof error.response === 'string' ? `: ${error.response}` : '';
        return {
            name: error.name,
            message: reply ? error.message.replace(reply, '') : error.message,
            code: 'code' in error ? error.code : undefined,
            responseCode: error.responseCode,
            command: error.command
        };
    }
    return undefined;
};

/**
 * Email addresses, IPv6 addresses (full, compressed, IPv4-mapped) and IPv4 addresses, in one
 * pass so an address is never matched twice. Case-insensitive, Unicode-aware.
 *
 * - Email: the domain's first label may not be `<digits>x` (the `logo@2x.png` retina suffix).
 * - IPv6: needs a `::` or all eight groups, so a clock time (`12:30:45`) stays; not preceded by
 *   a word character or a colon.
 * - IPv4: each octet 0-255 (`999.1.1.1` stays), not part of a longer dotted number.
 */
const ADDRESS = (() => {
    const group = '[0-9a-f]{1,4}';
    const octet = String.raw`(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)`;
    const v4 = String.raw`${octet}(?:\.${octet}){3}`;
    const tail = `(?:(?:${group}:){0,5}${v4}|${group}(?::${group}){0,6})`;
    const v6 = String.raw`(?<![\w:])(?:(?:${group}:){7}${group}|${group}(?::${group}){0,6}::${tail}?|::${tail})(?![\w:])`;
    const email = String.raw`[\p{L}\p{N}._%+-]+@(?!\d+x\.)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}`;
    const ipv4 = String.raw`(?<![\w.])${v4}(?!\w|\.\d)`;
    return new RegExp(`${email}|${v6}|${ipv4}`, 'giu');
})();

/**
 * Replaces every email and IP address in `text` with its pseudonym, so the line stays
 * correlatable with the hashed `email` and `ip` fields.
 *
 * The address is lowercased before it is pseudonymised: stored emails are lowercase, and a
 * message that quotes `Ada@Example.com` must hash like the `email` field does.
 *
 * @param text - a log headline or an error message
 * @param pseudonym - the stand-in for one address, already lowercased
 */
export const maskMessage = (text: string, pseudonym: (address: string) => string): string =>
    text.replaceAll(ADDRESS, (address) => pseudonym(address.toLowerCase()));

/**
 * A credential's own shape: an API key (`sk_` + 8-character public name + `_` + the 43-character
 * secret), a personal token (`pat_`, same layout) or a session id (`ses_` + 43 characters). All are
 * base64url, so `[\w-]`.
 *
 * - Group 1 is the prefix: for a key or a token it holds the public name, which the audit trail
 *   shows anyway.
 * - `{43,}` and no word boundary: a key glued to other text is hidden too. The price is that any
 *   word ending in `ses_` followed by 43 or more such characters is masked; a UUID or an ObjectId
 *   is too short to be.
 * - The frontend cuts keys and tokens of this shape out of its addresses: `WHOLE_KEY` in
 *   `<paired-frontend>/src/app/router/index.ts`. Change both.
 */
const CREDENTIAL_SHAPE = /((?:sk|pat)_[\w-]{8}_|ses_)[\w-]{43,}/g;

/**
 * Replaces the secret part of every API key, personal token and session id in `text` with `marker`, keeping the
 * prefix (`sk_a1b2c3d4_[REDACTED]`, `ses_[REDACTED]`). The kept part names which key to revoke.
 * Unconditional: `NODE_LOG_PERSONAL_FIELDS=plain` does not turn it off. The result never matches
 * again, so a second pass changes nothing.
 *
 * @param text - a log string or a request target
 * @param marker - what stands in for the secret part
 */
export const maskCredentialShapes = (text: string, marker: string): string =>
    text.replaceAll(CREDENTIAL_SHAPE, (_shape, prefix: string) => `${prefix}${marker}`);
