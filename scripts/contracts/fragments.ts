/**
 * @module
 * Reading a module's own contract fragments off disk — the one door the build steps use, instead of
 * each declaring a throwaway type for the three keys it happens to look at.
 *
 * Five shapes, because there are five kinds of fragment: a module's `openapi.yaml`, its
 * `authorization.yaml`, its `authorization-roles.yaml`, its `frontend-links.yaml` and its `cookies.yaml`. Each reader takes a file (one also takes
 * a root), never a cache: tests feed scratch trees, and a module-keyed cache would answer for the
 * wrong one.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml, parseDocument, type Document } from 'yaml';
import { z } from 'zod';
import { cookiesFragmentSchema } from '../../src/infrastructure/config/shared-rules/cookies';

/** One entry of a fragment's top-level `tags:`. */
export interface DeclaredTag {
    /** The tag's name, as operations list it. */
    name: string;
    /** The tag's description in the API docs. */
    description?: string;
    /** The API-docs family the tag is listed under (`x-tagGroups`); absent means its module's tier. */
    'x-family'?: string;
}

/**
 * The API-docs family a module's tags fall under when a tag names none: by the module's tier
 * (its `tier:` tag in `module.yaml`). Also what the scaffolder writes into a new module's own tags.
 */
export const TAG_FAMILY_OF_TIER: Readonly<Record<string, string>> = {
    core: 'Core',
    shop: 'Shop'
};

/** One export section a module declares for `POST /account/export`. */
export interface DeclaredSection {
    /** Whether the section is always part of the export. */
    required?: boolean;
    /** The section's JSON Schema; its shape is checked where it is used. */
    schema?: unknown;
}

/**
 * A module's `openapi.yaml`, as far as the build steps look: every key optional, because a
 * fragment is free to declare any subset of them.
 */
export interface OpenApiFragment {
    /** The tags the module declares. */
    tags?: DeclaredTag[];
    /** Path to verb to operation, reduced to its tags and cache policy. */
    paths?: Record<string, Record<string, { tags?: string[]; 'x-cache'?: string } | undefined>>;
    /** The module's reusable schemas and the sign-in schemes of the credentials it accepts, by name. */
    components?: { schemas?: Record<string, unknown>; securitySchemes?: Record<string, unknown> };
    /** The module's error-code catalogue. */
    'x-error-codes'?: Record<string, unknown>;
    /** The export sections the module contributes, by key. */
    'x-personal-data'?: Record<string, DeclaredSection>;
}

/**
 * Read one OpenAPI-shaped file.
 *
 * @param file - the file's path
 * @returns what it declares; an empty file declares nothing
 */
export const readOpenApiFragment = (file: string): OpenApiFragment =>
    // `yaml`'s YAML 1.2 loader (`null` for an empty file); the `as` narrows its `any`.
    (parseYaml(readFileSync(file, 'utf8')) as OpenApiFragment | null) ?? {};

/**
 * Read a module's `openapi.yaml`.
 *
 * @param modulesRoot - a `src/modules` directory (the real one, or a scratch tree)
 * @param module - the module folder
 */
export const readModuleFragment = (modulesRoot: string, module: string): OpenApiFragment =>
    readOpenApiFragment(path.join(modulesRoot, module, 'openapi.yaml'));

/** One rule an `authorization.yaml` declares — only the fields the build steps read. */
export interface AuthorizationRule {
    /** What the rule lets the holder do (`read`, `update`, ...). */
    action: string;
    /** What it lets them do it to. */
    subject: string;
    /** The module whose file declares it. */
    module: string;
}

/** One permission set an `authorization.yaml` declares — only the fields the build steps read. */
export interface AuthorizationSet {
    /** What a role grants it by. */
    name: string;
    /** The module whose file declares it. */
    module: string;
    /** The rules the set grants, as `action:Subject` keys. */
    rules: string[];
}

/** An `authorization.yaml`, as far as the build steps look. */
export interface AuthorizationFragment {
    /** The verbs this module declares itself (`checkout`, `sweep`); the shared root file keeps the general ones. */
    actions: string[];
    /** Every rule the file declares. */
    rules: AuthorizationRule[];
    /** Every permission set the file declares. */
    sets: AuthorizationSet[];
}

/**
 * Read an `authorization.yaml`-shaped file.
 *
 * @param file - the file's path
 * @returns its actions, rules and sets; none when the file is absent, and none of a kind it does not declare
 */
export const readAuthorizationFragment = (file: string): AuthorizationFragment => {
    if (!existsSync(file)) return { actions: [], rules: [], sets: [] };
    // `yaml`'s YAML 1.2 loader; the `as` narrows its `any` to the shape every fragment has.
    const parsed = parseYaml(readFileSync(file, 'utf8')) as Partial<AuthorizationFragment>;
    return { actions: parsed.actions ?? [], rules: parsed.rules ?? [], sets: parsed.sets ?? [] };
};

/** A role a module declares: the root file's role shape, plus the role it follows in the picker. */
const roleDeclarationSchema = z.strictObject({
    name: z.string().min(1),
    scope: z.enum(['tenant', 'platform']),
    title: z.string(),
    description: z.string(),
    assignable: z.boolean().optional(),
    sets: z.array(z.string()),
    after: z.string().min(1)
});

/**
 * An `authorization-roles.yaml`. Strict, and `describe:` takes words only: a module can never
 * hand out a set through the one door that is meant to carry a title.
 */
const authorizationRolesFragmentSchema = z.strictObject({
    roles: z.array(roleDeclarationSchema).default([]),
    grants: z.record(z.string(), z.array(z.string())).default({}),
    describe: z
        .record(z.string(), z.strictObject({ title: z.string(), description: z.string() }))
        .default({})
});

/** What a module's `authorization-roles.yaml` declares, once it passed the schema. */
export type AuthorizationRolesFragment = z.output<typeof authorizationRolesFragmentSchema>;

/**
 * Read a module's `authorization-roles.yaml` twice: as data to check, and as a document whose
 * nodes (comments included) the roles bundle moves into the root file.
 *
 * @param file - the file's path
 * @returns the validated data and the document it came from
 * @throws {Error} naming the file when the YAML or its shape is wrong
 */
export const readAuthorizationRolesFragment = (
    file: string
): { data: AuthorizationRolesFragment; document: Document.Parsed } => {
    const document = parseDocument(readFileSync(file, 'utf8'));
    if (document.errors.length > 0)
        throw new Error(`[authorization-roles] ${file}: ${document.errors[0].message}`);
    const result = authorizationRolesFragmentSchema.safeParse(document.toJS());
    if (!result.success)
        throw new Error(`[authorization-roles] ${file}:\n${z.prettifyError(result.error)}`);
    return { data: result.data, document };
};

/** One section of a `frontend-links.yaml`: a path template per name. */
const linkTemplates = z.record(z.string(), z.string().min(1)).default({});

/** A `frontend-links.yaml`: the rows of the shared link file whose page this module owns, else that it reads. */
const frontendLinksFragmentSchema = z.strictObject({
    links: linkTemplates,
    staffPages: linkTemplates,
    staticPages: z.array(z.string().min(1)).default([])
});

/** What a module's `frontend-links.yaml` declares, once it passed the schema. */
export type FrontendLinksFragment = z.output<typeof frontendLinksFragmentSchema>;

/**
 * Read a module's `frontend-links.yaml` twice: as data to check, and as a document whose nodes
 * (comments included) the links bundle moves into the root file.
 *
 * @param file - the file's path
 * @returns the validated data and the document it came from
 * @throws {Error} naming the file when the YAML or its shape is wrong
 */
export const readFrontendLinksFragment = (
    file: string
): { data: FrontendLinksFragment; document: Document.Parsed } => {
    const document = parseDocument(readFileSync(file, 'utf8'));
    if (document.errors.length > 0)
        throw new Error(`[frontend-links] ${file}: ${document.errors[0].message}`);
    const result = frontendLinksFragmentSchema.safeParse(document.toJS());
    if (!result.success)
        throw new Error(`[frontend-links] ${file}:\n${z.prettifyError(result.error)}`);
    return { data: result.data, document };
};

/** What a module's `cookies.yaml` declares, once it passed the schema. */
export type CookiesFragment = z.output<typeof cookiesFragmentSchema>;

/**
 * Read a module's `cookies.yaml` twice: as data to check, and as a document whose nodes (comments
 * included) the cookies bundle moves into the root file.
 *
 * @param file - the file's path
 * @returns the validated data and the document it came from
 * @throws {Error} naming the file when the YAML or its shape is wrong
 */
export const readCookiesFragment = (
    file: string
): { data: CookiesFragment; document: Document.Parsed } => {
    const document = parseDocument(readFileSync(file, 'utf8'));
    if (document.errors.length > 0)
        throw new Error(`[cookies] ${file}: ${document.errors[0].message}`);
    const result = cookiesFragmentSchema.safeParse(document.toJS());
    if (!result.success) throw new Error(`[cookies] ${file}:\n${z.prettifyError(result.error)}`);
    return { data: result.data, document };
};
