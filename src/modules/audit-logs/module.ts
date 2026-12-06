/**
 * @module
 * The queryable audit trail: who did what, kept for the retention window the TTL index enforces.
 * Three readers: `GET /audit` (this module's own router, gated on `read:AuditLog`) for a tenant's own
 * staff, `GET /observability/audit` (the `observability` module) for the platform operator
 * across every tenant, and `GET /account/consultations` for the person: only when staff opened
 * their data, never who. See `docs/modules/audit-logs.md` for why one collection serves all of
 * them rather than three. Nothing imports this module for its write side: `emitAuditEvent` call sites talk to
 * `@infrastructure/observability/audit`, and this module installs itself as that sink from its own
 * `onRegistered` hook — fire-and-forget, so deleting the module just stops persistence.
 *
 * Not in the import graph: retention is a TTL index on the collection, not code — see `./model`.
 *   Change the window and nothing in TypeScript moves.
 *
 * @see docs/modules/audit-logs.md#its-neighbourhood
 */

import path from 'node:path';
import { type AppModule, resolveStaffReadPurposes } from '@kernel/registry';
import { registerAuditSink } from '@infrastructure/observability/audit';
import { auditLogService, setStaffReadPurposes } from './service';
import { router } from './routes';
import { accountRouter } from './account-routes';
import { auditLogsConfig } from './config';

/**
 * Installs the persistence sink once this module is known to be enabled — see the module
 * header for why here, not `app.ts`, and not at import time (a type or a test importing this file
 * would otherwise silently start persisting audit rows too). Also collects every enabled module's
 * staff-read purposes for the consultations section of a data export.
 *
 * @param modules - every enabled module
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    registerAuditSink(auditLogService.record);
    setStaffReadPurposes(resolveStaffReadPurposes(modules));
};

/** This module's manifest entry. */
export default {
    name: 'audit-logs',
    mounts: [
        { basePath: '/audit', routes: router },
        { basePath: '/account', routes: accountRouter }
    ],
    config: [auditLogsConfig.slice],
    onRegistered,
    locales: path.join(__dirname, 'locales'),
    personalData: [
        {
            section: 'auditLog',
            collect: (subject) => auditLogService.findOwnAuditEntries(subject.userId)
        },
        {
            section: 'consultations',
            collect: (subject) => auditLogService.findConsultationsOf(subject.userId)
        }
    ]
} satisfies AppModule;
