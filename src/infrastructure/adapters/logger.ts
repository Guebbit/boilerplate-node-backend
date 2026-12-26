/**
 * @module
 * Structured logging.
 *
 * @see docs/operate/winston.md#two-log-streams
 */

/**
 * Winston is the logging library: a `Logger` combines *formats* (a transform pipeline applied
 * to every log record) with *transports* (where the record is written). Everything below is
 * built out of those two concepts.
 */
import winston from 'winston';
import { extractErrorMessage } from '@guebbit/js-toolkit';
import { hostname } from 'node:os';
/**
 * Relative, not the `@infrastructure` alias: this file sits on `global-setup.ts`'s own import
 * chain (via `scenarios/support/ephemeral-mongo.ts`), which is loaded outside jest's normal
 * module resolution — see that file's own comment. An alias resolves at `tsc`/`eslint` time but
 * fails at jest's globalSetup runtime.
 */
import { topAppFrame } from './top-app-frame';
import { isRelaxedEnvironment, loggingConfig, PERSONAL_FIELD_MODES } from '../runtime/config';
import { toSemanticNames } from './semantic-names';
import {
    REDACTED,
    isSensitiveKey,
    maskCredentialShapes,
    maskMessage,
    normalizeKey,
    personalFieldStandIn,
    redactionRules,
    scrubError
} from './log-scrub';
import { getActiveSpanContext } from '../observability/span-context';

/** A structured log call's own object form: a `message` plus whatever context goes with it. */
export type LogFields = Record<string, unknown>;

/**
 * The logging port every other tier depends on instead of winston directly. Narrow on
 * purpose: it states exactly the calls this codebase makes — `logger.info('text')`,
 * `logger.error('text', error)`, `logger.error({ message, ...meta })`, `logger.log(level, ...)` —
 * so a project swapping winston for another library only has to satisfy this, not winston's own,
 * much wider `Logger` interface.
 */
export interface Logger {
    /** @param meta - a bare string, an `Error`, or a metadata object; redacted before it is written */
    debug(input: string | LogFields, meta?: unknown): void;

    /** @param meta - a bare string, an `Error`, or a metadata object; redacted before it is written */
    info(input: string | LogFields, meta?: unknown): void;

    /** @param meta - a bare string, an `Error`, or a metadata object; redacted before it is written */
    warn(input: string | LogFields, meta?: unknown): void;

    /** @param meta - a bare string, an `Error`, or a metadata object; redacted before it is written */
    error(input: string | LogFields, meta?: unknown): void;

    /** The level is an explicit first argument rather than a fixed method — `audit.ts` picks it per event. */
    log(level: string, message: string, meta?: unknown): void;
}

/** Marker for a value already on the path being walked — a cycle, which would recurse forever. */
const CIRCULAR = '[Circular]';

/**
 * Personal-data field names. A DIFFERENT policy from `SENSITIVE_FIELDS` (`log-scrub.ts`): these
 * are not credentials, so hashing rather than dropping them is the right default — data
 * minimisation applies to logs the same as to collections, but a log line that can no longer be
 * correlated to a user is a log line nobody can debug with either.
 * Kept as a SEPARATE set on purpose: a credential must never be hashed-and-kept, only ever
 * replaced, and merging the two lists would blur that line the day someone adds a field to one
 * without thinking about which policy it needs.
 */
export const PERSONAL_FIELDS = new Set(redactionRules.personalFields);

/**
 * How {@link PERSONAL_FIELDS} are treated on the way to a transport, from
 * `NODE_LOG_PERSONAL_FIELDS`. `hash` is the default: a local dev log is a different risk from a
 * shipped one, but a boilerplate's DEFAULT config is the one most deployments never revisit, so
 * the private setting has to be the one that ships.
 *
 * - `hash` — replaced with a short, stable digest. The SAME input always produces the SAME
 *   digest, so a trace stays followable ("did this user's requests all fail the same way")
 *   without the log line being readable on its own.
 * - `redact` — replaced with {@link REDACTED}, same as a credential. No correlation at all.
 * - `plain` — left untouched. For local development, where the log never leaves the machine.
 */
type PersonalFieldMode = (typeof PERSONAL_FIELD_MODES)[number];

/**
 * Reads `NODE_LOG_PERSONAL_FIELDS`, `hash` when it is unset. An unrecognised value is refused at
 * boot by its slice (`runtime/config.ts`) rather than falling back — silently keeping the safest
 * mode is right for "unset", wrong for a typo nobody would otherwise notice.
 */
export const resolvePersonalFieldMode = (): PersonalFieldMode =>
    loggingConfig().NODE_LOG_PERSONAL_FIELDS;

/**
 * Recursively redact sensitive fields from objects and arrays.
 * Any key present in SENSITIVE_FIELDS is replaced with the literal `[REDACTED]`; in every other
 * string, a credential's shape (an API key, a personal token, a session id) loses its secret part.
 *
 * Exported for direct unit testing. Note it returns *copies* rather than mutating: the caller
 * usually passes live request/domain objects, and mutating them would corrupt the actual request.
 */
export const redactSensitiveFields = (input: unknown): unknown =>
    redactWalk(input, new WeakSet(), true);

/**
 * The credential half of {@link redactSensitiveFields}: same walk, but personal fields are left
 * as they are. For a store that keeps `ip` readable on purpose (the audit row) yet must never
 * hold a password, a token or a key's secret part (its `route` may carry one in the path).
 */
export const redactCredentials = (input: unknown): unknown =>
    redactWalk(input, new WeakSet(), false);

/** What every string loses, a log line's and a stored row's: the secret part of a credential's shape. */
const hideCredentialShapes = (text: string): string => maskCredentialShapes(text, REDACTED);

/**
 * The shared walk behind {@link redactSensitiveFields} and {@link redactCredentials}.
 *
 * @param input - the value to copy
 * @param ancestors - the objects on the path to this one
 * @param scrubPersonal - also apply the personal-field mode (log line) or leave them (stored row)
 * @param maskString - what every string loses; {@link maskText} inside a log line's `cause` or `error`
 */
const redactWalk = (
    input: unknown,
    ancestors: WeakSet<object>,
    scrubPersonal: boolean,
    maskString: (text: string) => string = hideCredentialShapes
): unknown => {
    /**
     * An Error's fields are non-enumerable, so the walk below would turn one into `{}`: nested
     * anywhere (`{ cause: error }`, `{ errors: [...] }`), it is serialised first.
     */
    if (input instanceof Error) return redactError(input, ancestors, scrubPersonal);

    if (typeof input === 'string') return maskString(input);
    if (input === null || typeof input !== 'object') return input;

    /**
     * A caller may hand in a graph with a cycle (a request, a Mongoose document); without this,
     * the walk overflows the stack inside the log call and takes the caller down with it.
     */
    if (ancestors.has(input)) return CIRCULAR;
    ancestors.add(input);

    /**
     * Arrays first: `typeof [] === 'object'`, so without this branch an array would be
     * rebuilt as an object with numeric string keys.
     */
    const result = Array.isArray(input)
        ? input.map((item) => redactWalk(item, ancestors, scrubPersonal, maskString))
        : redactEntries(input as Record<string, unknown>, ancestors, scrubPersonal, maskString);

    /**
     * Only the current path counts: the same object reached twice by different routes is
     * shared, not circular.
     */
    ancestors.delete(input);
    return result;
};

/**
 * One error, serialised and walked.
 *
 * Its `cause` is error text whatever its type: `new Error('save failed', { cause: 'no mailbox
 * ada@example.com' })`, or a plain object quoting the same. So in a log line every string in it loses
 * its addresses too, like a message does. The error itself counts as an ancestor, because
 * {@link serializeError} makes a new object each time: a `cause` that leads back to it would never end.
 *
 * @param error - the error to serialise
 * @param ancestors - the objects on the path to this one
 * @param scrubPersonal - whether personal data gets the mode treatment
 */
const redactError = (error: Error, ancestors: WeakSet<object>, scrubPersonal: boolean): unknown => {
    if (ancestors.has(error)) return CIRCULAR;
    ancestors.add(error);
    const { cause, ...fields } = serializeError(error);
    const result = {
        ...redactEntries(fields, ancestors, scrubPersonal, hideCredentialShapes),
        ...(cause !== undefined && {
            cause: redactWalk(
                cause,
                ancestors,
                scrubPersonal,
                scrubPersonal ? maskText : hideCredentialShapes
            )
        })
    };
    ancestors.delete(error);
    return result;
};

/**
 * One object's entries, each redacted, hashed or walked — see {@link redactWalk}.
 *
 * @param input - the object to copy
 * @param ancestors - the objects on the path to this one
 * @param scrubPersonal - whether personal fields get the mode treatment
 * @param maskString - what every string loses
 */
const redactEntries = (
    input: Record<string, unknown>,
    ancestors: WeakSet<object>,
    scrubPersonal: boolean,
    maskString: (text: string) => string
): Record<string, unknown> => {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
        const normalized = normalizeKey(key);
        /**
         * Credential first — SENSITIVE_FIELDS always wins if a name were ever on both lists.
         * Personal-data fields only get the mode treatment when the value is itself a string;
         * a nested object under a personal-sounding key (unlikely, but not impossible) still
         * gets walked normally rather than silently skipped.
         */
        if (isSensitiveKey(normalized)) result[key] = REDACTED;
        else if (scrubPersonal && PERSONAL_FIELDS.has(normalized) && typeof value === 'string')
            result[key] = personalFieldStandIn(maskCredentialShapes(value, REDACTED));
        /**
         * Otherwise recurse so nested secrets (`{ user: { credentials: { password } } }`) and
         * nested personal data are caught too.
         * What sits under `error` is error text even when it is not an `Error` (a thrown text or
         * object), so a log line takes its addresses out like a message's.
         */ else
            result[key] = redactWalk(
                value,
                ancestors,
                scrubPersonal,
                scrubPersonal && normalized === 'error' ? maskText : maskString
            );
    }
    return result;
};

/**
 * Masks a message text: a credential's shape always, whatever the mode; then the email and IP
 * addresses, following {@link PersonalFieldMode}: `hash` and `redact` stand in for each address
 * like they do for the `email` field, `plain` leaves them alone.
 *
 * @param text - a log headline or an error message
 */
const maskText = (text: string): string => {
    const shapesMasked = hideCredentialShapes(text);
    return resolvePersonalFieldMode() === 'plain'
        ? shapesMasked
        : maskMessage(shapesMasked, personalFieldStandIn);
};

/**
 * The fields of a non-database error that name its kind and carry no data: the system error code,
 * errno and syscall (`ECONNRESET`, `connect`) and an HTTP-style `status`. Winston's merge of an
 * error into the record is undone by {@link restoreSplatError}, which drops these with the rest of
 * the error's own fields, so they are put back here. Only strings and numbers are kept.
 *
 * @param error - the error being serialised
 */
const identifyingFields = (error: Error): Record<string, string | number> => {
    const kept: Record<string, string | number> = {};
    for (const name of ['code', 'errno', 'syscall', 'status']) {
        const value: unknown = Reflect.get(error, name);
        if (typeof value === 'string' || typeof value === 'number') kept[name] = value;
    }
    return kept;
};

/**
 * Normalize unknown thrown values into log-safe plain objects.
 *
 * - A known class that quotes data in its message (a database or SMTP error) keeps only its
 *   identifying fields, see `src/infrastructure/adapters/log-scrub.ts`. Every other error keeps its message, with the
 *   addresses and credential shapes in it masked.
 * - Stack is omitted in production to avoid leaking internals; its top app frame stays, as `frame`
 *   (see `top-app-frame.ts`), which says where the error was thrown and names no data.
 *
 * Needed because `Error` has non-enumerable properties: `JSON.stringify(new Error('x'))`
 * yields `{}`, silently losing the message. This pulls the useful fields onto a plain object.
 * Every error the redaction walk meets (top level, nested, `cause`) goes through here.
 */
export const serializeError = (error: unknown): Record<string, unknown> => {
    if (error instanceof Error) {
        const { stack, ...fields } = scrubError(error) ?? {
            name: error.name,
            message: error.message,
            stack: error.stack,
            ...identifyingFields(error)
        };
        // Read from the error's own stack, not the scrubbed one: it is the frame, never the message line.
        const frame = isRelaxedEnvironment() ? undefined : topAppFrame(error.stack);
        return {
            ...fields,
            ...(frame && { frame }),
            ...(typeof fields.message === 'string' && { message: maskText(fields.message) }),
            /**
             * Stack traces expose absolute paths and dependency internals — useful locally,
             * an information leak in aggregated server logs. Kept only on a developer's machine or CI.
             */
            ...(isRelaxedEnvironment() && { stack }),
            // The wrapped error is usually the one that explains the failure.
            ...(error.cause !== undefined && { cause: error.cause })
        };
    }
    // `throw 'string'` and `throw { code: 1 }` are legal JS; keep *something* readable.
    return { raw: String(error) };
};

/**
 * An error as one line of text that may be STORED and shown: what {@link serializeError} keeps. A
 * message has its addresses and credential shapes masked. An error that keeps no message (a database
 * one) is its name, its code and the first line of our own code it passed through, which is where to
 * look: `MongoServerError (11000) at src/<file>.ts:42`. To log an error, pass the error itself instead.
 *
 * @param error - whatever was caught
 */
export const errorSummary = (error: unknown): string => {
    // js-toolkit: the message of a non-`Error` throw, `String(error)` when it has none. https://github.com/Guebbit/js-toolkit
    if (!(error instanceof Error)) return maskText(extractErrorMessage(error, String(error)));
    const { message, code } = serializeError(error);
    // Empty on Node's own `AggregateError` of a refused connection, whose `code` says it.
    if (typeof message === 'string' && message !== '') return message;
    const kind =
        typeof code === 'string' || typeof code === 'number'
            ? `${error.name} (${String(code)})`
            : error.name;
    const frame = topAppFrame(error.stack);
    return frame ? `${kind} at ${frame.filepath}:${String(frame.lineno)}` : kind;
};

/**
 * Stamp the active span's `traceId` and `spanId` on a record that has none, so every line of a
 * traced request joins its trace without the caller threading the ids through.
 *
 * Runs before {@link redactFormat}; {@link semanticNamesFormat} then renames both to
 * `trace_id` and `span_id`. Untraced contexts add nothing.
 */
export const traceContextFormat = winston.format((info) => {
    const { traceId, spanId } = getActiveSpanContext();
    if (traceId !== undefined && info.traceId === undefined) info.traceId = traceId;
    if (spanId !== undefined && info.spanId === undefined) info.spanId = spanId;
    return info;
});

/** winston's own key for the extra arguments of a log call; `triple-beam` is its transitive dependency. */
const SPLAT = Symbol.for('splat');

/**
 * Undo winston's merge of an Error passed as metadata (`logger.error('text', error)`).
 *
 * winston copies the error's own enumerable fields onto the record (a Mongo error's
 * `errorResponse.errmsg` and `keyValue` quote the offending email), appends its message to the
 * headline and lifts `stack` and `cause`: none of it passes through {@link serializeError}.
 * Those copies are deleted and the error goes back under `error`, where the scrub applies.
 * An `error` the caller set explicitly wins; the merged one is then dropped, not logged raw.
 *
 * @param info - the record, mutated in place
 */
const restoreSplatError = (info: Record<string | symbol, unknown>): void => {
    const splat: unknown = info[SPLAT];
    const merged = Array.isArray(splat) ? (splat[0] as unknown) : undefined;
    if (!(merged instanceof Error)) return;

    for (const key of Object.keys(merged)) {
        if (key !== 'level' && key !== 'message') Reflect.deleteProperty(info, key);
    }
    Reflect.deleteProperty(info, 'stack');
    Reflect.deleteProperty(info, 'cause');
    if (typeof info.message === 'string' && info.message.endsWith(` ${merged.message}`))
        info.message = info.message.slice(0, -merged.message.length - 1);
    info.error ??= merged;
};

/**
 * Apply error serialization and redaction before transport output.
 *
 * `winston.format(fn)` wraps a transform into a reusable format *factory* — calling the result
 * (`redactFormat()`, below) yields the actual format instance; the transform must return the
 * mutated `info` record (returning `false` would drop it entirely). Exported for the same reason
 * as `SENSITIVE_FIELDS`: this is the WIRING, and perfect redaction logic behind broken wiring
 * redacts nothing in production.
 */
export const redactFormat = winston.format((info) => {
    restoreSplatError(info);

    /**
     * `level` and `message` are winston's own reserved fields; separating them means the
     * redaction walk only sees caller-supplied metadata.
     */
    const { level, message, ...rest } = info;

    /**
     * winston copies an Error passed as metadata (`logger.error('text', error)`) onto the record
     * as a top-level `stack`, past `serializeError`'s own guard. Same rule: only a developer's
     * machine or CI keeps it.
     */
    if (!isRelaxedEnvironment()) {
        delete rest.stack;
        delete info.stack;
    }

    const redacted = redactSensitiveFields(rest);
    /**
     * The headline is not metadata, so the walk never sees it. winston appends a logged error's
     * message to it (`logger.error('text', error)`), which is where an address would ride in.
     */
    const headline = typeof message === 'string' ? maskText(message) : message;
    /**
     * Mutate `info` in place (winston requires the same object identity back) while
     * overwriting metadata with the redacted copy and restoring the reserved fields.
     */
    return Object.assign(info, { level, message: headline }, redacted);
});

/**
 * Rename the record's fields to OpenTelemetry semantic-convention names, see `semantic-names.ts`.
 * Runs AFTER {@link redactFormat}: the redaction lists know the names code writes (`ip`,
 * `userAgent`), and a renamed `client.address` would no longer be recognised as personal data.
 *
 * `level`, `message` and `timestamp` are winston's own and keep their names. The record is
 * rebuilt in place because winston requires the same `info` object back.
 */
export const semanticNamesFormat = winston.format((info) => {
    const renamed = toSemanticNames({ ...info });
    for (const key of Object.keys(info)) Reflect.deleteProperty(info, key);
    return Object.assign(info, renamed);
});

/**
 * Resolve runtime log level with sensible defaults per environment.
 *
 * Winston levels are hierarchical (error < warn < info < http < verbose < debug < silly);
 * `debug` locally, `info` in production to avoid paying ingestion cost for noise. Exported so
 * the environment matrix can be asserted rather than assumed.
 */
export const resolveLogLevel = (): string => {
    return loggingConfig().NODE_LOG_LEVEL ?? (isRelaxedEnvironment() ? 'debug' : 'info');
};

/**
 * Shared JSON format for production log shipping.
 *
 * `format.combine()` composes transforms left to right: timestamp first, then redaction over the
 * full record, then `json()` serializes last — one line per record, which log collectors (Loki,
 * CloudWatch, Datadog) expect.
 */
const baseFormat = winston.format.combine(
    // Explicit ISO-8601 with milliseconds and offset; the winston default is locale-dependent.
    winston.format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
    // Note the call: the factory above must be invoked to yield a format instance.
    traceContextFormat(),
    redactFormat(),
    semanticNamesFormat(),
    winston.format.json()
);

/**
 * Readable format for a person watching a terminal.
 *
 * Same pipeline as `baseFormat` up to redaction, then ANSI colour plus a single-line
 * human layout instead of JSON.
 */
const prettyFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
    traceContextFormat(),
    redactFormat(),
    semanticNamesFormat(),
    // `all: true` colours the whole line by level, not just the level token.
    winston.format.colorize({ all: true }),
    // `printf` is the terminal format: whatever string it returns is what gets written.
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
        /**
         * Append leftover metadata as compact JSON, and only when there is any —
         * otherwise every line would end in a useless `{}`.
         */
        const metaString = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
        // `String(...)` casts because winston types these fields as `unknown`.
        return `${String(timestamp)} [${level}] ${String(message)}${metaString}`;
    })
);

/**
 * Pick the console format from WHO IS READING as well as `NODE_ENV` — conflating the two silently
 * breaks log shipping. `isTTY` is true only for an interactive terminal, false for a pipe or a
 * container log file — exactly when something downstream has to parse the line. Pretty needs both
 * a relaxed environment and a TTY; production stays JSON regardless. Exported so the environment
 * matrix can be asserted rather than assumed.
 *
 * @see docs/operate/loki.md#trace-log-correlation
 */
export const resolveConsoleFormat = (): winston.Logform.Format =>
    isRelaxedEnvironment() && process.stdout.isTTY ? prettyFormat : baseFormat;

/**
 * Which copy wrote a line, on both loggers.
 *   pid:      which process on the host.
 *   hostname: which machine or pod. With N copies behind a load balancer every pod's node shows
 *             the same low pid, so pid alone cannot name the copy; the hostname is the pod name on
 *             Kubernetes. Not an instance id: copies on one host share it, hence host + pid.
 */
const originFields = { pid: process.pid, hostname: hostname() };

/**
 * Main application logger. Pretty on an interactive terminal, JSON everywhere else.
 *
 * `winston.createLogger()` returns the object every module imports as `logger`.
 * Call it as `logger.info('text')` or `logger.info({ message: 'text', ...meta })`.
 */
export const logger: Logger = winston.createLogger({
    // Minimum severity that gets emitted at all (see `resolveLogLevel`).
    level: resolveLogLevel(),
    /**
     * Logger-wide pipeline. The Console transport below overrides it per-environment,
     * but it stays the default for any transport added without its own `format`.
     */
    format: baseFormat,
    /**
     * Merged into every record — lets a log aggregator filter by service when several
     * apps ship to the same backend.
     */
    defaultMeta: {
        service: loggingConfig().NODE_SERVICE_NAME,
        ...originFields
    },
    transports: [
        /**
         * stdout only, deliberately: in containers the platform owns log collection and
         * rotation, so writing files inside the container would just fill the layer up.
         */
        new winston.transports.Console({
            format: resolveConsoleFormat()
        })
    ]
});

/**
 * Dedicated stream for security/audit events. Always JSON.
 *
 * Separate from `logger` on purpose: audit records are a compliance artefact, so they can't be
 * silenced by `NODE_LOG_LEVEL` (hard-coded `info`) or reformatted for dev reading (always
 * `baseFormat`) — the shape has to stay machine-stable. Fed by `@infrastructure/observability/audit`.
 */
export const auditLogger: Logger = winston.createLogger({
    // Fixed, not env-driven: audit trails cannot be turned off by configuration.
    level: 'info',
    format: baseFormat,
    defaultMeta: {
        service: loggingConfig().NODE_SERVICE_NAME,
        ...originFields,
        // Discriminator so the collector can route these to a separate index/retention policy.
        log_type: 'audit'
    },
    transports: [
        // JSON in every environment, dev included.
        new winston.transports.Console({
            format: baseFormat
        })
    ]
});
