/**
 * The rows a spec-driven request can name, and the URL that names them.
 *
 * Shared by the fuzz suite and the write-operation contract walk: both take a templated path from
 * `openapi.yaml` and need `{id}` to mean something that exists, so a handler runs past its 404.
 *
 * Module-agnostic: nothing here names a module. Each module that owns a row a path can name ships
 * `src/modules/<name>/tests/spec-world.ts` (a {@link SpecWorldContribution}), found from disk, so
 * a module that is removed takes its seeder along and the sweeps keep running on what
 * is left.
 *
 * @see docs/build/module-removal.md#what-to-clean-up-by-hand
 */
import { randomUUID } from 'node:crypto';
import { modulesWith } from '../../scripts/modules-on-disk';
import { MODULES_ROOT } from './paths';
import type { Operation } from './spec-walk';

/** A syntactically valid ObjectId nothing holds — for a path whose resource kind is not seeded. */
export const OBJECT_ID = '65dc8a99604c307b702b5ccc';

/**
 * The rows a fuzzed path can name, created fresh for each operation: each contribution's `key`
 * (`noteId`, ...) mapped to the id of the row it seeded. Only the keys of
 * the modules this checkout still has are present.
 */
export type World = Record<string, string>;

/** The account a sweep runs as: on the empty tier, the admin key's holder. */
export interface SpecWorldOwner {
    /** The account's id, as a string. */
    id: string;
}

/**
 * What one module adds to the world: the row it owns, how to seed it, and which path parameters
 * and URL prefixes name it.
 */
export interface SpecWorldContribution {
    /** The {@link World} key the seeded row's id is stored under (`noteId`). */
    key: string;
    /** Keys that must be seeded first; their ids are in `world` when {@link seed} runs. */
    needs?: string[];
    /**
     * Create one row and return its id. Per operation, because every test starts on an empty database.
     *
     * @param owner - the account the first pass runs as, for a row that belongs to someone
     * @param world - the rows seeded so far, the ones {@link needs} names among them
     */
    seed: (owner: SpecWorldOwner, world: World) => Promise<string>;
    /**
     * Bring the seeded row into a state its DELETE accepts, when the module refuses to delete the
     * row as seeded (an order must be canceled first).
     *
     * @param id - the id {@link seed} returned
     */
    prepareForDelete?: (id: string) => Promise<void>;
    /** Path-parameter names that always mean this row, wherever they appear. */
    parameters?: string[];
    /** Templated-path prefixes whose parameters (`{id}` included) mean this row. */
    pathPrefixes?: RegExp[];
    /** Fixed values for path parameters that name this module's vocabulary, not a row. */
    literals?: Record<string, string>;
    /**
     * The `personalData` section (`PersonalDataSection.section`) the seeded row lands in, when the
     * row is about {@link seed}'s `owner`. The export isolation sweep seeds two accounts and reads
     * one export, so a tagged entry is a section that is held to "only mine".
     */
    personalData?: string;
}

/**
 * Every module's contribution, discovered from the `spec-world.ts` each one ships in its `tests/` folder.
 * Loaded once: the files do not change within a run.
 */
let contributions: Promise<SpecWorldContribution[]> | undefined;

/**
 * The contributions a world was seeded from, so {@link buildUrl} can ask them which row a path
 * parameter means without the world itself carrying anything but ids (the sweeps pass its values
 * on as fuzz seeds).
 */
const seededFrom = new WeakMap<World, SpecWorldContribution[]>();

/**
 * Whether a loaded file exports a usable {@link SpecWorldContribution} as `specWorld`.
 * @param loaded - the module namespace `import()` returned
 */
const hasContribution = (loaded: unknown): loaded is { specWorld: SpecWorldContribution } =>
    typeof loaded === 'object' &&
    loaded !== null &&
    'specWorld' in loaded &&
    typeof loaded.specWorld === 'object' &&
    loaded.specWorld !== null &&
    'seed' in loaded.specWorld &&
    typeof loaded.specWorld.seed === 'function';

/**
 * Load every module's contribution. A file that does not export one is a mistake worth failing on:
 * the module said it contributes and does not.
 *
 * @throws {Error} naming the module whose `spec-world.ts` has no `specWorld` export
 */
export const loadContributions = (): Promise<SpecWorldContribution[]> => {
    contributions ??= Promise.all(
        modulesWith(MODULES_ROOT, 'tests/spec-world.ts').map((name) =>
            // `import()` with a computed specifier: jest's CJS runtime resolves it through `moduleNameMapper`.
            import(`@modules/${name}/tests/spec-world`).then((loaded: unknown) => {
                if (!hasContribution(loaded))
                    throw new Error(`${name}/tests/spec-world.ts exports no \`specWorld\``);
                return loaded.specWorld;
            })
        )
    );
    return contributions;
};

/**
 * Whether a path names the row a contribution seeds: by one of its `parameters`, or by a prefix.
 *
 * @param entry - the contribution
 * @param path - the templated path
 */
const namesRowOf = (entry: SpecWorldContribution, path: string): boolean =>
    (entry.parameters ?? []).some((name) => path.includes(`{${name}}`)) ||
    (entry.pathPrefixes ?? []).some((prefix) => prefix.test(path));

/**
 * Seed the rows a request needs, each after the rows it `needs`, and return the ids. Seeding
 * every module's row for every request is the sweeps' biggest cost, so a path asks only for what
 * it names.
 *
 * @param owner - who the rows belong to (the admin the first pass runs as)
 * @param path - the templated path about to be called; every module's row when absent
 * @param alsoKeys - rows the request's body names besides the path's own (an `orderId` in a payment body)
 * @throws {Error} when a contribution needs a key no module seeds
 */
export const seedWorld = async (
    owner: SpecWorldOwner,
    path?: string,
    alsoKeys: string[] = []
): Promise<World> => {
    const world: World = {};
    const all = await loadContributions();
    const byKey = new Map(all.map((entry) => [entry.key, entry]));
    const wanted = new Set<string>();
    // A wanted row drags in the rows it needs; a key no module seeds is left for the loop below to refuse.
    const want = (key: string): void => {
        if (wanted.has(key)) return;
        wanted.add(key);
        for (const needed of byKey.get(key)?.needs ?? []) want(needed);
    };
    for (const entry of all) if (path === undefined || namesRowOf(entry, path)) want(entry.key);
    for (const key of alsoKeys) want(key);
    let pending = all.filter((entry) => wanted.has(entry.key));
    seededFrom.set(world, pending);
    while (pending.length > 0) {
        const ready = pending.filter((entry) => (entry.needs ?? []).every((key) => key in world));
        if (ready.length === 0)
            throw new Error(
                `spec-world: ${pending.map((entry) => entry.key).join(', ')} need rows no module seeds`
            );
        // In order: a later row reads the ids of the earlier ones.
        for (const entry of ready) world[entry.key] = await entry.seed(owner, world);
        pending = pending.filter((entry) => !ready.includes(entry));
    }
    return world;
};

/** Fixed values for the path parameters that are not ids and belong to no module's rows. */
const LITERAL_PARAMETERS: Record<string, string> = {
    locale: 'en',
    method: 'totp',
    provider: 'fake',
    // An app this deployment serves — an unknown one is refused before the body is read.
    app: 'demo-be'
};

/**
 * The value for one path parameter: a literal where the spec's vocabulary is fixed, the seeded row
 * whose kind the path names, and a well-formed id nothing holds otherwise — a 404 is a fine
 * outcome, a 500 is not.
 *
 * @param path - the templated path, which says what kind of row `{id}` is
 * @param world - the rows seeded for this operation
 */
const parameterValue = (path: string, name: string, world: World): string => {
    if (name in LITERAL_PARAMETERS) return LITERAL_PARAMETERS[name];
    if (name.toLowerCase().includes('token')) return 'tok';
    const owners = seededFrom.get(world) ?? [];
    const literal = owners.find((entry) => entry.literals && name in entry.literals);
    if (literal?.literals) return literal.literals[name];
    const owner = owningContribution(world, path, name);
    return owner ? world[owner.key] : OBJECT_ID;
};

/**
 * The contribution whose row a path parameter names.
 *
 * @param world - a world {@link seedWorld} returned
 * @param path - the templated path
 * @param name - the path parameter
 */
const owningContribution = (
    world: World,
    path: string,
    name: string
): SpecWorldContribution | undefined => {
    const seeded = seededFrom.get(world) ?? [];
    // The parameter's own name is the stronger claim: `{orderId}` under another module's prefix is still an order.
    return (
        seeded.find((entry) => (entry.parameters ?? []).includes(name)) ??
        seeded.find((entry) => (entry.pathPrefixes ?? []).some((prefix) => prefix.test(path)))
    );
};

/**
 * Run the owning module's {@link SpecWorldContribution.prepareForDelete} for the row `{id}` names
 * in `path`; a module that ships none leaves the row as seeded.
 *
 * @param path - the templated record path, e.g. `/orders/{id}`
 * @param world - the rows seeded for this operation
 */
export const prepareForDelete = (path: string, world: World): Promise<void> => {
    const owner = owningContribution(world, path, 'id');
    return owner?.prepareForDelete?.(world[owner.key]) ?? Promise.resolve();
};

/**
 * A legal value for every header the operation requires. A fresh value each call: the only
 * required header today is `Idempotency-Key`, and a reused one replays or mismatches.
 */
export const requiredHeadersOf = (operation: Operation): Record<string, string> =>
    Object.fromEntries(operation.requiredHeaders.map((name) => [name, randomUUID()]));

/**
 * Fill every path parameter from {@link parameterValue}.
 * @param world - a world {@link seedWorld} returned: a hand-built one names no module's rows
 */
export const buildUrl = (operation: Operation, world: World): string => {
    let url = operation.path;
    for (const name of operation.pathParameters)
        url = url.replace(`{${name}}`, () => parameterValue(operation.path, name, world));
    return url;
};
