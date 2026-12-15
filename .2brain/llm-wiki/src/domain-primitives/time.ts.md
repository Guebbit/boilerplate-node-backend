---
source: src/domain-primitives/time.ts
source_sha256: 17bc14bbf90cd5d9d560845383694839674e2a0148d1090da4b414ac00e9334b
context_sha256: 53a05e007f30818dc06787180d1e838ebd164e3deb7d298e6be015ff85c67937
generated_at: 2026-12-14T10:29:03.073577+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/time.ts

## Purpose
The single place where minute, hour and day are defined (in milliseconds and seconds), plus a small set of calendar helpers for UTC and IANA time zones. It sits below every tier, so `domain/` code can use it without importing a module. Windows and TTLs are written in terms of these constants, for example `7 * DAY_MS` or `days * DAY_SECONDS`.

## Key elements
- `MINUTE_MS`, `HOUR_MS`, `DAY_MS`: duration constants in milliseconds.
- `HOUR_SECONDS`, `DAY_SECONDS`: duration constants in seconds, for Mongo `expireAfterSeconds` and HTTP cache TTLs.
- `endOfUtcDay(instant)`: returns `23:59:59.999` UTC of the day the instant falls in. Use it so a deadline printed as a date isn't cut off early.
- `oneCalendarMonthLaterUtc(instant)`: returns midnight UTC of the same day next month, clamped to the last day of that month. It follows the EDPB "within one month" counting (5 March gives 5 April, 31 August gives 30 September).
- `dayInZone(instant, timeZone)`: returns the `YYYY-MM-DD` day on that zone's wall clock. The string is sortable.
- `yearInZone(instant, timeZone)`: returns the four-digit year on that zone's calendar, taken from `dayInZone`.
- `zonedStartOfDay(year, month, day, timeZone)`: returns the instant of local midnight for a calendar day in a zone. `month` is 1 to 12.
- `startOfDayInZone(day, timeZone)`: parses a `YYYY-MM-DD` string and calls `zonedStartOfDay`. It is the reverse of `dayInZone`.
- `wallClockAsUtc` (private): reads a zone's wall-clock digits as if they were UTC. The difference from the real instant is the zone's offset, DST included.

## Relationships
The graph lists config, jobs, queue, idempotency, outbox, job-store, database and account export files as neighbors. The file content shows no imports or exports tied to any of them. It is a leaf module with no imports of its own. The neighbors presumably use its duration constants and calendar helpers.

## Notes
- Zone helpers use `Intl.DateTimeFormat` with `en`, `gregory` and `latn` pinned. Fields are read by part type, not position, because part order depends on the host locale.
- `zonedStartOfDay` reads the zone offset twice (at the UTC guess and at the corrected instant) to handle DST changes near midnight. If a spring-forward skips midnight, it returns the first instant after the gap.
- `timeZone` should be a canonical IANA name such as `Europe/Rome`.
- `startOfDayInZone` does no validation. It assumes the request schema already checked the day as `format: date`.
- Don't use `toISOString().slice(0, 10)` or `getUTCFullYear()` for user-facing days or years. They give the UTC day or year, which can differ from the user's zone day or year.
- `zonedStartOfDay` uses `toSorted`, so it needs a runtime that supports it.
