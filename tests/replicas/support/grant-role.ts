/**
 * @module
 * A plain process that gives one account a staff role, with its authenticator app marked armed
 * (a staff role is withheld without one), and exits: what an operator's seed is, to the
 * copies. The sign-up route only ever makes a customer, so a case that needs a role the shop does
 * not hand out reaches the stores directly. Run as
 * `node --import tsx <this file> <userId> <role> [platform]` with the copies' environment; the
 * optional `platform` makes it a tenant-less operator-side role instead of a site one.
 *
 * @see docs/build/replicas-testing.md#the-multi-copy-suite
 */
import '@infrastructure/config/dotenv';
// Before any model loads: Mongoose defaults are read at schema build.
import '@infrastructure/runtime/mongoose-boot';
import { startJob, stopDatabase } from '@infrastructure/runtime/database';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { seedMembership } from '@modules/access/tests/factories';
import { userRepository } from '@modules/users/tests/factories';
import { runScript } from '../../../scripts/run-script';

/** The account, the role and the optional `platform` scope, from the command line. */
const [userId, role, platform] = process.argv.slice(2);

// eslint-disable-next-line @typescript-eslint/no-floating-promises -- runScript never rejects (failure is reported via process.exitCode)
void runScript(
    undefined,
    () =>
        startJob()
            .then(() =>
                platform === 'platform'
                    ? seedMembership(userId, null, 'platform', role)
                    : seedMembership(userId, DEPLOYMENT_TENANT_ID, 'tenant', role)
            )
            .then(() =>
                userRepository.updateMany(
                    { _id: userId },
                    { $set: { authenticatorEnabledAt: new Date() } }
                )
            )
            .then(() => undefined),
    () => stopDatabase()
);
