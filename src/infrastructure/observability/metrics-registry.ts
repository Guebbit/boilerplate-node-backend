/**
 * @module
 * The shared prom-client registry, and the process-wide metrics that describe the registry itself
 * rather than any one domain: default Node.js/process collectors, uptime, the heap ceiling, and
 * every crontab job's last outcome. Split from `metrics-http.ts` so a file named for HTTP is not
 * where every module's `metrics.ts` reaches for the registry it registers onto.
 *
 * @see docs/operate/opentelemetry.md#what-is-instrumented-out-of-the-box
 */

import { getHeapStatistics } from 'node:v8';
import mongoose from 'mongoose';
import { register, Gauge, collectDefaultMetrics } from 'prom-client';
import { listLeaseSummaries } from '@infrastructure/persistence/lease';
import type { LeaseSummary } from '@infrastructure/persistence/lease';
import { logger } from '@infrastructure/adapters/logger';
import { gaugeConfig } from '@infrastructure/observability/metric-config';
import { infrastructureMetricData } from '@infrastructure/observability/metrics.generated';

/**
 * Shared prom-client registry. `register` is the library's default global registry, the
 * collection `/metrics` serializes — re-exported under a project name so each module's
 * `metrics.ts` registers against the same instance instead of creating its own invisible one.
 * Also how `GET /observability/metrics/overview` reaches domain counters, by name off this
 * registry rather than importing the owning module.
 */
export const metricsRegistry = register;

/**
 * Default Node.js / process metrics (CPU, memory, event loop, GC, ...).
 * One call, and prom-client installs a large set of runtime collectors — including
 * `nodejs_eventloop_lag_seconds`, which is the single best indicator of a blocked event loop.
 */
collectDefaultMetrics({ register: metricsRegistry });

/**
 * prom-client omits process_uptime_seconds; add it so dashboards can show uptime.
 * Assigned to an unused underscore-prefixed variable purely to satisfy lint rules: the
 * constructor's side effect (registering itself) is the whole point, not the reference.
 */
/**
 * Gauge: name follows Prometheus's snake_case/_seconds convention; help is mandatory and shown
 * verbatim as `# HELP`; collect() runs at scrape time (non-arrow so `this` is the gauge).
 */
const _processUptimeGauge = new Gauge({
    ...gaugeConfig(infrastructureMetricData.processUptimeSeconds),
    registers: [metricsRegistry],
    collect() {
        this.set(process.uptime());
    }
});

/**
 * The ceiling V8 will not grow the heap past, in bytes.
 *
 * prom-client ships `used`/`total` but not this: `total` is heap V8 has committed so far and
 * grows on demand, so `used / total` sits near 1 on a healthy process — an alert on that ratio
 * fires permanently. `heap_size_limit` is the fixed ceiling, so `used / limit` is what actually
 * means "close to OOM".
 */
const _heapSizeLimitGauge = new Gauge({
    ...gaugeConfig(infrastructureMetricData.nodejsHeapSizeLimitBytes),
    registers: [metricsRegistry],
    collect() {
        this.set(getHeapStatistics().heap_size_limit);
    }
});

/**
 * Refills a per-job gauge from the lease rows at scrape time. `collect()` does I/O, unlike the
 * gauges above: the fact it reports happened in a DIFFERENT process (the cron container), so
 * there is no in-memory value here to read instead.
 *
 * `reset()` first, so a job whose lease row was deleted by hand stops being reported. A job with no value for this gauge is left unset, not `0`: the Unix epoch would
 * fire a staleness alert on a fresh deployment's first scrape, before the job ever had a chance
 * to run.
 *
 * Skips the query entirely while Mongo is not connected rather than letting mongoose buffer it: an
 * unconnected model queues a command and waits out the driver's own buffering timeout before
 * rejecting, and a scrape must answer fast regardless of one dependency's state --
 * `dependencyHealth`'s own database read is a memory check for the same reason.
 *
 * @param name - the gauge's metric name, for the log line when the read fails
 * @param gauge - the gauge to refill, labelled by job name
 * @param pick - which date of a lease summary this gauge reports
 */
const collectJobGauge = (
    name: string,
    gauge: Gauge<'task'>,
    pick: (summary: LeaseSummary) => Date | undefined
): Promise<void> | undefined => {
    gauge.reset();
    if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return;
    return listLeaseSummaries()
        .then((summaries) => {
            for (const summary of summaries) {
                const date = pick(summary);
                if (date) gauge.set({ task: summary.name }, date.getTime() / 1000);
            }
        })
        .catch((error: unknown) => {
            // A scrape must still answer, so the gauge stays empty; the log says why it is.
            logger.warn('Metrics gauge read failed', { gauge: name, error });
        });
};

/**
 * When each crontab-scheduled job (`docker/crontab`, run through `scripts/run-script.ts`) last
 * recorded a success: Prometheus's own "last success timestamp" pattern for batch jobs, from the
 * same `leases` rows `GET /observability/health`'s `jobs` field already reads.
 *
 * The label is `task`, not `job`: the scrape adds its own `job="api"`, and a clashing label would
 * be renamed `exported_job`, which no rule would match.
 */
const _jobLastSuccessGauge = new Gauge({
    ...gaugeConfig(infrastructureMetricData.jobLastSuccessTimestampSeconds),
    registers: [metricsRegistry],
    collect() {
        return collectJobGauge(
            infrastructureMetricData.jobLastSuccessTimestampSeconds.name,
            this,
            (summary) => summary.lastSuccessAt
        );
    }
});

/**
 * When each crontab-scheduled job last ran, success or not. Next to the success gauge it is what
 * tells "never succeeded" (a run series with no success series, `ScheduledJobNeverSucceeded`)
 * from "never ran": a job that has only ever failed has no success series at all, so the
 * staleness rules cannot see it.
 */
const _jobLastRunGauge = new Gauge({
    ...gaugeConfig(infrastructureMetricData.jobLastRunTimestampSeconds),
    registers: [metricsRegistry],
    collect() {
        return collectJobGauge(
            infrastructureMetricData.jobLastRunTimestampSeconds.name,
            this,
            (summary) => summary.lastRunAt
        );
    }
});

/**
 * How long a job may go without a success, in seconds, when it declares no `staleAfter`: two
 * daily runs. `ScheduledJobStale` falls back to the same number (`prometheus.alert-rules.root.yaml`)
 * for a job with no series, so change them together.
 */
export const DEFAULT_STALE_AFTER_SECONDS = 172_800;

/**
 * How long each job may go without a success before the stale-job alerts fire. Next to
 * `job_last_success_timestamp_seconds`, it makes the alert's comparison a per-job one:
 * `ScheduledJobStale` and `FrequentSweepStale` compare each job's last success to its own value.
 */
const jobStaleAfterGauge = new Gauge({
    ...gaugeConfig(infrastructureMetricData.jobStaleAfterSeconds),
    registers: [metricsRegistry]
});

/**
 * Publish every job's stale threshold, once per process. The job list lives in the app tier, so
 * the caller passes it in: `infrastructure` imports no kernel type.
 *
 * @param jobs - each job's name and its declared `staleAfter` (seconds, or `'none'` to opt out)
 */
export const setJobStaleThresholds = (
    jobs: readonly { name: string; staleAfter?: number | 'none' }[]
): void => {
    for (const { name, staleAfter = DEFAULT_STALE_AFTER_SECONDS } of jobs)
        jobStaleAfterGauge.set({ task: name }, staleAfter === 'none' ? Infinity : staleAfter);
};

/**
 * Serialize all registered metrics in Prometheus text format.
 * This is the body of the `/metrics` endpoint that Prometheus scrapes; `registry.metrics()`
 * runs every `collect()` hook and renders the whole registry.
 */
export const getPrometheusMetrics = (): Promise<string> => metricsRegistry.metrics();
