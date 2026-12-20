---
type: concept
audience: [developer]
---

# Contract Testing (Response Shape)

Does the serialized JSON response match `openapi.yaml` exactly, including the fields that must not be there?

The layer that answers: **does the wire response match `openapi.yaml`, exactly?** Not "does the business logic look right" (that's [Unit Testing](./unit-testing.md)) and not "is the right middleware mounted" (that's [Integration Testing](./integration-testing.md)) — specifically, does the _serialized JSON_ match the contract other services and the paired frontend are written against, including the fields that must **not** be there.

This is one half of "contract testing" in this codebase. The other half — does a _request_ the contract declares legal actually get accepted — is [Contract-Derived Request Data](./contract-request-data.md), a structurally different layer. This page is about responses.

## Tools

| Tool                                            | Role                                                                                                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [orval](https://orval.dev/)                     | Generates one strict, format-checking Zod schema per operation **and** documented status (`CreateNote201Response`, `CreateNote422Response`, …) from `openapi.yaml` |
| [supertest](https://github.com/ladjs/supertest) | Same HTTP harness as [Integration Testing](./integration-testing.md)                                                                                               |

## Why Zod works here

A plain `schema.parse(response.body)` would not be enough on its own: Zod's `zod.object` silently _strips_ unknown keys by default, so a leaked `password` would pass, evidence deleted. Two `orval.config.ts` settings make the generated schemas the actual judge instead:

- `strict.response` emits `zod.strictObject`, so an undeclared field fails instead of vanishing.
- `generateEachHttpStatus` emits one schema per DOCUMENTED STATUS, not just the success one, so a 401 or a 422 body is judged against its own declared shape too.

`tests/support/response-contract.ts` is the judge built on those schemas; the frontend judges its own responses the same way (`boilerplate-vue-frontend/src/infrastructure/http/validate.ts`).

## Architecture

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 50, 'rankSpacing': 65}}}%%
flowchart TB
    Spec[("openapi.yaml")] --> Orval["orval --config orval.config.ts\napi/schemas.zod.ts"]
    Real["Real HTTP response\nvia supertest(app)"] --> Patch["tests/support/contract.ts\npatches supertest.Test.prototype.then"]
    Patch --> Capture["every response captured\nper test"]
    Capture --> Judge["assertResponseMatchesContract()\ntests/support/response-contract.ts"]
    Orval --> Judge
    Judge --> Check{"status + body match\nthe operation's own schema?"}
    Check -->|no| Fail["afterEach throws — names exactly\nwhich field/status is wrong"]
    Check -->|yes| Pass["test passes"]

    classDef spec fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef test fill:#ddd6fe,stroke:#7c3aed,color:#111827;
    classDef check fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef fail fill:#fee2e2,stroke:#dc2626,color:#111827;
    class Spec spec;
    class Orval,Real,Patch,Capture,Judge test;
    class Check,Pass check;
    class Fail fail;
```

## Patterns

Every file starts the same way — one import for its side effect, `setupTestDb()` for a real in-memory Mongo (most contract tests create real records through repositories or factories, then assert on what the route returns). Nothing else is needed: EVERY response the test receives over `api()` is captured and judged automatically, in a shared `afterEach` — including a setup login or seed write nobody thought to assert on directly.

```ts
import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, authenticateAs } from '@tests/http';

setupTestDb();

it('matches the contract for an unrestricted caller', async () => {
    const { bearer } = await authenticateAs('admin');
    const response = await api().get('/users').set('Authorization', bearer);

    expect(response.status).toBe(200);
});
```

Who is refused is not a module file's job. `tests/cross-cutting/identity-guards-follow-the-spec.test.ts` holds that no route is missing the guard its `security` names, and no route locks what the spec calls open. The sweeps that send every route a request as each persona, and that aim one customer's ids at another's, run only in a build with a second kind of caller to send. The sweeps that need one caller (request-contract, write-methods, the fuzzers, malformed ids, wrong methods, bad bodies, idempotency, conditional writes) run in every build, signed in as the most-privileged caller.

Every file still drives the 404 and 422 branches through the real route: the automatic check judges those against their OWN documented schema (`GetNote404Response`, not the success one), so a `Problem` body that drifts from what's declared is exactly as much a contract break as a success response would be.

```mermaid
flowchart LR
    spec["openapi.yaml: security per operation"] --> guards["identity-guards-follow-the-spec: the route mounts what the spec names"]
    routes["route table: guards and permission keys"] --> sweep["authorization-contract: every guard answers right over HTTP, per role"]
    routes --> guards
    roles["authorization-roles.yaml"] --> sweep
    sweep --> module["module contract file: only what checks more than the status"]
```

## The Prism smoke test

`npm run test:prism` boots [Prism](https://docs.stoplight.io/docs/prism) against `openapi.yaml` and asks it for one
route (`/` by default, `PRISM_PROBE` overrides it). Prism serves the spec's own examples, so a 2xx proves the
document is complete enough to mock: it tests the contract, not the app. It binds a real port (`PRISM_PORT`,
default 4010), so it is outside the commit gate and in `complete:manual`. `scripts/testing/run-prism-smoke-test.ts`
owns the process it starts.

## File map

**A module's contract suite is co-located with the module**, one file per domain, so it is deleted
along with it. Only the specs that belong to no domain live centrally.

| Path                                                         | Contents                                                                                                                        |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `tests/support/contract.ts`                                  | Patches `supertest` to capture every response and judge it in one `afterEach`                                                   |
| `tests/support/response-contract.ts`                         | The judge itself: matches a response's method+path+status to its generated Zod schema and parses the body                       |
| `src/modules/<name>/tests/contract/api.contract.test.ts`     | One per routed module. Everything under that module's `basePath`                                                                |
| `src/modules/users/tests/contract/…`                         | `/users` — the credential-leak guard, `assertNoCredentials()`                                                                   |
| `tests/contract/system.test.ts`                              | `/` — the one route that belongs to no module                                                                                   |
| `tests/contract/ownership-*.test.ts`                         | Another customer's id, and another customer's rows in a list, answer as if they did not exist                                   |
| `tests/cross-cutting/personal-data-export-isolation.test.ts` | One account's export holds nothing of another's, for every module's section                                                     |
| `tests/contract/route-spec-parity.test.ts`                   | Every mounted route is in the spec, and every spec operation is mounted                                                         |
| `tests/contract/request-contract.test.ts`                    | The other half — see [Contract-Derived Request Data](./contract-request-data.md)                                                |
| `tests/contract/soft-delete-restore.test.ts`                 | Every `POST …/{id}/restore` in the spec: delete, hidden, repeat, restore, 409, hard delete, 404                                 |
| `tests/support/http.ts`                                      | `api()`, `authenticateAs()`, `loginBearer()`, `bearerForCookie()` — shared with [Integration Testing](./integration-testing.md) |

## Commands

| Command                        | Effect                                                                                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run test:contract`        | `tsx scripts/testing/run-suite.ts contract` — jest over `tests/contract` and every `src/modules/*/tests/contract`                                                              |
| `npm run test:contract:cookie` | the same suite with `NODE_SESSION_MODE=cookie`: every operation answers the spec when a session id in a cookie, not an access token, is what signs the caller in. CI runs both |

## Read next

- [Testing](./testing-and-docs.md) — suite overview
- [Contract-Derived Request Data](./contract-request-data.md) — the request-shape mirror of this page
- [Integration Testing](./integration-testing.md) — same HTTP harness, asserts wiring instead of shape
- [OpenAPI Workflow](openapi-workflow.md)
