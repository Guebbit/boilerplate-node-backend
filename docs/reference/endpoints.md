---
type: concept
audience: [developer]
---

# Endpoints

Why the application's HTTP surface is shaped the way it is, domain by domain — the reasoning that
does not fit in a table row.

```mermaid
flowchart LR
    Q["a question about a route"] --> L{"which one?"}
    L -->|"what does it accept and answer"| O["openapi.yaml"]
    L -->|"which middleware guards it"| R["src/modules/NAME/routes.ts"]
    L -->|"why is it shaped so"| P["this page, one section per domain"]
```

::: tip Looking for the exhaustive list?
The complete, authoritative list of routes is [`openapi.yaml`](../build/openapi-workflow.md) — every path,
its parameters, its bodies and its declared responses, and the document every client and every
generated type is built from. Open it in any viewer, or run `npm run contracts:bundle -- bruno`
for a collection you can send requests from.

What each route's middleware chain actually enforces is `src/modules/<name>/routes.ts`, one line
per endpoint. This page is the _why_ around both.
:::

## System (public)

A minimal root endpoint used to verify the process is alive, and `GET /config`: the one public answer a client boots from ([what it carries](./config.md)).

An unknown path answers 404. A path the contract knows, asked with a method it does not give it, answers 405 with an `Allow` header ([why and how](../understand/write-methods.md#a-known-path-with-the-wrong-method)).

## Notes

> The domain behind these routes: [`notes`](../modules/notes.md) · routes and middleware: `src/modules/notes/routes.ts`

A note's life is `draft`, `published`, `archived`: each step is its own route (`POST /notes/{id}/publish`, `/archive`, `/unarchive`), not a field a client sets, so the guard of a transition is the guard of one URL. `PUT` and `PATCH` change the content, never the status. Every write needs the sign-in the deployment has: whichever sign-in module the deployment ships (an admin key as a bearer token, a session, or an API key or a personal token holding the rule where the deployment ships them), and a request without it answers 401.

## Read next

- [API overview](../build/api-contracts.md#rest-patterns-used-here)
- [OpenAPI Workflow](../build/openapi-workflow.md)
