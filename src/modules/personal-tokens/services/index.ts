/**
 * @module
 * This module's `services/` barrel — `personal-tokens.ts` for the CRUD resource, `resolver.ts` for
 * the `CredentialResolver` `module.ts` installs into the kernel.
 */

import * as personalTokens from './personal-tokens';
import { fromBearerToken } from './resolver';

/** The module's one door — controllers and siblings call through this, never the bare functions. */
export const personalTokensService = {
    listOwn: personalTokens.listOwn,
    listAll: personalTokens.listAll,
    getOwn: personalTokens.getOwn,
    creationOptions: personalTokens.creationOptions,
    create: personalTokens.create,
    revokeOwn: personalTokens.revokeOwn,
    revokeAny: personalTokens.revokeAny,
    revokeAllMadeBy: personalTokens.revokeAllMadeBy,
    findOwnPersonalTokens: personalTokens.findOwnPersonalTokens,
    resolvePersonalTokenCredential: fromBearerToken
};
