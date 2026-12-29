---
source: src/modules/locales/authorization.yaml
source_sha256: 75b40593de68483ee5cb2500d76fd5ba78ccac9649339f0c6acf1a1efa5d2bd7
context_sha256: d8329d43de17a0c470a1d9c7e4260670fbef01fca081eb57b262698acb96c88b
generated_at: 2026-12-29T06:28:58.824282+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `locales` module. It defines which actions can be performed on the `Locale` subject, and groups those actions into named sets that can be assigned to roles.

## Key elements
- **`rules`**: five tenant-scoped rules on subject `Locale`, module `locales`:
  - `read`: read active locales and their dictionaries (the storefront view). It carries the condition `active: true`.
  - `readAll`: read every locale regardless of publish state, so staff can see draft languages.
  - `create`: add a locale.
  - `update`: change a locale or one of its entries.
  - `delete`: remove a locale or one of its entries.
- **`sets`**: named bundles of rules, referenced as `action:Subject`:
  - `LocaleStorefront`: `read:Locale`.
  - `LocaleDisplay`: `readAll:Locale`.
  - `LocaleManagement`: `create:Locale`, `update:Locale` and `delete:Locale`.

## Relationships
- `authorization-roles.yaml` is the sibling file in the same module. This file defines the rules and sets, and the roles file is the natural place to grant them. Nothing in this file refers to roles or to that file directly.

## Notes
- Only `read` has a `conditions` block (`active: true`). `readAll` has none, so it is the unrestricted counterpart.
- Visibility is split in two. `LocaleStorefront` gives the active-only view and `LocaleDisplay` gives the full view including drafts. `LocaleManagement` has no read rule, so it doesn't grant read access.
- Every rule has `scope: tenant`.
