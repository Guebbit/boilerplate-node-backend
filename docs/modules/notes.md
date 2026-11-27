---
type: concept
audience: [developer]
---

# notes

A signed-in user's own notes, each with a draft, published, archived life.

::: tip At a glance
**Owns** — the notes, their status, an optional cover image, and the `note.published` event.
**Depends on** — `users`, for the owner's name and the address a publish mail goes to. Nothing depends on it.
**Breaks if you change** — the `note.published` channel in `asyncapi.domain-events.yaml`: `webhooks` projects it as a public event.
:::

## What it does

A note is a title (translatable), a body and a status. The owner writes it, publishes it, archives it,
and can take an archived one back to draft. A published note is readable by anyone; a draft only by its
owner, or by staff who hold the display rule.

| Status      | Reached by                                 | Who can read it      |
| ----------- | ------------------------------------------ | -------------------- |
| `draft`     | creating a note, or `unarchive`            | its owner, and staff |
| `published` | `publish`, from a draft                    | anyone               |
| `archived`  | `archive`, from a draft or a published one | its owner, and staff |

## Its neighbourhood

<!-- module-graph:notes:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    notes["notes<br/><i>this module</i>"]
    users["users"]

    notes --> users

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class users generic;
    class notes centre;
```

<!-- module-graph:notes:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule           | Set                             | `guest` | `unverified` | `customer` | `manager` | `warehouse` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                              |
| -------------- | ------------------------------- | ------- | ------------ | ---------- | --------- | ----------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | --------------------------------------------------------------------------------- |
| `read:Note`    | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own      | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | —          | Read the caller's own notes, drafts included.                                     |
| `create:Note`  | `NoteAuthoring`                 | —       | —            | —          | ✅        | ✅          | ✅        | ✅       | ✅          | ✅      | —          | —          | Write a new note of one's own.                                                    |
| `update:Note`  | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own      | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | —          | Edit the caller's own notes, and move them through draft, published and archived. |
| `delete:Note`  | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own      | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | —          | Remove the caller's own notes.                                                    |
| `display:Note` | `NoteDisplay`, `NoteManagement` | —       | —            | —          | —         | —           | —         | —        | ✅          | ✅      | —          | —          | Read every note, whoever owns it.                                                 |
| `admin:Note`   | `NoteManagement`                | —       | —            | —          | —         | —           | —         | —        | —           | ✅      | —          | —          | Edit or remove any note, whoever owns it.                                         |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key can be minted with the rule. Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## Routes

| Route                                          | What it does                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `GET /notes/{id}`                              | Read one note. Open: a published note is anyone's.               |
| `GET /notes`, `POST /notes/search`             | The caller's notes, filtered. Staff with `display` see them all. |
| `POST /notes`                                  | Create a note. Rate-limited, and takes an `Idempotency-Key`.     |
| `PUT /notes/{id}`, `PATCH /notes/{id}`         | Replace a note, or change the fields sent.                       |
| `POST /notes/{id}/publish\|archive\|unarchive` | One door per lifecycle event.                                    |
| `PUT /notes/{id}/cover`                        | Set the cover image.                                             |
| `DELETE /notes/{id}`                           | Remove a note.                                                   |

The contract is `src/modules/notes/openapi.yaml`; the response carries an `actions` object saying
which of the three lifecycle doors the caller may use on that note right now.

## The `note.published` event

Publishing a note emits `note.published`. Two things listen, and neither is known to the service that
emits it:

- `services/notify.ts` mails the owner (see [Mails](#mails)).
- `webhooks` forwards it to subscribers as a public event, through the module's `publicEvents` entry.
  The payload there is `{ noteId, title }`.

The event rides the outbox, and a retry re-runs every handler, so the mail can repeat.

## Mails {#mails}

| Mail             | Sent when                  | To               | Template                       |
| ---------------- | -------------------------- | ---------------- | ------------------------------ |
| `note.published` | the owner publishes a note | the note's owner | `templates/note.published.ejs` |

A locked account (banned, or in the grace of its own deletion) and a vanished owner get nothing.
The wider list is [Mails we send](../understand/email-and-rendering.md#mails-we-send).

## The module template {#the-module-template}

`notes` is a real core module, and also the module to copy when you start a new domain: it shows each
optional capability once (an event with a mail, a rate limit, a webhook, translations, a cover image,
a typed setting, a demo seed, an action endpoint, an idempotent create). The table at the top of
`src/modules/notes/module.ts` maps each one to its files.
[How to copy it](../understand/modules.md#the-module-template).

## Read next

- [Modules](../understand/modules.md) — what a module is, and how to copy this one.
- [webhooks](./webhooks.md) — where `note.published` goes outside the app.
- [Authorization](../understand/authorization.md) — what the rules in the table above are.
