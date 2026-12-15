---
source: src/modules/locales/authorization.yaml
source_sha256: 7600abc359fd603040ad05aedb2c79c45a89f3e177bef5884fb90fc39592bca3
context_sha256: 266e53fa846fa9a549d5a37a216c6ea5934f3a7df2977ae8ca8503e468c125b5
generated_at: 2026-12-14T11:52:30.601727+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/authorization.yaml

## Purpose
Declares the permission model for the `locales` module. It defines the individual authorization rules (action on the `Locale` subject) and groups them into named sets that can be assigned together.

## Key elements
- **`rules`**: five tenant-scoped rules on subject `Locale`, module `locales`:
  - `read:Locale`: reads active locales and their dictionaries (the storefront view). It carries the condition `active: true`.
  - `display:Locale`: reads every locale regardless of publish state, so staff can see draft languages. It has no condition.
  - `create:Locale`: adds a locale.
  - `update:Locale`: changes a locale or one of its entries.
  - `delete:Locale`: removes a locale or one of its entries.
- **`sets`**: named bundles of rules, each tagged with `module: locales`:
  - `LocaleStorefront`: `read:Locale`.
  - `LocaleDisplay`: `display:Locale`.
  - `LocaleManagement`: `create:Locale`, `update:Locale` and `delete:Locale`.

## Relationships
- `authorization-roles.yaml` is the neighboring file in the same directory. Judging by the name, it assigns roles to these rules or sets. The content here does not show how it references them.
- `openapi.yaml` is the neighboring API spec for the module. This file does not reference it directly.

## Notes
- Rules are referenced in sets with an `action:Subject` string, such as `read:Locale`.
- `read` and `display` are separate. `read` is limited to active locales by its condition, and `display` is the unrestricted variant for seeing drafts.
- `LocaleManagement` does not include `display` or `read`. Anyone managing locales needs `LocaleDisplay` as well to see draft locales.
