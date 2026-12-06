---
type: reference
audience: [anyone]
---

# Glossary

The terms each module uses, **defined as that module means them**.

This is deliberately not one flat list. The same word legitimately means different things in two
modules, and that divergence is the whole point of a bounded context — `Soft delete` is one
thing in a module that archives a row and another in a module that destroys it, and a single entry would
have to be wrong in one of those places.

::: tip Where the language actually lives
In the code. `softDelete`, `NoteStatus` — the identifiers **are** the
ubiquitous language, and they are what a change has to move. This page carries the part an
identifier cannot: what the term means, and the constraint behind it.
:::

See [Strategic DDD](../understand/strategic-ddd.md#_3-ubiquitous-language-—-per-context-not-per-app) for why the
language is kept per context rather than shared.

---

## Terms that cross modules

Words used by several modules that mean the same thing in each. One line here; the page that owns the
idea has the rest.

| Term                | What it means here                                                                                                            | Owner                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Tenant**          | Two senses: an organisation (`tenantId`, `tenant` columns), and the industry sense of a SaaS customer. Not the same as a shop | [Tenancy § 7](../understand/tenancy.md#_7-·-the-glossary-of-the-two-tenants) |
| **Outbox**          | Rows written in the same transaction as the change, drained after commit, so a crash never loses an event                     | [Transactional Outbox](../understand/outbox.md)                              |
| **Idempotency key** | The `Idempotency-Key` header: a retried write replays the stored answer instead of running twice                              | [Idempotency](../understand/idempotency.md)                                  |
| **Permission key**  | `<action>:<Subject>` (`read:Note`), the unit a rule or permission set grants                                                  | [Permission vocabulary](./permission-vocabulary.md)                          |
