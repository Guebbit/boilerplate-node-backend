/**
 * @module
 * The environment a seed runs under, applied as an import side effect.
 *
 * Why a module and not statements in `apply.ts`: ES imports are hoisted, so a statement there runs
 * AFTER every static import has loaded. Anything that reads the environment while it loads (the
 * mail and broker settings below) must see the overrides, so this is imported right after dotenv
 * and before anything else.
 *
 * Exports:  the deployment's limits-Redis URL, so `--reset` can clear the counters a reseed leaves
 *           behind. The seed sends no request, so it needs no raised budgets.
 */
import { installEnvironment } from '@infrastructure/config/store';
import { limitsRedisUrl } from '@infrastructure/adapters/limits-redis';

/**
 * The `limits` Redis as the DEPLOYMENT configured it, for `--reset` to clear the counters in.
 */
export const deploymentRateLimitRedisUrl = limitsRedisUrl();

/**
 * A seed PLACES orders, and every one of them wants to email a confirmation, to addresses this
 * seed invented. Against a deployment with a mail server that is real send attempts to fictional
 * recipients. `log` renders each mail (a broken template still fails) and opens no socket.
 *
 * OVERRIDES `.env`: `.env` naming a real mail server is the case it protects.
 */
installEnvironment({ NODE_MAIL_TRANSPORT: 'log' });

/**
 * The broker off for this process, so an email job runs INLINE through the `log` transport above.
 * With a broker reachable the job is published instead, and a live backend's consumer would send
 * the seed's mails through its real SMTP transport, filling a live e2e run's emptied mailbox.
 */
installEnvironment({ NODE_RABBITMQ_ENABLED: '0' });
