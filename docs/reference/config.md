---
type: reference
audience: [anyone]
---

# `GET /config` — the boot answer

One public call carries what a client needs before anyone has signed in: the session settings, the
sign-in providers, the antibot parameters, who runs the site, how to reach its support and which Terms are in force.

| Member         | Owner | What it tells the client                                       |
| -------------- | ----- | -------------------------------------------------------------- |
| `supportEmail` | (app) | the one customer-facing support address (`NODE_SUPPORT_EMAIL`) |

Each module keeps its piece and declares it as `publicConfig` on its manifest (the human-challenge settings, for one). The route lives in
`src/app/config-routes.ts` because the answer belongs to neither owner: `app` merges what the enabled
modules declare with `supportEmail`, and names none of them. A build with no module answers
`{ supportEmail }` alone. The contract follows the same split: the root's `Config` holds
`supportEmail`, and each module adds its members from its own `openapi.root.yaml`
([`x-properties-from`](../build/contract-fragmentation-other-bundles.md#extending-another-modules-contract)).

None of it changes while the process runs, so a success answers `Cache-Control: public, max-age=60`.
A refusal (an unknown `NODE_ANTIBOT_PROVIDER`, say, answers 500) keeps the app-wide `no-store`.

A route read from the environment is kept for the same minute through `environmentCache`. See
[language-neutral routes](../understand/redis-cache-keys.md#language-neutral-routes).

A module a project can remove has its own routes, and a core answer may not reach them, so the
client asks for each in parallel. That is why the operator's legal identity is here: a project with
only the core modules still prints it.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    Note over C,A: start of the app, no session yet
    par in parallel
        C->>A: GET /config
    end
    A-->>C: supportEmail, antibot
```

See [Regenerating](../build/regenerating.md) for how a contract change reaches the frontend.
