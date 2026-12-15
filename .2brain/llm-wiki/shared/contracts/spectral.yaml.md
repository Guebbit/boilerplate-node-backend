---
source: shared/contracts/spectral.yaml
source_sha256: 63083415b151b871cb57df45a6a46fdfc450320649d6189d066ce527ef10c221
context_sha256: 48b28736bc06e3261a5037cb2d14f4ff43aaac1e045b64e35d9e363af3eccdcf
generated_at: 2026-12-14T10:21:28.286084+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.yaml

## Purpose
Spectral lint ruleset for the project's OpenAPI 3.1 contracts. It extends `spectral:oas` and layers on house rules for operation metadata, error and success body shapes, naming conventions, and field-level quality (dates, string length). Violations are mostly set to `error`, so the ruleset works as a contract gate.

## Key elements
- **Built-in rules**: `operation-operationId` and `operation-tags` are errors. `oas3-operation-security-defined` is turned off because Spectral's 3.0-shaped rule warns on role names in bearer requirements (`bearerAuth: [admin]`, which 3.1 allows). The scheme-name typo check it would also do is covered elsewhere, by a test the file's comments name.
- **`operation-security-declared`**: every operation (get/put/post/patch/delete) must have a `security` field. `[]` means public on purpose.
- **`no-nullable-keyword`**: bans the 3.0 `nullable` keyword (a property literally named `nullable` under `properties` is exempt). Use `type: [X, 'null']` or `oneOf` with `{ type: 'null' }`.
- **`no-refs-typo`**: flags `$refs` where `$ref` was meant.
- **`error-responses-are-problem-json`**: 4xx/5xx content must be only `application/problem+json`. `x-not-problem: true` opts a response out.
- **`error-responses-have-a-body`**: 4xx/5xx responses must declare `content`. It is a separate rule so each hit is not reported twice.
- **`success-body-is-not-an-array`**: a 2xx `application/json` schema must not have `type: array`.
- **`date-fields-have-format`**: string properties named `*At` or `*Date` need `format: date` or `date-time`. A schema with `allOf` or `oneOf` also passes.
- **`verb-replace-is-put` / `verb-update-is-patch`**: an operationId starting with `replace` must be PUT, and one starting with `update` must be PATCH.
- **`operation-id-no-http-verb-prefix`**: operationIds must not start with `post`, `put` or `patch` followed by an uppercase letter.
- **`operation-id-camel-case`**: operationIds must be camelCase.
- **Schema naming rules**: `request-schema-*` and `response-schema-*` forbid a Post/Put/Patch/Get prefix on `*Request` and `*Response` component schemas. They also require PascalCase for those names.
- **`parameter-name-camel-case`**: component parameter names must be camelCase. Header parameters are exempt because headers are hyphenated on the wire.
- **`string-declares-max-length`**: strings reachable from a request must declare `maxLength`. Exempt are enums, fixed-length formats (`date`, `date-time`, `uuid`, `time`), `format: binary`, and composed schemas (`allOf`/`oneOf`/`anyOf`). `pattern`, `format: email` and `format: uri` do not count as exemptions. The rule is checked on request bodies and parameters, not responses. The shown part of the file does not include the rest of the rule or anything after it.

## Relationships
- Sits beside `shared/contracts/spectral.asyncapi.names.yaml` and `shared/contracts/spectral.modules.yaml` in the same contracts directory, as part of the Spectral lint configuration set. Only this file's own rules are visible here, so any link to those two files is not shown.

## Notes
- The `x-not-problem: true` extension is the escape hatch for deliberately non-JSON or empty error answers, such as Prometheus text or a probe's empty 503.
- Several rules are built to select only offenders (for example the `verb-*` rules use `falsy` on `operationId`), so any hit is a real violation.
- Re-enable `oas3-operation-security-defined` once Spectral ships a 3.1 fix (issue #2643).
