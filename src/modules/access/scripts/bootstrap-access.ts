#!/usr/bin/env tsx
/**
 * @module
 * Give a fresh production database its default site — `npm run tool -- access:bootstrap`.
 *
 * The counterpart to `scenarios/apply.ts` that is actually safe in production: the write here is an
 * upsert keyed on the fixed `DEPLOYMENT_TENANT_ID`, so running this against an already-seeded
 * database changes nothing, unlike `scenario:apply`'s demo accounts. No `NODE_ENV` guard is needed
 * for that reason — `scenario:apply` refuses under production precisely because IT is not idempotent
 * in the way this is. The preset roles need no bootstrap step of their own: they are read straight
 * from `shared/rules/authorization-roles.generated.yaml` at import, never stored.
 *
 * Run before `app`, `worker`, `worker-heavy` and `cron` start — see `compose.production.yaml`'s `setup` service.
 *
 * @see docs/reference/ops.md#the-compose-stack
 */
import '@infrastructure/config/dotenv';
// Before any model loads: Mongoose defaults are read at schema build.
import '@infrastructure/runtime/mongoose-boot';
import { startJob, stopDatabase } from '@infrastructure/runtime/database';
import { accessService } from '../services';
import { logger } from '@infrastructure/adapters/logger';
import { runScript } from '../../../../scripts/run-script';

/** Connect, upsert the site, and log its id for the operator's records. */
const main = (): Promise<void> =>
    startJob()
        .then(() => accessService.bootstrapAccess('Default'))
        .then((tenant) => {
            logger.info(`Access model bootstrapped: site "${String(tenant._id)}".`);
        });

// `undefined`: a deploy-time setup script, not a `docker/crontab` job — see `run-script.ts`.
// eslint-disable-next-line @typescript-eslint/no-floating-promises -- runScript never rejects (failure is reported via process.exitCode)
void runScript(undefined, main, stopDatabase);
