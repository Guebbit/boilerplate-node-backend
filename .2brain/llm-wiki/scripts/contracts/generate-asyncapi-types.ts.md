---
source: scripts/contracts/generate-asyncapi-types.ts
source_sha256: e5680835b9188e942f7061b75479f11cb8bb9d68d89b85fc2d8ae983bca0bbc5
context_sha256: 995abe628e3d862e96749604af50b6d3b1b1fd9a360101fc201022927f1ec68c
generated_at: 2026-12-19T04:28:02.868282+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-asyncapi-types.ts

## Purpose
A CLI script that generates the TypeScript realtime contract types (written to the path given by `--out`) from the bundled root AsyncAPI contract. It uses Modelina to build the TypeScript payload interfaces, and it emits channel/message constants and unions, plus SSE event name and payload maps. It also emits the domain-event name list, payload map and Zod validators, which only the backend uses. It exists so the repo's realtime types always match the contract. The script is a shared script that exists in two copies (frontend and backend), and the copies differ.

Usage: `tsx scripts/contracts/generate-asyncapi-types.ts --out <path> [--check]`

## Key elements
- `INPUT`: absolute path to the root AsyncAPI YAML contract under `REPO_ROOT`. It is always the bundled root contract, never a module fragment.
- `OUTPUT`: the target file, taken from `--out` via `requiredPath`.
- Document-slice interfaces (`AsyncApiChannel`, `AsyncApiMessage`, `AsyncApiServer`, `JsonSchema`, `AsyncApiDocument`): describe only the parts of the AsyncAPI 3.0 document the generator reads. They include the `x-transport` extension (`sse`, `outbox` or `in-process`).
- `toPascalCase`: turns contract names into PascalCase identifiers.
- `lastRefSegment`: returns the raw last segment of a `$ref`.
- `refToTypeName`: returns the PascalCase TS type name for a `$ref`.
- `resolveMessagePayloadType`: finds the real payload type a message carries, or `'unknown'` if the message isn't declared. The alias declarations and the SSE payload map both use it.
- `collectChannelMessageEntries`: builds sorted `{ channelName, messageType }` entries for the channels a caller-supplied `select` predicate picks. The channel name is `address` when present, otherwise the channel key.
- `channelProtocols`: lists the protocols of the servers a channel explicitly binds to. A channel with no `servers` gives an empty result.
- `channelPayloadSchemaNames`: lists the payload schema names a channel's messages resolve to, leaving out `'unknown'`.
- `renderLiteralArray`: renders a readonly literal string array export. The source shown ends partway through this function.

## Relationships
- `../cli`: supplies `requiredPath` to read `--out`.
- `../modules-on-disk`: supplies `REPO_ROOT`, which locates the root contract and resolves the output path.
- `./generated-file`: supplies `writeOrCheck`, which writes the output or, under `--check`, compares it and fails on a mismatch.
- External libraries: `@asyncapi/modelina` (TypeScript model generation, with the description preset) and `yaml` (parsing).

## Notes
- The backend generates from the whole contract and the frontend from the public subset. Only the backend output carries queue payloads.
- The frontend copy also emits an inlined JSON Schema map for runtime SSE-frame validation. The backend copy emits Zod queue-payload validators instead. Fixes to the shared channel and message-naming code must be applied by hand to both copies.
- A schema is imported from the REST models instead of redeclared only when it carries the `x-openapi-schema: <Name>` marker.
- Channels are classified by declared data, either `x-transport` or their server bindings. They are never classified by a name prefix.
- Domain events are channels tagged `x-transport: outbox | in-process`, keyed by `address`.
- `--check` writes nothing and exits 1 on a mismatch.
- Lookups use `Object.hasOwn` guards on `Record` indexes. Those lookups return `'unknown'` or `undefined` for an undeclared name, not a TypeError, and the guards satisfy `no-unnecessary-condition`.
- Exports the repo doesn't use are harmless: they are tree-shaken in the frontend and type-only in the backend.
