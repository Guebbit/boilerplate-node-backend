/**
 * @module
 * The cases harness: runs a `shared/cases/<name>.cases.yaml` file, or one module's
 * `src/modules/<module>/cases/<topic>.cases.yaml`, against this backend.
 *
 * A cases file is input -> expected output for logic that must stay code but must answer the same
 * in both backends. The PHP twin runs the same file against its own implementation.
 *
 * @see docs/understand/shared-rules.md#_6-·-adding-a-case
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

/** The repo-root `shared/cases/` directory. */
const CASES_DIRECTORY = path.join(__dirname, '..', '..', 'shared', 'cases');

/** The repo-root `src/modules/` directory, home of each module's own `cases/` folder. */
const MODULES_DIRECTORY = path.join(__dirname, '..', '..', 'src', 'modules');

/**
 * What every case carries: one sentence saying what it proves. Strict, so a typo'd or unknown key
 * in a cases file is refused instead of dropped, which would silently switch off its check in
 * both backends.
 */
export const caseBase = z.strictObject({ name: z.string().min(1) });

/**
 * Registers one `it` per case of `shared/cases/<topic>.cases.yaml`, or of
 * `src/modules/<module>/cases/<topic>.cases.yaml` when `file` is `<module>/<topic>`.
 *
 * A file with no cases fails loudly on its own: Zod parses each case strictly, and `it.each`
 * throws on an empty table.
 *
 * @param file - `<topic>` for a shared file, `<module>/<topic>` for a module's, without `.cases.yaml`
 * @param caseSchema - the Zod schema of one case (build it on {@link caseBase})
 * @param run - asserts one case; throws (or fails an `expect`) when this backend disagrees. May
 *   return a promise, which the test awaits
 */
export const describeCases = <T extends { name: string }>(
    file: string,
    caseSchema: z.ZodType<T>,
    run: (one: T) => Promise<void> | void
): void => {
    // `<module>/<topic>` reads that module's own folder; a bare `<topic>` reads `shared/cases/`.
    const slash = file.indexOf('/');
    const location =
        slash === -1
            ? path.join(CASES_DIRECTORY, `${file}.cases.yaml`)
            : path.join(
                  MODULES_DIRECTORY,
                  file.slice(0, slash),
                  'cases',
                  `${file.slice(slash + 1)}.cases.yaml`
              );
    const document: unknown = parse(readFileSync(location, 'utf8'));
    const { cases } = z.strictObject({ cases: z.array(caseSchema) }).parse(document);

    describe(`shared cases: ${file}`, () => {
        it.each(cases.map((one) => [one.name, one] as const))('%s', async (_name, one) => {
            await run(one);
        });
    });
};
