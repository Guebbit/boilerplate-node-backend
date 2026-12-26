---
source: src/modules/locales/authorization.yaml
source_sha256: 75b40593de68483ee5cb2500d76fd5ba78ccac9649339f0c6acf1a1efa5d2bd7
context_sha256: cbeb0f709f0aa70ced08e9b90999f1dc9ffd7c047e2530525ab6a59623062282
generated_at: 2026-12-25T00:21:09.595574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `locales` module. It defines which actions can be performed on the `Locale` subject and groups those actions into named sets that can be assigned to roles.

## Key elements
- **`rules`**: five tenant-scoped rules on the `Locale` subject, all in module `locales`:
  - `read`: reads active locales and their dictionaries (the storefront view). It carries the condition `active: true`.
  - `readAll`: reads every locale regardless of publish state, so staff can see draft languages.
  - `create`: adds a locale.
  - `update`: changes a locale or one of its entries.
  - `delete`: removes a locale or one of its entries.
- **`sets`**: named bundles of rules, referenced as `action:Subject`:
  - `LocaleStorefront`: `read:Locale`.
  - `LocaleDisplay`: `readAll:Locale`.
  - `LocaleManagement`: `create:Locale`, `update:Locale` and `delete:Locale`.

## Relationships
- `src/modules/locales/authorization-roles.yaml` is the sibling file in the same module. Roles there would presumably grant the sets defined here, but this file doesn't show that.
- `shared/authorization-keys.generated.yaml` is a generated file in a shared location. It presumably collects authorization keys from module files like this one, but this file doesn't show that.

## Notes
- `read` and `readAll` are separate rules. `read` is limited to active locales by its condition, while `readAll` has no condition. Staff who need drafts need `LocaleDisplay` in addition to, or instead of, `LocaleStorefront`.
- `LocaleManagement` contains no read rule, so it does not grant visibility on its own.
- Every rule is `scope: tenant`.
