/**
 * @module
 * Drop every sign-in whose scheme no installed module declares, so the contract offers only what
 * the deployment accepts. A module declares the scheme of the credential it accepts, so an absent
 * module leaves its alternatives behind.
 *
 * It cannot tell a misspelt scheme name from an absent module: both are dropped.
 *
 * @see docs/build/contract-fragmentation.md#what-a-fragment-contains
 */

import { operationsOf, type Step } from './openapi-document';

/**
 * Remove each `security` alternative that names an undeclared scheme. The anonymous `{}` names
 * none, so it stays.
 *
 * @throws {Error} when an operation had a sign-in and none is left: it would publish as open
 */
export const withInstalledSchemesOnly: Step = (document_) => {
    const declared = new Set(Object.keys(document_.components?.securitySchemes ?? {}));

    for (const { route, method, operation } of operationsOf(document_)) {
        const { security } = operation;
        if (!security) continue;

        const names = security.flatMap((alternative) => Object.keys(alternative));
        const kept = security.filter((alternative) =>
            Object.keys(alternative).every((name) => declared.has(name))
        );
        if (names.length > 0 && kept.every((alternative) => Object.keys(alternative).length === 0))
            throw new Error(
                `[openapi] ${method.toUpperCase()} ${route}: every sign-in it lists is from a module not installed (${[...new Set(names)].join(', ')}); it would publish as open.`
            );

        operation.security = kept;
    }
};
