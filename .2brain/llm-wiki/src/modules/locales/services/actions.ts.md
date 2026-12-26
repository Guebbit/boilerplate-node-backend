---
source: src/modules/locales/services/actions.ts
source_sha256: ac563881bdbc857d376a2358970a83aa60055d0dddde096f72d00f31f699c8c0
context_sha256: 984919d9c67299493e21a4b6c1b2d9715d982646a7e345958681ed72909c9e03
generated_at: 2026-12-25T00:21:52.112432+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/services/actions.ts

## Purpose
Decides what a caller may do to a language, in one place, so no client re-derives the rules. It combines the state half (is the language on, is it the fallback) with the caller half (the `update:Locale` and `delete:Locale` keys) in `languageActions`. The presenter only maps the finished result.

## Key elements
- `LanguageStanding`: `{ update, delete }` booleans for which of the two keys the caller holds.
- `NO_STANDING`: standing for a caller with neither key. Every derived flag is `false`.
- `standingOn(caller?)`: builds a standing using `holds(caller, 'update' | 'delete', 'Locale')`. It returns `NO_STANDING` when the caller is undefined (anonymous).
- `standingOnRead(scopeOf, caller?)`: standing for a READ of the manifest. If `hasAnonymousReadScope` is true, it returns `NO_STANDING`. Otherwise it returns `standingOn(caller)`.
- `NO_ACTIONS`: a `LanguageActions` with every flag `false`, for a language with no registered row.
- `languageActions(language, standing)`: computes the `LanguageActions` for one registered language from its `tag` and `active` fields:
  - `update` equals `standing.update`.
  - `activate` needs update standing and an inactive language.
  - `deactivate` needs update standing, an active language, and a non-fallback language.
  - `delete` needs delete standing and a non-fallback language.
  - `deleteBlocked: LanguageDeleteBlockedReason.fallback` is added only when the caller can delete and the language is the fallback.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): `holds` checks the caller's keys.
- `@kernel/access/query` (`src/kernel/access/query.ts`): `hasAnonymousReadScope` tells whether the caller's read scope is the anonymous one.
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): `getFallbackLocale()` supplies the fallback tag that is compared with the language's tag.
- `@types` (`src/types/index.ts`): provides `Caller`, `Language`, `LanguageActions` and `LanguageDeleteBlockedReason`. The caller shape comes from `src/types/auth-context.ts`.
- Sibling services (`capabilities.ts`, `index.ts`): this file sits in the same services folder, and `index.ts` is the neighbor that groups the module's services. The visible code does not show how either file uses it.

## Notes
- Anonymous read scope gets no standing on purpose. Those callers are answered from a cache shared with every guest, so a per-caller flag would be served to strangers. Only callers outside that scope (`readAll:Locale`) are answered fresh and get a standing.
- `deleteBlocked` is omitted for callers who cannot delete at all, so they are not told why a button is missing.
- The fallback language can never be deactivated or deleted through these flags.
