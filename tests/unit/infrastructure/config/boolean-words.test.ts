/**
 * `src/infrastructure/config/fields.ts` — the one vocabulary a switch is written in.
 *
 * An environment variable, a query string and a form field all spell "on" and "off" the same way.
 * Only the exported word lists are checked here; the rest of the vocabulary is
 * `tests/cross-cutting/env-booleans-conformance.test.ts`.
 */
import { FALSY_WORDS, TRUTHY_WORDS, parseBooleanWord } from '@infrastructure/config/fields';

describe('parseBooleanWord', () => {
    it('exposes the same words it decodes, for the config fields to share', () => {
        expect(TRUTHY_WORDS.every((word) => parseBooleanWord(word) === true)).toBe(true);
        expect(FALSY_WORDS.every((word) => parseBooleanWord(word) === false)).toBe(true);
    });
});
