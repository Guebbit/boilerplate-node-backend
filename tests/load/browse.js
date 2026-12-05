/**
 * The read path under load: what an anonymous visitor's browser reads on first load.
 *
 * Versus `npm run bench`: `hit.js` hammers one URL at a flat concurrency and reports numbers.
 *   This RAMPS, walks several endpoints, and asserts: `thresholds` turn "how fast is it" into a
 *   verdict the shell can act on, which is why both scripts exist.
 * Thresholds: placeholders you must replace. They sit where this API comfortably passes, because
 *   one invented before anything was measured is a wish, and a suite failing on day one is deleted
 *   on day two. Seed real ones: `npm run start` (or the compose stack), `npm run bench`, read the
 *   p95, set `p(95)` to roughly 1.4x it. A threshold catches a REGRESSION, not an ambition; without
 *   headroom it fires on an unlucky afternoon and teaches everyone to ignore it.
 * Not a gate: load depends on the machine. On a shared CI runner beside four other jobs it is
 *   noise, and a noisy gate is a disabled gate. Run it by hand against a stack you control, or
 *   nightly against a fixed environment.
 *
 * Usage:
 *   BASE_URL=http://localhost:3000 npm run bench browse
 *   (`VUS` and `DURATION` apply to `hit.js` only; the stages below set this script's load.)
 */
import http from 'k6/http';
import { check, group } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
    // Ramp up, hold, ramp down. The hold is where the numbers come from; the ramps exist so a
    // connection pool that only breaks under a rising edge has a chance to break.
    stages: [
        { duration: '20s', target: 20 },
        { duration: '40s', target: 20 },
        { duration: '10s', target: 0 }
    ],
    thresholds: {
        // p95, not average: an average hides the tail, and the tail is what a person notices.
        http_req_duration: ['p(95)<400'],
        // Anything non-2xx/3xx. A load test that quietly 500s while staying "fast" is worthless.
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99']
    }
};

export default function () {
    group('boot', () => {
        const config = http.get(`${BASE_URL}/config`);
        check(config, { 'config answers 200': (response) => response.status === 200 });

        const locales = http.get(`${BASE_URL}/locales`);
        check(locales, { 'locales answer 200': (response) => response.status === 200 });
    });

    group('dictionary', () => {
        // One language's dictionary, so the cached read behind the language picker is exercised too.
        const dictionary = http.get(`${BASE_URL}/locales/en/dictionary`);
        check(dictionary, { 'dictionary answers 200': (response) => response.status === 200 });
    });
}
