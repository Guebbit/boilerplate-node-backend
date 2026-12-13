/**
 * @module
 * What a person types into a code field, cleaned the one way every door agrees on.
 */

/**
 * Strip a typed code to what a code is made of: lower-case letters and digits. Spaces, dashes and
 * capitals are how people copy and read a code, never part of it; a character outside `0-9a-z`
 * (a non-ASCII digit included) is removed, not folded into a digit. The same rule is the shared
 * case file `src/modules/account/cases/code-normalization.cases.yaml`.
 *
 * @param code - the code as typed
 * @returns the code without separators, in lower case; empty when nothing usable was typed
 * @see docs/understand/shared-rules.md#_6-·-adding-a-case
 */
export const cleanTypedCode = (code: string): string =>
    code.replaceAll(/[^0-9a-z]/gi, '').toLowerCase();
