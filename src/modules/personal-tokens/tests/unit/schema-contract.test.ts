/**
 * @module
 * The `personaltokens` schema's contract: the declarations, not the documents. A dropped `required`
 * or a `unique` quietly detached from `publicPrefix` changes nothing about what a VALID document
 * looks like, so an integration test that only saves valid fixtures cannot catch it.
 */
import { personalTokenSchema } from '@modules/personal-tokens/model';
import { indexOptionSpecs, indexSpecs, optionsOf, requiredPaths } from '@tests/schema';

describe('personalTokenSchema', () => {
    it('requires everything a token needs to be looked up, and its owner', () => {
        expect(requiredPaths(personalTokenSchema)).toEqual([
            'expiresAt',
            'hash',
            'name',
            'permissions',
            'publicPrefix',
            'sessionAuthTime',
            'tenant',
            'userId'
        ]);
    });

    it('leaves lifecycle fields absent until they apply', () => {
        for (const path of ['lastUsedAt', 'revokedAt'])
            expect(requiredPaths(personalTokenSchema)).not.toContain(path);
    });

    it('makes "no two tokens share a prefix" a database fact', () => {
        expect(indexOptionSpecs(personalTokenSchema)).toContain('publicPrefix_1: unique=true');
    });

    it('indexes the prefix, the owner and the tenant listing, and nothing else', () => {
        expect(indexSpecs(personalTokenSchema).toSorted()).toEqual([
            'publicPrefix_1: publicPrefix+1',
            'tenant_1_createdAt_-1: tenant+1, createdAt-1',
            'userId_1: userId+1'
        ]);
    });

    it('keeps createdAt and updatedAt, which the listing and the redelivery cut-off read', () => {
        expect(optionsOf(personalTokenSchema).timestamps).toBe(true);
    });
});
