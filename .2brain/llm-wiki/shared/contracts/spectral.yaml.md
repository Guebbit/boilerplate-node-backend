---
source: shared/contracts/spectral.yaml
source_sha256: 63083415b151b871cb57df45a6a46fdfc450320649d6189d066ce527ef10c221
context_sha256: b9d059d26bc4e4e931413d32fd1a08492c182dd60c381876340a3da8ab5b9364
generated_at: 2026-12-14T07:31:52.042712+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.yaml

## Purpose
Spectral lint configuration for the project's OpenAPI 3.1 contract. It extends the built-in `spectral:oas` ruleset and layers house rules on top, covering quality gates, security declarations, 3.1-specific pitfalls, error and success body shapes, naming conventions, and request string limits. It exists so that contract drift is caught mechanically rather than in review.

## Key elements
- **Built-in tweaks**: `operation-operationId` and `operation-tags` are set to `error`. `oas3-operation-security-defined` is turned `off` because of an open Spectral bug (issue 2643) with role names in bearer requirements.
- **`operation-security-declared`**: every operation (get/put/post/patch/delete) must have a `security` field. `[]` marks a deliberately public operation.
- **`no-nullable-keyword`**: bans the 3.0 `nullable` keyword, which 3.1 tools silently ignore. A property literally named `nullable` under `properties` is exempt.
- **`no-refs-typo`**: flags `$refs` where `$ref` was meant.
- **`error-responses-are-problem-json`**: 4xx/5xx `content` may only be `application/problem+json`. `x-not-problem: true` opts a response out.
- **`error-responses-have-a-body`**: 4xx/5xx responses must declare `content`. It is a separate rule to avoid double reporting, and it honors the same `x-not-problem` opt-out.
- **`success-body-is-not-an-array`**: a 2xx `application/json` schema may not have `type: array`.
- **`date-fields-have-format`**: string properties named `*At` or `*Date` need `format: date` or `date-time`. A schema with `allOf` or `oneOf` is accepted, because the shared schema carries the format.
- **`verb-replace-is-put` / `verb-update-is-patch`**: an operationId starting with `replace` must be on PUT, and one starting with `update` must be on PATCH.
- **`operation-id-no-http-verb-prefix` / `operation-id-camel-case`**: operationIds must not start with `post`, `put` or `patch` followed by a capital letter, and must be camelCase.
- **Schema naming rules**: `request-schema-*` and `response-schema-*` forbid `Post`/`Put`/`Patch`/`Get` prefixes on `*Request` and `*Response` schema names, and require PascalCase.
- **`parameter-name-camel-case`**: component parameter names must be camelCase. `in: header` parameters are excluded because headers are conventionally hyphenated.
- **`string-declares-max-length`**: strings reachable from request bodies and parameters must declare `maxLength`. Exemptions include enums, fixed-length formats (`date`, `date-time`, `uuid`, `time`), binary file parts, and composed schemas. `pattern`, `format: email` and `format: uri` alone do not exempt a string. The rule's remaining definition is not covered here.

## Relationships
- `shared/contracts/spectral.modules.yaml` is the only graph neighbor. It sits alongside this file in the same directory, and the content shown here does not reveal how the two are connected.

## Notes
- Every rule is `severity: error`.
- Several rules cite Zalando API guidelines (110 and 176) and RFC 9457, but they are house rules, not the full Zalando ruleset.
- The `x-not-problem: true` extension is the escape hatch for non-JSON error answers, such as Prometheus text or an empty 503.
- The disabled `oas3-operation-security-defined` should be re-enabled once Spectral ships the 3.1 fix. Comments in the file point to `scripts/contracts/permission-security.ts`, which relies on role names in bearer requirements, and to `tests/cross-cutting/identity-guards-follow-the-spec.test.ts`, which covers the scheme-name typo check the disabled rule would otherwise provide.
- Comments also point to `docs/reference/field-limits.md` for per-kind `maxLength` values.
