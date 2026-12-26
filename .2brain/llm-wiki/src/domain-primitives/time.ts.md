---
source: src/domain-primitives/time.ts
source_sha256: 17bc14bbf90cd5d9d560845383694839674e2a0148d1090da4b414ac00e9334b
context_sha256: d0fc3d4398b05c74ac887aef00f8121f8d0df7dd90c91142c50a3256f3857d5a
generated_at: 2026-12-24T23:40:49.339542+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/time.ts

## Purpose
The single place where a minute, hour and day are spelled out (in milliseconds and seconds), plus a small set of time-zone calendar helpers. Retention windows, cooldowns and lifetimes are written in terms of these constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`). The file sits below every tier so `domain/` code can use it without importing a module.

## Key elements
- **`MINUTE_MS`, `HOUR_MS`, `DAY_MS`**: duration constants in milliseconds.
- **`HOUR_SECONDS`, `DAY_SECONDS`**: duration constants in seconds, for Mongo `expireAfterSeconds` and HTTP cache TTLs.
- **`endOfUtcDay(instant)`**: returns `23:59:59.999` UTC of the instant's UTC day. Use it for deadlines printed as a date.
- **`oneCalendarMonthLaterUtc(instant)`**: returns midnight UTC of the same day next month, clamped to that month's last day. It follows the EDPB "within one month" counting (5 Mar → 5 Apr, 31 Aug → 30 Sep).
- **`dayInZone(instant, timeZone)`**: returns the `YYYY-MM-DD` calendar day on the zone's wall clock, built with `Intl.DateTimeFormat.formatToParts`. The result sorts as text.
- **`yearInZone(instant, timeZone)`**: returns the zone-local four-digit year, taken from `dayInZone`.
- **`zonedStartOfDay(year, month, day, timeZone)`**: returns the instant of local midnight for a calendar day. `month` is 1–12.
- **`startOfDayInZone(day, timeZone)`**: parses a `YYYY-MM-DD` string and calls `zonedStartOfDay`. It is the reverse of `dayInZone`.
- **`wallClockAsUtc`** (private): reads an instant's wall-clock digits in a zone as if they were UTC. Subtracting the instant from this value gives the zone's offset at that moment, DST included.

## Relationships
The graph lists config, jobs, queue, idempotency middleware, job store, database, outbox, and API-key and personal-token scenarios as neighbors. Only the file itself is visible here, so the exact symbols each neighbor imports are not shown. The module's own header says the constants are meant for retention windows, cooldowns, lifetimes and TTLs. It has no imports of its own, which is why any tier can depend on it.

## Notes
- `dayInZone` and `yearInZone` use the zone's calendar, not `toISOString()` or `getUTCFullYear()`. For example, 00:30 on 1 January in Rome is still 31 December in UTC.
- `zonedStartOfDay` reads the zone offset twice (at the UTC guess and at the corrected instant) so that midnights on the far side of a DST change land correctly.
- If a zone springs forward at midnight, the midnight doesn't exist. The function then returns the first instant after the gap. It does this by picking the earliest candidate whose zone-local day equals the requested day, and falls back to the corrected candidate if neither does.
- `startOfDayInZone` assumes the string is already validated (the code comments cite the request schema's `format: date`). It slices by fixed positions and does no validation of its own.
- The `Intl` formatters pin `calendar: 'gregory'` and `numberingSystem: 'latn'`. `wallClockAsUtc` also uses `hourCycle: 'h23'` so midnight reads as 00 rather than 24.
- `timeZone` must be a canonical IANA name such as `Europe/Rome`.
