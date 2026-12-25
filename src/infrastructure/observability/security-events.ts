/**
 * @module
 * The `security.*` audit actions that name an attack, each paired with a counter. A log line is
 * not alertable: the audit entry is the evidence, the counter is what a rate rule can watch.
 * Emitted together so the two can never disagree about how many there were.
 *
 * @see docs/understand/observability-layer.md#the-layer-in-one-table
 */

import { Counter } from 'prom-client';
import type { CallerContext } from '@types';
import { recordAudit, coreAuditActions, type AuditAction } from './audit';
import { metricsRegistry } from './metrics-registry';
import { counterConfig } from '@infrastructure/observability/metric-config';
import { infrastructureMetricData } from '@infrastructure/observability/metrics.generated';

/**
 * Attacks on a credential, by event. The label is the audit action string, so a rule and a log
 * query name the same thing; it is bounded by {@link SecurityEventAction}, never request data.
 */
export const securityEventsTotal = new Counter({
    ...counterConfig(infrastructureMetricData.securityEventsTotal),
    registers: [metricsRegistry]
});

/**
 * Credentials a customer plausibly still holds, refused: expired or revoked sessions, keys and
 * personal tokens, and the keys of a banned owner.
 * A counter and a log line, never a stored row — the FE token expires every few minutes, so a
 * row each would be noise.
 */
export const staleCredentialsTotal = new Counter({
    ...counterConfig(infrastructureMetricData.staleCredentialsTotal),
    registers: [metricsRegistry]
});

/**
 * Any `security.*` action: the guards' own, plus whatever a module declares and registers.
 */
export type SecurityEventAction = Extract<AuditAction, `security.${string}`>;

/**
 * Pre-set each action's counter series to 0, so an `increase()` alert sees the first event after
 * a restart. A module that records an attack calls this from its own `audit.ts`.
 * https://prometheus.io/docs/practices/instrumentation/#avoid-missing-metrics
 *
 * @param actions - the `security.*` actions the caller will pass to {@link recordSecurityEvent}
 */
export const registerSecurityEvents = (actions: readonly SecurityEventAction[]): void => {
    for (const event of actions) securityEventsTotal.inc({ event }, 0);
};

registerSecurityEvents([
    coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE,
    coreAuditActions.SECURITY_TOKEN_MALFORMED,
    coreAuditActions.SECURITY_API_KEY_REVOKED
]);

/**
 * Audit one attack and count it.
 *
 * @param context - the caller context of the refused request
 * @param action - which attack this was
 * @param metadata - extra audit detail, e.g. the route
 */
export const recordSecurityEvent = (
    context: CallerContext,
    action: SecurityEventAction,
    metadata?: Record<string, unknown>
): void => {
    securityEventsTotal.inc({ event: action });
    recordAudit(context, {
        action,
        actorUserId: 'anonymous',
        actorRole: 'anonymous',
        outcome: 'failure',
        ...(metadata && { metadata })
    });
};
