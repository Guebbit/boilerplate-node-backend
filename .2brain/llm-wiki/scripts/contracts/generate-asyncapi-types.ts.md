---
source: scripts/contracts/generate-asyncapi-types.ts
generated_at: 2026-12-14T07:11:23.178983+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-asyncapi-types.ts

## Purpose
A CLI script (`tsx`) that generates the TypeScript realtime contract types from the bundled root AsyncAPI contract (`asyncapi.yaml` at the repo root) and writes them to the path given by `--out`. It exists as one of two hand-synced copies (backend and frontend). Both share the input format and the channel/message-naming machinery. The frontend copy also emits an inlined-JSON-Schema map for SSE-frame validation. This copy emits queue-payload Zod validators instead. With `--check` it writes nothing and exits 1 on a mismatch, so a repo cannot ship types for a contract it no longer has.

## Key elements
- **Input and output constants**
  - `INPUT` is the root AsyncAPI contract file, resolved under `REPO_ROOT`.
  - `OUTPUT` is the absolute `--out` path, from `requiredPath('out', REPO_ROOT)`.
- **Document-shape interfaces** (`AsyncApiChannel`, `AsyncApiMessage`, `AsyncApiServer`, `JsonSchema`, `AsyncApiDocument`): minimal slices of AsyncAPI 3.0 and JSON Schema covering only the fields the generator reads.
  - `AsyncApiChannel` carries `address`, `messages`, `servers`, and the vendor extension `x-transport` (`sse`, `outbox` or `in-process`).
- **`toPascalCase`**: sanitizes contract names into PascalCase identifiers.
- **`lastRefSegment`**: returns the raw last path segment of a `$ref`.
- **`refToTypeName`**: turns a `$ref` into a PascalCase TS type name.
- **`resolveMessagePayloadType`**: resolves a message key to its real payload type name. It returns `'unknown'` if the message is undeclared or has no payload `$ref`. Both the alias declarations and the SSE payload map go through it.
- **`collectChannelMessageEntries`**: builds sorted `{channelName, messageType}` entries for channels chosen by a caller-supplied `select` predicate. It uses `channel.address` when present, otherwise the channel key, and reads each channel's first message.
- **`channelProtocols`**: lists the protocols of the servers a channel explicitly binds to.
- **`channelPayloadSchemaNames`**: lists every resolved payload schema name for a channel, dropping `'unknown'`.
- **`renderLiteralArray`**: renders a readonly literal string array export. Its body is cut off in the supplied source.
- **Imports**: Modelina (`TypeScriptGenerator`, `TS_DESCRIPTION_PRESET`, `typeScriptDefaultModelNameConstraints`, `OutputModel`), `yaml`'s `parse`, and `readFileSync`.

The header documents what the full script emits:
- Payload interfaces and message aliases.
- Per-namespace channel constants and unions.
- SSE event name and payload maps.
- Backend only: the domain events' name list, payload map and validators. These come from channels tagged `x-transport: outbox | in-process`, keyed by `address`.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath`, which resolves the `--out` argument into `OUTPUT`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used to locate the contract input and to resolve the output path.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which is imported for writing the output or, under `--check`, comparing it. Its call site is beyond the shown portion of the file.

## Notes
- Input differs by repo: the backend generates from the whole contract, the frontend from the public subset, so only the backend output carries queue payloads.
- A schema the bundler copied in from the REST contract (`x-openapi-schema: <Name>`) is imported from the REST models rather than redeclared. That marker alone decides.
- Transports are identified from channel data (`x-transport`, server bindings), never from channel names. A channel with no `servers` would bind to every server in AsyncAPI 3.0, so `channelProtocols` returns an empty list for it and the channel is excluded.
- Lookups into `components.messages` and `servers` use `Object.hasOwn` instead of optional chaining. Index access on a `Record` reads as always-present, which `no-unnecessary-condition` would flag, and an undeclared `$ref` target would otherwise throw a TypeError.
- Any fix to the shared half must be applied by hand to both repo copies.
