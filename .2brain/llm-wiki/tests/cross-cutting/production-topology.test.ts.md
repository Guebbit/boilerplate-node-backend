---
source: tests/cross-cutting/production-topology.test.ts
source_sha256: f58db341b9fbd589e6590b2b0bce9e86db9bf77b3c4516daa56fefcf9d75f547
context_sha256: 1e473a5f57cf2d0a06d7178d1493f7e4bd1a6597183def68f530cde89f5339a6
generated_at: 2026-12-14T12:59:43.780478+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/production-topology.test.ts

## Purpose
A guard test that reads `compose.production.yaml` and the `build` and `runtime` stages of `docker/Dockerfile`, then asserts the production deployment's security posture. These properties (writable root filesystems, published data ports, leftover `--inspect` flags, and similar) break nothing in tests, types or lint, so this file checks them on every push. It is deliberately narrow. It covers only the properties that were reasoned about, not a census of every compose key.

## Key elements
- **`ComposeFile` / `PortMapping`**: minimal types for the compose fields the test reads. `PortMapping` covers both the short string form and the long form with `host_ip`.
- **`isComposeFile`**: type guard that narrows the `yaml` parse result. The module throws if `compose.production.yaml` doesn't parse to an object with `services`.
- **`compose`**: the compose file parsed with `merge: true` and `maxAliasCount: 1000`. Merge keys must be applied because services pull in the shared `x-hardening` and `x-app-env` blocks with `<<: *hardening`. Without them, every service would look unhardened. The alias limit is raised because many services alias the shared logging and hardening blocks.
- **`stageOf(name)`**: extracts one `FROM … AS <name>` stage from the Dockerfile text. It throws if the stage is missing.
- **`dockerfile`**: the `build` and `runtime` stages joined. The dev stage is excluded because it runs lifecycle scripts on purpose.
- **`OWN_CODE_SERVICES`**: `app`, `worker`, `worker-heavy`, `cron`, `setup`. These share one image and one hardening verdict.
- **`BACKING_SERVICES`**: `database`, `cache`, `limits`, `queue`, `prometheus`, `alertmanager`, `loki`, `alloy`. These hold data or expose unauthenticated UIs.
- **`hostInterfaceOf(port)`**: returns the bound host interface for a port mapping, or `undefined` when none is named (all interfaces).
- **Test groups (`describe` blocks)**:
  - Every service has a bounded log config: driver `${CONTAINER_LOG_DRIVER:-json-file}`, `max-size` 10m, `max-file` 5.
  - Own-code services are `read_only`, use `cap_drop: [ALL]`, and set `no-new-privileges:true`.
  - Data services (`database`, `mongo-rs-init`, `cache`, `limits`, `queue`) drop all capabilities and add back only `CHOWN`, `DAC_OVERRIDE`, `FOWNER`, `SETGID`, `SETUID`. They also set `no-new-privileges`.
  - Backing services map no host ports. Every published port, with `app` required to be among them, must bind `127.0.0.1`.
  - The bundled database's `command` array includes `--tlsCertificateKeyFile`, `--tlsCAFile` and `--tlsAllowConnectionsWithoutCertificates`, so mongod can boot with requireTLS.
  - A cron section on refusing a bad environment before scheduling anything. Its content is not visible here.

## Relationships
- Imports `REPO_ROOT` from `tests/support/paths.ts` (via the `@tests/paths` alias) to locate the compose file and Dockerfile it reads.
- Imports `composeImage` from `tests/support/compose-image.ts` via the `@tests/compose-image` alias. The visible part of the file doesn't show how it is used.

## Notes
- The file parses the compose and Dockerfile at module load, so a parse failure or missing stage fails the whole file.
- It reads both files directly and does not run Docker.
- The tests use `it.each` keyed by service name, so a failure names the offending service.
- The published-ports test asserts that `app` is present. Otherwise a deployment publishing nothing would pass vacuously.
- Reading the Dockerfile as text means its assertions are about what the `build` and `runtime` stages do not contain.
