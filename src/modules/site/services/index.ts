/**
 * @module
 * `site`'s services: the reads other modules make of the operator's identity, and the check that requires it.
 *
 * @see docs/modules/site.md#operator-identity
 */

export { operatorIdentity, operatorIdentityIfSet, requireOperator } from './operator-identity';
