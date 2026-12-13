---
type: concept
audience: [developer]
---

# api-keys

Long-lived programmatic credentials, scoped to the same permission model a session uses.

::: tip At a glance
**Owns** — machine-to-machine credentials: mint, list, revoke, and the `CredentialResolver` that
lets an `sk_...` bearer token authenticate a request the way a JWT does.
**Depends on** — [`users`](./users.md) for the minting user's account, [`access`](./access.md)
for their current role, and [`account`](./account.md) for the `account.sessions_revoked` and `account.authenticator_removed` events.
**Breaks if you change** — the `sk_` token prefix (`kernel/authentication.ts`'s dispatch between
this module's credential path and `account`'s JWT path assumes it), or the mint-time/check-time
permission-floor pair in `services/api-keys.ts` and `services/resolver.ts`.
:::

## Its neighbourhood

<!-- module-graph:api-keys:start -->

_Solid arrows are imports. Dotted arrows are domain events — the return path an import
graph cannot see._

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 60}}}%%
flowchart LR
    api_keys["api-keys<br/><i>this module</i>"]
    access["access"]
    account["account"]
    users["users"]

    api_keys --> access
    api_keys --> account
    api_keys --> users
    account -. "account.authenticator_removed" .-> api_keys
    account -. "account.sessions_revoked" .-> api_keys

    classDef core fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef supporting fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef generic fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef centre fill:#ede9fe,stroke:#7c3aed,stroke-width:2px,color:#111827;
    class access,account,users generic;
    class api_keys centre;
```

<!-- module-graph:api-keys:end -->

## Who can do what

Every rule this module declares and who holds it, role by role. The rule is what a route guard asks for; the set is what a role lists.

<!-- permissions:start -->

| Rule            | Set                | `guest` | `unverified` | `customer` | `manager` | `support` | `editor` | `moderator` | `admin` | `operator` | Credential | What it lets them do                                                                                                    |
| --------------- | ------------------ | ------- | ------------ | ---------- | --------- | --------- | -------- | ----------- | ------- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
| `read:ApiKey`   | `ApiKeyDisplay`    | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | —          | List this tenant's machine-to-machine credentials. Never returns a key's secret.                                        |
| `create:ApiKey` | `ApiKeyManagement` | —       | —            | —          | —         | —         | —        | —           | ✅ ⚡c  | —          | —          | Mint a credential. Carries its own floor on top of this key: a credential can never hold a permission the minter lacks. |
| `delete:ApiKey` | `ApiKeyManagement` | —       | —            | —          | —         | —         | —        | —           | ✅      | —          | —          | Revoke a credential. Soft and immediate; the row stays readable.                                                        |

✅ held · `own` only the caller’s own rows · ⚡c / ⚡s needs a freshly proved session (critical / sensitive) ·
Credential: ✅ when an API key can be minted with the rule (a tier without an api-keys module mints none). Generated from the rules and sets in
`src/modules/*/authorization.yaml` and the roles in `shared/rules/authorization-roles.generated.yaml`, asked of the
evaluator — [Authorization](../understand/authorization.md) explains the model.

<!-- permissions:end -->

## The story

A partner integration, or a webhook consumer calling back into this tenant's own API, has nothing to
present short of a person's password — which then appears in the audit trail as that person,
and carries their whole reach rather than the two endpoints the partner needs. This module is the
answer: a revocable credential, scoped to a caller-chosen subset of whoever minted it.

**The credential is verified, never decrypted.** `sk_<8-char prefix>_<32 bytes>`, both halves
`base64url`. Only a sha256 digest is ever stored — `credentials.ts` reuses `hashToken` (`@infrastructure/security/hash-token`), the same one-way primitive refresh/reset tokens use: a high-entropy, one-time
secret has no search space for bcrypt/argon2 to make expensive, so the ~100ms they would cost on
every authenticated request buys nothing. The prefix is the only part ever stored in the clear —
it is what turns verification into one indexed lookup instead of a collection scan, and it is not
secret.

**A key holds a subset of the minter's permissions, floored TWICE.** Once at mint time
(`services/api-keys.ts#isMintable`, against what the requesting caller holds right now), and again
on every single use (`services/resolver.ts`, the `CredentialResolver` that `module.ts` registers, re-deriving the minter's CURRENT
permissions and intersecting them against the key's stored snapshot). The second floor is the one
that matters after the fact: demote the person who minted a key and every key they ever minted shrinks;
ban, soft-delete or erase them and every key is refused as `suspended` (a line and a counter in the
trail, never the stored row a revoked key leaves), and an unban or a restore brings the key back —
without the credential document itself ever being touched.

**A key that does not resolve is refused, not demoted to anonymous.** An `sk_...` token that is
unknown, revoked, expired, malformed or whose minter is gone or suspended gets `401` with
`WWW-Authenticate: Bearer error="invalid_token"` (RFC 6750 §3.1) on every route behind `getAuth`,
public ones included — a caller who presents a credential is told it failed, as GitHub and Stripe
do. A fake `Bearer sk_` header therefore buys nothing. An expired session bearer is refused the same way, 401
`invalid_token`, unless the operation is `security: []`, which takes no sign-in and so browses as anonymous.

A route that never reads a caller does not run `getAuth`, so it never looks at the header: a bad key
there is ignored, not refused, and a good one is not recognised either (no `lastUsedAt` stamp, no
refund from the address budget). And a key that cannot be checked at all — the database is down, or
the resolver failed in a way nobody expected — is not refused as invalid either: the request goes to
the error handler (`503` or `500`), never to anonymous.

**A key use counts as activity.** A use stamps the key's own `lastUsedAt` at most once a minute and,
at most once a day, the minter's `lastApiKeyUseAt` through the `users` service; both are compared
with the stamps already loaded for the request, so a throttled use costs no write and no query. The inactivity job reads that, so
an account driven only through its keys is never minimised or reaped as idle
([inactive accounts](../understand/data-retention-accounts.md#inactive-accounts-minimise-don-t-delete)).

```mermaid
flowchart LR
    REQ["Authorization: Bearer sk_..."] --> DISPATCH{"sk_ prefix?"}
    DISPATCH -->|no| JWT["account's JWT path"]
    DISPATCH -->|yes| LOOKUP["findActiveByPrefix"]
    LOOKUP --> HASH{"hash matches?"}
    HASH -->|no| REJECT["401"]
    HASH -->|yes| FLOOR["re-derive minter's CURRENT permissions"]
    FLOOR --> INTERSECT["stored permissions ∩ current permissions"]
    INTERSECT --> CALLER["Caller, tenant-scoped"]
```

**A key outlives its session, so three rules bound it.**

```mermaid
flowchart LR
    M["POST /api-keys"] --> F{"fresh critical session?"}
    F -->|no| R["401 REAUTH_REQUIRED"]
    F -->|yes| E{"expiresAt in the future and ≤ 1 year ahead?"}
    E -->|no| U["422"]
    E -->|yes| K["key minted · minter mailed"]
    L["logout everywhere /<br/>password reset /<br/>email change undone"] --> T["one transaction:<br/>epoch + credential + outbox row"]
    T --> V["account.sessions_revoked"]
    V -->|"relay delivers; a failing consumer is retried"| X["every live key the person minted revoked · list mailed"]
```

The event is not fired on the bus and forgotten: it is a row in the [transactional
outbox](../understand/outbox.md), committed with the credential write and the session epoch. If
revoking the keys fails, the row stays pending and the relay retries it, so a reset can no longer
report success while the keys stay live. Revoking is idempotent (only active keys are touched, and
a person with none live gets neither audit row nor mail), so a redelivery does nothing twice.

- **Minting needs a fresh session** (`stepUp: critical` on `create:ApiKey`): a stolen access
  token must not turn ten minutes into a long-lived key. GitHub's sudo mode asks the same.
- **A key holds only what a key can use.** A rule with a step-up tier is refused at mint (a key cannot
  re-authenticate), and so is one marked `credential: false` in the shared keys file — a rule whose
  routes are session-only, such as `read:Stats` or the key list itself, which would hold nothing
  while looking like it holds something.
- **Every key expires**: a date in the future, at most one year out. A key that never expires never gets rotated.
  The list publishes the latest date a mint accepts as `maxExpiresAt`, so a form bounds its date
  picker from the server instead of copying the rule.
- **The list says what each key is doing.** `status` is `revoked`, `expired`, `suspended` or `active`,
  checked in that order. `suspended` is a minter who cannot sign in (banned, soft-deleted, erased):
  the key gets a 401 until they can again, which a client cannot tell from `revokedAt`/`expiresAt`.
  The 401 is recorded as `suspended`: a log line naming the key and a counter, no stored row.
  The server looks each distinct minter up once per page.
- **Every key says whether the caller may revoke it.** `actions.revoke` is true when the caller holds
  `delete:ApiKey` and the key is not revoked yet (`services/actions.ts`). The personal-data export
  carries `ExportApiKey` instead: `actions` is per caller and never leaves in an export.
- **The minter is mailed** when a key is created (the mail gives the end as date, time and UTC), and again — with the list — when logout-everywhere,
  a password reset or an email-change undo ("this wasn't me") revoked them. These are the causes whose row in `REVOCATION` (`account/domain/revocation.ts`) announces; the list is derived there, not restated. `account` only announces the event; this module owns what it
  means for keys. An ordinary password change, where the owner typed the current password, leaves
  keys alone.
- **Losing a staff authenticator app revokes the keys.** The removal that takes a staff member's last
  app announces `account.authenticator_removed`; this module revokes what they minted and mails the
  list. Not a compromise, so it is not a session revocation. And a key never holds more than its
  minter does: a minter with no app lends it no staff rule
  ([Staff need an authenticator app](./account-two-factor.md#staff-need-an-authenticator-app)).
- **A replayed refresh token leaves keys alone.** It signs every device out (see
  [Refresh rotation](./account-sessions.md#refresh-rotation)) but does not announce
  `account.sessions_revoked`: it shows one browser's token leaked, not that the owner's account
  was taken over. In `cookie` mode there is no rotation, so nothing to replay: a stolen cookie ends
  with "log out that device", logout everywhere or a password reset.

**Tenant-scoped only, by design.** This repo's own deployment model is a silo — one organisation
per stack, never pooled multi-tenancy — so every real use case for a machine credential (a partner,
a webhook consumer calling back) is tenant-level. A platform-scoped credential would exist for
automating this ONE installation's own ops surface, and that need is already served by the static
`NODE_METRICS_TOKEN` bearer credential — building a second, per-key mechanism for a need nobody has
stated would be scope nobody asked for.

::: tip What deleting this module actually costs
Every ingredient it is built from — `kernel/authentication.ts`'s `CredentialResolver` port,
`hashToken` (`@infrastructure/security`), the permission model — is still there and still used by whatever remains. Deleting
`api-keys` simply means no build serves `sk_...` tokens: `resolveCredential` answers a `malformed`
miss for one instead of throwing, exactly like a build with no `account` has no JWTs to verify.
:::

A key follows the 401/403 rule from a third direction: it IS a credential, so a route it holds no permission for is 403 like any other refusal. A route that asks a platform-scope rule refuses it outright rather than merely never granting it, since a tenant-scoped credential can never reach one by construction. A bad `sk_` key answers `error="invalid_token"`, and a step-up `error="insufficient_user_authentication"`. See [401 or 403](../understand/security-decisions.md#_401-or-403-and-why-the-guards-agree).

## Managing it

**Revoking is not protected.** Any holder of `delete:ApiKey` revokes any key in the tenant, a
fellow administrator's included: revoking only takes access away, so the
[protection of staff accounts](access.md#protecting-people) has nothing to guard.

**A revoke does not undo what the key made.** A webhook subscription it created keeps running,
because it belongs to the tenant (see [webhooks](./webhooks.md)). What the key did is found with
`GET /audit?credential=sk_<publicPrefix>` ([audit-logs](./audit-logs.md)), for as long as the
retention window keeps the rows.

Minting, listing and revoking a credential have an admin screen in the paired
`boilerplate-vue-frontend` — `api-keys` there, its own two routes over this module's four
endpoints. Nothing here requires the UI: any HTTP client works. See that repo's `docs/modules/api-keys.md` for the client side, including why the
permissions field is free text rather than a picker.

**One person's keys share one retry memory.** An `Idempotency-Key` belongs to the account, so two programs whose keys one person minted must not
send the same one: [Which id to send](../understand/idempotency.md#which-id).

## Alert rules {#alert-rules}

This module's own rules are in its `alerts.yaml`, with their `promtool` cases in `alerts.test.yaml`; `npm run regenerate` joins them into the app rules ([Prometheus](../operate/prometheus.md#alert-rules)). Every threshold is a starting point: tune it to your traffic before trusting it. <!-- doc-paths:ignore -->

| Alert               | What it means                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `RevokedApiKeyUsed` | a revoked `sk_` key presented with its real secret (a suspended person's key never fires it) |

## What it adds to the shared reference {#reference-notes}

`GET /api-keys` adds `maxExpiresAt` next to `meta` in the paged answer ([Responses](../reference/responses.md)).

## Its answers are never cached

`POST /api-keys` answers a secret, so the response is uncacheable: a response is uncacheable unless a route says otherwise, and a secret in one (a minted key, a webhook secret, an audit page) cannot be kept by a shared cache or a browser's disk because an author forgot a header. See [Redis cache keys](../understand/redis-cache-keys.md#response-headers).

## Its API-standard exception

| id                 | Standard says                                                                | We do                                                                       | Why                                                                                                                                                                                                                                                           | Source                                                           |
| ------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `revoke-keeps-row` | AIP-135 and AIP-164: a soft delete returns the resource; a delete removes it | `DELETE /api-keys/{id}` answers 204 and keeps the row, with `revokedAt` set | the credential stops working at once, which is what a DELETE means to a client (RFC 9110 §9.3.5), while the row and its audit history stay readable. There is no undelete door, and the secret is never shown again, so a returned resource would add nothing | verified: https://google.aip.dev/135, https://google.aip.dev/164 |

## Read next

- [Security](../understand/security.md#machine-to-machine-credentials) — how a machine credential is checked
- [Authorization theory](../understand/authorization.md) — the model a key's permissions come from
- [Modules overview](./start.md) — the whole context map
