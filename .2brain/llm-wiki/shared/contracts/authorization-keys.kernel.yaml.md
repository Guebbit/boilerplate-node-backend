---
source: shared/contracts/authorization-keys.kernel.yaml
source_sha256: 4c67afd53b53749da037fcf1a2a46396fdcfaf9ff0f5386fd68d1bdb172922b7
context_sha256: 4258332f906ed83c405c4fc7a056c594f5b3e66d7e8686801f238629b501fb24
generated_at: 2026-12-14T07:30:35.635255+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/authorization-keys.kernel.yaml

## Purpose
Declares the authorization keys (rules) and permission sets owned by the `core` module for the `Translation` subject. It exists so that writing translated content can be gated by its own key, separate from the entity being translated, so a rewording can never become a repricing or other value change.

## Key elements
- **`rules`**: two `core`-owned, `tenant`-scoped rules on subject `Translation`:
  - `read:Translation`: read an entity's translated fields in the admin shape (every locale at once).
  - `update:Translation`: write an entity's translated fields. It never grants a write on the entity itself (that is `update:Product`).
- **`sets`**: two `core`-owned bundles, each containing one rule:
  - `TranslationDisplay`: contains `read:Translation`.
  - `TranslationManagement`: contains `update:Translation`.

## Relationships
- The neighbor files `shared/contracts/authorization-keys.root.yaml` and `shared/authorization-keys.generated.yaml` sit alongside this file in the key-contract pipeline. The generated file is presumably built from the contract files, but that is not visible in this file.
- `scripts/audit/spec-drift/SKILL.md` and `scripts/audit/spec-gaps/SKILL.md` are audit skills linked to this file in the dependency graph.

## Notes
- `Translation` is deliberately separate from `Locale` (a translator never writes the locale's own row) and from the translated entity.
- The rules are unconditional, so `any` is the only possible reading and there is no narrower one to spell out.
- The keys are owned by `core`, not `locales`, so uninstalling `locales` removes its own module and keys without removing the ability to gate rewording. The comments say the subject guards the port in `src/kernel/translation.ts`, which every module writing translatable content reaches.
- The comments say `update:Translation` is stacked with `update:Product` on the product write route, so one alone cannot turn a rewording into a repricing.
