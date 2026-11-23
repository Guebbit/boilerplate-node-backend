/**
 * @module
 * `GET /config` — what a client reads before it has a session, in one answer: the support address
 * every "write to us" line shows (`NODE_SUPPORT_EMAIL`) and whatever each enabled module declares
 * as its `publicConfig` (today `account`: session config, OAuth providers and which Terms are in
 * force; `site`: who runs the site; `antibot`: the human-challenge config).
 *
 * Here, not in a module: the answer belongs to no piece's owner, so each module keeps its own part
 * and this composes them, naming none. It exists, with `supportEmail` alone, in a build with no
 * module at all.
 */

import { Router } from 'express';
import { supportEmail } from '@infrastructure/adapters/config';
import { successResponse } from '@infrastructure/http/response';
import { catchAs } from '@infrastructure/http/controller';
import type { Config } from '@types';
import { enabledModules } from '../modules';

/** This file's router, mounted at `/` by `app/routes.ts`. */
export const router = Router();

/**
 * How long a client or proxy may reuse the answer. Every piece is read from the environment at
 * boot, so nothing in it is live per request; a minute is short enough that a restart shows soon.
 */
const CACHE_CONTROL = 'public, max-age=60';

/**
 * GET /config (public). The `.catch` fires when a module's `publicConfig` rejects, e.g.
 * `NODE_ANTIBOT_PROVIDER` or `NODE_ANTIBOT_EMAIL_POLICY` names something this build does not have.
 */
router.get('/config', (_request, response) => {
    return Promise.all(
        enabledModules.map(({ publicConfig }) => publicConfig?.() ?? Promise.resolve({}))
    )
        .then((parts) => {
            /**
             * Success only, and overwriting the app-wide `no-store` default as the sitemap does:
             * a refusal must never be kept by a cache.
             */
            response.setHeader('Cache-Control', CACHE_CONTROL);
            /**
             * `Partial`: which members exist depends on the enabled modules. The contract's
             * `Config` (every module present) is held by the config contract test.
             */
            const answer: Partial<Config> = { supportEmail: supportEmail() };
            // Merge the modules' members into the answer: each adds its own keys, none share one.
            for (const part of parts) Object.assign(answer, part);
            successResponse<Partial<Config>>(response, answer);
        })
        .catch(catchAs(response, 'getConfig'));
});
