---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/admin-key/
files: 6
updated: 2026-12-29T05:33:49.092873+00:00
---

# src/modules/admin-key/

## Purpose

The `admin-key` module provides the "empty tier's" only sign-in: a single shared admin key, read from the `NODE_ADMIN_KEY` environment variable. When a request's bearer token equals that key, it authenticates as the deployment's admin. Nothing else authenticates: there are no cookies, refresh or sign-out. If `NODE_ADMIN_KEY` is unset, the module does nothing.

## Key parts

- **`module.ts`**: the manifest entry that registers the module and its sign-in with the kernel. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.
- **`resolver.ts`**: implements the kernel's `AuthResolver`. It compares the bearer token with `NODE_ADMIN_KEY`.
- **`config.ts`**: declares `NODE_ADMIN_KEY` as a typed environment variable that is checked at boot.
- **`routes.ts`** and **`openapi.yaml`**: the Express route table and its OpenAPI 3.1.0 contract (version `0.1.0`). They define one authenticated read that lets a client check whether the server accepts a given key. It doesn't touch any other module's data.
- **`index.ts`**: the public barrel. It exports nothing (`export {}`), because no sibling module imports `admin-key`. It only marks the module boundary.

## How it connects

- **`src/kernel/`**: the resolver implements the kernel's `AuthResolver`, and the manifest in `module.ts` is what the kernel loads. The kernel enforces that only one sign-in module is installed.
- **`src/infrastructure/config/`**: `config.ts` declares `NODE_ADMIN_KEY` for boot-time checking.
- **`src/infrastructure/http/`** and **`src/infrastructure/security/`**: they are in the module's dependency graph. `routes.ts` is an Express route table, and the resolver does bearer-token authentication. The provided evidence doesn't say which of their APIs the module uses.
- **`src/types/`**, **`shared/`** and the repository root: they appear as dependencies in the graph. The provided evidence doesn't describe the specifics.
- **Sibling modules**: none import `admin-key`. It is self-contained and only installs a sign-in.

## Where to start

- **`resolver.ts`**: the entire authentication behavior is here, in the comparison of the bearer token with `NODE_ADMIN_KEY`.
- **`module.ts`**: shows how the module is registered and when it is active. It also explains the constraint on replacing it with a real sign-in module.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_admin_key["src/modules/admin-key/"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_modules_admin_key --- m_shared
    m_src_modules_admin_key --- m_src_infrastructure_config
    m_src_modules_admin_key --- m_src_infrastructure_http
    m_src_modules_admin_key --- m_src_infrastructure_security
    m_src_modules_admin_key --- m_src_kernel
    m_src_modules_admin_key --- m_src_types
    style m_src_modules_admin_key stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/modules/admin-key/config.ts` — Declares the environment variables the `admin-key` module reads: a single shared admin key, `NODE_ADMIN_KEY`. The declaration is typed and checked at boot. The module's own documentation describes the variable as the one shared admin key.
- `src/modules/admin-key/index.ts` — Public barrel file for the `admin-key` module. It exports nothing (`export {}`), and its doc comment says no sibling module imports `admin-key`; the module only installs a sign-in. The file exists to mark the module boundary and to make the file a valid ES module.
- `src/modules/admin-key/module.ts` — Manifest entry for the `admin-key` module, the "empty tier's" only sign-in. When the `NODE_ADMIN_KEY` config value is set, a bearer token equal to it authenticates as the admin. When it is unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.
- `src/modules/admin-key/openapi.yaml` — OpenAPI 3.1.0 contract (version `0.1.0`) for the `admin-key` module. It describes the "empty tier's" only sign-in: a single shared admin key sent as a bearer token. The one route reports whether the server accepts the key it is given.
- `src/modules/admin-key/resolver.ts` — Implements the kernel's `AuthResolver` for the admin-key module. A bearer token equal to `NODE_ADMIN_KEY` authenticates as the deployment's admin. Nothing else authenticates: there are no cookies, refresh or sign-out.
- `src/modules/admin-key/routes.ts` — Defines the Express route table for the `admin-key` module. It exposes a single authenticated read so a client can check whether the server accepts a given key, without touching any other module's data.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
