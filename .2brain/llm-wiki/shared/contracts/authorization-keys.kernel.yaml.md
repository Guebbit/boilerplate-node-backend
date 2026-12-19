---
source: shared/contracts/authorization-keys.kernel.yaml
source_sha256: 4c67afd53b53749da037fcf1a2a46396fdcfaf9ff0f5386fd68d1bdb172922b7
context_sha256: 1f31f0511f065e95932b6ff804982be503945c06c52d8a6b5e2c22dea5faa5ac
generated_at: 2026-12-19T04:35:52.780475+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and key sets for the `Translation` subject, owned by the `core` module. It exists so that writing translated content can be gated by its own permission, separate from the permission to change the translated entity itself, and so that gating works whether or not the `locales` module is installed.

## Key elements
- **`rules`**: two rules on subject `Translation`, both `module: core`, `scope: tenant`:
  - `read:Translation`: reads an entity's translated fields in the admin shape (every locale at once).
  - `update:Translation`: writes an entity's translated fields. It never grants a write on the entity itself. That is `update:Product`.
- **`sets`**: two named sets, both `module: core`:
  - `TranslationDisplay`: contains `read:Translation`.
  - `TranslationManagement`: contains `update:Translation`.

## Relationships
- Sits beside `shared/contracts/authorization-keys.root.yaml` in the `shared/contracts/` directory. The file's content doesn't reference the root file, so the exact link between the two isn't visible here.
- `shared/authorization-keys.generated.yaml` is the neighboring generated file. Nothing in this file's content shows how it is produced, so don't assume a link beyond the graph adjacency.

## Notes
- `Translation` is deliberately a separate subject from `Locale` and from the translated entity. A translator writes words for an entity that already has an active locale, never the locale's own row. A mistranslation therefore can't turn into a changed value.
- The rules are unconditional, so `any` is their only reading and no narrower variant is declared.
- Ownership by `core` rather than `locales` is intentional. The subject guards the port in `src/kernel/translation.ts`, which every module writing translatable content uses. Removing `locales` must not remove the ability to gate a rewording on these keys.
- `update:Translation` and `update:Product` are stacked on the product write route, so one alone cannot turn a rewording into a repricing.
