/**
 * @module
 * Anti-automation: publishes which human-challenge provider is active, so a frontend knows
 * whether to render a widget before it submits a guarded form. The gate itself is a cross-cutting
 * middleware (`humanChallengeGate`), so `account` and `tasks` depend on
 * `infrastructure/adapters/antibot-providers` directly rather than on this module — which is why
 * this manifest carries no boot-time checks of its own: `app/config.ts` validates the
 * provider selection and its secrets, since that gate keeps running whether or not this module's
 * its HTTP route is even mounted.
 *
 * @see docs/modules/antibot.md#its-neighbourhood
 */

import type { AppModule } from '@kernel/registry';
import { router } from './routes';
import { antibotService } from './service';

/** This module's manifest entry: one public route, no persistence, no locales. */
export default {
    name: 'antibot',
    mounts: [{ basePath: '/antibot', routes: router }],
    /**
     * The human-challenge setup of `GET /config`. Rejects when `NODE_ANTIBOT_PROVIDER` or
     * `NODE_ANTIBOT_EMAIL_POLICY` names something this build does not have.
     */
    publicConfig: () => antibotService.config().then((antibot) => ({ antibot })),
    /**
     * No persistence, no collection — a stateless challenge issued to a caller who, by
     * construction, has no account yet.
     */
    personalData: 'none'
} satisfies AppModule;
