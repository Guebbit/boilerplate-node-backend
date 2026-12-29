---
source: src/domain-primitives/time.ts
source_sha256: 17bc14bbf90cd5d9d560845383694839674e2a0148d1090da4b414ac00e9334b
context_sha256: 39afd0b0f6e6ff72e417637d69d72f4090453c2c06f349dc534b4185ea9c212e
generated_at: 2026-12-29T06:01:08.867507+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/time.ts

## Purpose
A dependency-free home for time constants and zone-calendar helpers. It sits below every tier, so `domain/` files can use it as well. Retention windows, cooldowns, lifetimes and TTLs are written in terms of its constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`). Rules that group by day, number by year, or end a deadline at the end of a printed day use its helpers, so they don't need to import another module.

## Key elements
- `MINUTE_MS`, `HOUR_MS`, `DAY_MS`: durations in milliseconds.
- `HOUR_SECONDS`, `DAY_SECONDS`: durations in seconds, for Mongo `expireAfterSeconds` and HTTP cache TTLs.
- `endOfUtcDay(instant)`: returns `23:59:59.999` UTC of that instant's UTC day. A deadline printed as a date shouldn't fall before the end of that date.
- `oneCalendarMonthLaterUtc(instant)`: returns midnight UTC of the same day next month. It clamps to the last day when that day is missing (31 Aug becomes 30 Sep). It follows the EDPB "within one month" counting.
- `dayInZone(instant, timeZone)`: returns the `YYYY-MM-DD` day on that zone's wall clock. The result sorts as text.
- `yearInZone(instant, timeZone)`: returns the zone-local calendar year, derived from `dayInZone`.
- `zonedStartOfDay(year, month, day, timeZone)`: returns the instant of local midnight for that day. `month` is 1 to 12.
- `startOfDayInZone(day, timeZone)`: parses a `YYYY-MM-DD` string and calls `zonedStartOfDay`. It is the reverse of `dayInZone`.
- `wallClockAsUtc` is module-private. It reads an instant's zone wall-clock digits as if they were UTC, so the difference from the real instant is the zone's offset.

## Relationships
The listed neighbors are in the dependency graph and sit above this file in the tiers: app config and jobs, the infrastructure adapters, HTTP config and idempotency middlewares, i18n config, the job store, the database runtime, the kernel outbox, and the account config, emails, jobs and email-change service. This file imports nothing itself. The constants fit the retention, cooldown and TTL values those files define. The file content doesn't show which function each neighbor uses.

## Notes
- `dayInZone` and `yearInZone` don't use `toISOString().slice(0, 10)` or `getUTCFullYear()`. Those return the UTC day or year, which can differ from the zone's, e.g. 00:30 in Rome.
- The `Intl.DateTimeFormat` calls pin `en`, `gregory` and `latn`, so the output doesn't depend on host locale. Parts are read by type, not by position. `wallClockAsUtc` also uses `h23` so midnight reads as 00.
- `zonedStartOfDay` reads the zone offset twice (at the UTC guess and at the corrected instant) to handle a midnight on the far side of a DST change. If midnight doesn't exist because of a spring-forward at midnight, it returns the first instant after the gap.
- `startOfDayInZone` does no validation. It assumes the request schema already checked `format: date`.
- `oneCalendarMonthLaterUtc` and `endOfUtcDay` work in UTC only. They take no zone.
