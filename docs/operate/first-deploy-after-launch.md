---
type: task
audience: [operator]
---

# After the first deploy

Make the first admin, publish a disclosure contact and wire the first integration, on a stack that is already up.

## Before you start

- The stack is up and healthy: [Check it worked](./first-deploy.md#check-it-worked).

## Steps

### 1 · The first admin {#the-first-admin}

How the first admin is made belongs to the module that owns sign-in: read the page of the one your stack ships (`admin-key` where one key is the admin, `access` where people hold memberships), under `docs/modules/`. Whichever it is, nothing becomes admin automatically, and the same step is the way back if every admin is locked out.

### 2 · Publish a disclosure contact {#publish-a-disclosure-contact}

Set `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` (and optionally `NODE_SECURITY_POLICY_URL`) so
a researcher who finds a bug in your deployment knows where to send it. Left unset, nothing is
published. See [Reporting a vulnerability](../understand/security.md#reporting-a-vulnerability).

### 3 · The first third-party integration {#the-first-third-party-integration}

The contracts ship at `0.1.0` (alpha: REST may break freely). Before the first partner script uses
an `sk_` API key, or the first outside subscriber receives a webhook, bump `info.version` to
`1.0.0` in `shared/contracts/openapi.root.yaml` and in the AsyncAPI roots and fragments. From then
on a change that breaks a client goes through a deprecation window. See
[Versioning and retiring an endpoint](../build/versioning.md).

### 4 · Requests about personal data {#requests-about-personal-data}

Anybody may write to your support address to ask what you hold about them, or to delete it, and the answer has a
deadline. Read [A request without an account](./requests-without-an-account.md) before the first one arrives.

## Read next

- [Getting Started — Production](./first-deploy.md)
