---
source: src/infrastructure/adapters/config.ts
source_sha256: 1d097f96020c6438bd34d157af7c749f9e4cec1f6032494a9a1d6d556c45ac2c
context_sha256: 63cd31fd6eaa013bcd6806882716e97b2aec08116873b4132687dd16130387d5
generated_at: 2026-12-29T05:14:50.807062+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/config.ts

## Purpose
Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse ("antibot") ladder. Each adapter gets its own slice, so an invalid value is reported under the adapter it belongs to. Each slice is built with `defineConfig` and the field helpers from `@infrastructure/config/*`.

## Key elements
- `mailConfig` — slice `mail`. It covers the transport selector (`NODE_MAIL_TRANSPORT`, default `smtp`), the SMTP host, port, TLS requirement, credentials and sender, `NODE_SUPPORT_EMAIL` (required) and `NODE_E2E_RUN`. Its `check` has two rules:
  - If `NODE_SMTP_HOST` is set, the user, password and sender must be set too.
  - An e2e run on the `smtp` transport may only use a local host (`localhost`, `127.0.0.1`, `::1`, `mailpit`).
- `supportEmail()` — returns `NODE_SUPPORT_EMAIL`. It throws `ConfigError` if the value is unset, which matters because `NODE_ENV=test` skips the boot check.
- `MailConfig` — type of the parsed mail slice.
- `queueConfig` — slice `queue`. It holds the RabbitMQ URL, host, port, user, password and enabled flag, plus `NODE_QUEUE_MAX_ATTEMPTS` (default 5) and `NODE_QUEUE_RETRY_DELAY_SECONDS` (default 30).
- `redisConfig` — slice `redis`. It holds the cache connection (URL, password, host, port), the cache prefix and the enabled flag.
- `imageConfig` — slice `images`. It holds image size limits (defaults from `sharedDefaults.images`), the public path, the quarantine path and retention, and the media driver (`local` or `s3`) with the S3 endpoint, bucket, region and keys.
- `outboundConfig` — slice `outbound`. It holds `NODE_OUTBOUND_ALLOWED_PORTS` as a CSV list, and its `check` rejects any entry that isn't an integer from 1 to 65535.
- `antibotConfig` — slice `antibot`. It holds:
  - the provider selector, as plain lower-cased text (default `none`);
  - the email policy (`off`, `disposable` or `mx`), the allowlist and the extra denylist;
  - the ALTCHA secret and cost;
  - the Turnstile site key and secret.

  Its `check` requires both Turnstile values when the provider is `turnstile`.

## Relationships
- The file imports `defineConfig`/`ConfigError`, the field builders, the `Environment` type and the generated `sharedDefaults` from `@infrastructure/config/*`.
- The `antibot-providers` registry (`index.ts`) imports this file, as the module doc says. The provider names are therefore not validated here. The registry's resolver rejects unknown names, and the app tier checks them at boot in `app/config.ts`. `altcha.ts` and `turnstile.ts` correspond to the ALTCHA and Turnstile fields, and `antibot.ts` is the antibot adapter.
- The remaining adapter neighbors line up with these slices: `mailer.ts` and `mail-transports.ts` with `mailConfig`, `cache.ts` with `redisConfig`, `image.ts` and `image-store.ts` with `imageConfig`, and `job-drain.ts` with `queueConfig`. I can't confirm exactly which slice each one reads from this file alone.
- `src/app/config.ts`, `config-routes.ts`, `jobs.ts` and `static-assets.ts`, along with `scripts/db/sync-media.ts`, are related in the dependency graph. The file content doesn't show how they use it.

## Notes
- `NODE_SUPPORT_EMAIL` lives here because the mailer reads it and infrastructure may not import a module.
- The RabbitMQ user and password default to `guest`/`guest`. In production they become required (`productionOnly`) when the URL is built from parts. They are skipped when `NODE_RABBITMQ_URL` is set, when no port is set, or when the queue is disabled.
- The S3 endpoint, access key and secret are required only when `NODE_MEDIA_DRIVER=s3`. The ALTCHA secret is required only when the provider is `altcha`. The ALTCHA secret needs at least 16 characters and 32 bytes.
- The rate limiter and single-use claims use a separate Redis URL (`NODE_RATE_LIMIT_REDIS_URL`), not `redisConfig`.
- `NODE_SMTP_REQUIRE_TLS` defaults to true and should be turned off only for a plain-SMTP sink such as Mailpit.
- Further docs: `docs/operate/configuration.md#who-owns-what`.
