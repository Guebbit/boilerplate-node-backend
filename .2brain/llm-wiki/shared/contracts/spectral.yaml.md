---
source: shared/contracts/spectral.yaml
source_sha256: 63083415b151b871cb57df45a6a46fdfc450320649d6189d066ce527ef10c221
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:26:39.059694+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.yaml

## Purpose
Spectral lint configuration for the project's OpenAPI 3.1 contracts. It extends the built-in `spectral:oas` ruleset and adds house rules. These rules enforce a declared security posture, problem-document error bodies, naming conventions, and bounded request strings.

## Key elements
- **Quality gates:** `operation-operationId` and `operation-tags` are set to `error`.
- **`oas3-operation-security-defined: off`:** Spectral's rule is 3.0-shaped and warns on role names in bearer requirements (e.g. `bearerAuth: [admin]`). See Spectral issue 2643, which is still open.
- **`operation-security-declared`:** Every operation must have `security`. Use `[]` for a public operation.
- **`no-nullable-keyword`:** Rejects the 3.0 `nullable` keyword. A property named `nullable` under `properties` is exempt. In 3.1, write `type: [X, 'null']` or `oneOf` with `{ type: 'null' }`.
- **`no-refs-typo`:** Flags `$refs` where `$ref` was meant.
- **`error-responses-are-problem-json`:** A 4xx/5xx response may declare only `application/problem+json` content.
- **`error-responses-have-a-body`:** A 4xx/5xx response must declare `content`. This is a separate rule so hits aren't reported twice. Both error-response rules can be bypassed per response with `x-not-problem: true`.
- **`success-body-is-not-an-array`:** A 2xx `application/json` schema may not have `type: array`.
- **`date-fields-have-format`:** A string property named `*At` or `*Date` needs `format: date` or `date-time`. It can instead use `allOf` or `oneOf`, or be a `$ref`.
- **`verb-replace-is-put` / `verb-update-is-patch`:** An `operationId` starting with `replace` must be on a PUT operation. One starting with `update` must be on a PATCH operation.
- **`operation-id-no-http-verb-prefix` / `operation-id-camel-case`:** `operationId` must not start with `post`, `put` or `patch` followed by an uppercase letter. It must also be camelCase.
- **Schema naming rules:** `request-schema-*` and `response-schema-*` reject `Post/Put/Patch/Get` prefixes on `*Request` and `*Response` names. They also require PascalCase.
- **`parameter-name-camel-case`:** Applies to `components.parameters`, excluding `in: header`, since headers are hyphenated on the wire.
- **`string-declares-max-length`:** A string reachable from a request must declare `maxLength`. It is `error` severity and selects schemas under `requestBody.content[*].schema`, and possibly more. The config shown here is cut off partway through its `given` list. Exemptions include `enum`, fixed-length formats (`date`, `date-time`, `uuid`, `time`), `format: binary`, and composed schemas (`allOf`/`oneOf`/`anyOf`). `pattern`, `format: email` and `format: uri` alone do not exempt a string. The rule's description points to `docs/reference/field-limits.md` for per-kind values.

## Relationships
No dependency-graph neighbors. This file is standalone configuration and has no code-level interactions with other files in the graph.

## Notes
- All custom rules are `error` severity.
- Several rules cite Zalando guidelines (110, 176) and RFC 9457, but the file calls them house rules, not the full Zalando ruleset.
- Re-enable `oas3-operation-security-defined` once Spectral ships the 3.1 fix.
- `nullable` is silently ignored by 3.1 tooling, which is why it is banned outright.
