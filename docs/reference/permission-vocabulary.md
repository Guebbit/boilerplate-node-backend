---
type: reference
audience: [anyone]
---

# Permission Vocabulary

The permission vocabulary is written **once**, in `shared/authorization-keys.generated.yaml`, and generated into
both repos as closed TypeScript lists, so a misspelled permission fails at compile time instead of
quietly answering "no".

| Export                                    | Drawn from                                     |
| ----------------------------------------- | ---------------------------------------------- |
| `PERMISSION_ACTIONS` / `PermissionAction` | `actions:`, the root file's plus each module's |
| `PERMISSION_SUBJECTS`                     | the distinct `subject` of `rules:`             |
| `PERMISSION_RULE_IDS`                     | `<action>:<subject>` of every rule             |
| `PERMISSION_SET_NAMES`                    | `name` of every entry of `sets:`               |
| `AUTHORIZATION_SCOPES`                    | the keys of `scopes:`                          |
| `STEP_UP_TIERS`                           | the keys of `stepUp:`                          |
| `PERMISSION_PAIRS` / `ActionOn<S>`        | per subject, the actions a rule carries on it  |

The generator refuses a repeated entry, an empty list, and a rule that uses an undeclared action,
scope or step-up tier. `requirePermission`, `holds` and `callerForSubject` take
`<S extends PermissionSubject>(action: ActionOn<S>, subject: S)`. Role names and stored set names stay
`string`: they are data, and an unknown one answers "no" on purpose. Audiences stay in code
(`AUDIENCE_NAMES`), because `audienceOf` is logic; the roles schema is built from them and is strict.

## One list, generated twice

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 45, 'rankSpacing': 55}}}%%
flowchart LR
    ROOT["shared/contracts/<br/>authorization-keys.root.yaml<br/><i>the general verbs</i>"]
    FRAGMENT["src/modules/&lt;name&gt;/authorization.yaml<br/><i>its own verbs, rules and sets</i>"]
    BUNDLE["regenerate"]
    KEYS["shared/authorization-keys.generated.yaml"]
    GEN["gen:permission-vocabulary<br/>(also run by gen:api)"]
    BE["api.generated/permission-vocabulary.ts<br/><i>gitignored</i>"]
    SYNC["sync:frontend<br/><i>copies the yaml</i>"]
    FEGEN["frontend gen:permission-vocabulary<br/>same script"]
    FE["contracts/permission-vocabulary.generated.ts<br/><i>gitignored</i>"]

    ROOT --> BUNDLE --> KEYS --> GEN --> BE
    FRAGMENT --> BUNDLE
    KEYS --> SYNC --> FEGEN --> FE
```

| Side     | Reads                                                           | Writes                                                    | Committed?                 |
| -------- | --------------------------------------------------------------- | --------------------------------------------------------- | -------------------------- |
| Backend  | `shared/authorization-keys.generated.yaml`                      | `api.generated/permission-vocabulary.ts`                  | no, like `api.generated/`  |
| Frontend | `<frontend>/contracts/authorization-keys.generated.yaml` (copy) | `<frontend>/contracts/permission-vocabulary.generated.ts` | no, like `rest.generated/` |

`regenerate` runs `gen:permission-vocabulary` **before** `contracts:bundle`: the bundler loads the kernel,
and the kernel imports this generated file, so on a clean checkout it has to exist first. `gen:api`
runs the same script again because its `rm -rf ./api.generated` removes the file.

## What consumes it

- Backend: `kernel/permissions.ts` re-exports the types and hands the lists to the Zod schemas that
  validate every rule in the shared file. Import `PERMISSION_SUBJECTS` from `@api/permission-vocabulary`.
- Frontend: `PermissionAction` in `<frontend>/src/infrastructure/session.ts` is the generated type, so a screen
  can only ask `can()` for an action the backend declares.

## Adding an action

1. Add it to `actions:` at the top of the `authorization.yaml` of the module whose rules use it, with the
   reason CRUD cannot say it as a comment above the item. A verb no one module owns goes in `actions:` of
   `shared/contracts/authorization-keys.root.yaml` instead. Two modules declaring the same verb must say
   the same reason; different ones are refused, and the verb then belongs in the root file.
2. Declare a rule that carries it, in the module's `authorization.yaml`, and list it in a set.
3. `npm run regenerate`. Nothing else is typed by hand.

## Guards

- Backend: `tests/cross-cutting/permission-vocabulary.test.ts` (the generated array equals the yaml,
  and every declared rule's action is in it) and
  `tests/unit/scripts/contracts/permission-vocabulary-render.test.ts`.
- Frontend: `<frontend>/tests/unit/scripts/contracts/permission-vocabulary-render.spec.ts`; the file itself is gitignored and rebuilt by `npm run regenerate`.
- Pair: the spec-identity check fails when the yaml copy differs from the backend's.

The generator is a shared script, byte-identical in both repos, like `generate-error-codes.ts`.
