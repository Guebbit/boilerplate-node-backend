/**
 * @module
 * Controller for `GET /observability/metrics/overview`. Resolves each domain counter by metric
 * NAME off the shared prom-client registry rather than importing it — see `readCounter` below for
 * why.
 *
 * @see docs/modules/observability.md#the-pipeline
 */

import type { Request, Response } from 'express';
import type { ObservabilityMetricsSummary } from '@types';
import { successResponse } from '@infrastructure/http/response';
import { catchAs } from '@infrastructure/http/controller';
import { httpInflightRequests } from '@infrastructure/observability/metrics-http';
import { metricsRegistry } from '@infrastructure/observability/metrics-registry';
import { getHttpRequestCounters, getLatencyPercentiles, sumMetricValues } from '../http-readback';
import { observabilityService } from '../services';

/** One sample of a prom-client counter. */
interface MetricSample {
    value: number;
    labels: Record<string, string | number | undefined>;
}

/**
 * Read a domain counter's samples by metric NAME rather than by importing the counter.
 *
 * This is what keeps the dashboard from depending on the domains it reports on. The sign-in
 * counters belong to `account`; importing them would couple this module to a domain and make
 * deleting it a compile error here — in the one place whose whole job is to survive it.
 *
 * An absent metric is a normal state, not an error: it means the module that owns it is not in
 * this build, and the overview reports zero for that row.
 */
const readCounter = (name: string): Promise<(MetricSample & { metricName?: string })[]> => {
    const metric = metricsRegistry.getSingleMetric(name);
    if (!metric) return Promise.resolve([]);

    return metric.get().then(
        (result) =>
            /**
             * prom-client's `get()` answers a generic metric object; only `values` is read, and
             * absent reads as empty.
             */
            (result as { values?: (MetricSample & { metricName?: string })[] }).values ?? []
    );
};

/**
 * The `_count` rows of a histogram's samples: one per label combination, each the number of
 * observations. The bucket, `_sum` and `+Inf` rows would inflate any total taken over them.
 */
const histogramCounts = (values: (MetricSample & { metricName?: string })[]): MetricSample[] =>
    values.filter(({ metricName }) => metricName?.endsWith('_count'));

/**
 * Totals only the samples whose labels all equal `filter`.
 */
const sumByLabels = (values: MetricSample[], filter: Record<string, string>): number =>
    values
        .filter((v) => Object.entries(filter).every(([key, value]) => v.labels[key] === value))
        .reduce((sum, v) => sum + v.value, 0);

/**
 * GET /observability/metrics/overview
 * The overview's sections: HTTP request counters and latency percentiles, in-flight requests, and
 * the domain counters read by name (login and signup), and the totals other modules add.
 */
export const getObservabilityMetricsOverview = (_request: Request, response: Response) =>
    Promise.all([
        getHttpRequestCounters(),
        httpInflightRequests.get(),
        getLatencyPercentiles(),
        readCounter('auth_login_total'),
        readCounter('auth_signup_total'),
        readCounter('db_client_operation_duration_seconds'),
        observabilityService.readFigures()
    ])
        .then(
            ([
                { totalRequests, totalErrors },
                inflightMetric,
                latency,
                loginValues,
                signupValues,
                databaseCommandValues,
                figures
            ]) => {
                const snapshot = observabilityService.processSnapshot();
                const databaseCommands = histogramCounts(databaseCommandValues);
                const inFlight = sumMetricValues(inflightMetric.values);

                const data: ObservabilityMetricsSummary = {
                    http: {
                        totalRequests,
                        totalErrors,
                        errorRate: totalRequests > 0 ? totalErrors / totalRequests : 0,
                        inFlight,
                        latencyMs: { p50: latency.p50, p95: latency.p95 }
                    },
                    auth: {
                        loginSuccess: sumByLabels(loginValues, { status: 'success' }),
                        loginFailure: sumByLabels(loginValues, { status: 'failure' }),
                        signupSuccess: sumByLabels(signupValues, { status: 'success' })
                    },
                    // Absent, never `[]`, when no module adds a total.
                    ...(figures && { figures }),
                    database: {
                        queriesTotal: sumMetricValues(databaseCommands),
                        errorsTotal: sumMetricValues(
                            databaseCommands.filter(({ labels }) => labels.outcome === 'error')
                        )
                    },
                    process: {
                        uptimeSeconds: snapshot.uptimeSeconds,
                        memory: snapshot.memory
                    },
                    timestamp: new Date().toISOString()
                };

                successResponse<ObservabilityMetricsSummary>(response, data);
            }
        )
        .catch(catchAs(response, 'getObservabilityMetricsOverview'));
