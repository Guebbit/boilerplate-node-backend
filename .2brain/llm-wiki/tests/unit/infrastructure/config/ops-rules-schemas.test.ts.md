---
source: tests/unit/infrastructure/config/ops-rules-schemas.test.ts
source_sha256: 2ba5ec9aee7a1d8b7a3dab07abd407c31ad942cfe7681bc5874769cff4fdff13
context_sha256: af98d32c4a1b095b2c2f0c9dd1b552c5347ef3386d3417b8457826a4a939b8ae
generated_at: 2026-12-14T09:02:58.688218+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/ops-rules-schemas.test.ts

## Purpose
Unit tests for the Zod schemas that validate the ops rules YAML files (`jobs`, `metrics`, `images`, `outbox`, `defaults`, `step-up`). They check two things: that the committed YAML files satisfy their schemas, and that each schema rejects specific malformed input. The concrete values in the YAML are not tested here; the file's header comment says they are pinned where they are used.

## Key elements
- `yamlOf(relative)`: reads a repo-relative file via `REPO_ROOT` and parses it with `yaml`.
- `job` and `counter`: valid fixtures that tests spread and then break one field at a time.
- `images(formats)`: helper that wraps formats in an `images` document with `thumbnailVersion: 'v1'`.
- **Committed files** (`it.each`): `shared/rules/{jobs,metrics,images,outbox,defaults}.yaml` and `shared/authorization-keys.generated.yaml` must pass `jobsSchema`, `metricsSchema`, `imagesSchema`, `outboxSchema`, `defaultsSchema` and `stepUpDocumentSchema` respectively.
- **`jobsBlockSchema`**
  - Accepts a job keyed by its handle.
  - Names must match the lowercase `reap:` pattern. `clean:things`, `reap:Things` and `reap:` are refused.
  - Schedules must be 5-field cron. `'5 2 * * '`, `'5 2 * *'` and `'daily'` are refused, while step and list fields such as `*/5 1,2 * * 1-5` are accepted.
  - Unknown fields are refused, e.g. `lease`.
  - `staleAfter` accepts a positive integer or `'none'`. It refuses `0`, `-1`, `1.5`, `'off'`, `'1800'` and `null`.
- **`metricsSchema`**
  - Counters must end in `_total`, and a gauge may carry that suffix.
  - Buckets are required on a histogram and refused elsewhere.
  - A duration histogram is expected in seconds: `request_duration_milliseconds` is refused and `request_duration_seconds` is accepted.
  - A help text that is too short is refused.
  - Duplicate metric names are refused.
- **`imagesSchema`**: refuses a MIME type listed twice, whether as a type or as an alias. Refuses a byte outside 0–255.
- **`outboxSchema` / `stepUpDocumentSchema`**: refuse zero or fractional numbers, and refuse an unknown step-up tier (`trivial`).

## Relationships
- Imports the schemas from `src/infrastructure/config/shared-rules/{defaults,images,jobs,metrics,outbox,step-up}.ts`. Those are the units under test.
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate the committed YAML.
- `metrics-http.ts` and `security-events.ts` in `src/infrastructure/observability` are graph neighbors, but this file does not import them directly.

## Notes
- The "unknown field" test says the refusal exists "since behaviour belongs in code", so job YAML is limited to declarative fields.
- The `defaultsSchema` test is limited to the committed-file check; no negative cases are written for it here.
- In the duration-histogram test, a local `parse` helper shadows the imported `parse` from `yaml`. It only wraps `safeParse`.
