/**
 * @module
 * The names a structured log line is WRITTEN with.
 *
 * Code logs camelCase fields (`actorUserId`, `statusCode`). The line that reaches Loki, a SIEM
 * or any other collector carries OpenTelemetry semantic-convention names instead (`user.id`,
 * `http.response.status_code`), so a dashboard or an alert written against the standard works
 * here unchanged.
 *
 * Relative imports only: `logger.ts` sits on jest's `globalSetup` import chain.
 *
 * @see docs/operate/winston.md#field-names-in-the-log-line
 */

import { isPlainObject } from '../object-guards';
import { semanticLogNameData } from './semantic-log-names.generated';

/** One structured log record, before or after the rename. */
type LogRecord = Record<string, unknown>;

/**
 * Field name in code -> name on the log line.
 *
 * Standard names where OpenTelemetry has one (https://opentelemetry.io/docs/specs/semconv/),
 * `app.*` where it has none: the spec asks custom attributes to live under the producer's own
 * namespace, never to squat on a standard one.
 *
 * `traceId` and `spanId` become `trace_id` and `span_id`: the OpenTelemetry Logs Data Model
 * puts trace context at the top level of a record, and `@opentelemetry/instrumentation-winston`
 * writes exactly those two keys. Grafana's Loki -> Tempo link reads `trace_id` (docs/operate/loki.md).
 * The table is data: `shared/rules/semantic-log-names.yaml`.
 */
export const SEMANTIC_LOG_NAMES: Readonly<Record<string, string>> = semanticLogNameData;

/**
 * `error` -> the `exception.*` attributes (https://opentelemetry.io/docs/specs/semconv/exceptions/).
 * A bare string or number becomes `exception.message`.
 *
 * @param error - the value logged under `error`
 * @returns the attributes to merge into the record
 */
const exceptionAttributes = (error: unknown): LogRecord => {
    if (!isPlainObject(error)) return { 'exception.message': String(error) };
    const { name, message, stack, cause, frame, ...rest } = error;
    return {
        ...(name !== undefined && { 'exception.type': name }),
        ...(message !== undefined && { 'exception.message': message }),
        ...(stack !== undefined && { 'exception.stacktrace': stack }),
        ...(cause !== undefined && { 'exception.cause': cause }),
        // The top app frame a production line keeps in place of the stack: https://opentelemetry.io/docs/specs/semconv/registry/attributes/code/
        ...(isPlainObject(frame) && {
            'code.filepath': frame.filepath,
            'code.lineno': frame.lineno,
            ...(frame.function !== undefined && { 'code.function': frame.function })
        }),
        // Anything else on the error (an `ApiError`'s code, a Mongo error's index) stays visible.
        ...(Object.keys(rest).length > 0 && { 'exception.details': rest })
    };
};

/**
 * The record with its field names replaced; values are untouched.
 *
 * Top level only: nested objects (`metadata`, `error.cause`) are the call site's own shape. A
 * field is left alone when its target name is already taken.
 *
 * @param record - the record after redaction
 * @returns a new record carrying the semantic-convention names
 */
export const toSemanticNames = (record: LogRecord): LogRecord => {
    const renamed: LogRecord = {};
    for (const [key, value] of Object.entries(record)) {
        if (key === 'error' && value !== undefined)
            Object.assign(renamed, exceptionAttributes(value));
        // `user.roles` is a list in the convention, one entry here: the role the actor held.
        else if (key === 'actorRole') renamed['user.roles'] = [value];
        else renamed[SEMANTIC_LOG_NAMES[key] ?? key] = value;
    }
    return renamed;
};
