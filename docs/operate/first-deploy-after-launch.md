---
type: task
audience: [operator]
---

# After the first deploy

Set the admin key, publish a disclosure contact and wire the first integration, on a stack that is already up.

## Before you start

- The stack is up and healthy: [Check it worked](./first-deploy.md#check-it-worked).

## Steps

### 1 · The first admin {#the-first-admin}

There is no account to make. The admin is whoever holds `NODE_ADMIN_KEY`: generate it once with `openssl rand -hex 32`, put it in the stack's `.env`, and deploy. Send it as `Authorization: Bearer <the key>`; the frontend's key screen asks for it once per browser tab. Without the key every guarded route answers `401`. See [admin-key](../modules/admin-key.md).

### 2 · Publish a disclosure contact {#publish-a-disclosure-contact}

Set `NODE_SECURITY_CONTACT`, `NODE_SECURITY_EXPIRES` (and optionally `NODE_SECURITY_POLICY_URL`) so
a researcher who finds a bug in your deployment knows where to send it. Left unset, nothing is
published. See [Reporting a vulnerability](../understand/security.md#reporting-a-vulnerability).

### 3 · The first third-party integration {#the-first-third-party-integration}

The contracts ship at `0.1.0` (alpha: REST may break freely). Before the first partner script calls
the API, bump `info.version` to
`1.0.0` in `shared/contracts/openapi.root.yaml` and in the AsyncAPI roots and fragments. From then
on a change that breaks a client goes through a deprecation window. See
[Versioning and retiring an endpoint](../build/versioning.md).

## Read next

- [Getting Started — Production](./first-deploy.md)
