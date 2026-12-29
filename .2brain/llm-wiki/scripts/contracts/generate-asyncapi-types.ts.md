---
source: scripts/contracts/generate-asyncapi-types.ts
source_sha256: 62acfa273e70fef088e277ba2befa66659034dbba324c4bd286528925e7b2497
context_sha256: dd89213ad90bd9d0b9ef4a650fc0f86673cd711a6c0e5ab13e93e8029014d394
generated_at: 2026-12-29T05:04:42.275886+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-asyncapi-types.ts

## Purpose
A `tsx` script that generates `src/types/asyncapi.generated.ts` from the bundled root `asyncapi.yaml`. It uses Modelina for the TypeScript interfaces, and it also renders channel constants, message aliases, SSE event maps and (backend only) domain-event maps and Zod validators. The script exists in two copies, one in the backend repo and one in the frontend repo, and they differ. Fixes to the shared logic must be applied to both by hand. With `--check` it writes nothing and exits 1 on a mismatch, so a repo can't ship types for a contract it no longer has.

Usage: `tsx scripts/contracts/generate-asyncapi-types.ts --out <path> [--check]`

## Key elements
- `INPUT`: the path to `asyncapi.yaml` under `REPO_ROOT`. It is always the bundled root contract, never a module fragment.
- `OUTPUT`: the absolute output path, read from `--out` via `requiredPath`.
- `AsyncApiChannel`, `AsyncApiMessage`, `AsyncApiServer` and `AsyncApiDocument`: the slices of an AsyncAPI 3.0 document this script reads. They cover `address`, `messages`, `servers`, the `x-transport` extension, `components.messages` and `components.schemas`.
- `resolveMessagePayloadType(messageName, messages)`: returns the payload type name a message resolves to, or `'unknown'` if the message isn't declared. The SSE payload map and the alias declarations both go through it, so they can't disagree about a type that was deduped away.
- `collectChannelMessageEntries(channels, messages, select)`: returns sorted `{ channelName, messageType }` entries for the channels a predicate selects. The channel name is `address ?? key`. Each channel is assumed to declare exactly one message.
- `channelProtocols(channel, servers)`: returns the protocols of the servers a channel explicitly binds to.
- `channelPayloadSchemaNames(channel, messages)`: returns every resolved payload schema name for a channel, with `'unknown'` dropped.
- `renderLiteralArray`: emits a `readonly` `as const` string array export.
- `renderPayloadMap`: emits an event-name-to-payload interface.
- `renderDomainEventSchemas`: emits `DOMAIN_EVENT_SCHEMAS`, a map of `<Type>Schema` validators. It is typed with `satisfies { [TName in DomainEventName]: z.ZodType<DomainEventMap[TName]> }`, so a validator that drifts from its interface fails to compile.
- `toConstantKey`: builds a SCREAMING_SNAKE key by stripping a namespace prefix from a channel name. For example, `observability.metrics.snapshot` becomes `METRICS_SNAPSHOT`.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath`, which reads the `--out` argument.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate `asyncapi.yaml` and to resolve the output path.
- `scripts/contracts/asyncapi-zod-emitter.ts`: supplies `lastRefSegment`, `refToTypeName`, `renderZodSchemas`, `toPascalCase` and the `JsonSchema` type. These handle `$ref` naming and Zod validator rendering for the queue payloads.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which handles the write-or-verify behavior behind `--check`.
- External: `@asyncapi/modelina` (`TypeScriptGenerator`, `TS_DESCRIPTION_PRESET`) builds the interfaces, `yaml` parses the document, and `node:fs` and `node:path` handle file access.

## Notes
- Channels are selected by data, never by name prefix. The signals are `x-transport` (`sse`, `outbox` or `in-process`) and the protocol of the servers a channel binds to. Domain-event channels are tagged `outbox` or `in-process` and are keyed by `address`.
- A channel that omits `servers` binds to every server in AsyncAPI 3.0. `channelProtocols` returns an empty result for it, which excludes it. `x-transport` exists so an SSE channel can be told apart from one meant for every transport.
- Lookups into `Record<string, …>` use `Object.hasOwn` rather than a nullish check. TypeScript treats an indexed access as always present, so the `no-unnecessary-condition` lint rule would fail the build over the guard. The `Object.hasOwn` check also keeps an undeclared `$ref` from causing a TypeError.
- A schema that the bundler copied in from the REST contract (marked `x-openapi-schema: <Name>`) is imported from the REST models and not declared again. Only that marker decides.
- The backend generates from the whole contract and the frontend from the public subset, so only the backend output carries the queue payloads. Exports a repo doesn't use are harmless: they are tree-shaken in the frontend and type-only in the backend.
- Documentation: `docs/build/asyncapi-workflow.md#generated-typescript-types`.
