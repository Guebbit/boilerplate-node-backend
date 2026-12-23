---
type: concept
audience: [developer, architect]
---

# Authorization: the model

The permission model in full.

## The model

**RBAC scoped by tenant, with conditions on the resource.** The role decides whether you may act,
the conditions its rules carry decide which rows, and those conditions compile into the query so the
rule above survives. One boolean cannot do that job: two callers can be administrators of
_different_ things, and `admin: true` cannot say which.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 50}}}%%
flowchart TD
    accTitle: How a caller becomes an authorization decision
    accDescr: A member holds a role in one tenant, or a platform operator holds a role whose rules are about platform data. Either way the request resolves to a single caller, which resolves to one ability, which is used in three places - the route guard, the database query, and the rule set sent to the client.

    subgraph TENANT["tenant scope"]
        M["<b>Member</b>"] -->|has| RT["<b>Role</b>"]
        RT -->|lists| ST["permission sets<br/><i>NoteDisplay</i>"]
        ST -->|bundle| KT["rules<br/><i>readAll:Note</i>"]
    end
    subgraph PLATFORM["platform scope"]
        PO["<b>PlatformOperator</b>"] -->|has| RP["<b>Role</b>"]
        RP -->|lists| SP["permission sets<br/><i>sets of platform rules</i>"]
        SP -->|bundle| KP["platform rules<br/><i>a rule with scope: platform</i>"]
    end

    KT --> C["<b>one Caller</b><br/>id · tenantId · scope · permissions"]
    KP --> C
    C --> A["<b>Ability</b><br/><i>role rules + resource conditions,<br/>resolved per request</i>"]

    A --> G["<b>route guard</b><br/><i>may I act?</i>"]
    A --> Q["<b>compiled into the query</b><br/><i>which rows?</i>"]
    A --> W["<b>packed and sent to the client</b><br/><i>what to grey out</i>"]

    classDef actor fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef key fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef core fill:#ddd6fe,stroke:#7c3aed,color:#111827;
    classDef use fill:#dcfce7,stroke:#16a34a,color:#111827;
    class M,PO,RT,RP actor;
    class ST,SP,KT,KP key;
    class C,A core;
    class G,Q,W use;
```

Read it as one sentence: **a role is a list of permission sets, a caller is one scope's worth of rules, and
the ability those rules produce is used in three places that can never disagree — because there is
only one of it.**

The third arrow is the one people miss. The frontend gets the _same_ rules the server enforces, so
"what to grey out" stops being a hand-maintained duplicate that drifts. It still has no authority:
it decides what to render, never what is allowed, and every request is re-evaluated server-side.

### Rule, permission set, role

This is the CanCan model as [Solidus](https://github.com/solidusio/solidus) uses it, three layers
and no more:

| Layer              | What it is                                                         | Example                            | Declared in                                                                              |
| ------------------ | ------------------------------------------------------------------ | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| **Rule**           | one `action` on one `subject`, optionally narrowed by conditions   | `readAll:Note`, `create:ApiKey`    | the owning module's `authorization.yaml`                                                 |
| **Permission set** | a named bundle of rules, per module                                | `OrderDisplay`, `PaymentRefunding` | the same file, beside its rules                                                          |
| **Role**           | a list of sets, nothing else: no level, no rank, no inherited bits | `support`, `moderator`             | `shared/rules/authorization-roles.root.yaml` and the modules' `authorization-roles.yaml` |

A rule's id is `<action>:<subject>` and no two rules share one. A guard asks for an action on a
subject, `requirePermission('readAll', 'Note')`; it never names a set or a role, and a route
never names a rule by a string made up for it.

**`All` marks the staff door.** "My own rows" is a **condition** on a rule
(`userId: $caller.id`), and the plain verb carries it. A staff rule that reaches every row of a
subject on which customers or guests also hold a rule takes the same verb with `All` added. Acts
(`create` on someone's behalf, `assign`, `ban`) and subjects only staff touch stay plain. That is why
the vocabulary has three staff actions:

| Plain action (the caller's own rows, or the public ones) | Staff action (every row) | Implies  |
| -------------------------------------------------------- | ------------------------ | -------- |
| `read:Locale`, `read:Note`                               | `readAll`                | `read`   |
| `update:Note`                                            | `updateAll`              | `update` |
| `delete:Note`                                            | `deleteAll`              | `delete` |

Edit and remove stay two verbs, so a role may edit every row without being able to remove one.

**Customers `write`, staff `updateAll` and `deleteAll`.** A customer's own rows have one verb, `write`: add,
change and remove one's own things, and it includes `read` with the same conditions (`write: [read]` in
`implies:`). Staff do not get the same shortcut, for three reasons:

- Staff edit and remove stay apart: a moderator may edit orders and never remove them.
- A customer-side `update` would need an own `create` and `delete` beside it, and could be held without `read`.
- The permission check ignores conditions, so one staff check left on a plain `update` would let every
  customer act as an operator. `write` is declared only on subjects whose plain `read` is an own-rows rule
  (never `Return`, `TaxRule`, `Translation` or `InvoicingSetting`), and a `write:X` is marked off for every
  kind of credential `read:X` is. `tests/cross-cutting/authorization-keys.test.ts` checks all of it.

`write` never answers `update` or `delete`.

A role that holds `read:Note` (its own notes) would be let in by a guard that accepted it for the staff list.
The staff door asks `readAll:Note`, which only the staff roles that read everyone's notes hold. A holder of
`readAll:Note` also passes a plain `read` check, because the ability emits the implied rule beside
it (`implies:` in `shared/authorization-keys.generated.yaml`): one query serves a customer's own rows and a
staff member's every row. A subject with no own-rows rule keeps plain `read` as its staff door.

**There is no wildcard of any kind.** No `manage`, no `all`. `admin` lists every declared tenant
set **by name**, spelled out in `shared/rules/authorization-roles.generated.yaml` like
every other role, so a set a new module needs is one line in the module's own `authorization-roles.yaml`. The conformance suite
refuses a declared rule the list omits. See the file's own header note for why.

**A subject needs a concrete rule for every action a route asks about.** Every action a route can
gate on is its own declared rule, so a read-only role can never satisfy a guard meant for a minter.
`holds` (`kernel/ability.ts`) asks for the literal rule, or an action that implies it.
`heldRules` enumerates what a caller holds.

**A rule is tenant or platform, by its declared `scope`.** That is the whole safety property:

> A tenant rule can never be satisfied by a platform-scope caller, and a platform rule can never be
> satisfied by a tenant-scope caller.

A platform operator administers shared reference data and is **not** a super-member — they cannot
read one tenant's content. Mapping that person onto a single `admin` flag is one line to write, passes
every test that exists today, and is a total confidentiality failure. The `scope` field makes it
unrepresentable rather than discouraged.

Three supporting rules: ids are stored in credentials, so an action and a subject are **stable**
(renaming one is a migration); a **module declares its own rules and sets**, so deleting a module
deletes them; and **roles are data, permissions are code** — a role's sets live in
`shared/rules/authorization-roles.generated.yaml` alone (assembled from the root file and each module's own, see [below](#a-module-adds-to-the-roles)), the one definition every deployment and the PHP twin share,
and a deployment may never invent a rule, because a rule nothing checks grants nothing while looking
like it grants something. A role's ASSIGNMENT — who holds it, where — is the one thing the database
stores; see [Where it lives](./authorization.md#where-it-lives).

### Which credentials may hold a rule

A rule says which kinds of credential may hold it, with `credential:` beside its other fields:

| Mark                    | Meaning                                                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| absent                  | an `sk_` integration key and a `pat_` personal token may both hold it                                                       |
| `false`                 | no credential at all: no route a credential reaches asks for it                                                             |
| `{ notFor: [api_key] }` | every kind but the listed ones (`api_key`, `personal_token`; a session is never listed): a token may hold it, a key may not |

A platform rule, and a rule with a `stepUp` tier, are held by no credential whatever its mark.
`mayHoldOnCredential(ruleId, kind, caller)` in `kernel/ability.ts` is the one question a credential module
asks at creation: declared, tenant scope, no `stepUp`, not marked off for the kind, and held by the person
making it. A personal token also never holds more than its owner holds at the moment of each call:
`callerInScope` applies the cap (the owner's rules now, intersected with the token's, plus the guest
rules), so a guard and a read agree.

### A module adds to the roles

The roles file is generated. `shared/rules/authorization-roles.root.yaml` holds the roles that every
installation has and the sets no module owns; a module's own `authorization-roles.yaml` adds to it,
and `npm run regenerate` writes the result to `shared/rules/authorization-roles.generated.yaml`: flat lists,
no inheritance, the same bytes in the PHP twin. A module's file may hold:

| Key         | What it says                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| `roles:`    | A role the module introduces (`after:` names the role it follows in the picker; it is not written out) |
| `grants:`   | Sets it adds to an existing role or audience. Only sets the module's own `authorization.yaml` declares |
| `describe:` | A title and a description for a role or an audience; words only, never a set                           |

A grant to `admin` reaches `system`, which holds the same list. The build refuses a grant to a role
nobody declares, a role declared twice, a set granted to one role twice, and a grant to `system`. A
module that is deleted takes its own grants and its own roles with it. One thing can outlive it: a
role a module declares may list a set of another module (a fork's `warehouse` role could hold
`NoteAuthoring`, which `notes` declares). Deleting `notes` by hand leaves that line behind and the
boot stops on the unknown set.

## Read next

- [authorization](./authorization.md): the hub this page belongs to.
