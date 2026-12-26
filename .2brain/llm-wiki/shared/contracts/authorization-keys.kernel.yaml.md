---
source: shared/contracts/authorization-keys.kernel.yaml
source_sha256: 4c67afd53b53749da037fcf1a2a46396fdcfaf9ff0f5386fd68d1bdb172922b7
context_sha256: cfa8d9761934a606ea8f4917c6fc152abb1beac5724042f53bedf2be5acaffe8
generated_at: 2026-12-24T23:37:10.546162+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and key sets owned by the `core` module for the `Translation` subject. It lets modules gate reading and writing of an entity's translated fields without depending on the `locales` module being installed.

## Key elements
- **Rule `read:Translation`**: module `core`, scope `tenant`. Reads an entity's translated fields in the admin shape (every locale at once).
- **Rule `update:Translation`**: module `core`, scope `tenant`. Writes an entity's translated fields. It never grants a write on the entity itself, which is `update:Product`.
- **Set `TranslationDisplay`**: module `core`, contains `read:Translation`.
- **Set `TranslationManagement`**: module `core`, contains `update:Translation`.

## Relationships
- Sibling of `shared/contracts/authorization-keys.root.yaml`. Both are authorization-key contract files in the same directory. This file's content doesn't show any direct reference to the root file.

## Notes
- `Translation` is deliberately a separate subject from `Locale` and from the translated entity. A translator can write words for an entity that already has an active locale, but cannot write the locale's own row. A mistranslation therefore can't change a value such as a price.
- The keys are unconditional, so `any` is the only reading and no narrower scope variant exists.
- Ownership is `core`, not `locales`. The comments say these keys guard the port in `kernel/translation.ts`, which every module writing translatable content reaches. Removing `locales` removes its own module and keys, but must not remove the ability to gate rewording on these keys.
- The comments say `update:Translation` and `update:Product` are stacked on the product write route, so one alone cannot turn a rewording into a repricing.
- Sets are named with a `Translation` prefix and `Display`/`Management` suffixes. Each wraps exactly one rule, referenced as `action:Subject`.
