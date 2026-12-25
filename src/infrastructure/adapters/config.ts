/**
 * @module
 * The adapters' configuration: mail, the broker, Redis, images, templates and the
 * anti-abuse ladder. One slice per adapter, so a bad value names the adapter it belongs to.
 *
 * Selector variables (`NODE_ANTIBOT_PROVIDER`) are plain text here: the set of valid names lives
 * in the provider registry, which imports this file. The registry's own resolver refuses an
 * unknown name, and the app tier probes it at boot (`app/config.ts`).
 *
 * @see docs/operate/configuration.md#who-owns-what
 */

import path from 'node:path';
import { ConfigError, defineConfig } from '@infrastructure/config/define';
import {
    choice,
    csv,
    email,
    flag,
    int,
    parseBooleanWord,
    secret,
    text,
    type Presence
} from '@infrastructure/config/fields';
import type { Environment } from '@infrastructure/config/store';
import { sharedDefaults } from '@infrastructure/config/defaults.generated';

/**
 * SMTP hosts a live e2e run may dial: this machine, or the compose `mailpit` service.
 * Anything else is a real mail server.
 */
const E2E_LOCAL_SMTP_HOSTS: readonly string[] = ['localhost', '127.0.0.1', '::1', 'mailpit'];

/** The mailer's companions to `NODE_SMTP_HOST` — what a transport cannot authenticate without. */
const SMTP_COMPANIONS = ['NODE_SMTP_USER', 'NODE_SMTP_PASS', 'NODE_SMTP_SENDER'] as const;

/** Mail: which transport, and the SMTP account behind the `smtp` one. */
export const mailConfig = defineConfig({
    name: 'mail',
    shape: {
        NODE_MAIL_TRANSPORT: text({ default: 'smtp', case: 'lower' }),
        NODE_SMTP_HOST: text(),
        NODE_SMTP_PORT: int({ default: 587, min: 1, max: 65_535 }),
        /**
         * Refuse to send, or to log in, until the connection is encrypted (STARTTLS on every port
         * but 465, which is encrypted from the first byte). Off only for a plain-SMTP sink such as
         * Mailpit.
         */
        NODE_SMTP_REQUIRE_TLS: flag({ default: true }),
        NODE_SMTP_NAME: text(),
        NODE_SMTP_USER: text(),
        NODE_SMTP_PASS: text({ sensitive: true }),
        NODE_SMTP_SENDER: text(),
        /**
         * The ONE customer-facing address: the contact form's mail goes here, `Reply-To` on every
         * customer mail points at it, and the site shows it. Lives here because the mailer reads it
         * and infrastructure may not import a module.
         */
        NODE_SUPPORT_EMAIL: email({ required: { minLength: 1 } }),
        NODE_E2E_RUN: flag({ default: false })
    },
    check: (config) => [
        /**
         * Selecting an SMTP host without its credentials builds a transport that only fails when
         * the first user asks for a reset link.
         */
        ...(config.NODE_SMTP_HOST ? SMTP_COMPANIONS.filter((key) => !config[key]) : []),
        ...(config.NODE_E2E_RUN &&
        config.NODE_MAIL_TRANSPORT === 'smtp' &&
        !E2E_LOCAL_SMTP_HOSTS.includes(config.NODE_SMTP_HOST ?? '')
            ? [
                  `NODE_SMTP_HOST=${config.NODE_SMTP_HOST ?? '(unset)'} is not a local mail sink; an e2e run allows only ${E2E_LOCAL_SMTP_HOSTS.join(', ')} (or NODE_MAIL_TRANSPORT=log)`
              ]
            : [])
    ]
});

/**
 * The support address, or a refusal. `NODE_ENV=test` skips the boot check, so a suite that forgot
 * to set it gets this error instead of a mail with an `undefined` address.
 *
 * @returns `NODE_SUPPORT_EMAIL`
 * @throws {ConfigError} when it is unset
 */
export const supportEmail = (): string => {
    const address = mailConfig().NODE_SUPPORT_EMAIL;
    if (address === undefined)
        throw new ConfigError('Invalid configuration (mail): NODE_SUPPORT_EMAIL is required');
    return address;
};

/** The mail slice's parsed values: what a transport is asked about itself. */
export type MailConfig = ReturnType<typeof mailConfig>;

/**
 * Whether no broker URL is assembled from parts: `NODE_RABBITMQ_URL` carries its own login, no port
 * means no broker, and a switched-off queue dials nothing. Blank is unset, as in the fields.
 *
 * @param environment - the environment being judged at boot
 */
const buildsNoBrokerUrl = (environment: Environment): boolean =>
    Boolean(environment.NODE_RABBITMQ_URL?.trim()) ||
    !environment.NODE_RABBITMQ_PORT?.trim() ||
    parseBooleanWord(environment.NODE_RABBITMQ_ENABLED ?? '') === false;

/**
 * RabbitMQ's shipped login is `guest`/`guest`. It is right on a developer machine, so it stays the
 * default below; a deployment that builds its URL from parts must name its own. `minLength: 1`
 * because an UNSET value would become that default.
 */
const OWN_BROKER_LOGIN: Presence = {
    minLength: 1,
    placeholder: 'guest',
    productionOnly: true,
    skipWhen: buildsNoBrokerUrl
};

/** RabbitMQ: the connection, and the retry policy every queue inherits. */
export const queueConfig = defineConfig({
    name: 'queue',
    shape: {
        NODE_RABBITMQ_URL: text({ sensitive: true }),
        NODE_RABBITMQ_HOST: text({ default: '127.0.0.1' }),
        NODE_RABBITMQ_PORT: int({ min: 1, max: 65_535 }),
        NODE_RABBITMQ_USER: text({ default: 'guest', required: OWN_BROKER_LOGIN }),
        NODE_RABBITMQ_PASSWORD: text({
            default: 'guest',
            sensitive: true,
            required: OWN_BROKER_LOGIN
        }),
        NODE_RABBITMQ_ENABLED: flag({ default: true }),
        NODE_QUEUE_MAX_ATTEMPTS: int({ default: 5, min: 1 }),
        NODE_QUEUE_RETRY_DELAY_SECONDS: int({ default: 30, min: 1 })
    }
});

/**
 * Redis: the response cache's connection and its switches. The rate limiter and the single-use
 * claims have their own (`NODE_RATE_LIMIT_REDIS_URL`).
 */
export const redisConfig = defineConfig({
    name: 'redis',
    shape: {
        NODE_REDIS_URL: text({ sensitive: true }),
        NODE_REDIS_PASSWORD: text({ sensitive: true }),
        NODE_REDIS_HOST: text({ default: '127.0.0.1' }),
        NODE_REDIS_PORT: int({ min: 1, max: 65_535 }),
        NODE_REDIS_CACHE_PREFIX: text({ default: 'boilerplate-node-backend' }),
        NODE_REDIS_CACHE_ENABLED: flag({ default: true })
    }
});

/** Where promoted images live: the machine's own disk, or an S3-compatible bucket. */
const MEDIA_DRIVERS = ['local', 's3'] as const;

/**
 * Whether the S3 settings are not needed: any driver but `s3`. Reads the raw selector the way its
 * own `choice` field does (trimmed, lower-cased) — an unset one is `local`.
 *
 * @param environment - the environment being judged at boot
 */
const keepsMediaLocal = (environment: Environment): boolean =>
    (environment.NODE_MEDIA_DRIVER?.trim().toLowerCase() ?? 'local') !== 's3';

/** Image processing limits and where uploads land. */
export const imageConfig = defineConfig({
    name: 'images',
    shape: {
        NODE_IMAGE_MAX_INPUT_PIXELS: int({ default: sharedDefaults.images.maxInputPixels, min: 1 }),
        NODE_IMAGE_MAX_DIMENSION: int({ default: sharedDefaults.images.maxDimension, min: 1 }),
        NODE_IMAGE_THUMBNAIL_DIMENSION: int({
            default: sharedDefaults.images.thumbnailDimension,
            min: 1
        }),
        NODE_PUBLIC_PATH: text({ default: 'public' }),
        NODE_QUARANTINE_RETENTION_HOURS: int({
            default: sharedDefaults.images.quarantineRetentionHours,
            min: 1
        }),
        NODE_QUARANTINE_PATH: text({ default: path.join('tmp', 'quarantine') }),
        NODE_MEDIA_DRIVER: choice(MEDIA_DRIVERS, { default: 'local' }),
        // The S3 settings below are read only when NODE_MEDIA_DRIVER=s3, and then all but the
        // bucket and region must be set: a boot without them refuses rather than failing at the
        // first upload.
        NODE_MEDIA_S3_ENDPOINT: text({ required: { minLength: 1, skipWhen: keepsMediaLocal } }),
        NODE_MEDIA_S3_BUCKET: text({ default: 'media' }),
        // Garage's own default region name; any S3 server that ignores the region accepts it.
        NODE_MEDIA_S3_REGION: text({ default: 'garage' }),
        NODE_MEDIA_S3_ACCESS_KEY_ID: text({
            required: { minLength: 1, skipWhen: keepsMediaLocal }
        }),
        NODE_MEDIA_S3_SECRET_ACCESS_KEY: secret({ minLength: 1, skipWhen: keepsMediaLocal })
    }
});

/** Outbound requests this server makes on a caller-supplied URL (webhooks, remote images). */
export const outboundConfig = defineConfig({
    name: 'outbound',
    shape: {
        NODE_OUTBOUND_ALLOWED_PORTS: csv()
    },
    check: (config) =>
        config.NODE_OUTBOUND_ALLOWED_PORTS.filter(
            (port) => !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65_535
        ).map((port) => `NODE_OUTBOUND_ALLOWED_PORTS has ${port}, which is not a port number`)
});

/**
 * Whether the ALTCHA secret is not needed: any provider but `altcha`. Reads the raw selector the
 * way its own field does (trimmed, lower-cased); an unset one is `none`.
 *
 * @param environment - the environment being judged at boot
 */
const usesNoAltcha = (environment: Environment): boolean =>
    (environment.NODE_ANTIBOT_PROVIDER?.trim().toLowerCase() ?? 'none') !== 'altcha';

/** The anti-abuse ladder: email policy, and the human-challenge provider with its credentials. */
export const antibotConfig = defineConfig({
    name: 'antibot',
    shape: {
        NODE_ANTIBOT_PROVIDER: text({ default: 'none', case: 'lower' }),
        NODE_ANTIBOT_EMAIL_POLICY: choice(['off', 'disposable', 'mx'], { default: 'off' }),
        NODE_ANTIBOT_EMAIL_ALLOWLIST: csv({ case: 'lower' }),
        NODE_ANTIBOT_EMAIL_DENYLIST_EXTRA: csv({ case: 'lower' }),
        NODE_ANTIBOT_ALTCHA_SECRET: secret({
            minLength: 16,
            minBytes: 32,
            placeholder: 'your-altcha-signing-secret-here',
            skipWhen: usesNoAltcha
        }),
        NODE_ANTIBOT_ALTCHA_COST: int({ default: 100_000, min: 1 }),
        NODE_ANTIBOT_TURNSTILE_SITE_KEY: text(),
        NODE_ANTIBOT_TURNSTILE_SECRET: text({ sensitive: true })
    },
    check: (config) => {
        /**
         * Selecting a provider is a choice; selecting one without its secret is not. It would
         * throw on the first guarded request — a signup outage that reads as a bug.
         */
        if (config.NODE_ANTIBOT_PROVIDER === 'turnstile')
            return [
                ...(config.NODE_ANTIBOT_TURNSTILE_SITE_KEY
                    ? []
                    : ['NODE_ANTIBOT_TURNSTILE_SITE_KEY']),
                ...(config.NODE_ANTIBOT_TURNSTILE_SECRET ? [] : ['NODE_ANTIBOT_TURNSTILE_SECRET'])
            ];
        return [];
    }
});
