---
source: scripts/contracts/generate-asyncapi-types.ts
source_sha256: e5680835b9188e942f7061b75479f11cb8bb9d68d89b85fc2d8ae983bca0bbc5
context_sha256: 995abe628e3d862e96749604af50b6d3b1b1fd9a360101fc201022927f1ec68c
generated_at: 2026-12-14T10:00:47.883506+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-asyncapi-types.ts

## Purpose
A `tsx` script that generates TypeScript realtime contract types from the bundled root `asyncapi.yaml` and writes them to the path given by `--out`. It is a shared script that exists in two copies that differ, and fixes to the shared parts must be kept in step by hand. This copy emits queue-payload Zod validators. The frontend copy instead emits an inlined-JSON-Schema map for SSE-frame validation. With `--check` it writes nothing and exits 1 on a mismatch, so a repo cannot ship types for a contract it no longer has.

## Key elements
- **Input/output constants**: `INPUT` is `asyncapi.yaml` under `REPO_ROOT`. `OUTPUT` comes from `requiredPath('out', REPO_ROOT)`.
- **Local interfaces** (`AsyncApiChannel`, `AsyncApiMessage`, `AsyncApiServer`, `JsonSchema`, `AsyncApiDocument`): minimal slices of AsyncAPI 3.0 and JSON Schema covering only the fields the generator reads. `x-transport` marks a channel as `sse`, `outbox` or `in-process`.
- **`toPascalCase`**: sanitizes a contract name into a `PascalCase` identifier.
- **`lastRefSegment`**: returns the raw last path segment of a `$ref`, used to look up exact server and message keys.
- **`refToTypeName`**: turns a `$ref` into a generated TS type name (`toPascalCase` of its last segment).
- **`resolveMessagePayloadType`**: resolves a message to its real payload type name, or `'unknown'` if the message is undeclared or has no payload `$ref`. It is shared by the SSE payload map and the alias declarations, so neither can name a type the other dropped.
- **`collectChannelMessageEntries`**: builds sorted `{channelName, messageType}` entries for the channels a `select` predicate picks. It uses `channel.address` when present, otherwise the channel key, and reads only the first message of each channel.
- **`channelProtocols`**: returns the protocols of the servers a channel explicitly binds to.
- **`channelPayloadSchemaNames`**: returns every resolved payload schema name for a channel, dropping `'unknown'`.
- **`renderLiteralArray`**: renders a readonly literal string array export. The visible source cuts off partway through this function.
- **Imports**: from `@asyncapi/modelina` (`TypeScriptGenerator`, `TS_DESCRIPTION_PRESET`, `typeScriptDefaultModelNameConstraints`, `OutputModel`), which builds the TS interfaces.

The header describes the rest of the output: message aliases, per-namespace channel constants and unions, SSE event name/payload maps, and (backend only) the domain events' name list, payload map and validators. Schemas marked `x-openapi-schema: <Name>` are imported from the REST models rather than redeclared.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath`, which resolves the `--out` argument into `OUTPUT`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate the contract file and to resolve `--out`.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes the generated file or, under `--check`, compares it.

## Notes
- Channel selection is data-driven, by `x-transport` or server binding, never by channel-name prefix.
- AsyncAPI 3.0 channels that omit `servers` bind to every server. Because of this, `channelProtocols` returns an empty list for them, which excludes them from protocol-based selection.
- Lookups in `Record<string, ...>` maps use `Object.hasOwn` rather than nullish checks, because `no-unnecessary-condition` treats indexed access as always defined and fails the build over the guard.
- Domain-event channels have the key `domain.<event>`, but their `address` is the event's own name, and `address` is the name that is emitted.
- The backend generates from the whole contract and the frontend from the public subset, so only the backend output carries queue payloads.
