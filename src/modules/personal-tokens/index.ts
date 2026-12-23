/**
 * @module
 * Personal-tokens — public barrel. `credentials.ts` stays internal: making and verifying a token
 * is this module's own resource. `module.ts` wires the `CredentialResolver` from its
 * `onRegistered` hook.
 *
 * @see docs/modules/personal-tokens.md#its-neighbourhood
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

export * from './services';

export * from './emails';

export type * from './model';
