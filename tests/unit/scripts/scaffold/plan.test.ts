// citation-fixture: the docs/… strings in this file are checker inputs, not citations
/**
 * @module
 * What a scaffold writes: the file list, the audit switch, and the generated text that other
 * checks read (the YAML the descriptor schema parses, the contract fragment, the permission keys).
 */

import { parse as parseYaml } from 'yaml';
import { moduleDescriptorSchema } from '../../../../scripts/docs/module-descriptor';
import { collidingSchemas, planModule } from '../../../../scripts/scaffold/plan';
import type { ScaffoldOptions } from '../../../../scripts/scaffold/options';

/** The options of a plain scaffold. */
const OPTIONS: ScaffoldOptions = {
    name: 'field-notes',
    tier: 'core',
    summary: "It's a note.",
    audit: true,
    regenerate: false
};

/**
 * One planned file's content.
 * @param options - the scaffold options
 * @param file - path relative to the module folder, or a repo path
 * @throws {Error} when the file is not part of the plan
 */
const contentOf = (options: ScaffoldOptions, file: string): string => {
    const found = planModule(options).files.find(
        (candidate) =>
            candidate.path === file || candidate.path === `src/modules/${options.name}/${file}`
    );
    if (!found) throw new Error(`not planned: ${file}`);
    return found.content;
};

/**
 * One language's dictionary, as the plan writes it.
 * @param locale - the language
 * @param labelled - the fields some dictionary already labels
 */
const labels = (locale: string, labelled: string[]): unknown =>
    JSON.parse(
        planModule(OPTIONS, new Set(labelled)).files.find(
            (file) => file.path === `src/modules/field-notes/locales/${locale}.json`
        )?.content ?? 'null'
    );

describe('planModule', () => {
    it('plans the module folder, its tests and its docs page', () => {
        expect(planModule(OPTIONS).files.map((file) => file.path)).toEqual([
            'src/modules/field-notes/module.yaml',
            'src/modules/field-notes/module.ts',
            'src/modules/field-notes/index.ts',
            'src/modules/field-notes/model.ts',
            'src/modules/field-notes/repository.ts',
            'src/modules/field-notes/presenter.ts',
            'src/modules/field-notes/services/index.ts',
            'src/modules/field-notes/services/crud.ts',
            'src/modules/field-notes/services/actions.ts',
            'src/modules/field-notes/domain/index.ts',
            'src/modules/field-notes/domain/rules.ts',
            'src/modules/field-notes/routes.ts',
            'src/modules/field-notes/factories.ts',
            'src/modules/field-notes/locales/en.json',
            'src/modules/field-notes/locales/it.json',
            'src/modules/field-notes/controllers/get-field-notes.ts',
            'src/modules/field-notes/controllers/get-field-note.ts',
            'src/modules/field-notes/controllers/post-field-notes.ts',
            'src/modules/field-notes/controllers/update-field-notes.ts',
            'src/modules/field-notes/controllers/delete-field-notes.ts',
            'src/modules/field-notes/openapi.yaml',
            'src/modules/field-notes/authorization.yaml',
            'src/modules/field-notes/authorization-roles.yaml',
            'src/modules/field-notes/rules.yaml',
            'src/modules/field-notes/rules.schema.ts',
            'src/modules/field-notes/rules.generated.ts',
            'src/modules/field-notes/audit.ts',
            'src/modules/field-notes/tests/unit/routes.test.ts',
            'src/modules/field-notes/tests/unit/factories.test.ts',
            'src/modules/field-notes/tests/unit/domain.test.ts',
            'src/modules/field-notes/tests/integration/service.test.ts',
            'src/modules/field-notes/tests/contract/api.contract.test.ts',
            'docs/modules/field-notes.md'
        ]);
    });

    it('labels the scaffolded fields no dictionary labels yet, in both languages', () => {
        expect(labels('en', ['name'])).toEqual({ validation: { attributes: { notes: 'Notes' } } });
        expect(labels('it', ['name'])).toEqual({ validation: { attributes: { notes: 'Note' } } });
        expect(labels('en', [])).toEqual({
            validation: { attributes: { name: 'Name', notes: 'Notes' } }
        });
        expect(labels('en', ['name', 'notes'])).toEqual({ validation: { attributes: {} } });
    });

    it('registers the locale folder in the manifest', () => {
        expect(contentOf(OPTIONS, 'module.ts')).toContain(
            "locales: path.join(__dirname, 'locales')"
        );
    });

    it('writes only inside the module folder and the docs page', () => {
        for (const file of planModule(OPTIONS).files)
            expect(file.path).toMatch(
                /^(src\/modules\/field-notes\/|docs\/modules\/field-notes\.md$)/
            );
    });

    it('drops audit.ts and every audit call for --no-audit', () => {
        const quiet = { ...OPTIONS, audit: false };
        const files = planModule(quiet).files.map((file) => file.path);

        expect(files).not.toContain('src/modules/field-notes/audit.ts');
        expect(files).not.toContain('src/modules/field-notes/rules.yaml');
        expect(files).not.toContain('src/modules/field-notes/rules.generated.ts');
        expect(contentOf(quiet, 'services/crud.ts')).not.toMatch(/recordAudit|AuditActions/);
        // The context still arrives: `actions` are decided per caller, audit or not.
        expect(contentOf(quiet, 'services/crud.ts')).toContain('context: CallerContext');
    });
});

describe('the audit rules', () => {
    it('lists the same actions in rules.yaml and in the pre-rendered rules.generated.ts', () => {
        const listed = (
            parseYaml(contentOf(OPTIONS, 'rules.yaml')) as { audit: { value: string }[] }
        ).audit.map((entry) => entry.value);

        expect(listed).toHaveLength(4);
        for (const value of listed)
            expect(contentOf(OPTIONS, 'rules.generated.ts')).toContain(
                `'${value}'`.replaceAll("'", '"')
            );
    });
});

describe('the generated module.yaml', () => {
    it('parses against the strict descriptor schema, quote in the summary included', () => {
        const descriptor = moduleDescriptorSchema.parse(
            parseYaml(contentOf(OPTIONS, 'module.yaml'))
        );

        expect(descriptor.summary).toBe("It's a note.");
        expect(descriptor.tags).toEqual(['tier:core']);
        expect(descriptor.floor).toBe('platform');
        expect(descriptor.dependsOn).toEqual([]);
    });

    it('parses for a --no-audit module too', () => {
        expect(() =>
            moduleDescriptorSchema.parse(
                parseYaml(contentOf({ ...OPTIONS, audit: false }, 'module.yaml'))
            )
        ).not.toThrow();
    });
});

describe('the generated declarations', () => {
    it('declares one rule per action on the entity, bundled in one set', () => {
        const { rules, sets } = parseYaml(contentOf(OPTIONS, 'authorization.yaml')) as {
            rules: { action: string; subject: string; module: string }[];
            sets: { name: string; module: string; rules: string[] }[];
        };
        const ids = rules.map((rule) => `${rule.action}:${rule.subject}`);

        expect(ids).toEqual([
            'read:FieldNote',
            'create:FieldNote',
            'update:FieldNote',
            'delete:FieldNote'
        ]);
        expect(new Set(rules.map((rule) => rule.module))).toEqual(new Set(['field-notes']));
        expect(sets).toEqual([
            expect.objectContaining({
                name: 'FieldNoteManagement',
                module: 'field-notes',
                rules: ids
            })
        ]);
    });

    it('declares the paths, one operation id each, and the Replace/Update pair', () => {
        const fragment = parseYaml(contentOf(OPTIONS, 'openapi.yaml')) as {
            paths: Record<string, Record<string, { operationId: string }>>;
            components: { schemas: Record<string, unknown> };
        };
        const operations = Object.values(fragment.paths).flatMap((path) =>
            Object.values(path).map((operation) => operation.operationId)
        );

        expect(operations).toEqual([
            'listFieldNotes',
            'createFieldNote',
            'getFieldNoteById',
            'replaceFieldNoteById',
            'updateFieldNoteById',
            'deleteFieldNoteById'
        ]);
        expect(Object.keys(fragment.components.schemas)).toEqual(
            expect.arrayContaining(['ReplaceFieldNoteRequest', 'UpdateFieldNoteRequest'])
        );
    });

    it('requires actions on the record, and declares the flags the domain answers', () => {
        const { components } = parseYaml(contentOf(OPTIONS, 'openapi.yaml')) as {
            components: { schemas: Record<string, { required: string[] }> };
        };

        expect(components.schemas.FieldNote.required).toContain('actions');
        expect(components.schemas.FieldNoteActions.required).toEqual(['update', 'delete']);
    });

    it('opens the docs page with the front-matter the docs check requires', () => {
        const page = contentOf(OPTIONS, 'docs/modules/field-notes.md');

        expect(page.startsWith('---\ntype: concept\naudience: [developer]\n---\n')).toBe(true);
    });

    it('shapes the docs page like a module page: lead, graph, permissions, then Read next', () => {
        const page = contentOf(OPTIONS, 'docs/modules/field-notes.md');
        const order = [
            `# field-notes\n\n${OPTIONS.summary}`,
            '<!-- module-graph:field-notes:start -->',
            '<!-- permissions:start -->',
            '## Read next'
        ].map((marker) => page.indexOf(marker));

        expect(order.every((at) => at >= 0)).toBe(true);
        expect(order).toEqual(order.toSorted((a, b) => a - b));
    });

    it('keeps the docs page graph markers `regenerate` fills', () => {
        const page = contentOf(OPTIONS, 'docs/modules/field-notes.md');

        expect(page).toContain('<!-- module-graph:field-notes:start -->');
        expect(page).toContain('<!-- module-graph:field-notes:end -->');
    });
});

describe('collidingSchemas', () => {
    it('names the schemas another module already declares', () => {
        const { names } = planModule({ ...OPTIONS, name: 'users' });

        expect(collidingSchemas(names, new Set(['User', 'UserActions', 'Unrelated']))).toEqual([
            'User',
            'UserActions'
        ]);
        expect(collidingSchemas(names, new Set())).toEqual([]);
    });
});
