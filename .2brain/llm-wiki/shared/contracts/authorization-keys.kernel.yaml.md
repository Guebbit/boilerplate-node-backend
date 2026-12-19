---
source: shared/contracts/authorization-keys.kernel.yaml
generated_at: 2026-12-19T06:09:42.290909+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and permission sets for the `Translation` subject, owned by the `core` module. It gates reading and writing an entity's translated fields, separately from the entity itself and from `Locale`.

## Key elements
- **Rule `read:Translation`** (module `core`, scope `tenant`): read an entity's translated fields in the admin shape (every locale at once).
- **Rule `update:Translation`** (module `core`, scope `tenant`): write an entity's translated fields. It never grants a write on the entity itself.
- **Set `TranslationDisplay`**: bundles `read:Translation`.
- **Set `TranslationManagement`**: bundles `update:Translation`.

## Relationships
- Sits beside `shared/contracts/authorization-keys.root.yaml` as another authorization-keys contract file. This file's content doesn't show how the two are combined or loaded.

## Notes
- `Translation` is deliberately its own subject. It is separate from `Locale` (a translator writes words for a locale that is already active, never the locale's own row). It is also separate from the translated entity, so a mistranslation can't change a value.
- The rules are unconditional, so `any` is the only reading and no narrower scope is spelled out.
- Ownership is `core`, not `locales`. The comments say the keys guard the port in `kernel/translation.ts`, which every module writing translatable content uses. Removing the `locales` module removes that module's own keys. It must not remove the ability to gate rewording on these keys.
- On the product write route, `update:Translation` and `update:Product` are stacked, so having only one of them can't turn a rewording into a repricing.
