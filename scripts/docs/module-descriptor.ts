/**
 * @module
 * One typed reader for a module's `module.yaml`, shared by the docs generator that colours the
 * module graph and the cross-cutting test that proves every descriptor is well-formed — a second,
 * hand-rolled parse of the same file drifts the moment one of them adds a field the other doesn't
 * know about.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { modulesWith } from '../modules-on-disk';
import { jobsBlockSchema } from '../../src/infrastructure/config/shared-rules/jobs';
import { rateLimitsBlockSchema } from '../../src/infrastructure/config/shared-rules/rate-limits';

/** The tiers a module can belong to, written in `tags` as `tier:<tier>`. */
export const TIERS = ['empty', 'core', 'shop'] as const;

/** One of {@link TIERS}. */
export type Tier = (typeof TIERS)[number];

/**
 * The floors of the module map, top first: a module uses its own floor and the ones below. The one
 * list of names; a fork adds its own floors here.
 *
 * @see docs/modules/start.md#the-map
 */
export const FLOORS = [
    { floor: 'people', heading: 'People and access', hint: 'who may do what' },
    { floor: 'platform', heading: 'Platform', hint: 'what any site needs' }
] as const;

/** One of {@link FLOORS}, as `module.yaml` spells it. */
export type Floor = (typeof FLOORS)[number]['floor'];

/** What a tier tag starts with; every other tag is free-form. */
const TIER_PREFIX = 'tier:';

/** Narrows a string to a {@link Tier}. */
const isTier = (value: string): value is Tier => (TIERS as readonly string[]).includes(value);

/**
 * The tier a list of tags names, or `undefined` when it names none, a doubled one or an unknown
 * one: then the core/shop wall cannot say which side the module stands on.
 * @param tags - a module's `tags`
 */
export const tierOfTags = (tags: readonly string[]): Tier | undefined => {
    const claims = tags.filter((tag) => tag.startsWith(TIER_PREFIX));
    const tier = claims.length === 1 ? claims[0].slice(TIER_PREFIX.length) : undefined;
    return tier !== undefined && isTier(tier) ? tier : undefined;
};

/**
 * Everything a module says about itself outside its code. Every hand-kept table a new module used
 * to be entered in (the docs index, the audit exemptions) reads from here, so
 * adding a module edits its own folder and nothing else.
 *
 * Strict: an extra key is a typo or a misunderstanding of what this file is for.
 */
export const moduleDescriptorSchema = z
    .object({
        /** One sentence for the docs index and sidebar: what the domain is for. */
        summary: z.string(),

        subdomain: z.enum(['core', 'supporting', 'generic']),
        /**
         * The module's floor on the docs' module map, one of {@link FLOORS}. Optional, so a fork's
         * modules keep parsing: one without it is drawn under "No floor yet".
         */
        floor: z.enum(FLOORS.map(({ floor }) => floor)).optional(),
        dependsOn: z.array(z.string()),
        /**
         * Labels. Exactly one is the module's tier, `tier:empty`, `tier:core` or `tier:shop`
         * (read it with {@link tierOf}): `.dependency-cruiser.cjs`'s `core-cannot-reach-shop`
         * enforces the core/shop line from it, fail-closed. The rest are free-form and
         * informational: nothing reads them.
         *
         * @see docs/understand/strategic-ddd.md#4a-core-and-shop
         * @see docs/understand/modules.md#the-manifest
         */
        tags: z.array(z.string()).refine((tags) => tierOfTags(tags) !== undefined, {
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- zod 4 still takes `message`; moving every refine to `error` is its own sweep
            message: 'tags must carry exactly one tier tag: tier:empty, tier:core or tier:shop'
        }),
        /**
         * The module's rate-limit budgets as data. `npm run regenerate` writes
         * `<module>/rate-limits.generated.ts` from it; `rate-limits.ts` adds the key and skip logic.
         */
        rateLimits: rateLimitsBlockSchema.optional(),
        /**
         * The module's scheduled jobs as data (name, cron, summary, staleAfter). `npm run regenerate` writes
         * `<module>/jobs.generated.ts` from it; `jobs.ts` adds what each one runs.
         */
        jobs: jobsBlockSchema.optional()
    })
    .strict();

/** A module's own `module.yaml`, once parsed and validated. */
export type ModuleDescriptor = z.infer<typeof moduleDescriptorSchema>;

/**
 * A module's tier, from its one `tier:` tag.
 * @param descriptor - one that passed the schema
 * @throws when the tags name no single tier, which the schema refuses before this is reached
 */
export const tierOf = (descriptor: Pick<ModuleDescriptor, 'tags'>): Tier => {
    const tier = tierOfTags(descriptor.tags);
    if (tier === undefined) throw new Error('tags must carry exactly one tier tag');
    return tier;
};

/** Reads and validates one module's descriptor off disk — throws if it doesn't match the schema. */
export const readModuleDescriptor = (descriptorPath: string): ModuleDescriptor =>
    moduleDescriptorSchema.parse(parseYaml(readFileSync(descriptorPath, 'utf8')));

/**
 * Every module's descriptor, keyed by folder name, read off disk.
 * @param modulesRoot - the `src/modules` directory to scan (the real one, or a scratch copy)
 * @returns one entry per folder carrying a `module.yaml`, in alphabetical order
 */
export const readAllModuleDescriptors = (modulesRoot: string): Record<string, ModuleDescriptor> =>
    Object.fromEntries(
        modulesWith(modulesRoot, 'module.yaml').map((name) => [
            name,
            readModuleDescriptor(path.join(modulesRoot, name, 'module.yaml'))
        ])
    );
