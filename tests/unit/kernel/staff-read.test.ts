// requires-module: notes
/**
 * @module
 * `recordStaffRead` — the audit entry for staff reading someone else's record. A session reading
 * its own record is no event; a key or a personal token reading the same record is, because
 * neither is the person looking at their own data.
 */

import type { Request } from 'express';
import { asStub } from '@tests/stub';
import { asAdmin } from '../../support/callers';
import { callerInScope } from '@kernel/permissions';
import { recordStaffRead } from '@kernel/staff-read';
import { coreAuditActions } from '@infrastructure/observability/audit';
import type { CredentialKind } from '@types';

/** Stands in for the audit sink; the cases read how it was called. */
const recordAudit = jest.fn();

jest.mock('@infrastructure/observability/audit', () => ({
    ...jest.requireActual<typeof import('@infrastructure/observability/audit')>(
        '@infrastructure/observability/audit'
    ),
    recordAudit: (...arguments_: unknown[]) => recordAudit(...arguments_)
}));

/** An administrator, who holds the staff door `readAll:Note`. */
const admin = asAdmin('admin-1');

/** One detail read of the record of `subjectId`, by the admin carried as `kind`. */
const read = (kind: CredentialKind, subjectId: string): void => {
    recordStaffRead(
        asStub<Request>({
            caller: callerInScope(admin, 'tenant'),
            credentialKind: kind,
            headers: {}
        }),
        {
            key: 'readAll:Note',
            // Any declared action will do: the cases read whether one was recorded, not which.
            action: coreAuditActions.SECURITY_FORBIDDEN,
            targetType: 'note',
            targetId: 'n1',
            subjectId
        }
    );
};

beforeEach(() => recordAudit.mockClear());

describe('recordStaffRead', () => {
    it("records a session reading somebody else's record", () => {
        read('session', 'someone-else');

        expect(recordAudit).toHaveBeenCalledTimes(1);
    });

    it('does not record a session reading its own record', () => {
        read('session', 'admin-1');

        expect(recordAudit).not.toHaveBeenCalled();
    });

    it.each(['api_key', 'personal_token'] as const)(
        'records %s reading the record of the very person it carries the id of',
        (kind) => {
            read(kind, 'admin-1');

            expect(recordAudit).toHaveBeenCalledTimes(1);
        }
    );
});
