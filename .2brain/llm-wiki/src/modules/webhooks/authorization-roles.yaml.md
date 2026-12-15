---
source: src/modules/webhooks/authorization-roles.yaml
source_sha256: f4e28804a0e811975b51bd7beabe18fe64a1de3db5d7b13784d0c299c38c0c9a
context_sha256: dd2879c0b6b3c98271e07687e8a9ff9ba7fdc910c6f5a96b983d7b6b4bcc90cf
generated_at: 2026-12-14T12:33:51.851878+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/authorization-roles.yaml

## Purpose
Declares which authorization grants each role holds for the webhooks module. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The header points to `docs/understand/authorization-model.md` for the broader model.

## Key elements
- `grants`: the top-level map from role name to a list of grants.
- `grants.manager`: `WebhookDisplay`, `WebhookManagement`.
- `grants.admin`: `WebhookDisplay`, `WebhookManagement`.

## Relationships
- Sits next to `src/modules/webhooks/authorization.yaml` in the same module. The grant names listed here (`WebhookDisplay`, `WebhookManagement`) are presumably defined there, but this file doesn't show that.

## Notes
- The merged output is generated (`shared/rules/authorization-roles.generated.yaml`), so edit this source file and rerun `npm run regenerate`. Don't edit the generated file by hand.
- `manager` and `admin` currently hold identical grants.
