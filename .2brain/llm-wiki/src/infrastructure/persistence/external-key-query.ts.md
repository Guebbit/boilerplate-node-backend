---
source: src/infrastructure/persistence/external-key-query.ts
source_sha256: 6704500e914e5864f3d6bf22c75b9e5134a5428bea70059cfad28df0f7bf343a
context_sha256: c6f7a6332c42748569bdd379c8a62861b6b3061d5e52c771a1cca6bbb4d7a9be
generated_at: 2026-12-14T10:51:53.146243+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/external-key-query.ts

## Purpose
Exports a single query option object that turns on Mongoose's `sanitizeFilter` for lookups keyed by a value an outsider supplied (a provider reference, an email, or a federated identity). It acts as a second line of defense against NoSQL operator injection. Zod validation at the edge remains the primary guard.

## Key elements
- `EXTERNAL_KEY_QUERY`: a `{ sanitizeFilter: true } as const` object, meant to be passed as a per-query option. With it, any nested object in the filter whose key starts with `$` is wrapped in `$eq`. A payload like `{ "$ne": null }` placed where a string belongs then matches nothing instead of everything.

## Relationships
- `src/modules/users/repository.ts` is the listed graph neighbor, so it is the expected consumer for user lookups keyed by external values. The file content itself does not show how it is used.

## Notes
- It is applied per query, not globally.
- A filter that intentionally carries its own `$` operators must wrap them with `trusted()` from mongoose. Otherwise they are neutralized too, which would break the query.
- It does not replace edge validation with Zod. It only backs it up.
