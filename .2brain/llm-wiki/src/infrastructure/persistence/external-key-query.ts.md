---
source: src/infrastructure/persistence/external-key-query.ts
source_sha256: 6704500e914e5864f3d6bf22c75b9e5134a5428bea70059cfad28df0f7bf343a
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:00:33.100404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/external-key-query.ts

## Purpose
Provides a shared Mongoose query option for lookups keyed by a value that came from outside the system (for example a provider reference, an email, or a federated identity). It turns on Mongoose's `sanitizeFilter` as a second line of defense against operator injection. Input validation with Zod at the edge remains the primary guard.

## Key elements
- `EXTERNAL_KEY_QUERY`: a constant `{ sanitizeFilter: true } as const`, intended to be passed as a per-query option. With it, any nested object in the filter whose key starts with `$` is wrapped in `$eq`. A payload such as `{ "$ne": null }` in a place where a string belongs then matches nothing, rather than everything.

## Relationships
None. The dependency graph shows no neighbors, and the file has no imports.

## Notes
- The option is per query, not global. It must be applied to each lookup that uses an externally supplied key.
- A filter that deliberately carries its own operators must wrap them with `trusted()` from mongoose. Otherwise `sanitizeFilter` neutralizes them too.
- It is a backstop only. Zod validation at the system edge is still meant to be the main defense.
