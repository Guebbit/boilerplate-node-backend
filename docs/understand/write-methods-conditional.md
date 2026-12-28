---
type: concept
audience: [developer, architect]
---

# Write Methods: conditional writes

ETag and If-Match: optimistic locking on versioned resources.

## Conditional writes: ETag and If-Match

Two admins open the same note. Both save. Without a check, the second save silently overwrites
the first — the _lost update_. A versioned resource lets the client say "only if it is still the
version I read" (RFC 9110 §13.1.1); the server refuses with **412** when it is not.

|                         | Standard                                                                          |
| ----------------------- | --------------------------------------------------------------------------------- |
| `ETag`, `If-Match`, 412 | [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) §8.8.3, §13.1.1, §15.5.13      |
| Same idea elsewhere     | Kubernetes `resourceVersion`, Google [AIP-154](https://google.aip.dev/154) `etag` |

**Optional.** No `If-Match`, no check: the write runs as it always did, last writer wins. Requiring
it (428, RFC 6585) can come later without changing anything below.

```mermaid
sequenceDiagram
    participant A as Editor A
    participant B as Editor B
    participant S as API
    A->>S: GET /notes/1
    S-->>A: 200 + ETag "4.k3f9…"
    B->>S: GET /notes/1
    S-->>B: 200 + ETag "4.k3f9…"
    A->>S: PATCH /notes/1<br/>If-Match: "4.k3f9…"
    S-->>A: 200 + ETag "5.q81x…"
    B->>S: PATCH /notes/1<br/>If-Match: "4.k3f9…"
    S-->>B: 412 PRECONDITION_FAILED — nothing written
    B->>S: GET /notes/1 (re-read, reapply, resend)
```

### Which resources are versioned

A resource is versioned when its item read hands out an `ETag` **and** its write honours `If-Match`.
A PUT answer never carries a validator: every PUT here transforms what it stores, and RFC 9110 §9.3.4
forbids a validator on the answer then. `dropUnownedValidators` (`http/preconditions.ts`) strips it
whatever the controller or Express set.
The contract says so with one marker on the path item — `x-versioned: [get, put, patch, delete]` —
and the bundler adds the header parameter, the 412 and the response header from it.

#### A create, a restore or an action answers the real tag

A write that answers a versioned resource hands back **that resource's tag**, plus
`Content-Location` naming it (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7: without `Content-Location` a
POST answer's body is "unidentified", and its tag ambiguous). The next edit then needs no read:

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: POST /notes/{id}/publish
    S-->>C: 200 + ETag "5.q81x…" + Content-Location /notes/{id}
    C->>S: PATCH /notes/{id} + If-Match "5.q81x…"
    S-->>C: 200 (not 412)
```

- **Who:** the creates and the actions of every module that versions its rows: `notes` (publish, archive, unarchive), and `users`, `account`, `locales` and `webhooks` where they write with `x-versioned`.
- **How:** the controller calls `answerAsResource(response, row, uri)`: `setEtag` plus
  `Content-Location`, in the path convention `Location` uses. The body must be what a `GET` on that
  URI returns right after (§8.7).
- **The hook marks, it does not guess.** `setEtag` marks the response; on any write that is not a
  PUT, `dropUnownedValidators` removes an `ETag` that nothing marked. That is Express's byte-hash,
  which no `If-Match` accepts. On a PUT it removes every validator, whoever set it.
- **Replays:** an idempotent retry replays `ETag` and `Content-Location` and keeps the tag.
- **Not tagged:** a search, a delete. A POST that answers a
  row nobody can edit later answers no tag.
- **Contract:** `x-versioned: [post]` on the create's or the action's own path item. The bundler adds
  `ETag` and `Content-Location` (both required) to its 2xx, and no `If-Match` or 412. The optional
  app-level `ETag` is left off every write answer.

| Resource                        | Read that sends `ETag`                                                                                                                          | Writes that take `If-Match`                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| user                            | `GET /users/{id}`                                                                                                                               | `PUT`, `PATCH`, `DELETE /users/{id}`, `DELETE /users/{id}/hard`                           |
| the caller's account            | `GET /account`                                                                                                                                  | `PUT`, `PATCH /account`                                                                   |
| notes                           | `GET /notes/{id}`                                                                                                                               | `PUT`, `PATCH`, `DELETE /notes/{id}`                                                      |
| webhook subscription            | `GET /webhooks/subscriptions/{id}`                                                                                                              | `PUT`, `PATCH`, `DELETE /webhooks/subscriptions/{id}`                                     |
| language                        | `GET /locales/{locale}`; `POST /locales` answers its tag                                                                                        | `PUT`, `PATCH /locales/{locale}` (not the `DELETE`: removing a language is unconditional) |
| a language's dictionary entries | `GET /locales/{locale}/entries`, `GET /locales/{locale}/apps/{app}/entries`                                                                     | the two imports, `PUT`, `PATCH /locales/{locale}/apps/{app}/entries`                      |
| one dictionary entry            | `GET /locales/{locale}/apps/{app}/entries/{entryId}`; `POST …/entries` answers its tag; every answer that carries an entry repeats it in `etag` | `PUT /locales/{locale}/apps/{app}/entries/{entryId}` (not the `DELETE`)                   |
| translations of an entity       | `GET /locales/translations/{entityType}/{id}`                                                                                                   | `PUT`, `PATCH /locales/translations/{entityType}/{id}`                                    |

On a versioned `DELETE`, `If-Match` is optional: without it the delete runs, with it a mismatch deletes
nothing and answers 412 (RFC 9110 §13.1.1). Our frontend sends none, so staff deleting from its screens
are never refused for a stale version.

Not versioned: a resource with one owner, no item read to take a tag from, or its own
concurrency rule. A `PUT` or
`DELETE` with `If-Match` on one of those is simply not declared; the reasons are in
[`unversioned-writes`](api-standards.md#where-we-differ-and-why).

A translation of a note is fenced on the OWNER's counter (the note's `editRevision`), not on one of
its own: a translation save already moves it, and a note read shows the translations. So a translation
save and a note edit refuse each other's stale tag, on purpose. The read answers 404 for an entity that
does not exist.

### The pattern: optimistic locking

The edit counter is a **version number**, the pattern called _optimistic locking_
([Fowler: Optimistic Offline Lock](https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html)).
Rails `lock_version`, JPA `@Version` and Kubernetes `resourceVersion` are the same idea.
`If-Match` is how HTTP carries it.

It is not a nonce, though both are "a value the server checks":

|         | Version counter (this)                                            | Nonce                                                                         |
| ------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Value   | an integer that goes up by one per edit                           | random                                                                        |
| Order   | yes: 5 is newer than 4                                            | none                                                                          |
| Shared? | everyone who reads the row gets the same one, until the next edit | each one is issued once                                                       |
| Answers | "has this changed since I read it?"                               | "have I seen this message before?"                                            |
| Here    | `editRevision`, the edit part of the `ETag`                       | the `Idempotency-Key` ledger, the OAuth `state`, the ALTCHA antibot challenge |

Three rules keep it honest. Break any one and a lost update gets through:

1. **Check and write in one atomic step.** "Update where the counter is 7, and make it 8"; nothing
   matched → 412. A check in one step and a write in the next lets a second editor in between.
   See [What the server does with `If-Match`](./write-methods.md#what-the-server-does-with-if-match).
2. **Every edit moves the counter in the same atomic step as the edit.** A row and its own counter:
   one update (`$inc`). Many rows under one counter: one transaction. A bump made afterwards leaves
   a window where the data has changed and the counter still says it has not.
3. **The tag describes exactly what the client read.** A read that covers a whole set of rows
   hands out the set's counter, so a write based on that read is checked against the set.

### What the tag is

- **`ETag: "<editRevision>.<digest>"`** — strong, quoted, opaque to the client: compare it, never
  parse it. Two parts, one for each job:
    - **The edit part** (`editRevision`): an integer stored on the row (not in the representation;
      a dictionary entry is the one exception, below) that every edit moves by one, in the same
      atomic update as the edit itself (`$inc`). A write's `If-Match` compares only this.
    - **The digest**: a short sha256 of the exact body sent, so the whole tag changes whenever the
      bytes do (price, language, the caller's `actions`, a translation save) and a read can safely
      answer `304` on a match. A write never compares it, so a non-edit write never refuses an
      editor's open form. This is the one
      registered difference from RFC 9110 §13.1.1, `if-match-edit-version`
      (`docs/understand/api-standards.md`); FHIR's version-only `If-Match` is the same kind of choice.
    - A Redis copy stores the tag and replays it, so a hit and a miss send the same one.
- **Why a counter, and not `updatedAt` or Mongoose's `__v`.** A strong validator must change
  whenever the representation does (RFC 9110 §8.8.1). Two edits in one millisecond share an
  `updatedAt` (and the PHP twin's timestamps have whole seconds); `__v` moves only when an _array_
  changes. A counter incremented by the database cannot repeat: two writers who both read 4 do not
  both write 5, even with no `If-Match` at all.
- **One rule says what moves it: the counter moves wherever `updatedAt` moves.** Mongoose's
  `timestamps` stamps `updatedAt` on every `save()` and query update that is an edit, and the
  plugin (`persistence/revision-plugin.ts`) adds the `$inc` beside that stamp — through `save()`,
  `updateOne`, `updateMany` and `findOneAndUpdate`, pipeline updates included. A write that is NOT
  an editor's edit passes `timestamps: false` and so never touches either: the image digest and any
  other bookkeeping write. A status move stays an edit.
- **Where the counter lives.** It is the schema's Mongoose version key (`editRevision`, replacing
  `__v` on every versioned schema). It is not called `revision`, a name a wire field may carry with another meaning. It is stripped from every response and carried beside
  the shaped object (`carryVersion`) so a presenter can reshape a row without losing its tag. A
  dictionary entry repeats its version in a body field, `etag` (`"<editRevision>."`, no digest),
  because it is edited from a list and its PUT answers no header.
- **One private Mongoose touch.** `save()` has no public door for "increment, but add no version
  filter" (`Document#increment()` does both, which would turn every unconditional save into a
  failure when the row moved), so the plugin sets Mongoose's own `VERSION_INC` bit. A Mongoose
  upgrade that moves it fails `tests/integration/persistence/revision.test.ts` loudly.

### What the server does with `If-Match`

| Header                                               | Result                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| absent                                               | the write runs unconditionally                                                      |
| `"<tag>"` whose edit part matches the stored version | the write runs; a PATCH's response carries the **new** `ETag`, a PUT's carries none |
| `"<tag>"` whose edit part is old, or the row is gone | **412** `PRECONDITION_FAILED`, nothing written                                      |
| several tags, `"a", "b"`                             | matches if any edit part does                                                       |
| `*`                                                  | matches any row that exists                                                         |
| weak (`W/"…"`), or anything that is not a quoted tag | never matches → 412 (`If-Match` compares strongly)                                  |

- **One old tag is not refused.** A dictionary entry's `PUT` with the text already stored answers
  200 whatever tag it carries, because the change is already made
  ([locales](../modules/locales.md#conditional-writes)).
- **The check and the write are one atomic step for `PUT`/`PATCH`/`DELETE`, hard or soft.** The version the
  service loaded is compared with the header, and the same version becomes part of the update's
  filter (Mongoose `$where`, on `editRevision`) — two editors holding the same tag cannot both win. A hard `DELETE`
  is fenced the same way: Mongoose 9 applies `$where` to a document delete, and a delete that
  removed nothing is a 412.
- **It lives in the repository, not in each module.** `createUpdateController` and
  `createDeleteController` open the precondition for the request; `repository.save` and
  `repository.deleteOne` meet it. A module's service never sees a header.
- **The body is validated first.** A 422 for a body the schema refuses wins over a 412.
- **The whole tag validates reads; the edit part validates writes.** A versioned item read
  (`notes`, `users`, and the other modules that version their rows) answers `If-None-Match` with `304` when the whole tag
  matches, on a Redis miss and a hit alike. The digest moves with price, language and the caller's `actions`, so a
  `304` is never stale; the edit part is the only thing a write checks.
- **The cached reads are a separate case.** Two families answer `If-None-Match` with `304` on no
  change, through Express's own ETag check: the `privateNoCache` reads (a private copy the browser revalidates; `notes` is one) and every
  `setCache` read (the shared copy, revalidated once
  `max-age` runs out or at once under `browserRevalidate`). Each such `GET` carries
  `x-cache` in its fragment, and the bundler declares the answer (the shared `NotModified`: no
  body, an `ETag` header) on every operation that does, so no fragment repeats it.
  `tests/cross-cutting/cache-policy-declared.test.ts` walks the mounted routers and holds them
  equal to the `x-cache` operations, both ways.
  The sitemap streams its XML and carries no `ETag`, so it is not one of them.
- **`no-store` reads get no declared `304`**: a compliant cache never revalidates them. A client that
  sends `If-None-Match` anyway is still answered per RFC 9110 §13.1.2, undeclared.
- **Browsers** may send `If-Match` and read `ETag` cross-origin: both are in the CORS allow and
  expose lists.

### For a client

1. Keep the `ETag` of the record the form loaded.
2. Send it back as `If-Match` on the save; take the new `ETag` from a PATCH's 200, or from a create's
   or an action's answer (its `Content-Location` says which resource it is for). After a PUT, re-read
   with GET: a PUT answer carries no `ETag` or `Last-Modified` (RFC 9110 §9.3.4). A dictionary
   entry needs no re-read: the answer's `etag` field is the next tag.
3. On 412 the record changed under you: re-read it, show the user what is different, resend.

## Read next

- [write-methods](./write-methods.md): the hub this page belongs to.
