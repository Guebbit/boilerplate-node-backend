---
source: shared/contracts/spectral.yaml
source_sha256: 71fa57e62848b3035f17e6b1887bec0af05bd9b59089c559bdae7b4216ce5fe8
context_sha256: a679a526cbde4b23c38bccc16b7fd82ab4b840fa2d1dea1f95aa53bd29d6a222
generated_at: 2026-12-29T05:58:50.795197+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.yaml

## Purpose
Spectral lint ruleset for the project's OpenAPI 3.1 contracts. It extends `spectral:oas` and adds house rules for security declarations, error bodies, naming, date formats, nullability and string length bounds. Its aim is to catch contract drift that tools would otherwise ignore without complaint.

## Key elements
- **Quality gates**: `operation-operationId` and `operation-tags` are set to `error`.
- **`oas3-operation-security-defined: off`**: Disabled because Spectral's rule is 3.0-shaped and warns on every operation that lists role names in a bearer requirement (for example `bearerAuth: [admin]`). The upstream issue is still open.
- **`operation-security-declared`**: Every operation must have a `security` field. `[]` means public.
- **`no-nullable-keyword`**: Rejects the 3.0 `nullable` keyword. It tells authors to write `type: [X, 'null']` or `oneOf` with `{ type: 'null' }`. Properties literally named `nullable` under `properties` are exempt.
- **`no-refs-typo`**: Flags `$refs` where `$ref` was meant.
- **`error-responses-are-problem-json`**: A 4xx/5xx `content` block may only contain `application/problem+json`. A response with `x-not-problem: true` is exempt.
- **`error-responses-have-a-body`**: A 4xx/5xx response must declare `content`. It uses the same `x-not-problem` opt-out and is separate from the rule above to avoid duplicate reports.
- **`success-body-is-not-an-array`**: A 2xx `application/json` schema must not have `type: array`.
- **`date-fields-have-format`**: A string property whose name ends in `At` or `Date` needs `format: date` or `date-time`. It also passes if the schema has `allOf` or `oneOf`, where the shared schema owns the format.
- **`verb-replace-is-put` / `verb-update-is-patch`**: An `operationId` starting with `replace` must be on PUT, and one starting with `update` must be on PATCH.
- **`operation-id-no-http-verb-prefix` / `operation-id-camel-case`**: An `operationId` must not start with `post`, `put` or `patch` followed by a capital letter, and it must be camelCase.
- **Request and response schema naming rules** (four rules): Schema names ending in `Request` or `Response` must be PascalCase and must not start with `Post`, `Put`, `Patch` or `Get`.
- **`parameter-name-camel-case`**: Names under `components.parameters` must be camelCase. `in: header` parameters are excluded because headers are hyphenated on the wire.
- **`string-declares-max-length`**: A string in a request body or parameter must declare `maxLength`. The shown content applies this to `requestBody` schemas. Exemptions include enums, fixed-length formats, `format: binary` file parts, and composed schemas (`allOf`/`oneOf`/`anyOf`). `pattern`, `email` and `uri` are not exemptions. The rule text is cut off in the content shown here, so the rest is not described.

## Relationships
- `src/modules/locales/openapi.yaml` and `src/modules/observability/openapi.yaml` are module contracts. The rules target the `paths` and `components` structure these files use.
- The observability contract is the kind of file the `x-not-problem` opt-out is meant for, for example a Prometheus text scrape failure or a probe's empty 503. This comes from the comments in the ruleset.
- `shared/contracts/spectral.modules.yaml` is a sibling Spectral config. The content shown does not say how the two relate.

## Notes
- Several rules point to files outside this one. `scripts/contracts/permission-security.ts` relies on role names in bearer requirements. `scripts/contracts/installed-schemes.ts` drops scheme names that no installed module declares. `docs/reference/field-limits.md` lists `maxLength` values by kind.
- A misspelt scheme name is dropped silently at bundle time, so review is the only check for it.
- Rule messages and comments cite Zalando guidelines 110 and 176 and RFC 9457. This is a house subset, not the whole Zalando ruleset.
- The `nullable` rule uses `schema: { not: {} }` so that any value is rejected.
- Each `verb-*` rule's `given` selects only offenders, so a match always means real drift.
