/**
 * @module
 * What KIND of work each job channel carries, and which worker process takes which kind.
 *
 * Kinds:    `light`    a quick database or in-memory step; no channel has one today.
 *           `external` waits on something outside the process: SMTP, a subscriber's endpoint.
 *           `heavy`    CPU, memory or a large read: an image decode, a whole-account export.
 * Why:      one process cannot size itself for all three. `worker` takes light + external, cheap
 *           and I/O-bound, many in flight. `worker-heavy` takes heavy, one at a time, under a
 *           memory cap, so a burst of uploads cannot starve a mail.
 * Mapping:  each consumer declares its own `kind`, so a new consumer is a compile error until it
 *           is given one, and a module's queue needs no edit here. Not in the contract: the twin
 *           backends share the channel names, and each decides its own sizing.
 *
 * @see docs/understand/rabbitmq.md#job-kinds
 */

import type { WorkerRole } from '@infrastructure/runtime/config';

/** Every kind of job, cheapest first. */
export const JOB_KINDS = ['light', 'external', 'heavy'] as const;

/** See the module header. */
export type JobKind = (typeof JOB_KINDS)[number];

/** The kinds each worker role takes. */
const KINDS_OF_ROLE: Record<WorkerRole, readonly JobKind[]> = {
    standard: ['light', 'external'],
    heavy: ['heavy']
};

/**
 * Whether a worker in `role` takes this consumer's jobs.
 *
 * @param role - the process's role
 * @param consumer - anything that declares the kind of work it does
 */
export const isServedBy = (role: WorkerRole, consumer: { kind: JobKind }): boolean =>
    KINDS_OF_ROLE[role].includes(consumer.kind);
