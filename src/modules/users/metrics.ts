/**
 * @module
 * The domain counter this module owns, registered on the shared `metricsRegistry`. Built for the
 * `UserPhoneUnreadable` alert (`./alerts.yaml`).
 *
 * @see docs/modules/users.md#a-phone-that-cannot-be-read
 */

import { Counter } from 'prom-client';
import { metricsRegistry } from '@infrastructure/observability/metrics-registry';

/**
 * Stored phones that failed to decrypt on an account read. No label: the person is in the log line,
 * never in a metric series. Zero from startup, so `increase()` sees the first one.
 */
export const usersPhoneUnreadableTotal = new Counter({
    name: 'users_phone_unreadable_total',
    help: 'Stored phone numbers that could not be decrypted when an account was read.',
    registers: [metricsRegistry]
});
