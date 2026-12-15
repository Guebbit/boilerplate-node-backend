---
source: src/modules/locales/authorization-roles.yaml
source_sha256: 17fecc6f43b9108cf22ba294132954d22d599bd992f9cbdc10417e577caf142e
context_sha256: 6f2070b9be9d52d397635f7ac616d0f2b731988f88eb89ae1bbf9b937928eb88
generated_at: 2026-12-14T11:52:25.837146+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/authorization-roles.yaml

## Purpose
Declares which authorization grants the locales module gives to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. Background is in `docs/understand/authorization-model.md`.

## Key elements
- `grants`: the top-level map from role or audience name to a list of grant names.
- `manager`, `editor`, `admin`: each holds `LocaleDisplay` and `LocaleManagement`.
- `guest`, `unverified`, `customer`: each holds `LocaleStorefront`.

## Relationships
- `src/modules/locales/authorization.yaml` is the neighboring file in the same module. The grant names used here (`LocaleDisplay`, `LocaleManagement`, `LocaleStorefront`) are presumably defined there, but this file doesn't show that.

## Notes
- The header comment says the output is merged into a generated file. Edit this source file and re-run `npm run regenerate` instead of editing `shared/rules/authorization-roles.generated.yaml`.
- Management access (`LocaleManagement`) goes only to `manager`, `editor` and `admin`. Storefront-facing audiences (`guest`, `unverified`, `customer`) get only `LocaleStorefront`.
