---
source: src/domain-primitives/time.ts
source_sha256: 17bc14bbf90cd5d9d560845383694839674e2a0148d1090da4b414ac00e9334b
context_sha256: b9bcae8c0291db11e5e91f5a61df633f5b39f9e0f88da6836f72bb80f3e565e8
generated_at: 2026-12-14T07:38:36.574076+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/time.ts

## Purpose
The single place where durations (minute, hour, day) are spelled in milliseconds and seconds, plus a small set of zone-aware calendar helpers. It sits below every architectural tier so that `domain/` code can use these without importing a heavier module. Retention windows, cooldowns and TTLs are written in terms of the constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`).

## Key elements
- **Duration constants**: `MINUTE_MS`, `HOUR_MS`, `DAY_MS` (milliseconds) and `HOUR_SECONDS`, `DAY_SECONDS` (seconds, for Mongo `expireAfterSeconds` or HTTP cache TTLs).
- `endOfUtcDay(instant)`: returns `23:59:59.999` UTC of the instant's UTC day, so a deadline printed as a date isn't cut off early.
- `oneCalendarMonthLaterUtc(instant)`: midnight UTC of the same day next month, clamped to that month's last day (5 Mar → 5 Apr, 31 Aug → 30 Sep). Follows the EDPB "within one month" counting.
- `dayInZone(instant, timeZone)`: the `YYYY-MM-DD` day on that zone's wall clock, sortable as text. Built on `Intl.DateTimeFormat` with the `gregory` calendar and `latn` digits, reading parts by type.
- `yearInZone(instant, timeZone)`: the zone's calendar year as a number, derived from `dayInZone`.
- `zonedStartOfDay(year, month, day, timeZone)`: the instant of local midnight for a calendar day. Month is 1–12.
- `startOfDayInZone(day, timeZone)`: parses a `YYYY-MM-DD` string and delegates to `zonedStartOfDay`. It is the inverse of `dayInZone`.
- `wallClockAsUtc` (private): the zone's wall-clock digits read as UTC. Subtracting the real instant gives the zone's offset, DST included.

## Relationships
- The graph neighbors listed (config, jobs, queue, HTTP idempotency middleware, i18n config, job store, database runtime, outbox) are in the app, infrastructure and kernel tiers. They sit above this file in the dependency graph, which fits its role as a base primitive. The file itself imports nothing.
- The unit tests under `tests/unit/domain-primitives/` cover `dayInZone`, `endOfUtcDay`, `oneCalendarMonthLaterUtc` and `yearInZone`.

## Notes
- Use `dayInZone` instead of `toISOString().slice(0, 10)` and `yearInZone` instead of `getUTCFullYear()`. Near midnight, the server's UTC day or year can differ from the user's (e.g. Rome).
- `zonedStartOfDay` reads the zone offset twice (at the UTC guess and at the corrected instant) so that days whose midnight sits across a DST change resolve correctly. If midnight doesn't exist (a spring-forward at midnight), it returns the first instant after the gap.
- `startOfDayInZone` does no validation. It assumes the request schema has already checked the string as `format: date`.
- `timeZone` is expected to be a canonical IANA name such as `Europe/Rome`.
- `endOfUtcDay` and `oneCalendarMonthLaterUtc` work in UTC only and take no zone.
