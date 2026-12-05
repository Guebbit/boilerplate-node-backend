---
type: reference
audience: [developer, architect]
---

# Extension points

The places a module plugs something in that no core module uses today, on purpose. Each one is
read by the kernel or the runner, has a test or says why not, and is there so a fork's module
finds the door instead of copying logic around it.

| Point                               | Declared where                                   | What a module gives                                                 | Who reads it                                                               | Test                                                    |
| ----------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------- |
| `rawBodyPaths`                      | `AppModule` (`src/kernel/registry.ts`)           | The paths under its mount whose body arrives as raw bytes           | `src/app/security.ts`, which composes the raw-body allowlist               | `tests/cross-cutting/raw-body-paths.test.ts`            |
| `accountView`                       | `AppModule`                                      | Members added to `GET /account` and the sign-in answers             | `account`'s `accountViewOf`                                                | none yet                                                |
| `personalData.minimise`             | `AppModule.personalData` (`PersonalDataSection`) | What it strips from an inactive account instead of deleting         | `users` (`setPersonalDataMinimisers`), for the inactive-account reap       | `src/modules/users/tests/integration/minimise.test.ts`  |
| `PersonalDataSubject.emailVerified` | `PersonalDataSubject` (`src/kernel/registry.ts`) | A section that matches rows by address answers only when it is true | The section, before it answers an export                                   | `src/modules/account/tests/integration/export.test.ts`  |
| `settle`                            | `AppModule`                                      | A wait for work it started, run at shutdown                         | `src/app/process-boot.ts`                                                  | `tests/unit/app/process-boot.test.ts`                   |
| The fakes registry                  | `scenarios/support/doubles/<module>/register.ts` | `registerDouble`: the fake of an outside service                    | `scenarios/support/development-doubles.ts`, through `modules.generated.ts` | `tests/unit/scripts/scaffold/scenario-registry.test.ts` |
| `moduleFixture.after`               | `scenarios/<module>.ts`                          | The fixtures of another module it must be seeded after              | `scenarios/waves.ts`                                                       | `tests/unit/scenarios/waves.test.ts`                    |
| `scenarios/values/<module>.ts`      | `scenarios/collection-values.ts`                 | `collectionValues`: example values only it can know                 | `scripts/contracts/client-collections-bundle.ts`                           | none yet                                                |
| `staffPages`                        | `shared/rules/frontend-links.yaml`               | The screens a staff notice mail points at                           | The paired frontend, which opens the screen                                | none yet                                                |

No core module uses a row's point today, on purpose: the template stays small, and the point is
documented here instead of being exercised by a module that has no need of it.

## Read next

- [The template and the manifest](./modules-template.md): what a module declares.
- [Modules](./modules.md): the module registry and what removing one does.
