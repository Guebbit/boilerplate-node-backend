---
source: src/modules/audit-logs/presenter.ts
source_sha256: a9ddd4bc12c9e329e0736aac7c5f2211f47070c39023ff77b1f772b40223d657
context_sha256: cab7a97557b6b9063182d5fa33d7a8e64b4dbf23c8d54eff72120c3485db15d8
generated_at: 2026-12-14T11:50:30.659561+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/presenter.ts

## Purpose
Defines how the platform operator sees an audit entry. The tenant view returns a stored entry as the repository normalised it. The operator view differs in one way: the IP address is replaced by a digest. Repeated attempts from one address still correlate, and the operator never reads a tenant's visitors' IPs.

## Key elements
- `presentIncidentEntry(item: AuditEntryItem): AuditEntryItem`: returns a copy of the entry. If `item.ip` is defined, it is replaced with `correlationDigest(item.ip)`. All other fields pass through unchanged.

## Relationships
- `@infrastructure/security/pseudonymise` (`src/infrastructure/security/pseudonymise.ts`): supplies `correlationDigest`, which produces the digest that replaces the IP.
- `@types` (`src/types/index.ts`): supplies the `AuditEntryItem` type for both input and output.
- `src/modules/audit-logs/service.ts`: a graph neighbor of this file. This file's content does not show how the two interact.

## Notes
- The function is pure. It spreads the input into a new object and doesn't mutate the stored entry.
- If `ip` is `undefined`, the key is omitted from the spread, so no `ip` field is added and none is set to a digest.
