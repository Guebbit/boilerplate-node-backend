---
source: src/infrastructure/adapters/config.ts
source_sha256: 1d097f96020c6438bd34d157af7c749f9e4cec1f6032494a9a1d6d556c45ac2c
context_sha256: 63cd31fd6eaa013bcd6806882716e97b2aec08116873b4132687dd16130387d5
generated_at: 2026-12-29T06:02:09.542025+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/config.ts

## Purpose
Defines the configuration slices for the infrastructure adapters: mail, the message broker (RabbitMQ), Redis, images/media storage, outbound requests, and the anti-abuse ladder. Each adapter gets its own slice, so an invalid value names the adapter it belongs to. Cross-field rules are checked at boot through each slice's `check` function.

## Key elements
- `mailConfig`: slice `mail`. It covers the transport selector (`NODE_MAIL_TRANSPORT`, default `smtp`), the SMTP host, port, TLS requirement, credentials and sender, `NODE_SUPPORT_EMAIL` and `NODE_E2E_RUN`. Its `check` reports two problems:
  - An SMTP host that is set without `NODE_SMTP_USER`, `NODE_SMTP_PASS` or `NODE_SMTP_SENDER`.
  - An e2e run on the `smtp` transport whose host is not local (`localhost`, `127.0.0.1`, `::1`, `mailpit`).
- `supportEmail()`: returns `NODE_SUPPORT_EMAIL`. It throws `ConfigError` when the value is unset.
- `MailConfig`: the type of the parsed mail slice.
- `queueConfig`: slice `queue`. It covers the RabbitMQ URL, host, port, user, password and enabled flag, plus `NODE_QUEUE_MAX_ATTEMPTS` (default 5) and `NODE_QUEUE_RETRY_DELAY_SECONDS` (default 30). User and password default to `guest`. In production a deployment that builds its URL from parts must set its own login. `buildsNoBrokerUrl` skips that requirement when a URL is given, no port is set, or the queue is disabled.
- `redisConfig`: slice `redis`. It covers the response cache's URL, password, host, port, key prefix (default `boilerplate-node-backend`) and enabled flag.
- `imageConfig`: slice `images`. It covers image limits (defaults come from `sharedDefaults.images`), the public path, the quarantine path and retention, and `NODE_MEDIA_DRIVER` (`local` or `s3`). The S3 endpoint, access key ID and secret access key are required only when the driver is `s3` (via `keepsMediaLocal`). The bucket defaults to `media` and the region to `garage`.
- `outboundConfig`: slice `outbound`. It holds `NODE_OUTBOUND_ALLOWED_PORTS` as a CSV list, and its `check` rejects entries that are not port numbers from 1 to 65535.
- `antibotConfig`: slice `antibot`. It covers:
  - the provider selector (`NODE_ANTIBOT_PROVIDER`, default `none`);
  - the email policy (`off`, `disposable` or `mx`), allowlist and extra denylist;
  - the ALTCHA secret and cost;
  - the Turnstile site key and secret.

  The ALTCHA secret is required only when the provider is `altcha`. When the provider is `turnstile`, `check` reports a missing site key or secret.

## Relationships
- Built on `@infrastructure/config/define`, `fields`, `store` and `defaults.generated`. The last supplies `sharedDefaults.images`.
- The module doc says `NODE_ANTIBOT_PROVIDER` stays plain text here because the valid names live in the provider registry (`antibot-providers/index.ts`), which imports this file. The registry's resolver refuses an unknown name. The app tier probes it at boot via `app/config.ts`.
- The adapter files in this graph (`antibot.ts`, `antibot-providers/altcha.ts` and `turnstile.ts`, `cache.ts`, `image.ts`, `image-store.ts`, `job-drain.ts`, `mail-transports.ts`, `mailer.ts`) sit alongside these slices. The mailer and the transports read the mail slice, per the file's own comments.
- `scripts/db/sync-media.ts`, `src/app/config-routes.ts`, `src/app/jobs.ts` and `src/app/static-assets.ts` are also linked to this file in the graph.

## Notes
- `NODE_SUPPORT_EMAIL` lives here because the mailer reads it and infrastructure may not import a module.
- `NODE_ENV=test` skips the boot check, so `supportEmail()` gives suites a clear error instead of an `undefined` address.
- The default `guest`/`guest` RabbitMQ login suits developer machines. The `minLength: 1` requirement exists because an unset value would otherwise silently become that default.
- `NODE_SMTP_REQUIRE_TLS` defaults to true. It should be turned off only for a plain-SMTP sink such as Mailpit.
- The Redis slice covers the response cache only. The rate limiter and single-use claims use `NODE_RATE_LIMIT_REDIS_URL`, which is defined elsewhere.
- The selector helpers `keepsMediaLocal` and `usesNoAltcha` read the raw environment, trimmed and lower-cased, matching their fields. An unset selector counts as `local` or `none`.
