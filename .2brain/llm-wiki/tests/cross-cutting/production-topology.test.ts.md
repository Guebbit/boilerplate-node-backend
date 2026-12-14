---
source: tests/cross-cutting/production-topology.test.ts
source_sha256: cbcb570ddfd58620d0dc974d1d4f03fbfd5a502b438573676dc1a3e0bf608c51
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:31:47.811818+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/production-topology.test.ts

## Purpose
A guard test that reads `compose.production.yaml` and the `build` and `runtime` stages of `docker/Dockerfile`, and asserts the production deployment's security posture. These properties (writable roots, published ports, leftover debug flags, lifecycle scripts, secret mounts) are invisible to other checks such as tests, types and lint. The file is deliberately narrow: each `describe` covers a property that was actually reasoned about, not an inventory of the compose file.

## Key elements
- **`compose`**: the parsed compose file. It is parsed with `yaml` using `merge: true`, because services inherit `x-hardening` and `x-app-env` through `<<:` merge keys. Without it, every service would read as unhardened. `maxAliasCount` is raised to 1000 because many services alias the shared blocks.
- **`isComposeFile`**: type guard. If the parse result is not an object with `services`, the module throws at load time.
- **`ComposeFile` / `PortMapping`**: local types covering only the compose fields the file reads. `PortMapping` accepts both the short-string and the long `host_ip` spelling.
- **`stageOf(name)`**: extracts one `FROM … AS <name>` stage from the Dockerfile and throws if the stage is missing.
- **`dockerfile`**: the `build` and `runtime` stages joined together. The `dev` stage is excluded because it runs lifecycle scripts on purpose.
- **`OWN_CODE_SERVICES`**: `app`, `worker`, `worker-heavy`, `cron`, `setup`. These run the repo's own code and must share one verdict.
- **`BACKING_SERVICES`**: `database`, `cache`, `limits`, `queue`, `prometheus`, `alertmanager`, `loki`, `alloy`. These hold data or expose unauthenticated UIs.
- **`hostInterfaceOf(port)`**: returns the bound host interface for a port mapping, or `undefined` when none is named (which means every interface).
- **Visible `describe` blocks**:
  - Every service caps its logs: the driver is `${CONTAINER_LOG_DRIVER:-json-file}`, with `max-size` 10m and `max-file` 5.
  - Own-code services are `read_only`, have `cap_drop: [ALL]`, and set `no-new-privileges:true`.
  - Data services (`database`, `mongo-rs-init`, `cache`, `limits`, `queue`) drop all capabilities and add back only `CHOWN`, `DAC_OVERRIDE`, `FOWNER`, `SETGID` and `SETUID`, with `no-new-privileges`.
  - Backing services map no host ports. Every published port, with `app` required to be among them, binds explicitly to `127.0.0.1`.
  - The bundled `database` command includes `--tlsCertificateKeyFile`, `--tlsCAFile` and `--tlsAllowConnectionsWithoutCertificates`.
  - A `cron` block about refusing a bad environment before scheduling. Its body is not shown here.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`), the only graph neighbor. It uses it to build the paths to the two files it reads.
- Otherwise it depends only on `node:fs`, `node:path` and `yaml`, and does not import application code.

## Notes
- Failure messages are keyed by service name, for example the port-interface check compares objects keyed by service. A failure therefore names the offending service.
- The published-port test asserts that `app` is present, so a stack that publishes nothing cannot pass vacuously.
- Renaming a service, a stage alias, or the log-driver variable in the deployment files requires updating this test. The test also fails at import if the compose file is not an object with `services` or a named Dockerfile stage is absent.
