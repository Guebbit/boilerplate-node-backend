/**
 * The cases the PHP twin's code fields must answer identically:
 * `shared/cases/code-normalization.cases.yaml`, run against `cleanTypedCode`.
 */

import { z } from 'zod';
import { cleanTypedCode } from '@modules/account/two-factor';
import { caseBase, describeCases } from '@tests/cases';

/** One case: a code as typed, and what the doors compare. */
const codeCase = caseBase.extend({ code: z.string(), cleaned: z.string() });

describeCases('code-normalization', codeCase, (one) => {
    expect(cleanTypedCode(one.code)).toBe(one.cleaned);
});
