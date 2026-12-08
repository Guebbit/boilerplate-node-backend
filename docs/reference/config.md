---
type: reference
audience: [anyone]
---

# `GET /config` — the boot answer

One public call carries what a client needs before anyone has signed in: how to reach its support and, once it is set, who runs the site. Every module that has something a client needs before it has a
session adds its own member.

| Member           | Owner     | What it tells the client                                                                                       |
| ---------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| `session`        | `account` | `jwt` or `cookie`, and how long a session lasts per "remember me" tier                                         |
| `oauthProviders` | `account` | which "Continue with..." buttons to render; empty when no credentials are set                                  |
| `supportEmail`   | (app)     | the one customer-facing support address (`NODE_SUPPORT_EMAIL`)                                                 |
| `operator`       | `site`    | who runs the site: legal name, postal address, email, phone, VAT, register; absent until `NODE_LEGAL_*` is set |
| `termsVersion`   | `account` | which text of the Terms is in force                                                                            |
| `antibot`        | `antibot` | the active human challenge, its public parameters, and every rung's status                                     |

Each module keeps its piece and declares it as `publicConfig` on its manifest (a module's human-challenge settings, for one). The route lives in
`src/app/config-routes.ts` because the answer belongs to neither owner: `app` merges what the enabled
modules declare with `supportEmail`, and names none of them. A build with no module, or a `site` with no operator set, answers
`{ supportEmail }` alone. The contract follows the same split: the root's `Config` holds
`supportEmail`, and each module adds its members from its own `openapi.root.yaml`
([`x-properties-from`](../build/contract-fragmentation-other-bundles.md#extending-another-modules-contract)).

None of it changes while the process runs, so a success answers `Cache-Control: public, max-age=60`.
A refusal (a module's settings that do not parse, say, answers 500) keeps the app-wide `no-store`.

A route read from the environment is kept for the same minute through `environmentCache`. See
[language-neutral routes](../understand/redis-cache-keys.md#language-neutral-routes).

A module a project can remove has its own routes, and the kernel's answer may not reach them, so a
client with several such modules asks for each in parallel.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    Note over C,A: start of the app, no session yet
    par in parallel
        C->>A: GET /config
        C->>A: GET /locales
    end
    A-->>C: session, oauthProviders, antibot, supportEmail, operator, termsVersion
    Note over C,A: signing in
    C->>A: POST /account/login
    A-->>C: token and account (record, abilities, idle clock)
```

See [Regenerating](../build/regenerating.md) for how a contract change reaches the frontend.
