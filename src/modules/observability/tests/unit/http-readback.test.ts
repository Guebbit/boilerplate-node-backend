import { recordRequestMetric } from '@infrastructure/observability/metrics-http';
import { getLatencyPercentiles, percentileFromHistogramBuckets } from '../../http-readback';

describe('percentileFromHistogramBuckets', () => {
    it('returns 0 for empty histograms', () => {
        expect(percentileFromHistogramBuckets([], 0, 0.95)).toBe(0);
    });

    it('picks first bucket whose cumulative count reaches percentile threshold', () => {
        const buckets = [
            { upperBound: 10, cumulativeCount: 2 },
            { upperBound: 25, cumulativeCount: 5 },
            { upperBound: 50, cumulativeCount: 9 }
        ];

        expect(percentileFromHistogramBuckets(buckets, 10, 0.5)).toBe(25);
        expect(percentileFromHistogramBuckets(buckets, 10, 0.95)).toBe(50);
    });
});

describe('getLatencyPercentiles', () => {
    it('reports milliseconds although the histogram is in seconds', async () => {
        // 40 ms falls in the 0.05 s bucket, so the p95 boundary reads back as 50 ms.
        recordRequestMetric({ method: 'GET', route: '/latency', statusCode: 200, durationMs: 40 });
        const { p95 } = await getLatencyPercentiles();
        expect(p95).toBe(50);
    });
});
