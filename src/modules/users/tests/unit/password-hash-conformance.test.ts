/**
 * The cases the PHP twin's password hashes must answer identically:
 * `src/modules/users/cases/password-hash.cases.yaml`, run against this module's argon2id verifier.
 */

import { z } from 'zod';
import { caseBase, describeCases } from '@tests/cases';
import { verifyPassword } from '../../password-hash';

/** One case: a password, the stored PHC string, and whether they verify. */
const hashCase = caseBase.extend({
    password: z.string(),
    stored: z.string(),
    expect: z.boolean()
});

describeCases('users/password-hash', hashCase, (one) =>
    // Async case: the harness awaits the returned promise.
    expect(verifyPassword(one.password, one.stored)).resolves.toBe(one.expect)
);
