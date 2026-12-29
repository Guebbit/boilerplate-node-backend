---
source: scripts/contracts/asyncapi-zod-emitter.ts
source_sha256: 052905d039946f63ab012ae77690517f06b11e57dd77e8d20f594e28f8f31e6f
context_sha256: a94bac289483439f7bca3dea0559897d0eb33aa390b542eaa3894b8498cf2943
generated_at: 2026-12-29T05:03:51.247052+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-zod-emitter.ts

## Purpose
The Zod half of the AsyncAPI type generator. It takes one `components.schemas` entry (a JSON Schema node) and returns the source text of its runtime Zod validator. It reads no files, so tests can call it directly. It refuses any schema keyword it can't render, so a contract change can't silently weaken validation.

## Key elements
- `JsonSchema` (interface): the JSON Schema keywords the emitter understands (`$ref`, `type`, `enum`, `oneOf`, `discriminator`, `required`, `properties`, `items`, `additionalProperties`, `pattern`, `format`, length/range bounds, item bounds).
- `toPascalCase(value)`: turns arbitrary source names into a `PascalCase` identifier.
- `lastRefSegment(reference)`: returns the raw last path segment of a `$ref`. The generator also uses it to look up servers and messages by their exact key.
- `refToTypeName(reference)`: returns the `PascalCase` type name for a `$ref`. `$ref` nodes render as `<TypeName>Schema`.
- `zodExpression(schema, at, depth, tolerant)`: the recursive renderer for one node. It handles:
  - `$ref`
  - `enum` → `z.enum`
  - `oneOf` → `z.discriminatedUnion` when a `discriminator` is set, otherwise `z.union`
  - string, number/integer, boolean, array and object nodes
  - an object with no `properties` → `z.record(z.string(), …)`
  - an object with `properties` → `z.object({...})`, with `.optional()` on fields not in `required`
- `stringExpression`: builds a string validator from `format`, `pattern`, `minLength` and `maxLength`.
- `refuseUnrendered`, `renderedOn`, `halfRendered`: the refusal logic. A keyword is rejected if it isn't rendered for the node's shape, unless it is an annotation (`title`, `description`, `examples`) or starts with `x-`. Partly rendered object shapes are also rejected.
- `renderZodSchemas`: the exported entry point that renders every `components.schemas` entry. Its body falls outside the visible part of the file, so this page doesn't describe it.

## Relationships
- `scripts/contracts/generate-asyncapi-types.ts`: the generator that consumes this emitter. Comments say it uses `lastRefSegment` for server and message lookups. They also say it decides which schemas belong to a queue payload (`queuePayloadSchemaNames`), which sets the `tolerant` flag.
- `tests/unit/scripts/contracts/asyncapi-zod-emitter.test.ts`: unit tests for the emitter. The module exists in this pure form so tests can call it.

## Notes
- **Tolerant mode:** inside a queue payload's schema tree, `additionalProperties: false` does not emit `.strict()`. Zod's default then drops unknown keys, a tolerant-reader (Postel's law) policy. Everywhere else it emits `.strict()`.
- **Unsupported input throws:** unknown keywords, formats outside `STRING_FORMATS` (`email`, `date-time`, `date`) and unsupported node types all raise errors that name the node path. A `pattern` that doesn't compile throws a `SyntaxError`.
- **Patterns:** compiled with the `u` flag and not anchored. Each contract pattern must carry its own `^…$`.
- **Union order:** `oneOf` members must be defined before the union, because `const` is not hoisted. Contracts must list them first.
- **Hand-indented output:** the generated file is in `.prettierignore`. The freshness check compares the generator's bytes to the committed file, so a second formatter would make it fail.
- **Array items:** an array without `items` renders `z.array(z.unknown())`.
