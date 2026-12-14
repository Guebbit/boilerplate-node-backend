---
source: src/infrastructure/adapters/config.ts
source_sha256: b9376299a11db070ecc3a1bcfefe25a21fbb938f2790f1576d811ef76ddfe4d3
context_sha256: fae48c008baf86501cdf4776a1311a97650de9e171710e0c0f4a0865e76bbf4c
generated_at: 2026-12-14T07:40:24.575596+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/config.ts

## Purpose
Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse (antibot) ladder. Each adapter gets its own `defineConfig` slice, so an invalid value is reported under the name of the adapter it belongs to.

## Key elements
- `mailConfig` (`name: 'mail'`): transport selector (`NODE_MAIL_TRANSPORT`, default `smtp`), SMTP host, port, TLS requirement, credentials, sender and `NODE_SUPPORT_EMAIL`, plus the `NODE_E2E_RUN` flag. Its `check` enforces two rules:
  - If `NODE_SMTP_HOST` is set, then `NODE_SMTP_USER`, `NODE_SMTP_PASS` and `NODE_SMTP_SENDER` must be set too.
  - During an e2e run with the `smtp` transport, the host must be `localhost`, `127.0.0.1`, `::1` or `mailpit`.
- `supportEmail()`: returns `NODE_SUPPORT_EMAIL`, or throws `ConfigError` if it is unset.
- `MailConfig`: type of the parsed mail slice.
- `queueConfig` (`'queue'`): RabbitMQ URL, host, port, user, password, an enabled flag, and the retry policy (`NODE_QUEUE_MAX_ATTEMPTS` defaults to 5, `NODE_QUEUE_RETRY_DELAY_SECONDS` to 30).
- `redisConfig` (`'redis'`): Redis URL, password, host, port, cache key prefix, and a cache-enabled flag. The connection is shared by the cache and the rate limiter.
- `imageConfig` (`'images'`): image pixel and dimension limits, thumbnail size, public path, quarantine path and retention, and the media driver (`local` or `s3`). Defaults for the limits and retention come from `sharedDefaults.images`. The S3 endpoint, access key ID and secret key are required only when the driver is `s3`, enforced through `skipWhen: keepsMediaLocal`.
- `outboundConfig` (`'outbound'`): `NODE_OUTBOUND_ALLOWED_PORTS` as a CSV list. Its `check` rejects any entry that is not an integer from 1 to 65535.
- `ALTCHA_SECRET_MIN_LENGTH` (16): the minimum length of the ALTCHA HMAC secret.
- `antibotConfig` (`'antibot'`): provider selector (default `none`), email policy (`off`, `disposable` or `mx`), email allow/deny lists, and the ALTCHA and Turnstile credentials. Its `check` reports missing or too-short secrets for whichever provider is selected.

## Relationships
- The antibot slice is consumed by `src/infrastructure/adapters/antibot.ts` and the `antibot-providers/` files (`altcha.ts`, `turnstile.ts`, `index.ts`). The provider registry imports this file, which is why the provider name is plain text here.
- `cache.ts` uses the Redis slice, `image.ts` and `image-store.ts` use the image slice, and mail-related code uses the mail slice. These follow from the slices' documented purposes.
- `src/app/config.ts` is the app tier. It probes the antibot provider name at boot, and `src/app/config-routes.ts` is a related neighbor.
- Other neighbors (`src/app/jobs.ts`, `src/app/static-assets.ts`, `scripts/db/sync-media.ts`, and `scenarios/support/demo.ts`, `live-broker.ts` and `live-guards.ts`) depend on this file. The content shows only that they are linked in the graph, not which exports they use.

## Notes
- `NODE_ANTIBOT_PROVIDER` is not validated against a list here. The provider registry's resolver rejects unknown names, and `src/app/config.ts` checks the name at boot.
- `NODE_ENV=test` skips the boot check. This is why `supportEmail()` throws explicitly instead of returning `undefined`.
- Infrastructure code may not import a module, which is why `NODE_SUPPORT_EMAIL` lives in this file.
- `keepsMediaLocal` reads the raw `NODE_MEDIA_DRIVER`, trimmed and lower-cased, and treats an unset value as `local`.
- Setting `NODE_SMTP_REQUIRE_TLS` to false is intended only for plain-SMTP sinks such as Mailpit.
- The `NODE_ANTIBOT_PROVIDER` check returns the names of the offending variables. For ALTCHA that means a secret shorter than `ALTCHA_SECRET_MIN_LENGTH`. For Turnstile it means a missing site key or secret.
