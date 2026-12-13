/**
 * @module
 * The audit-log schema's contract — a compliance artifact, not a convenience, unlike every other
 * model here: `timestamps: false` with an explicit REQUIRED `timestamp` (stamped by the emitter,
 * not the writer); `bufferCommands: false`, so an unreachable database FAILS the write rather
 * than silently buffering it; and a TTL index on `timestamp`, the only DB-deleted documents in
 * the codebase, asserted against the configured window, not a hardcoded number.
 */

import { auditLogSchema } from '@modules/audit-logs/model';
import {
    enumOf,
    indexOptionSpecs,
    indexSpecs,
    optionsOf,
    pathNames,
    requiredPaths
} from '@tests/schema';
import { currentEnvironment } from '@infrastructure/config/store';

/** The retention window the schema was built with, in seconds. Mirrors the model's own default. */
const RETENTION_SECONDS =
    Number(currentEnvironment().NODE_AUDIT_RETENTION_DAYS ?? 180) * 24 * 60 * 60;

describe('auditLogSchema — what an entry must carry', () => {
    it('requires who, in which world, what, how it went, when and at what level', () => {
        /**
         * The six that make an entry answerable. Everything else — ip, user agent, request and
         * trace ids, the target, the metadata — enriches an entry that is already complete, and
         * is absent on events that genuinely have none (a scheduled job has no IP).
         */
        expect(requiredPaths(auditLogSchema)).toEqual([
            'action',
            'actorRole',
            'actorScope',
            'actorUserId',
            'level',
            'outcome',
            'timestamp'
        ]);
    });

    it('restricts the role, the outcome and the level to closed sets', () => {
        /**
         * These three are queried and aggregated on. A free-form value would not error; it would
         * quietly fall outside every filter an operator writes, which is indistinguishable from
         * the event never happening.
         */
        expect(enumOf(auditLogSchema, 'actorRole')).toEqual([
            'admin',
            'user',
            'anonymous',
            'system'
        ]);
        expect(enumOf(auditLogSchema, 'outcome')).toEqual(['success', 'failure']);
        expect(enumOf(auditLogSchema, 'level')).toEqual(['info', 'warn']);
    });

    it('includes anonymous as a role, so an unauthenticated event is still attributable', () => {
        /**
         * A failed login has no user. Without this value the entry that matters most — the one
         * before an account is taken — has nowhere to record who it was not.
         */
        expect(enumOf(auditLogSchema, 'actorRole')).toContain('anonymous');
    });

    it('carries the real role name beside the closed bucket, open and optional', () => {
        /**
         * Open where `actorRole` is closed: a preset role renamed in `authorization-roles.generated.yaml`
         * must not fail a write, so no enum and no `required` — see `AuditEvent.actorRoleName`.
         */
        expect(pathNames(auditLogSchema)).toContain('actorRoleName');
        expect(requiredPaths(auditLogSchema)).not.toContain('actorRoleName');
        expect(enumOf(auditLogSchema, 'actorRoleName')).toEqual([]);
    });
});

describe('auditLogSchema — the credential behind an entry', () => {
    it('stores the api-key id, open and optional', () => {
        /**
         * Strict mode drops a field the schema lacks, so without this path a stored row could
         * never say "done with an API key" although the event carries it.
         */
        expect(pathNames(auditLogSchema)).toContain('actorCredentialId');
        expect(requiredPaths(auditLogSchema)).not.toContain('actorCredentialId');
    });
});

describe('auditLogSchema — options', () => {
    it('stamps entries from the event, not from the write', () => {
        /**
         * `timestamps: false` and a required `timestamp`. The row is written by whatever drained
         * the queue, which can be seconds or a restart later; the entry is about when it happened.
         */
        expect(optionsOf(auditLogSchema).timestamps).toBe(false);
        expect(requiredPaths(auditLogSchema)).toContain('timestamp');
    });

    it('fails an audit write outright rather than buffering it', () => {
        /**
         * The caller's fallback is to log the entry where it will at least be collected, and it
         * can only take that path if the write rejects. A buffer that resolves later removes the
         * signal — `auditSinkFailuresTotal` counts exactly this — and the entry is lost silently.
         */
        expect(optionsOf(auditLogSchema).bufferCommands).toBe(false);
    });
});

describe('auditLogSchema — indexes and retention', () => {
    it('indexes the five questions an operator or a moderator asks, newest first', () => {
        /**
         * "What did this account do", "who did this action", "what happened to this row",
         * "whose data was this about" and "what did this key do" — all five read latest-first,
         * which is what the `-1` buys. The sixth index is the retention sweep below.
         */
        expect(indexSpecs(auditLogSchema)).toEqual([
            'action_1_timestamp_-1: action+1, timestamp-1',
            'actorCredentialId_1_timestamp_-1__id_-1: actorCredentialId+1, timestamp-1, _id-1',
            'actorUserId_1_timestamp_-1: actorUserId+1, timestamp-1',
            'subjectId_1_timestamp_-1: subjectId+1, timestamp-1',
            'targetId_1_timestamp_-1: targetId+1, timestamp-1',
            'timestamp_1: timestamp+1'
        ]);
    });

    it('expires entries at the configured retention window, and only those', () => {
        /**
         * The one place documents are deleted by the database. Asserted against the configured
         * window rather than a literal, so changing `NODE_AUDIT_RETENTION_DAYS` moves the policy
         * and the test together — and so a TTL appearing on a different index fails here.
         */
        expect(indexOptionSpecs(auditLogSchema)).toEqual([
            'action_1_timestamp_-1: (none)',
            'actorCredentialId_1_timestamp_-1__id_-1: (none)',
            'actorUserId_1_timestamp_-1: (none)',
            'subjectId_1_timestamp_-1: (none)',
            'targetId_1_timestamp_-1: (none)',
            `timestamp_1: expireAfterSeconds=${RETENTION_SECONDS}`
        ]);
    });

    it('expires ascending by timestamp, which is the direction a TTL index needs', () => {
        /**
         * Mongo only honours `expireAfterSeconds` on a single-field ascending index. The same
         * field appears descending in the two compound indexes above; getting these confused
         * produces an index that silently never deletes anything.
         */
        expect(indexSpecs(auditLogSchema)).toContain('timestamp_1: timestamp+1');
    });
});
