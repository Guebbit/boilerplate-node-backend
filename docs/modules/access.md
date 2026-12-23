---
type: concept
audience: [developer]
---

# access

Headless. The tenant and membership model every role check reads, owned apart from account and users so neither has to.

::: tip At a glance
**Owns** — the tenant and membership collections: who the tenants are, and who holds which role,
where.
**Depends on** — nothing. It sits low enough in the graph that [`account`](./account.md),
[`api-keys`](./api-keys.md) and [`users`](./users.md) all import it, never the reverse.
**Breaks if you change** — the role-management refusal in `assignRole`, and `canChangeAccount`: the two things
standing between any grant form, or any writer, and a privilege-escalation endpoint.
:::

## Its neighbourhood

<!-- module-graph:access:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    access["access<br/><i>this module</i>"]
    account["account"]
    api_keys["api-keys"]
    users["users"]

    account --> access
    api_keys --> access
    users --> access

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class account,api_keys,users generic;
    class access centre;
```

<!-- module-graph:access:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule          | Set              | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                              |
| ------------- | ---------------- | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `assign:Role` | `RoleManagement` | —       | —            | —          | —         | —         | —        | —           | ✅ ⚡c  | —          | —          | Hand a staff role to an account or take it away, and change an account that holds one — edit, ban, erase. Held by administrators. |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key or a personal token can hold the rule, ✅ not `kind` when that kind cannot, — when none can (a tier without a credential module makes none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

**Routeless on purpose.** Nothing in the boilerplate creates a tenant or grants a role over the
wire — a deployment ships with one tenant, fixed at build time (`DEPLOYMENT_TENANT_ID`, which
stays in `kernel/access/tenant.ts`, imported directly rather than looked up), and every role a
person can hold comes from `shared/rules/authorization-roles.generated.yaml`, never from a request. So there is no
URL for this module to answer, and none of the route-guarding code — `kernel/permissions.ts`,
`kernel/ability.ts`, `kernel/access/query.ts` — moved here with the data; those stay in the kernel
because the guard itself is kernel code, and this module is the domain they ask about, not the
asking.

What makes it a module rather than kernel code anyway: it is an identity-and-access domain with
real collections and real write invariants, consumed by several sibling modules — several unrelated
modules sharing one domain is reason enough for its own module, the same reasoning
`addresses` is split out of `account` for. A routeless module is not a special
case here: `mounts` is optional on the manifest (see
[Module lifecycle](../build/module-lifecycle.md)), and `access` is this repo's one module that
omits both.

::: tip Roles are data, permissions are code
A role's PERMISSIONS live in `shared/rules/authorization-roles.generated.yaml` — assembled from the root file and each
module's own `authorization-roles.yaml`, the same result the PHP twin reads byte-for-byte — never in this module's own collection. What this module stores is the other
half: WHO holds a role, in which tenant, at which scope. `assignRole` validates a name against the
presets before writing a membership, so a role that exists nowhere can never be silently assigned;
`isUnrestrictedRole` (`@kernel/permissions`) asks those same presets whether a held name counts as
an administrator, rather than matching against a hardcoded list here. One fact, one home, on each
side of that line.
:::

`assignRole` and `revokeRole` take an optional `session`, so an account write and its
membership can share one transaction (see [`users`](./users.md#creating-with-a-role)).
Given a session, `assignRole` and `revokeRole` audit only their failures; the success is recorded
with `auditRoleAssigned` / `auditRoleRevoked` once the caller has committed, and a grant refused before the account even
exists is audited by `grantRefusalAudited`, which answers the HTTP path with the rule that failed: a granter without `assign:Role` gets `403 ROLE_MANAGEMENT_REQUIRED` (judged first, so it learns nothing about role names), an unknown or never-granted name a translated `422` on `role`.

Both writers ask who is acting, and neither has a "skip the check" value: `assignRole` takes the
granter's keys as a required argument, and `revokeRole` takes the caller and refuses unless it is the
system actor or holds `assign:Role` (audited as a failed revoke). A seeder or a test fixture, which
has nobody to escalate from, writes its membership through `tests/factories.ts`'s `seedMembership`
instead, so an omitted argument can never mean "no check".

Every invariant here is a refusal, not a comment: a granter cannot hand over a role they do not
themselves hold, and `customer`, `unverified` and `guest` are not roles at all — an audience is
computed from the session and `verifiedAt` (see
[the audience roles](access.md#everyone-is-a-customer-first)), so there is nothing
to grant and a signup has no role to assign.

::: info The last administrator CAN be removed
Revoking, demoting or deleting a tenant's last administrator is allowed, and leaves the tenant with
none. A refusal would only guard against an operator who knows what they are doing, and the repair
is one database write: give somebody an administrator membership again, with the command under
[The first administrator](#the-first-administrator).
:::

## Everyone is a customer first

**Every signed-in account is a customer, staff included.** A request's _audience_ is computed, never
stored or granted, and unioned with the one staff role the account may hold:

| Audience     | When                                       | Holds                                                                                |
| ------------ | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `guest`      | no session                                 | what the public pages need to render (`LocaleStorefront`)                            |
| `unverified` | a session, the account has no `verifiedAt` | the same: what an unproven address withholds is declared by the module that needs it |
| `customer`   | a session, the account has `verifiedAt`    | the same, plus whatever a module grants to every proven address                      |

```mermaid
flowchart LR
    accTitle: Effective rules are the audience's plus the staff role's
    accDescr: The session and the account's verifiedAt pick one audience, a membership may add one staff role, and the caller holds the union. An API key gets only the guest rules and what it was minted with; a personal token gets what it was made with, cut down to what its owner holds now, plus the guest rules.
    S["session + verifiedAt"] --> A["audience<br/>guest · unverified · customer"]
    M["membership<br/>0 or 1 staff role"] --> R["staff role sets"]
    A --> U["effective rules"]
    R --> U
    K["API key"] -. "guest rules + its minted rules" .-> U
    T["personal token"] -. "its rules ∩ the owner's now + guest rules" .-> U
```

So a staff role lists only the staff sets it adds, and the audience roles in
`shared/rules/authorization-roles.generated.yaml` hold every own-rows rule of the deployment. A rule an account holds
twice would say one thing in two places, so `tests/unit/kernel/permissions.test.ts` refuses a staff
role that lists an audience rule. Verifying an address is one write (`verifiedAt`), with nothing to
promote; an operator who types an address in sets it the same way.

**The staff role is the one part that can be switched off.** It contributes nothing while the
account has no authenticator app armed, so an account that holds `admin` and no app is a customer
that can enrol. See
[Staff need an authenticator app](../modules/account-two-factor.md#staff-need-an-authenticator-app).

A route that asks only for a signed-in session needs no rule: it serves every signed-in account alike, staff included, so a staff member reads and writes their own data exactly like anyone else. A module grants an audience a set when every account of that audience should hold it, and asks for a rule only where an unproven address must be told apart from a refusal, or where a personal token must be narrowed to part of what its owner does (`read:Account`, `write:Account`).

## The first administrator {#the-first-administrator}

The shared [After the first deploy](../operate/first-deploy-after-launch.md#the-first-admin) page says this module owns the steps.

`setup` runs this module's `scripts/bootstrap-access.ts` (`npm run tool -- access:bootstrap`), which gives the database its tenant and its preset roles, but nobody starts with a role above
`customer` — the first signup racing to become admin is a known vulnerability pattern, so nothing
does that automatically. Sign up through the app once, then the technician gives that account its
role by writing the membership into the database by hand. There is no command for it, the first
owner included, and the same hand-written fix is the way back if every admin is ever locked out.

The write, from the stack's own `database` container (the id is the account's `_id`, shown by
`db.users.findOne({ email: "<their email>" })`; the tenant id is the deployment's fixed one):

```bash
docker compose --env-file "clients/<name>/.env" -f compose.yaml -f compose.production.yaml \
  exec database mongosh --tls --tlsCAFile /keyfile-dir/mongo-ca.crt \
  -u "$MONGO_ROOT_USER" -p --authenticationDatabase admin "<MONGO_DB>" --eval '
    db.memberships.updateOne(
      { userId: "<the account id>", tenantId: "65dd20000000000000000001", scope: "tenant" },
      { $set: { role: "admin" }, $currentDate: { updatedAt: true, createdAt: true } },
      { upsert: true }
    )
  '
```

One membership per person per place, so the same command also _changes_ a role. An administrator
that was switched off, or erased, comes back with `db.users.updateOne({ _id: ObjectId("<id>") },
{ $set: { active: true }, $unset: { deletedAt: "" } })`. The app has no way to do either on an
administrator's behalf: only a role manager changes one, and the app has no role manager above an administrator ([Authorization](access.md#protecting-people)).

## When the account is erased

Roles are personal data, so this module declares a `personalData.erase` hook (`eraseMemberships`)
beside its export section. A hard delete of the account runs it inside the same transaction as
every other module's hook and the row itself:

```mermaid
sequenceDiagram
    participant U as users (hard delete)
    participant A as access (erase hook)
    participant M as other modules' hooks
    U->>U: open transaction
    U->>A: eraseMemberships(userId, session)
    A-->>U: tenant and platform rows deleted
    U->>M: their hooks, one at a time
    U->>U: delete the user row, commit
```

Either the account and all its roles go, or none of them does: a failing later hook rolls the
role deletion back with it, so no account is ever left alive without the roles it held. No
membership row survives the user it points at.

## Protecting people

A rule says _what kind_ of thing you may touch. It does not say _whose_. Without a second rule, a
support agent who holds `update:User` may edit the administrator's account, which is a
privilege escalation with extra steps. So one permission, `assign:Role`, protects people.

A refusal is audited as `security.forbidden` with `metadata.reason: role_protected` and the marker
`metadata.tenantRule: true`. The marker is how `audit-logs` leaves the tenant's own refusals off the
platform operator's incident view without importing this module.

Full detail: [Protecting people](../understand/authorization-people.md).

## What it stores

`@modules/access` stores the ASSIGNMENT half of authorization: tenants and memberships, never a role's own permissions. The invariants are refusals: only a holder of `assign:Role` hands out a role, and `customer`, `unverified` and `guest` are never granted because they are computed. Removing a tenant's last administrator is allowed. It also answers the protection of staff accounts (`canChangeAccount`). It is routeless: `account`, `api-keys` and `users` are its consumers. Its door is held over the real app by `tests/integration/access.test.ts`. See [Authorization](../understand/authorization.md#where-it-lives).

## Whose accounts a role may touch

A key says what kind of thing; it never said whose. An account that holds a staff role may be
changed only by a holder of `assign:Role`, or it is a `403 ROLE_MANAGEMENT_REQUIRED`.
`mayChangeAccount` is the rule as a pure function in `domain/protection.ts`, published through the barrel (`users` asks it of a whole page of rows for the
`actions` block); `canChangeAccount` answers it for a user id after a lookup, `roleProtectedRefusal` wraps it into the envelope the
services return, and `holdsStaffRole` / `staffHoldersAmong` read from the memberships whether an
account holds a role in either scope. A role has no level and nothing ranks. The rule, its
exemptions and where each service asks it are on
[Authorization](access.md#protecting-people); this module owns only the question,
never the places it is asked.

## Who does the work a set names

`membersHolding(tenantId, sets)` answers "who is this notice for": every member of the tenant whose
role lists one of the permission sets, plus every unrestricted role (admin, by property, never by
name). An empty list of sets means administrators only. Roles are matched in memory from the shared
file; the database is asked once, for the members of those roles, through the
`{ tenantId, role }` index on `membership`. The caller is whichever module tells staff.

## How the authorization sweep holds it

`tests/contract/authorization-contract.test.ts` sends every route that mounts an identity guard a callerless request. It then sends every guarded route a request as each tenant persona (the two audiences with no stored role, and every preset role, the administrator included) and holds the answer to the role file. `tests/cross-cutting/identity-guards-follow-the-spec.test.ts` holds the other half: no route is missing the guard its `security` names, and no route locks what the spec calls open.

A module's contract file therefore asserts a 401 or a 403 only when it checks more than the status: an error `code`, a row left untouched, a refusal decided after the row is loaded (an ownership-aware rule, a stale session asked to re-authenticate). Malformed path, body and query ids are owned the same way by `tests/integration/malformed-ids.test.ts`, with the same exceptions: a module test sends one only when it checks more than the status, or when it is the route's only contract test of that 404 or 422.

See [Contract Testing](../build/contract-testing.md).

## Its contract fragment is components only {#contract-fragment}

`access` is the one module with no HTTP surface: headless by design, its manifest declares no `mounts`. Its `openapi.yaml` is components only (`paths: {}`): the abilities schemas `GET /account` carries, and the `roles` section of the data export. A components-only fragment owns no folder in the client collections.

See [Contract fragmentation](../build/contract-fragmentation.md).

## A headless module

It declares no `mounts`, so it publishes no routes of its own: the one shape of a headless module ([Module lifecycle](../build/module-lifecycle.md)). Its contract fragment holds the abilities schemas, and it is one of the three modules whose removal the removal drill uses, with `account → access` and `users → access` as declared edges ([Module removal](../build/module-removal.md)).

## Its kernel file in Modules and tiers

- `access/tenant.ts` — the one site's pinned `_id`, needed by `permissions.ts` before `@modules/access` can be imported. See [Modules and tiers](../understand/modules-tiers.md).

## Read next

- [`account`](./account.md) — resolves a bearer token into an `AuthContext` via `rolesOf`
- [`api-keys`](./api-keys.md) — asks who manages keys, and the owner's role when it checks a key after a role change
- [`personal-tokens`](./personal-tokens.md) — asks the owner's rules at each call, through the kernel's cap
- [`users`](./users.md) — writes a membership on create and on a role change (`services/create.ts`, `services/role.ts`), and runs `eraseMemberships` in a hard delete
- [Authorization](../understand/authorization.md) — the whole model, kernel half and module half together
- [Tenancy](../understand/tenancy.md) — why one deployment pins one tenant id
