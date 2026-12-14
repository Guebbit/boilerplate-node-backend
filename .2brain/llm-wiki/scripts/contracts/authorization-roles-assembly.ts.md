---
source: scripts/contracts/authorization-roles-assembly.ts
source_sha256: 0f8cbb85de462f3d15d4452967d4410f9f0ed06e9482e58ab86357e4b83c8b61
context_sha256: a106fc5d7c706f0483cab733af8b633e1d6beb927da9f0c627b6366074ed02ed
generated_at: 2026-12-14T07:09:28.924960+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/authorization-roles-assembly.ts

## Purpose
Builds the text of `shared/rules/authorization-roles.generated.yaml` from a root YAML file plus one per-module roles fragment. It is pure (reads files, returns a string, writes nothing), so tests can run it against a scratch tree. The script that writes the output file is `./authorization-roles-bundle`.

## Key elements
- `assembleAuthorizationRoles({ rootFile, modulesRoot })`: the only export. Parses the root with `yaml`'s `parseDocument`, loads every module fragment, then runs three passes (roles, grants, describe). It returns `GENERATED_HEADER` followed by `root.toString({ indent: 4, lineWidth: 100 })`. It throws if the root lacks `roles:` (a sequence) or `audience:` (a map).
- `AuthorizationRolesSources`: the input type, with `rootFile` and `modulesRoot` (a `src/modules` directory or a test scratch tree).
- `declareRoles`: splices each module's declared roles into the root's `roles` list, directly after the role named by `after`. It deletes the `after` key from the node and sets `spaceBefore`. It throws if a role is declared twice or if its `after` target is not declared.
- `grantSets`: moves a module's granted set nodes into the `sets:` list of the target role or audience. It checks each set against the names declared in the module's own authorization fragment. It throws on a grant to `system`, an undeclared target, a set the module does not declare, or a set the target already holds. It sets `sets.flow = false` so an empty `[]` can take items.
- `describeHolders`: sets `title` and `description` (a folded block scalar) on roles or audiences. It throws on an undeclared target or when two modules describe the same target.
- `holds`, `Fragment`, `Holders`, `GENERATED_HEADER`: internal helpers and types. `Holders` is the root's `roles` list plus a `find(name)` lookup over roles and audiences.

## Relationships
- `./fragments`: supplies `readAuthorizationRolesFragment` (data plus YAML document for each module's roles fragment) and `readAuthorizationFragment` (the module's authorization fragment, used to get its declared set names).
- `../modules-on-disk`: `modulesWith(modulesRoot, ...)` lists the modules that have a roles fragment.
- `./authorization-roles-bundle`: the writer script that calls this assembly and writes the generated file.
- `tests/unit/scripts/contracts/authorization-roles-bundle.test.ts` and `authorization-bundle.test.ts` are related tests in the graph. `tests/integration/persistence/search-collation.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are also listed as neighbors, but nothing in this file shows how they interact with it.

## Notes
- The merge works on the YAML AST rather than text, so the root's comments are kept. Because `system` shares `admin`'s list through a YAML alias, a grant to `admin` reaches `system` with no extra code. A direct grant to `system` is rejected.
- Pass order is fixed. All modules' roles are declared first, then all grants, then all descriptions. A grant can therefore name a role declared by a module later in the alphabet.
- `grantSets` moves a comment that the parser attached to the grant sequence (right under `target:`) onto the first set item.
- Every error message starts with `[authorization-roles]` and names the offending file.
- A deleted module needs no manual removal. Its fragment is simply no longer found.
