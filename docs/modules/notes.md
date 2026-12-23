---
type: concept
audience: [developer]
---

# notes

A signed-in user's own notes, each with a draft, published, archived life. An API key holding the rule acts as itself, with its own notes. A personal token acts as its owner, on the owner's notes, within the rules it holds.

::: tip At a glance
**Owns** — the notes, their status, an optional cover image, and the `note.published` event.
**Depends on** — nothing, and nothing depends on it: it stays standalone on purpose (see [the module template](#the-module-template)).
**Breaks if you change** — the `note.published` channel in `asyncapi.domain-events.yaml`, which a webhooks module, if a fork adds one, would project as a public event.
:::

## What it does

A note is a title (translatable), a body and a status. The owner writes it, publishes it, archives it,
and can take an archived one back to draft. A published note is readable by anyone; a draft only by its
owner, or by staff who hold the `readAll` rule.

| Status      | Reached by                                 | Who can read it      |
| ----------- | ------------------------------------------ | -------------------- |
| `draft`     | creating a note, or `unarchive`            | its owner, and staff |
| `published` | `publish`, from a draft                    | anyone               |
| `archived`  | `archive`, from a draft or a published one | its owner, and staff |

## Its neighbourhood

<!-- module-graph:notes:start -->

_Nothing reaches `notes` and it reaches nothing — no imports either way, no events either way. Deleting it takes one folder and this page, and no other page changes._

<!-- module-graph:notes:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule                 | Set                             | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                                                                                                                           |
| -------------------- | ------------------------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `read:Translation`   | `TranslationDisplay`            | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Read an entity's translated fields, in the admin shape (every locale at once).                                                                                                                                                 |
| `update:Translation` | `TranslationManagement`         | —       | —            | —          | ✅        | —         | ✅       | —           | ✅      | —          | ✅         | Write an entity's translated fields. Never grants a write on the entity itself — that is `update:Product`, and the two are stacked on the product write route precisely so one alone cannot turn a rewording into a repricing. |
| `read:Note`          | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | ✅         | Read the caller's own notes, drafts included.                                                                                                                                                                                  |
| `create:Note`        | `NoteAuthoring`                 | —       | —            | —          | ✅        | ✅        | ✅       | ✅          | ✅      | —          | ✅         | Write a new note of one's own.                                                                                                                                                                                                 |
| `update:Note`        | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | ✅         | Edit the caller's own notes, and move them through draft, published and archived.                                                                                                                                              |
| `delete:Note`        | `NoteAuthoring`                 | —       | —            | —          | ✅ own    | ✅ own    | ✅ own   | ✅ own      | ✅ own  | —          | ✅         | Remove the caller's own notes.                                                                                                                                                                                                 |
| `readAll:Note`       | `NoteDisplay`, `NoteManagement` | —       | —            | —          | —         | —         | —        | ✅          | ✅      | —          | ✅         | Read every note, whoever owns it.                                                                                                                                                                                              |
| `updateAll:Note`     | `NoteManagement`                | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | ✅         | Edit any note, whoever owns it, and move it through draft, published and archived.                                                                                                                                             |
| `deleteAll:Note`     | `NoteManagement`                | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | ✅         | Remove any note, whoever owns it.                                                                                                                                                                                              |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## Routes

| Route                                          | What it does                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `GET /notes/{id}`                              | Read one note. Open: a published note is anyone's.                                                                     |
| `GET /notes`, `POST /notes/search`             | The caller's notes, filtered; `text` also finds the title in the caller's language. Staff with `readAll` see them all. |
| `POST /notes`                                  | Create a note. Rate-limited, and takes an `Idempotency-Key`.                                                           |
| `PUT /notes/{id}`, `PATCH /notes/{id}`         | Replace a note, or change the fields sent.                                                                             |
| `POST /notes/{id}/publish\|archive\|unarchive` | One door per lifecycle event.                                                                                          |
| `PUT /notes/{id}/cover`                        | Set the cover image.                                                                                                   |
| `DELETE /notes/{id}`                           | Remove a note.                                                                                                         |

The contract is `src/modules/notes/openapi.yaml`; the response carries an `actions` object saying
which of the three lifecycle doors the caller may use on that note right now.

## The `note.published` event

Publishing a note emits `note.published`. The module's `publicEvents` entry offers it as a public event, with the payload `{ noteId, title }`; the empty tier has no webhooks module, and nothing else in
the app listens.

## The sitemap {#the-sitemap}

`notes` registers a `sitemapSources` entry, `notes` (`src/modules/notes/sitemap.ts`), so a search
engine finds every **published** note at `notes/published/{id}`, the `notePublished` row of its
`frontend-links.yaml`. A draft or an archived note has no public page and is not listed. `lastmod`
is the note's `updatedAt`. The `sitemap` module, on a tier that has it, reads the source through the kernel registry and imports
nothing from here; on a tier without it the source waits unused.

## Personal data

- **An export** (called by a fork's account module; the empty tier has none) lists the person's own notes, drafts and archived included. As a courtesy, each note also carries its title in the other languages the site is served in; a language switched off is not in it, nor is who translated.
- **A delete** (`DELETE /notes/{id}`) takes the note and its translated titles in one transaction: both go or neither does. The
  cover image is a file, so it goes after the commit, then the audit log line.
- **An erasure** is not offered on the empty tier: it has no account to erase. A fork with accounts takes every note of the person and their translated titles in the erasure's transaction,
  through `@kernel/translation`, and the covers go after the commit, only for the notes that had one.
- Without a translation module there are no translated titles: the note is exported, deleted and erased the same.

## Mails {#mails}

This module sends none. For how a module sends one, see
[Mails we send](../understand/email-and-rendering.md#mails-we-send).

## The module template {#the-module-template}

`notes` is a real core module, and also the module to copy when you start a new domain: it shows each
optional capability once (an event, a rate limit, a webhook, translations, a cover image, a typed
setting, a demo seed, an action endpoint, an idempotent create). The table at the top of
`src/modules/notes/module.ts` maps each one to its files.
[How to copy it](../understand/modules.md#the-module-template).

It is also the anchor of the core tests, so it SHOULD stay standalone: it depends on no module, and no
module depends on it. Its shape SHOULD NOT change lightly. Nothing enforces this; the comment at the top
of `module.ts` is the alert.

## Read next

- [Modules](../understand/modules.md) — what a module is, and how to copy this one.
- [Authorization](../understand/authorization.md) — what the rules in the table above are.
