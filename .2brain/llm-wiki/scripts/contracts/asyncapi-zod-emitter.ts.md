---
source: scripts/contracts/asyncapi-zod-emitter.ts
source_sha256: 052905d039946f63ab012ae77690517f06b11e57dd77e8d20f594e28f8f31e6f
context_sha256: a94bac289483439f7bca3dea0559897d0eb33aa390b542eaa3894b8498cf2943
generated_at: 2026-12-29T05:50:38.299316+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-zod-emitter.ts

## Purpose
The Zod half of the AsyncAPI type generator. It takes one `components.schemas` entry and returns the source text of its runtime Zod validator. It reads no files, so tests can call it directly. It also refuses any JSON Schema keyword it can't render, so a contract change can't silently weaken validation.

## Key elements
- `JsonSchema` (interface): the subset of JSON Schema keywords the emitter understands (`$ref`, `type`, `enum`, `oneOf`, `discriminator`, `required`, `properties`, `items`, `additionalProperties`, `pattern`, `format`, length/min/max bounds).
- `toPascalCase(value)`: turns source names into sanitized `PascalCase` identifiers.
- `lastRefSegment(reference)`: returns the last path segment of a `$ref` unmodified. This is the exact key used under `servers` or `components.messages`.
- `refToTypeName(reference)`: `toPascalCase(lastRefSegment(ref))`, the generated type name for a referenced model.
- `RENDERED_BY_TYPE`, `ANNOTATIONS`, `STRING_FORMATS` (internal tables):
  - `RENDERED_BY_TYPE` lists the keywords rendered for each `type`.
  - `ANNOTATIONS` holds the keywords that are ignored: `title`, `description`, `examples`.
  - `STRING_FORMATS` maps `email`, `date-time` (with `offset: true`) and `date` to Zod validators.
- `renderedOn`, `halfRendered`, `refuseUnrendered` (internal): work out which keywords a node actually renders. They throw `[asyncapi] <path>: the Zod emitter does not render ...` for any keyword that would otherwise be dropped. Annotations and `x-*` keys pass.
- `stringExpression`: renders a string node as the format validator or `z.string()`, followed by `.regex(...)` (Unicode-mode, not anchored), `.min` and `.max`. It throws on an unknown `format`.
- `zodExpression(schema, at, depth, tolerant)`: the recursive renderer. Its output by node type:
  - `$ref` gives `<Name>Schema`.
  - `enum` gives `z.enum`.
  - `oneOf` gives `z.discriminatedUnion` when a `discriminator` is present, otherwise `z.union`.
  - Strings, numbers and integers, booleans, and arrays (`z.unknown()` when `items` is absent) render directly.
  - An object without `properties` becomes `z.record(z.string(), …)`. The value type is `additionalProperties` if it is a schema, otherwise `z.unknown()`.
  - An object with `properties` becomes `z.object({...})`, with `.optional()` on any field not in `required`.
  - Any other node throws.
- The file continues past what was shown. The final exported function renders every `components.schemas` entry (`renderZodSchemas`, referenced in the `JsonSchema` docs), but its body was not visible here.

## Relationships
- `scripts/contracts/generate-asyncapi-types.ts`: the generator that consumes this module. Its comments reference this file's helpers. It uses `lastRefSegment` for server and message lookups, and its `queuePayloadSchemaNames` decides when `tolerant` is set.
- `tests/unit/scripts/contracts/asyncapi-zod-emitter.test.ts`: the unit test for this module. It can call the emitter because the emitter does no file I/O.

## Notes
- **Tolerant mode:** inside a queue payload's schema tree, `additionalProperties: false` is *not* turned into `.strict()`. Zod's default drops unknown keys, so a producer adding a field doesn't reject the whole message. Everywhere else it emits `.strict()`.
- **Hand indentation:** object output is indented by hand, using four spaces per `depth`. The generated file is in `.prettierignore`, because the freshness check compares the generator's bytes to the committed file and a second formatter would make that check fail.
- **Member order:** `oneOf` members are emitted inline as references to `const`s, which aren't hoisted. A contract must therefore list members before the union that uses them.
- **Keyword-only `required`:** a `required` name that `properties` doesn't declare is refused. So is `additionalProperties: false` on an object with no `properties`, and a typed `additionalProperties` alongside `properties`.
- **Pattern anchoring:** patterns are not anchored, so each contract pattern carries its own `^…$`.
