---
source: src/infrastructure/adapters/config.ts
source_sha256: b9376299a11db070ecc3a1bcfefe25a21fbb938f2790f1576d811ef76ddfe4d3
context_sha256: fae48c008baf86501cdf4776a1311a97650de9e171710e0c0f4a0865e76bbf4c
generated_at: 2026-12-14T10:30:53.538258+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/config.ts

## Purpose
Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse ladder. Each adapter gets its own `defineConfig` slice, so an invalid value is reported under the adapter it belongs to.

## Key elements
- `mailConfig` (`name: 'mail'`): transport selector (`NODE_MAIL_TRANSPORT`, default `smtp`), SMTP host/port/TLS/credentials, `NODE_SUPPORT_EMAIL` and `NODE_E2E_RUN`. Its `check` does two things:
  - It requires `NODE_SMTP_USER`, `NODE_SMTP_PASS` and `NODE_SMTP_SENDER` whenever `NODE_SMTP_HOST` is set.
  - In an e2e run with the `smtp` transport, it only allows local sink hosts (`localhost`, `127.0.0.1`, `::1`, `mailpit`).
- `supportEmail()`: returns `NODE_SUPPORT_EMAIL`, or throws `ConfigError` if it is unset.
- `MailConfig`: type alias for the parsed mail slice.
- `queueConfig` (`'queue'`): RabbitMQ URL/host/port/user/password/enabled flag, plus `NODE_QUEUE_MAX_ATTEMPTS` (default 5) and `NODE_QUEUE_RETRY_DELAY_SECONDS` (default 30).
- `redisConfig` (`'redis'`): Redis URL/host/port/password, cache key prefix and cache-enabled flag.
- `imageConfig` (`'images'`): image pixel and dimension limits and thumbnail size (defaults from `sharedDefaults.images`), public and quarantine paths, quarantine retention, `NODE_MEDIA_DRIVER` (`local` or `s3`), and the S3 endpoint, bucket, region and keys. The endpoint, access key ID and secret key are required only when the driver is `s3`, via the `keepsMediaLocal` skip predicate.
- `outboundConfig` (`'outbound'`): `NODE_OUTBOUND_ALLOWED_PORTS` as a CSV list. Its `check` rejects any entry that is not an integer from 1 to 65535.
- `antibotConfig` (`'antibot'`): provider selector, email policy (`off`, `disposable` or `mx`), allow and deny lists, and ALTCHA and Turnstile credentials. Its `check` requires the credentials of the selected provider.
- `ALTCHA_SECRET_MIN_LENGTH` (16): the minimum ALTCHA HMAC secret length, exported for use elsewhere.

## Relationships
- The antibot adapter files (`src/infrastructure/adapters/antibot.ts` and `src/infrastructure/adapters/antibot-providers/index.ts`, `altcha.ts`, `turnstile.ts`) sit in the same dependency cluster. The module doc says the provider registry imports this file, which is why `NODE_ANTIBOT_PROVIDER` is plain text here.
- Other adapter neighbors (`cache.ts`, `image.ts`, `image-store.ts`) are the likely consumers of the Redis and image slices.
- `src/app/config.ts` is where the module doc says the app tier probes the provider name at boot. `config-routes.ts`, `jobs.ts` and `static-assets.ts` in `src/app` are also graph neighbors.
- `scenarios/support/*` and `scripts/db/sync-media.ts` are also linked in the graph. The file content does not show how they use it.

## Notes
- `NODE_ENV=test` skips the boot check, which is why `supportEmail()` throws explicitly instead of returning `undefined`.
- The antibot `check` only validates the credentials of the selected provider. Whether the provider name is valid is checked by the registry resolver, not here.
- `NODE_SUPPORT_EMAIL` lives here because the mailer reads it and infrastructure may not import a module.
- `NODE_SMTP_REQUIRE_TLS` defaults to true. It should be turned off only for plain-SMTP sinks such as Mailpit.
- The `check` functions return the offending variable names, or a message in the case of the e2e SMTP host and the outbound ports.
- See `docs/operate/configuration.md#who-owns-what`.
