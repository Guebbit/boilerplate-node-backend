---
source: tests/unit/infrastructure/config/ops-rules-schemas.test.ts
source_sha256: 2ba5ec9aee7a1d8b7a3dab07abd407c31ad942cfe7681bc5874769cff4fdff13
context_sha256: af98d32c4a1b095b2c2f0c9dd1b552c5347ef3386d3417b8457826a4a939b8ae
generated_at: 2026-12-14T13:45:18.915185+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/ops-rules-schemas.test.ts

## Purpose
Unit tests for the Zod schemas that validate the ops rules YAML files (`jobs`, `metrics`, `images`, `outbox`, `defaults`, `step-up`). They check two things: each schema refuses malformed input, and the committed YAML files satisfy their schemas. The file states that the actual values are pinned elsewhere, in the code that uses them.

## Key elements
- `yamlOf(relative)`: reads a repo-relative YAML file from `REPO_ROOT` and parses it with `yaml`.
- `job` and `counter`: valid fixtures. Tests spread them and break one field at a time.
- `images(formats)`: helper that wraps formats in an `{ images: { thumbnailVersion: 'v1', formats } }` document.
- **Committed files** (`it.each`): these files must pass their schemas:
  - `shared/rules/jobs.yaml`
  - `shared/rules/metrics.yaml`
  - `shared/rules/images.yaml`
  - `shared/rules/outbox.yaml`
  - `shared/rules/defaults.yaml`
  - `shared/authorization-keys.generated.yaml`, checked against `stepUpDocumentSchema`
- **`jobsBlockSchema`**:
  - A job is keyed by its handle.
  - Names must match a lowercase `reap:` pattern. `clean:things`, `reap:Things` and `reap:` are refused.
  - Schedules must be 5-field cron. Step and list fields such as `*/5 1,2 * * 1-5` are accepted. `5 2 * * `, `5 2 * *` and `daily` are refused.
  - Unknown fields are refused, because behaviour belongs in code.
  - `staleAfter` accepts a positive integer or `'none'`. It refuses `0`, negatives, fractions, `'off'`, numeric strings and `null`.
- **`metricsSchema`**:
  - Counters must end in `_total`. Gauges may carry that suffix.
  - Histograms require `buckets`, and other kinds refuse them.
  - Duration histograms must be in seconds. `request_duration_milliseconds` is refused and `request_duration_seconds` is accepted.
  - Help text that is too short is refused.
  - Duplicate metric names are refused.
- **`imagesSchema`**: refuses a MIME type listed twice, whether as a type or as an alias. Also refuses magic bytes outside 0–255.
- **outbox, defaults and step-up**: refuse zero or fractional numbers. `stepUpDocumentSchema` also refuses an unknown tier.

## Relationships
- Imports `defaultsSchema`, `imagesSchema`, `jobsSchema`, `jobsBlockSchema`, `metricsSchema`, `outboxSchema` and `stepUpDocumentSchema` from the matching files in `src/infrastructure/config/shared-rules/`. These are the units under test.
- Uses `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate the YAML files.
- The `metrics-http.ts` and `security-events.ts` observability modules are graph neighbors, but this file does not import them. Those modules are presumably where the metric and step-up values are pinned.

## Notes
- The `metricsSchema` duration test defines a local `parse` function that shadows the imported YAML `parse` inside that test only.
- Most cases check only `.success`, not the specific error message.
