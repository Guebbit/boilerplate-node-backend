/**
 * @module
 * The audit entry for staff reading someone else's record: `admin.<resource>.viewed`. A customer
 * reading their own note is not an event, so only a caller holding the resource's staff read rule
 * (`readAll:<Subject>` or `read:<Subject>`) is recorded, and not when the record is their own.
 * "Own" means a session caller's own record: a key carries its own id, never an account's, and a
 * personal token is a script rather than the person, so a read through either is recorded. Detail reads only — a list
 * would write one entry per page, and the entry that matters is the one naming a record.
 *
 * @see docs/understand/defences/authorization.md#a-rule-is-not-a-licence-over-everyone
 */

import type { Request } from 'express';
import { heldRules } from '@kernel/ability';
import { hasSession } from '@kernel/authentication';
import type { PermissionRuleId } from '@kernel/permissions';
import { callerContextOf } from '@infrastructure/http/request';
import { recordAudit, type AuditAction } from '@infrastructure/observability/audit';

/** What one staff read names. */
export interface StaffReadTarget {
    /** The wide-read permission key whose holder is "staff" for this resource, e.g. `readAll:Note`. */
    key: PermissionRuleId;
    /** The `admin.<resource>.viewed` action to record. */
    action: AuditAction;
    /** The resource kind, e.g. `note`. */
    targetType: string;
    /** The record's id. */
    targetId: string;
    /**
     * The person whose data the record holds, when there is one: the audit row stores it as
     * `subjectId`, which is what lets "who looked at my data" be one query. A session caller's
     * read of their own record is not recorded. Absent for a record that is not a person's.
     */
    subjectId?: string;
}

/**
 * Record a staff read of another person's record. A no-op for a caller without the wide-read key
 * and for a session caller's read of their own record.
 *
 * @param request - the detail request, already past `getAuth`
 * @param target - what was read, and by which key staff is recognised
 */
export const recordStaffRead = (request: Request, target: StaffReadTarget): void => {
    const { caller } = request;
    if (!caller || !heldRules(caller).has(target.key)) return;
    // A key is not an account: only a session reads its own record (a personal token carries
    // its owner's id, so the kind check stays).
    if (hasSession(request) && target.subjectId !== undefined && target.subjectId === caller.id)
        return;

    recordAudit(callerContextOf(request), {
        action: target.action,
        outcome: 'success',
        targetType: target.targetType,
        targetId: target.targetId,
        subjectId: target.subjectId
    });
};
