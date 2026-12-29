---
source: scripts/contracts/generate-asyncapi-types.ts
source_sha256: 62acfa273e70fef088e277ba2befa66659034dbba324c4bd286528925e7b2497
context_sha256: dd89213ad90bd9d0b9ef4a650fc0f86673cd711a6c0e5ab13e93e8029014d394
generated_at: 2026-12-29T05:51:18.943811+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-asyncapi-types.ts

## Purpose

A CLI script that generates the TypeScript realtime contract types (`src/types/asyncapi.generated.ts`) from the bundled `asyncapi.yaml`, using Modelina. It is a shared script that exists in two copies, one per repo (frontend and backend), and the copies differ. This copy also emits queue-payload Zod validators through `asyncapi-zod-emitter.ts`. The frontend copy instead emits an inlined-JSON-Schema map for runtime SSE-frame validation. Fixes to the shared machinery have to be applied to both copies by hand.

Usage: `tsx scripts/contracts/generate-asyncapi-types.ts --out <path> [--check]`

## Key elements

- `INPUT`: the absolute path of the root `asyncapi.yaml` (never a module fragment), resolved from `REPO_ROOT`.
- `OUTPUT`: the file to generate, taken from `--out` via `requiredPath`.
- `AsyncApiChannel`, `AsyncApiMessage`, `AsyncApiServer`, `AsyncApiDocument`: minimal typings of the parts of an AsyncAPI 3.0 document the script reads. The channel fields read are `address`, `messages`, `servers` and the `x-transport` extension (`sse`, `outbox` or `in-process`).
- `resolveMessagePayloadType(messageName, messages)`: returns the payload type name a message resolves to, or `'unknown'` if the message is undeclared or has no payload `$ref`. The SSE payload map and the message alias declarations both use it, so neither can name a type the other dropped.
- `collectChannelMessageEntries(channels, messages, select)`: returns sorted `{ channelName, messageType }` entries for the channels a predicate selects. The channel name is `address` when set, otherwise the channel key.
- `channelProtocols(channel, servers)`: lists the protocols of the servers a channel explicitly binds to.
- `channelPayloadSchemaNames(channel, messages)`: lists the resolved payload schema names for a channel, dropping `'unknown'`.
- `renderLiteralArray`: renders `export const X = [...] as const`.
- `renderPayloadMap`: renders a name-to-payload-type interface.
- `renderDomainEventSchemas`: renders `DOMAIN_EVENT_SCHEMAS`, which maps each event name to `<Payload>Schema`. It is typed `satisfies { [TName in DomainEventName]: z.ZodType<DomainEventMap[TName]> }`, so a schema that stops matching its interface fails to compile.
- `toConstantKey(channelName, prefix)`: turns a channel name into a SCREAMING_SNAKE key for a namespace constant, for example `observability.metrics.snapshot` becomes `METRICS_SNAPSHOT`.

The script also generates the following (the visible part of the file is cut off before this logic):
- payload interfaces
- message aliases
- per-namespace channel constants and unions
- SSE event name and payload maps
- the domain-event name list, payload map and validators

## Relationships

- `scripts/cli.ts`: provides `requiredPath`, which parses `--out`.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, which locates `asyncapi.yaml` and anchors the output path.
- `scripts/contracts/asyncapi-zod-emitter.ts`: provides `lastRefSegment`, `refToTypeName`, `toPascalCase`, `renderZodSchemas` and the `JsonSchema` type. It supplies the `$ref` naming helpers and the Zod rendering.
- `scripts/contracts/generated-file.ts`: provides `writeOrCheck`, which implements writing the output versus `--check`.

## Notes

- Schemas marked `x-openapi-schema: <Name>` are imported from the REST models rather than declared again. Only that marker decides.
- The backend generates from the whole contract, and the frontend from the public subset. Only the backend output carries queue payloads.
- Domain events are channels tagged `x-transport: outbox | in-process` and are keyed by `address`. The channel key is `domain.<event>`.
- `--check` writes nothing and exits 1 on a mismatch.
- Channels are selected by declared transport or server binding, never by name prefix.
- The `Object.hasOwn` guards are deliberate. Indexing a `Record<string, T>` looks always-present to TypeScript, so `no-unnecessary-condition` rejects a nullish check, yet a document can `$ref` a message or server it never declared.
- A channel with no `servers` binds to every server in AsyncAPI 3.0. `channelProtocols` returns an empty result for it instead of guessing.
- Unused exports are harmless: they are tree-shaken in one repo and type-only in the other.
