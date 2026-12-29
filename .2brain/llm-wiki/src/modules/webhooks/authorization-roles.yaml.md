---
source: src/modules/webhooks/authorization-roles.yaml
source_sha256: 506f17c201391454301cec1a1ac2f827af44ec1a1e76a6ed614e7b9ba734f64d
context_sha256: 1624891531278cadfa0aae9300c5d4ad44185ae3228654817e7c20d01e33d683
generated_at: 2026-12-29T06:38:22.502245+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/authorization-roles.yaml

## Purpose
Declares which authorization permissions the webhooks module grants to each role. Its entries are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.

## Key elements
- `grants`: top-level map of role name to a list of permission names.
- `grants.manager`: `WebhookDisplay`, `WebhookManagement`, `WebhookSecretDisplay`.
- `grants.admin`: `WebhookDisplay`, `WebhookManagement`, `WebhookSecretDisplay`.

## Relationships
- `shared/rules/authorization-roles.root.yaml`: the shared roles file. This module's grants are merged into the generated roles file. The root file's exact role in that merge isn't visible here.
- `src/modules/webhooks/authorization.yaml`: the sibling file in the same module. The permission names granted here (`WebhookDisplay`, `WebhookManagement`, `WebhookSecretDisplay`) are presumably defined there. This file doesn't show that.

## Notes
- The generated file is the merge target, so edit this source file and rerun `npm run regenerate`. Don't edit the generated output.
- `manager` and `admin` currently get identical permission sets from this module.
