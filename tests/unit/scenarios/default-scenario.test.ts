/**
 * `DEFAULT_SCENARIO` — the scenario every caller uses when none was named: `furnished`, else
 * `blank`.
 *
 * The generated registry is replaced for each case, because the real one is whatever tree this
 * suite happens to run in. The answer is read through the public constant, so the order is tested
 * where the callers see it.
 */

/** A scenario stand-in: the registry only needs to carry the name. */
const stub = { seed: () => Promise.resolve([]), subjects: {} };

/**
 * `DEFAULT_SCENARIO` as `scenarios/index.ts` computes it over a registry carrying only `names`.
 * `isolateModulesAsync` gives the import a registry of its own, so the real one is not disturbed.
 * @see https://jestjs.io/docs/jest-object#jestisolatemodulesasyncfn
 * @param names - the scenario names the stand-in generated registry carries
 */
const defaultOver = async (names: readonly string[]): Promise<string> => {
    let answer = '';

    await jest.isolateModulesAsync(async () => {
        jest.doMock('@scenarios/scenarios.generated', () => ({
            scenarioFixtures: Object.fromEntries(names.map((name) => [name, stub]))
        }));
        const { DEFAULT_SCENARIO } = await import('@scenarios/index');
        answer = DEFAULT_SCENARIO;
    });
    jest.dontMock('@scenarios/scenarios.generated');

    return answer;
};

describe('DEFAULT_SCENARIO', () => {
    it('is `furnished` while the registry carries it', async () => {
        await expect(defaultOver(['furnished', 'blank'])).resolves.toBe('furnished');
    });

    it('falls back to `blank` when `furnished` is not registered', async () => {
        await expect(defaultOver([])).resolves.toBe('blank');
    });
});
