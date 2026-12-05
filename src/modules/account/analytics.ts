/**
 * @module
 * The analytics event names this module emits. Signup and login anchor the funnel other rates
 * are measured against, declared by augmenting the analytics port's name map (as `./audit.ts`
 * does for audit actions) so the catalogue grows with the modules that own their names. Naming
 * rule: these names stay here only: the frontend sends only its own browser events, listed in its
 * `boilerplate-vue-frontend/docs/operate/umami.md`, and never these names; every name keeps exactly
 * one emitter.
 *
 * @see docs/understand/analytics.md#naming
 */

/** The event names this module fires, keyed by what happened. */
export const accountAnalyticsEvents = {
    // Auth / onboarding
    USER_SIGNED_UP: 'user_signed_up',
    USER_LOGGED_IN: 'user_logged_in',
    /**
     * Emitted server-side, not by the client: both logout routes are real requests this API
     * answers. Log-out-everywhere reports only a success; a single logout always reports, with
     * no cookie to revoke too.
     */
    USER_LOGGED_OUT: 'user_logged_out',
    USER_PROFILE_VIEWED: 'user_profile_viewed',
    // The purge fires nothing: no request, no consent behind it.
    ACCOUNT_DELETION_SCHEDULED: 'account_deletion_scheduled',
    ACCOUNT_RESTORED: 'account_restored'
} as const;

/** Augments the analytics port's event-name map with this module's own names. */
declare module '@infrastructure/observability/analytics' {
    interface AnalyticsEventMap {
        account: (typeof accountAnalyticsEvents)[keyof typeof accountAnalyticsEvents];
    }
}
