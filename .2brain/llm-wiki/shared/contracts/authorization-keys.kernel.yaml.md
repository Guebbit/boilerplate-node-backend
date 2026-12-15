---
source: shared/contracts/authorization-keys.kernel.yaml
generated_at: 2026-12-14T10:20:19.529355+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and permission sets for the `Translation` subject, owned by the `core` module. It makes translating an entity's fields a separately grantable permission, distinct from editing the entity itself.

## Key elements
- **Rule `read:Translation`** (module `core`, scope `tenant`): read an entity's translated fields in the admin shape (every locale at once).
- **Rule `update:Translation`** (module `core`, scope `tenant`): write an entity's translated fields. It never grants a write on the entity itself (that is `update:Product`).
- **Set `TranslationDisplay`** (module `core`): bundles `read:Translation`.
- **Set `TranslationManagement`** (module `core`): bundles `update:Translation`.

## Relationships
- Sits alongside `shared/contracts/authorization-keys.root.yaml` in the same `shared/contracts/` directory. This file's content doesn't show how the two interact. By name, the root file is likely its sibling or aggregate.

## Notes
- `Translation` is deliberately a separate subject from `Locale` and from the translated entity. This means a mistranslation can never become a changed value, and a rewording can't become a repricing.
- The keys are unconditional, so `any` is their only reading and there is no narrower scope to make explicit.
- Ownership is `core`, not `locales`. The comments say the port these keys guard (`kernel/translation.ts`) is reached by every module that writing translatable content, whether or not `locales` is installed. Removing `locales` removes its own module and keys, but not the ability to gate rewording on these keys.
- `update:Translation` and `update:Product` are stacked on the product write route, so one alone cannot turn a rewording into a repricing.
