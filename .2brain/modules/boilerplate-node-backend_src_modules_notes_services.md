---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/notes/services/
files: 7
updated: 2026-12-29T05:34:20.917692+00:00
---

# src/modules/notes/services/

## Purpose

The notes service layer holds the module's business operations. It applies domain rules, talks to the notes repository, and reports outcomes through audit, metrics, outbox and analytics. It also shapes stored notes into the contract's wire format. Controllers call it through a single `noteService` object and don't reach into the individual files.

## Key parts

- **Entry point**
  - `index.ts` gathers the operations from `crud.ts`, `cover.ts` and `transition.ts` into the `noteService` object. The module barrel publishes this object. The individual functions aren't exported by name.
- **Core operations**
  - `crud.ts` handles create, read, search, update and delete. It enforces the body-length ceiling and sets the initial status.
  - Row visibility and editability come from the caller's keys, which are compiled into the query. A row the caller may not touch is simply "not found".
  - `transition.ts` owns the lifecycle moves between `draft`, `published` and `archived`. Each move is checked against the domain and written with a conditional update, so only one of two racing requests wins. Audit, outbox and analytics side effects run only for the winner.
- **Optional capability**
  - `cover.ts` is the cover-image upload capability. It writes the image fields from the upload middleware onto a note and hands a still-pending image to the image digest pipeline. It also removes the cover it replaced. It can be deleted along with the controller, route, contract path and manifest entry if the module has no upload.
- **Presentation**
  - `present.ts` turns a stored note into the contract's `Note` shape. There is a signed-in presentation that includes what the caller may do, and a public one where no actions are allowed. It asks no other module anything.
  - `actions.ts` computes per-row permissions on the server so clients don't re-derive them. It asks the kernel which `authorization.yaml` keys (`update`, `delete`, own rows or all) the caller holds per row, then lets the domain add the lifecycle's moves. It can be deleted if no client must grey out actions per row.
- **Personal data**
  - `personal-data.ts` declares the export (collect) and erasure (erase) operations for the notes an account owns and their cover images. The module manifest exposes them as `personalData`.

## How it connects

- **`src/modules/notes/` (parent module):** the module barrel publishes `noteService`. The manifest exposes `personal-data.ts` as `personalData`, so `account` and `users` can call it without importing the notes module. The domain layer supplies the rules and lifecycle moves that `crud.ts`, `transition.ts` and `actions.ts` apply.
- **`src/modules/notes/controllers/`:** controllers call `noteService`. `cover.ts` also depends on the upload middleware, which produces the image fields it writes.
- **`src/kernel/`:** `actions.ts` asks the kernel which authorization keys the caller holds per row.
- **`src/infrastructure/persistence/`:** the notes repository that `crud.ts` and `transition.ts` use sits behind this layer.
- **`src/infrastructure/observability/`, `adapters/`, `http/`, `i18n/`, `runtime/`:** the dependency graph links these to the module. The audit, metric, outbox and analytics outputs described above are the likely use of observability and adapters. The evidence doesn't say which service files use `http`, `i18n` or `runtime`.
- **`src/types/`:** the dependency graph lists it as a shared dependency.

## Where to start

- `index.ts` shows the full set of operations the service exposes.
- `crud.ts` shows how domain rules, caller keys, the repository and side effects fit together. Then read `transition.ts` for the conditional-update pattern the lifecycle doors use.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_notes_services["src/modules/notes/services/"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_modules_notes_controllers["src/modules/notes/controllers/<br/>7 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_modules_notes_services --- m_src_infrastructure_adapters
    m_src_modules_notes_services --- m_src_infrastructure_http
    m_src_modules_notes_services --- m_src_infrastructure_i18n
    m_src_modules_notes_services --- m_src_infrastructure_observability
    m_src_modules_notes_services --- m_src_infrastructure_persistence
    m_src_modules_notes_services --- m_src_infrastructure_runtime
    m_src_modules_notes_services --- m_src_kernel
    m_src_modules_notes_services --- m_src_modules_notes
    m_src_modules_notes_services --- m_src_modules_notes_controllers
    m_src_modules_notes_services --- m_src_types
    style m_src_modules_notes_services stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_modules_notes_controllers|src/modules/notes/controllers/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/modules/notes/services/actions.ts` — Computes, on the server, what a caller may do to each note row, so clients don't re-derive it. It asks the kernel which of the keys stated in `authorization.yaml` (`update`, `delete`, own rows or all) the caller holds per row, then lets the domain layer add the lifecycle's moves. The module doc notes it can be deleted if the module has nothing a client must grey out per row.
- `src/modules/notes/services/cover.ts` — Implements the "note cover image" upload capability for the notes module. It writes the image fields produced by the upload middleware onto a note, hands a still-pending image to the image digest pipeline, and removes the cover it replaced. The file's header marks it as the module's upload capability, and it can be deleted along with the controller, route, contract path and manifest entry if the module has no upload.
- `src/modules/notes/services/crud.ts` — The notes service's create/read/search/update/delete door. It applies domain rules (body-length ceiling, initial status), talks to the notes repository, and announces outcomes via audit and a metric. Row visibility and editability come from the caller's keys, compiled into the query, so a row the caller may not touch is simply "not found". Status changes are not handled here (`./transition.ts` owns them).
- `src/modules/notes/services/index.ts` — The service-layer entry point for the notes module. It gathers the operations defined in the per-capability files (`crud.ts`, `cover.ts`, `transition.ts`) into one `noteService` object. Controllers call this object, and the module barrel publishes it. The individual functions aren't exported by name from here.
- `src/modules/notes/services/personal-data.ts` — Declares what the notes module holds about a person, for the account's two personal-data operations: export (collect) and erasure (erase). These are exposed on the module manifest as `personalData`, so `account` and `users` can call them without importing the notes module. Here the data is the notes an account owns and their cover images.
- `src/modules/notes/services/present.ts` — Turns a stored note document into the contract's `Note` wire shape. It offers two presentations: one for a signed-in caller, which includes what that caller may do to the note, and one for anyone (the public read), where no actions are allowed. It asks no other module anything.
- `src/modules/notes/services/transition.ts` — Implements the note lifecycle "doors": separate service functions that move a note between `draft`, `published` and `archived`. Each door checks the move against the domain, writes it with a conditional update so only one of two racing requests wins, and performs side effects (audit, outbox announcement, analytics) only for the winner.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
