---
source: shared/contracts/spectral.yaml
source_sha256: 71fa57e62848b3035f17e6b1887bec0af05bd9b59089c559bdae7b4216ce5fe8
context_sha256: 0b6adbc762a1576ea31f625b09c7ad5e76dd23d42819c0687891a2df6b57910a
generated_at: 2026-12-29T05:11:53.834178+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.yaml

## Purpose
The Spectral lint ruleset for the project's OpenAPI 3.1 contract. It extends `spectral:oas` and adds house rules that enforce operation metadata, security declarations, error and success body shapes, naming conventions and field-level constraints. Each rule is a contract lint with `severity: error`.

## Key elements
- **Built-in quality gates:** `operation-operationId` and `operation-tags` are set to `error`.
- **`oas3-operation-security-defined: off`:** Spectral's rule is 3.0-shaped and warns on every operation that lists role names in a bearer requirement (`bearerAuth: [admin]`). It stays off until Spectral ships a 3.1 fix.
- **`operation-security-declared`:** Every operation must have a `security` field. `[]` means public.
- **`no-nullable-keyword`:** Rejects the 3.0 `nullable` keyword, which 3.1 tools ignore silently. The rule exempts a property that is literally named `nullable`. The fix is `type: [X, 'null']` or `oneOf` with `{type: 'null'}`.
- **`no-refs-typo`:** Flags `$refs` where `$ref` was meant.
- **`error-responses-are-problem-json`:** A 4xx/5xx `content` may contain only `application/problem+json`.
- **`error-responses-have-a-body`:** A 4xx/5xx response must declare `content`. This is a separate rule so hits are not reported twice.
  - Both rules are skipped when the response sets `x-not-problem: true`.
- **`success-body-is-not-an-array`:** A 2xx `application/json` schema may not have `type: array`.
- **`date-fields-have-format`:** A string property whose name ends in `At` or `Date` needs `format: date` or `date-time`. A schema using `allOf` or `oneOf` is accepted instead.
- **`verb-replace-is-put` / `verb-update-is-patch`:** An `operationId` starting with `replace` must be on PUT. One starting with `update` must be on PATCH.
- **`operation-id-no-http-verb-prefix` / `operation-id-camel-case`:** An `operationId` may not start with `post`, `put` or `patch` followed by a capital letter, and must be camelCase.
- **Schema naming rules:** `request-schema-*` and `response-schema-*` forbid a leading `Post`, `Put`, `Patch` or `Get`. They also require PascalCase names ending in `Request` or `Response`.
- **`parameter-name-camel-case`:** Applies to `components.parameters` names. Header parameters are excluded because headers are hyphenated on the wire.
- **`string-declares-max-length`:** Strings reachable from a request must declare `maxLength`. Exempt: enums, fixed-length formats (`date`, `date-time`, `uuid`, `time`), binary file parts, and composed schemas (`allOf`/`oneOf`/`anyOf`). The rule's `given` selectors begin with request bodies, and the rest of the file is not visible here.

## Relationships
- `shared/contracts/openapi.root.yaml` and `shared/contracts/spectral.modules.yaml` sit beside this file in the contracts folder. They are likely the lint targets and a module-level companion ruleset. Neither is shown here.
- `scripts/audit/api-http/SKILL.md` and `scripts/audit/api-standards.yaml` are audit-side neighbors. The visible content does not show how they use this file.
- Comments refer to `scripts/contracts/permission-security.ts`, which relies on role names in bearer requirements. They also refer to `scripts/contracts/installed-schemes.ts`, which drops security scheme names that no installed module declares.
- Comments point to `docs/reference/field-limits.md` for `maxLength` values by kind.

## Notes
- A misspelt scheme name is dropped silently at bundle time, so review has to catch it. The lint will not.
- Several rules cite guidelines in their comments: RFC 9457 for problem documents, and Zalando guidelines 110 and 176.
- The comments describe this as a house ruleset, not the full Zalando ruleset.
