/**
 * @module
 * Audit trail — the "who did what to which resource, and did it work" record. Deliberately
 * separate from application logging: audit entries are a security/compliance artefact, so they
 * go to a dedicated always-on logger (`auditLogger`) with a stable, machine-readable field set
 * that must not be reshaped for convenience.
 *
 * @see docs/operate/winston.md#audit-events
 */

import { auditLogger, redactCredentials } from '@infrastructure/adapters/logger';
import { getActiveSpanContext } from '@infrastructure/observability/span-context';
import type { AuthorizationScope, CallerContext } from '@types';
import { coreAuditActions } from './audit-actions.generated';

/**
 * Action constants — domain.resource.verb dot-notation, so a log backend can filter by prefix
 * (`auth.*`, `note.*`) and a typo at a call site can't silently defeat an alert.
 *
 * Only the app-level actions live here — every domain action belongs to its own module
 * (each module's `audit.ts`), because `infrastructure` must not know which domains exist.
 * These are the exception: the guards emit them for requests refused before any domain saw
 * them, so no module could own them. The list is `shared/rules/audit-actions.yaml`.
 */
export { coreAuditActions } from './audit-actions.generated';

/** The app-level action strings, derived from {@link coreAuditActions}'s values. */
type CoreAuditAction = (typeof coreAuditActions)[keyof typeof coreAuditActions];

/**
 * Module name → that module's action strings. Augmented per module (declaration merging), so
 * `infrastructure` never imports from a module — each module's `audit.ts` shows the shape.
 * `app` holds the app-level actions, so the map is never empty and a build with no module still
 * has a union to read.
 *
 * @public
 */
export interface AuditActionMap {
    app: CoreAuditAction;
}

/**
 * Every action this build can emit: the app-level actions, plus whatever the enabled modules
 * declare. Delete a module and its actions leave the union with it.
 */
export type AuditAction = AuditActionMap[keyof AuditActionMap];

/**
 * Every privilege level an entry can record. Written here, not read off the audit-trail module's contract,
 * because the emitter exists in a build without that module; the audit-log model holds this list
 * and the contract's `actorRole` enum equal at compile time.
 */
export const AUDIT_ACTOR_ROLES = ['admin', 'user', 'anonymous', 'system'] as const;

/** One privilege level of {@link AUDIT_ACTOR_ROLES}. */
export type AuditActorRole = (typeof AUDIT_ACTOR_ROLES)[number];

/** Whether an audited action worked. Held equal to the contract's `outcome` enum like the roles. */
export const AUDIT_OUTCOMES = ['success', 'failure'] as const;

/** One outcome of {@link AUDIT_OUTCOMES}. */
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];

/** The log level of an emitted entry. Held equal to the contract's `level` enum like the roles. */
export const AUDIT_LEVELS = ['info', 'warn'] as const;

/** One level of {@link AUDIT_LEVELS}. */
export type AuditLevel = (typeof AUDIT_LEVELS)[number];

/**
 * camelCase here, in Mongo and in the API. The logger's `semanticNamesFormat` renames them to
 * OpenTelemetry semantic-convention names in the log line only.
 */
export interface AuditEvent {
    /** Who acted. 'unknown' when unresolvable — never omitted, so queries can rely on it. */
    actorUserId: string;
    /**
     * Privilege level at the time of the action, so a later role change cannot rewrite history.
     * `system` is `SYSTEM_ACTOR` — a background job, never a real account — kept apart from
     * `admin` so the trail can tell "an operator did this" from "a sweep did".
     */
    actorRole: AuditActorRole;
    /**
     * The tenant role name behind `actorRole`, e.g. `moderator` — open where `actorRole` is
     * closed, so a reader can ask "which moderator did this" without a renamed role invalidating
     * a query against the field above it. Absent for a request that never resolved a role at all.
     */
    actorRoleName?: string;
    /**
     * The api-key behind `actorUserId`, e.g. `sk_a1b2c3d4` (the public prefix only, never the
     * secret) — or, on a refusal, the key that was presented (only when its secret was right).
     * Sibling to `actorRoleName`, absent for a request that resolved a human session instead.
     * Lets a reader tell "the tenant owner did this" from "a credential minted BY the tenant owner did
     * this", which otherwise both record identically.
     */
    actorCredentialId?: string;
    /**
     * Which world this action happened in. Derived from `context.caller.scope` by default, which
     * is correct for every ordinary tenant action — but `context.caller` is ALWAYS resolved in
     * tenant scope (see `CallerContext`'s own docblock), so a PLATFORM-key check must override it
     * explicitly with the scope the guard actually resolved, or every platform refusal records as
     * a tenant one. `requirePermissionGuard` is the one caller that does.
     */
    actorScope: AuthorizationScope;
    /** What was attempted (see the enum above). */
    action: AuditAction;
    /** Whether it worked. Failures are the security-relevant half: repeated ones signal attack. */
    outcome: AuditOutcome;
    /** Source IP — the primary pivot when investigating an incident. */
    ip?: string;
    /** Client user-agent string; useful for spotting scripted traffic. */
    userAgent?: string;
    /** Per-request correlation id, links this entry to the application log lines. */
    requestId?: string;
    /** OTel trace id, links it to the distributed trace. */
    traceId?: string;
    /** What was acted upon, e.g. 'note' — with `targetId`, the object of the action. */
    targetType?: string;
    targetId?: string;
    /**
     * The person whose data the row is about, when that is not the actor: set on a staff read of
     * someone's record, so the person's own export can list the consultations. Absent for a
     * record with no person to name, and for any action that is not about a person.
     */
    subjectId?: string;
    /** Action-specific extras. Credentials are scrubbed on both copies; personal fields on the log line only. */
    metadata?: Record<string, unknown>;
}

/**
 * Emitted audit event — AuditEvent enriched with timestamp and log level.
 * The two extra fields are added at emit time rather than being the caller's responsibility.
 */
export interface AuditEntry extends AuditEvent {
    /** When the action happened, not when the write landed. */
    timestamp: Date;
    /** Derived from `outcome`; retained so a stored entry matches what was logged. */
    level: AuditLevel;
}

/**
 * Where emitted entries are persisted, so an admin endpoint can query them back.
 *
 * A port rather than a direct call: `infrastructure` sits at the bottom of the dependency graph
 * and cannot import `@modules/*`/`@kernel/*`, so it states what it needs and `app.ts` supplies
 * the implementation at boot — same shape as `ImageStore` in `@infrastructure/adapters/image-store`.
 *
 * Implementations MUST NOT throw and MUST NOT reject. See {@link registerAuditSink}.
 */
export type AuditSink = (entry: AuditEntry) => void;

/**
 * The registered sink, if any. Unregistered is a supported state, not a misconfiguration: unit
 * tests import this module with no database, and queue workers audit nothing. `emitAuditEvent`
 * still writes the log line regardless — persistence is the queryable convenience on top.
 */
let auditSink: AuditSink | undefined;

/**
 * Install the persistence sink. Called once, by the module that stores the audit trail, in its `onRegistered` —
 * module registration, not database connect, so the sink must cope with being called while
 * disconnected (see `bufferCommands: false` on the audit-log schema).
 *
 * Invoked on paths already answering a request, so it MUST be fire-and-forget: no awaiting, no
 * rejecting, no throwing. A failure to store an entry must never fail the request or lose the
 * log line already written above it.
 */
export const registerAuditSink = (sink: AuditSink): void => {
    auditSink = sink;
};

/**
 * Write an audit event's durable log line and nothing else — no row, no sink. Credentials are
 * scrubbed here, once, so the line and the stored row ({@link emitAuditEvent}) carry the same
 * metadata; personal fields stay raw in the row and are handled by the logger's own pipeline for
 * the line.
 *
 * @param event - fully populated audit event (normally built by `buildAuditEvent`)
 * @returns the scrubbed event and the level it was logged at, for a caller that stores it too
 */
const logAuditEvent = (event: AuditEvent): { scrubbed: AuditEvent; level: 'info' | 'warn' } => {
    /**
     * Level mirrors the outcome, so an ops alert on `level: warn` in the audit stream picks up
     * failed logins and permission denials without needing to know the action vocabulary.
     */
    const level = event.outcome === 'success' ? 'info' : ('warn' as const);
    const scrubbed: AuditEvent = {
        ...event,
        // A single narrowing cast: the walk returns `unknown`, but it copies a record to a record.
        ...(event.metadata && {
            metadata: redactCredentials(event.metadata) as Record<string, unknown>
        })
    };
    /**
     * `logger.log(level, message, meta)` — the action doubles as the log message, and the whole
     * event object is attached as structured metadata.
     */
    auditLogger.log(level, event.action, scrubbed);
    return { scrubbed, level };
};

/**
 * Emit a structured audit event. Failures use 'warn'; successes use 'info'.
 * Writes the durable log line, then hands the entry to the persistence sink if one is registered.
 * @param event - fully populated audit event (normally built by `buildAuditEvent`)
 */
export const emitAuditEvent = (event: AuditEvent): void => {
    const { scrubbed, level } = logAuditEvent(event);

    if (!auditSink) return;

    const entry: AuditEntry = { ...scrubbed, timestamp: new Date(), level };
    /**
     * Belt and braces: the sink contract forbids throwing, and this catch is what makes a sink
     * that breaks the contract anyway unable to take down the request that triggered it.
     */
    // eslint-disable-next-line no-restricted-syntax -- the sink contract forbids throwing; this contains a sink that breaks it anyway
    try {
        auditSink(entry);
    } catch (error) {
        auditLogger.warn('audit.sink.failed', {
            action: event.action,
            error
        });
    }
};

/**
 * Extract common caller-context fields (ip, user-agent, request-id, trace-id) for audit events.
 * @param context - the caller context built once in the controller, see `callerContextOf`
 * @returns partial AuditEvent with context fields
 */
export const extractRequestContext = (
    context: CallerContext
): Pick<AuditEvent, 'ip' | 'userAgent' | 'requestId' | 'traceId'> => ({
    /**
     * Note: `ip` reflects the proxy's address unless Express `trust proxy` is configured —
     * behind a load balancer that setting is what makes this field meaningful.
     */
    ip: context.ip,
    userAgent: context.userAgent,
    // Assigned by the request-id middleware.
    requestId: context.requestId,
    /**
     * Pulled from ambient OTel context, so audit entries join up with traces. Safe unlike a
     * "current request" accessor would be — see `CallerContext`'s docblock.
     */
    traceId: getActiveSpanContext().traceId
});

/**
 * Resolve actor role from the caller context.
 *
 * `unrestricted` and `system` are both computed once, in `kernel/permissions.ts`'s
 * `callerInScope`, and carried on `context.caller` — infrastructure reads them off the caller
 * rather than re-deriving "holds every key this scope declares" or "is this `SYSTEM_ACTOR`"
 * itself, either of which would need to reach past the kernel boundary (`infrastructure` may not
 * import `@kernel/*` — see `eslint.config.ts`). A call site that wants a role NAME rather than
 * this four-way split still passes `actorRoleName` alongside, and one auditing an action for a
 * caller it already knows is unrestricted may still pass `actorRole` explicitly to skip this
 * default.
 */
const resolveActorRole = (context: CallerContext): AuditEvent['actorRole'] => {
    /**
     * No caller id at all: an unauthenticated request. Still audited — failed logins and
     * blocked access attempts are exactly the events worth keeping.
     */
    if (!context.caller.id) return 'anonymous';
    /**
     * Checked before `unrestricted`: `SYSTEM_ACTOR` is unrestricted too, and without this
     * check first every background job would read as an admin's own action.
     */
    if (context.caller.system) return 'system';
    return context.caller.unrestricted ? 'admin' : 'user';
};

/**
 * Build a complete audit event from caller context + action-specific fields.
 * Caller-provided actorUserId / actorRole override the derived defaults.
 * @param context - the caller context built once in the controller, see `callerContextOf`
 * @param fields - action, outcome, and optional overrides
 * @returns fully populated AuditEvent
 */
export const buildAuditEvent = (
    context: CallerContext,
    /**
     * The type says: `action` and `outcome` are mandatory, everything else optional. That is the
     * whole ergonomic point — a call site cannot forget what happened or whether it succeeded,
     * but never has to restate context the request already carries.
     */
    fields: Pick<AuditEvent, 'action' | 'outcome'> &
        Partial<
            Pick<
                AuditEvent,
                | 'actorUserId'
                | 'actorRole'
                | 'actorRoleName'
                | 'actorCredentialId'
                | 'actorScope'
                | 'targetType'
                | 'targetId'
                | 'subjectId'
                | 'metadata'
            >
        >
): AuditEvent => ({
    /**
     * Explicit override wins, then the authenticated caller, then 'unknown'. The override matters
     * where there is no caller id at all — a failed login records `'anonymous'` rather than
     * `'unknown'`, so the two cases stay distinguishable.
     */
    actorUserId: fields.actorUserId ?? context.caller.id ?? 'unknown',
    actorRole: fields.actorRole ?? resolveActorRole(context),
    actorRoleName: fields.actorRoleName ?? context.actorRoleName,
    actorCredentialId: fields.actorCredentialId ?? context.actorCredentialId,
    /**
     * `context.caller.scope` is always `'tenant'` (see `AuditEvent.actorScope`'s own docblock),
     * so this default is correct for every ordinary tenant action and wrong for a platform one —
     * which is exactly why a platform-key check overrides it explicitly instead of relying here.
     */
    actorScope: fields.actorScope ?? context.caller.scope,
    // Spread after the defaults so caller values replace them.
    ...fields,
    /**
     * The caller's own request id rides in `metadata`, not a column of its own: it is a hint for
     * correlation, and the audit schema stays as it is.
     */
    ...(context.clientRequestId && {
        metadata: { ...fields.metadata, clientRequestId: context.clientRequestId }
    }),
    /**
     * Spread last, deliberately: context-derived fields (ip, traceId, ...) are not
     * caller-overridable, so an audit entry cannot misreport where it came from.
     */
    ...extractRequestContext(context)
});

/**
 * Build and emit an audit event in one call — the shape every call site in this codebase wants:
 * build from context, then hand straight to the log/sink. `context` may be absent (a background
 * job with nobody behind it, e.g. a token sweep nobody requested), in which case this is a no-op
 * rather than making each call site repeat that guard.
 * @param context - the caller context built once in the controller, or `undefined` on a path with
 *   no request behind it
 * @param fields - action, outcome, and optional overrides — see `buildAuditEvent`
 */
export const recordAudit = (
    context: CallerContext | undefined,
    fields: Parameters<typeof buildAuditEvent>[1]
): void => {
    if (!context) return;
    emitAuditEvent(buildAuditEvent(context, fields));
};

/**
 * Build and log an audit event WITHOUT storing it: the line is the whole record. For a refusal
 * that is routine and high-volume (a stale tab, a request with no credential), where a database
 * row per request would be noise and a write amplifier an unauthenticated caller controls. An
 * attack on a credential is not one of these: it goes through {@link recordAudit}.
 *
 * @param context - the caller context of the request, or `undefined` for a path with no request
 * @param fields - action, outcome, and optional overrides — see `buildAuditEvent`
 * @see docs/operate/winston.md#audit-events
 */
export const recordAuditLine = (
    context: CallerContext | undefined,
    fields: Parameters<typeof buildAuditEvent>[1]
): void => {
    if (!context) return;
    logAuditEvent(buildAuditEvent(context, fields));
};
