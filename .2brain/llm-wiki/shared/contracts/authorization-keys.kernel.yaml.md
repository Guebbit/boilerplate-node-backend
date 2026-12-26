---
source: shared/contracts/authorization-keys.kernel.yaml
source_sha256: 4c67afd53b53749da037fcf1a2a46396fdcfaf9ff0f5386fd68d1bdb172922b7
context_sha256: 6aa94abf256d72c5134d2b91736924747029356a7e94ea0c2797d0178f09ae94
generated_at: 2026-12-24T23:25:22.228345+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and permission sets owned by the `core` module for the `Translation` subject. It makes translating an entity's fields a separately grantable permission, distinct from changing the entity itself.

## Key elements
- **Rule `read:Translation`** (module `core`, scope `tenant`): reads an entity's translated fields in the admin shape, which shows every locale at once.
- **Rule `update:Translation`** (module `core`, scope `tenant`): writes an entity's translated fields. It never grants a write on the entity itself. That is `update:Product`.
- **Set `TranslationDisplay`**: bundles `read:Translation`.
- **Set `TranslationManagement`**: bundles `update:Translation`.

## Relationships
- `scripts/audit/spec-gaps/SKILL.md` is the only graph neighbor. The file content shows no direct reference to it, so the link is probably the audit skill reading or checking these contract files.

## Notes
- `Translation` is deliberately a separate subject from `Locale` and from the translated entity. A translator writes words for an entity that already has an active locale, and never writes the locale's own row. A mistranslation therefore can't become a changed value, such as a price.
- The rules are unconditional, so `any` is the only reading of them. No narrower reading exists to make explicit.
- The keys belong to `core`, not `locales`. The comments say the subject these keys guard is the port in `kernel/translation.ts`, which every module writing translatable content reaches whether or not `locales` is installed. Removing `locales` removes its own module and keys, and the ability to gate rewording on this key stays.
- On the product write route, `update:Translation` and `update:Product` are stacked. Holding only one cannot turn a rewording into a repricing.
