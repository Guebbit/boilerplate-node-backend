import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    DOUBLES_REGISTRY,
    FIXTURE_REGISTRY,
    DEVELOPMENT_DOUBLES_REGISTRY,
    LEVERS_REGISTRY,
    PERSONA_IDS_REGISTRY,
    SCENARIO_REGISTRY,
    renderScenarioRegistries,
    staleScenarioRegistries,
    writeScenarioRegistries
} from '../../../../scripts/scaffold/scenario-registry';

/** Prettier cannot load under Jest, so the registry is compared as generated. */
const identity = (_root: string, _file: string, content: string): Promise<string> =>
    Promise.resolve(content);

/** A throwaway checkout holding the scenario files a registry collects. */
let root: string;

/** Write a file under the throwaway root, creating its folder. */
const write = (relative: string, content = 'export {};\n'): void => {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
};

/** The text of one generated registry, as rendered for the throwaway root. */
const rendered = (file: string): Promise<string> =>
    renderScenarioRegistries(root, identity).then(
        (files) => files.find((each) => each.file === file)?.content ?? ''
    );

beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'scenario-registry-'));
    write('scenarios/products.ts', 'export const moduleFixture = { seed: () => [] };\n');
    write('scenarios/api-keys.ts', 'export const moduleFixture = { seed: () => [] };\n');
    write('scenarios/accounts.ts', 'export const SEED = 1;\n');
    write('scenarios/shop.scenario.ts', 'export const scenario = { seed: () => [] };\n');
    write(
        'scenarios/support/doubles/payments/register.ts',
        'export const registerDouble = () => {};\n'
    );
    write(
        'scenarios/support/doubles/payments/levers.ts',
        'export const installLever = () => {};\n'
    );
    write('scenarios/support/doubles/mail.ts');
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

describe('scenario registries', () => {
    it('collects a fixture file by its `moduleFixture` export and ignores every other file', async () => {
        const text = await rendered(FIXTURE_REGISTRY);

        expect(text).toContain("import { moduleFixture as products } from './products';");
        expect(text).toContain("import { moduleFixture as apiKeys } from './api-keys';");
        expect(text).toContain("'api-keys': apiKeys");
        expect(text).not.toContain('accounts');
        expect(text).not.toContain('scenario as products');
    });

    it('collects a `<name>.scenario.ts` file under its name', async () => {
        const text = await rendered(SCENARIO_REGISTRY);

        expect(text).toContain("import { scenario as shop } from './shop.scenario';");
        expect(text).toContain('export const scenarioFixtures = { shop };');
    });

    it('refuses a scenario file that exports no `scenario`', async () => {
        write('scenarios/odd.scenario.ts');

        await expect(renderScenarioRegistries(root, identity)).rejects.toThrow(
            /odd\.scenario\.ts/u
        );
    });

    it('calls the `registerDouble` of each doubles folder that has a register file', async () => {
        const text = await rendered(DOUBLES_REGISTRY);

        expect(text).toContain(
            "import { registerDouble as paymentsDouble } from './payments/register';"
        );
        expect(text).toContain('= [paymentsDouble];');
    });

    it('puts a folder that exports `registerDevelopmentDouble` in the development list only', async () => {
        write(
            'scenarios/support/doubles/account/development.ts',
            'export const registerDevelopmentDouble = () => {};\n'
        );

        const development = await rendered(DEVELOPMENT_DOUBLES_REGISTRY);
        const doubles = await rendered(DOUBLES_REGISTRY);

        expect(development).toContain(
            "import { registerDevelopmentDouble as accountDouble } from './account/development';"
        );
        expect(development).toContain('= [accountDouble];');
        expect(development).not.toContain('payments');
        expect(doubles).not.toContain('account');
    });

    it('mounts the `installLever` of each doubles folder that has a levers file', async () => {
        const text = await rendered(LEVERS_REGISTRY);

        expect(text).toContain(
            "import { installLever as paymentsLever } from './payments/levers';"
        );
        expect(text).toContain('= [paymentsLever];');
    });

    it('skips a doubles folder that has only one of its two files, for the registry it lacks', async () => {
        write(
            'scenarios/support/doubles/shipping/levers.ts',
            'export const installLever = () => {};\n'
        );
        write(
            'scenarios/support/doubles/billing/register.ts',
            'export const registerDouble = () => {};\n'
        );

        const doubles = await rendered(DOUBLES_REGISTRY);
        const levers = await rendered(LEVERS_REGISTRY);

        expect(doubles).toContain('= [billingDouble, paymentsDouble];');
        expect(doubles).not.toContain('shipping');
        expect(levers).toContain('= [paymentsLever, shippingLever];');
        expect(levers).not.toContain('billing');
    });

    it('collects the account ids a module file declares, and spreads nothing when none does', async () => {
        expect(await rendered(PERSONA_IDS_REGISTRY)).toContain(
            'export const modulePersonaIds = {  };'
        );

        write('scenarios/shop.ts', 'export const personaIds = { warehouse: "x" };\n');
        const text = await rendered(PERSONA_IDS_REGISTRY);

        expect(text).toContain("import { personaIds as shop } from './shop';");
        expect(text).toContain('export const modulePersonaIds = { ...shop };');
    });

    it('drops an entry the moment its file is deleted, with no text to edit', async () => {
        rmSync(path.join(root, 'scenarios/products.ts'));
        rmSync(path.join(root, 'scenarios/shop.scenario.ts'));
        rmSync(path.join(root, 'scenarios/support/doubles/payments'), { recursive: true });

        const fixtures = await rendered(FIXTURE_REGISTRY);
        const scenarios = await rendered(SCENARIO_REGISTRY);
        const doubles = await rendered(DOUBLES_REGISTRY);
        const levers = await rendered(LEVERS_REGISTRY);

        expect(fixtures).not.toContain('products');
        expect(scenarios).not.toContain('shop.scenario');
        expect(scenarios).toContain('export const scenarioFixtures = {  };');
        expect(doubles).not.toContain('payments');
        expect(levers).not.toContain('payments');
    });

    it('writes the registries once and reports them stale only until then', async () => {
        await expect(staleScenarioRegistries(root, identity)).resolves.toEqual([
            FIXTURE_REGISTRY,
            SCENARIO_REGISTRY,
            PERSONA_IDS_REGISTRY,
            DOUBLES_REGISTRY,
            DEVELOPMENT_DOUBLES_REGISTRY,
            LEVERS_REGISTRY
        ]);

        await expect(writeScenarioRegistries(root, identity)).resolves.toEqual([
            FIXTURE_REGISTRY,
            SCENARIO_REGISTRY,
            PERSONA_IDS_REGISTRY,
            DOUBLES_REGISTRY,
            DEVELOPMENT_DOUBLES_REGISTRY,
            LEVERS_REGISTRY
        ]);

        await expect(staleScenarioRegistries(root, identity)).resolves.toEqual([]);
        await expect(writeScenarioRegistries(root, identity)).resolves.toEqual([]);
        expect(readFileSync(path.join(root, FIXTURE_REGISTRY), 'utf8')).toContain('products');
    });
});
