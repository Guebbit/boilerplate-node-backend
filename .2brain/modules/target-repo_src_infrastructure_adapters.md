---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/adapters/
files: 36
updated: 2026-12-14T14:23:31.533183+00:00
---

# src/infrastructure/adapters/

## Purpose

This module holds the infrastructure adapters: the code that talks to the outside world (mail, RabbitMQ, Redis, image storage, remote HTTPS) and the shared plumbing around them (logging, config, filesystem helpers). Each adapter hides its backend behind a narrow port, so the rest of the codebase never touches `nodemailer`, `amqplib`, `sharp`, S3 or node-redis directly. Optional dependencies (broker, cache) fail open or no-op, so an unconfigured or unreachable service degrades the app rather than erroring requests.

## Key parts

- **Anti-automation ladder** (`antibot.ts`, `antibot-verdict.ts`, `antibot-providers/`)
  - `antibot.ts` is rung 2. It checks an email's domain against the `NODE_ANTIBOT_EMAIL_POLICY` setting (off by default).
  - `antibot-providers/index.ts` is rung 3, the human-challenge port. `NODE_ANTIBOT_PROVIDER` selects `none` (the default no-op), `turnstile` (Cloudflare) or `altcha` (self-hosted proof-of-work).
  - `altcha-store.ts` makes solved ALTCHA challenges single-use.
  - Both rungs share the verdict type in `antibot-verdict.ts`.
- **Mail** (`mailer.ts`, `mail-transports.ts`, `smtp-transport.ts`, `template-registry.ts`, `email.worker.ts`)
  - `mailer.ts` renders EJS templates and sends inline or via the queue.
  - `mail-transports.ts` is the transport registry selected by `NODE_MAIL_TRANSPORT`. Only `smtp` is registered in production, and `smtp-transport.ts` holds its nodemailer client.
  - `template-registry.ts` maps template names to file paths.
  - `email.worker.ts` consumes queued email jobs.
  - Several of these files are split out so that jest setup can load them without importing `nodemailer` or `ejs`.
- **Background jobs** (`queue.ts`, `job-dispatch.ts`, `job-drain.ts`, `job-kinds.ts`)
  - `queue.ts` is the RabbitMQ adapter.
  - `job-dispatch.ts` is the producers' entry point. It publishes to the broker, holds the job in a durable fallback queue if the broker is down, or tells the caller to run inline if no broker is configured.
  - `job-drain.ts` is the worker side of that fallback queue.
  - `job-kinds.ts` classifies jobs as light, external or heavy and assigns them to the `worker` or `worker-heavy` role.
- **Redis** (`redis.ts`, `managed-connection.ts`, `cache.ts`, `limits-redis.ts`)
  - `redis.ts` holds the shared URL, client options and error classification.
  - `managed-connection.ts` provides the common fail-open lifecycle, with recovery on demand and no timer-based retry.
  - `cache.ts` is the tagged byte cache.
  - `limits-redis.ts` connects to a separate non-evicting instance for rate-limit counters and single-use claims. It deliberately has no fallback to the cache's URL.
- **Images and media** (`image-store.ts`, `image.ts`, `image-signatures.ts`, `image.worker.ts`, `remote-image.ts`, `media-bucket.ts`, `orphaned-images.ts`, `filesystem.ts`)
  - `image-store.ts` is the single port for reading, writing and deleting images. The local-filesystem and S3 backends are selected by `NODE_MEDIA_DRIVER`.
  - `image.ts` is the only file that uses `sharp`.
  - `image-signatures.ts` sniffs magic bytes instead of trusting `Content-Type`.
  - `image.worker.ts` promotes quarantined uploads and makes thumbnails.
  - `remote-image.ts` re-hosts remote pictures such as avatars.
  - `media-bucket.ts` prepares the bucket and uploads the fixture images.
  - `orphaned-images.ts` reaps unreferenced images.
  - `filesystem.ts` provides shared disk helpers.
- **Outbound HTTPS safety** (`ssrf-guard.ts`, `ssrf-exemptions.ts`, `pinned-https.ts`)
  - `ssrf-guard.ts` resolves a hostname, validates every address, and pins the connection to the validated one.
  - `pinned-https.ts` is the single outbound path for user- or provider-supplied URLs. It does not follow redirects.
  - `ssrf-exemptions.ts` is a registry of origins allowed to resolve to private addresses. It is empty in production.
- **Logging** (`logger.ts`, `log-scrub.ts`, `semantic-names.ts`, `top-app-frame.ts`)
  - `logger.ts` defines the winston-based `Logger` port and its redaction pipeline.
  - `log-scrub.ts` holds the redaction policy and the message masks.
  - `semantic-names.ts` renames fields to OpenTelemetry semantic-convention names.
  - `top-app-frame.ts` extracts the first in-repo stack frame, since production logs carry no stack.
- **Config** (`config.ts`) declares one `defineConfig` slice per adapter (mail, RabbitMQ, Redis, media, outbound requests, anti-abuse), so invalid values are reported under the adapter they belong to.

## How it connects

- It sits under `src/infrastructure/`, alongside `src/infrastructure/http/`. It also sits below `@kernel` and `@modules`, so it cannot import them. `image.worker.ts` therefore exposes an inverted writeback port that `src/app/workers.ts` registers at boot.
- Modules such as `src/modules/account/`, `users/`, `webhooks/`, `notes/`, `access/`, `api-keys/`, `audit-logs/` and `locales/` call these adapters, for example for mail, jobs, images, outbound HTTPS and anti-abuse checks. Each caller decides what a `refused` antibot verdict means for its own endpoint.
- `src/modules/observability/` relates to the logging and redaction files. `log-scrub.ts` is loaded by `otel-sdk.ts` before instrumentations patch.
- `scenarios/` and the jest setup register test doubles: mail transports (`log`, `outbox`) and SSRF-exempt origins. This is why several files here are import-light.
- `docs/understand/defences/ssrf.md` documents the SSRF rules.
- `k8s/` and `scripts/` relate to the deployment side, such as the separate `limits` Redis, the `worker` and `worker-heavy` roles, and bucket and media setup.

## Where to start

- `job-dispatch.ts`, to see how the broker, fallback queue and inline paths fit together. Most other adapters follow the same fail-open, optional-dependency approach.
- `managed-connection.ts`, for the shared lifecycle behind the Redis-backed adapters. After that, read `image-store.ts` or `mailer.ts` as examples of a port with swappable backends.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_adapters["src/infrastructure/adapters/"]
    m_docs_understand_defences["docs/understand/defences/<br/>21 files"]
    m_k8s["k8s/<br/>23 files"]
    m_scenarios["scenarios/<br/>36 files"]
    m_scripts["scripts/<br/>88 files"]
    m_scripts_audit["scripts/audit/<br/>29 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_access["src/modules/access/<br/>21 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>36 files"]
    m_src_modules_api_keys["src/modules/api-keys/<br/>34 files"]
    m_src_infrastructure_adapters --- m_docs_understand_defences
    m_src_infrastructure_adapters --- m_k8s
    m_src_infrastructure_adapters --- m_scenarios
    m_src_infrastructure_adapters --- m_scripts
    m_src_infrastructure_adapters --- m_scripts_audit
    m_src_infrastructure_adapters --- m_scripts_contracts
    m_src_infrastructure_adapters --- m_shared_rules
    m_src_infrastructure_adapters --- m_src
    m_src_infrastructure_adapters --- m_src_infrastructure
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_modules_access
    m_src_infrastructure_adapters --- m_src_modules_account
    m_src_infrastructure_adapters --- m_src_modules_account_controllers
    m_src_infrastructure_adapters --- m_src_modules_account_services
    m_src_infrastructure_adapters --- m_src_modules_api_keys
    style m_src_infrastructure_adapters stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_docs_understand_defences|docs/understand/defences/]] · [[target-repo_k8s|k8s/]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_access|src/modules/access/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_account_controllers|src/modules/account/controllers/]] · [[target-repo_src_modules_account_services|src/modules/account/services/]] · … and 8 more

## Files
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts` — Single-use record for ALTCHA challenges, so a solved challenge cannot be spent twice. It works in two steps around altcha-lib's `verify`: a read-only peek (`isSpent`) before verification, and a claim (`claim`) only after `verify` returned `verified: true`. Nothing unsigned ever writes, because the id is read from the payload before it is trusted. Otherwise an attacker could fill memory and Redis with random ids.
- `src/infrastructure/adapters/antibot-providers/altcha.ts` — Self-hosted ALTCHA proof-of-work adapter for the human-challenge port. The server issues and verifies the challenge itself, with no vendor, third-party script or outbound traffic. That is the reason to choose it over `turnstile`. The trade-off is that the work runs on the visitor's device.
- `src/infrastructure/adapters/antibot-providers/index.ts` — Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation answers it. The choice is a deployment decision via `NODE_ANTIBOT_PROVIDER`. The boilerplate ships `none`, and a live project adds one adapter file plus one registry entry.
- `src/infrastructure/adapters/antibot-providers/none.ts` — The no-op human-challenge (antibot) provider that ships by default. It always passes verification and renders no widget, so tests, the demo, and a fresh boilerplate checkout never load a third-party widget or send visitor traffic to an external service.
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` — Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL for the client, and verifies client tokens server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script is loaded in pages, with the data-protection implications that follow.
- `src/infrastructure/adapters/antibot-verdict.ts` — Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting apart.
- `src/infrastructure/adapters/antibot.ts` — Implements rung 2 of the anti-automation ladder: deciding whether an email address may proceed, based on its domain. Depending on the `NODE_ANTIBOT_EMAIL_POLICY` setting, it refuses known disposable-inbox domains or, more strictly, domains that cannot receive mail. The policy is off by default. This module only answers yes/no. Each caller decides what a `refused` verdict means for its own endpoint.
- `src/infrastructure/adapters/cache.ts` — Redis cache adapter: an opaque byte store with tags. Every function fails open, so if Redis is unreachable or caching is disabled the app keeps serving without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.
- `src/infrastructure/adapters/config.ts` — Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse ladder. Each adapter gets its own `defineConfig` slice, so an invalid value is reported under the adapter it belongs to.
- `src/infrastructure/adapters/email.worker.ts` — Queue consumer for email jobs. It takes one queued job, renders the EJS template and sends it over SMTP through the mailer. It is the consumer counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`. `consumeFromQueue` wires it up when a broker is configured. It does no locale handling, because the producer has already resolved every string before publishing.
- `src/infrastructure/adapters/filesystem.ts` — Small, dependency-light filesystem helpers shared by every adapter that touches disk. They centralize the cross-mount move fallback, the log-and-swallow delete pattern, an atomic write, and two directory sweeps (age-based and reference-based). That way no adapter has to re-derive them.
- `src/infrastructure/adapters/image-signatures.ts` — Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It protects against mislabelled or malicious uploads (for example, an SVG carrying script, or valid PNG bytes stored under an `.html` extension). It is deliberately dependency-free: a small signature table is easier to audit than a library like `file-type`.
- `src/infrastructure/adapters/image-store.ts` — The single port through which the rest of the codebase reads, writes and deletes uploaded images. `imageUrl` is treated as an opaque handle: only this module knows whether it names a file under `public/`, a bucket object, or something it doesn't own. This keeps storage-backend changes (for example, moving uploads to a bucket) confined to one file. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket.
- `src/infrastructure/adapters/image.ts` — A thin wrapper around `sharp` that provides two pure `Buffer → Buffer` image transforms: `digestImage` (sanitise and re-encode an upload) and `thumbnailImage` (make a WebP thumbnail). All sharp-specific code is kept in this file, so replacing the library means rewriting these two functions and nothing else.
- `src/infrastructure/adapters/image.worker.ts` — Turns a quarantined image upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. One pipeline, `digestQuarantinedImage`, is shared by the queued worker (`handleImageDigestJob`) and the no-broker inline path (`enqueueImageDigest`). The file sits below `@kernel`/`@modules` and can't import them, so the writeback is an inverted port that `src/app/workers.ts` registers at boot.
- `src/infrastructure/adapters/job-dispatch.ts` — Single entry point for producers to hand off a background job. It publishes the job to the broker, or, if a broker is configured but down, stores it in a durable fallback queue so it is neither dropped nor run on a request thread. When no broker is configured at all, it tells the caller to run the work itself.
- `src/infrastructure/adapters/job-drain.ts` — The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job and a delivered one end the same way. It also runs consumers' `fallbackSweep`s while the broker is down.
- `src/infrastructure/adapters/job-kinds.ts` — Classifies the work carried by job channels into kinds (`light`, `external`, `heavy`) and decides which worker role processes which kind. It exists because one process can't be sized for all three: the standard `worker` handles cheap, I/O-bound jobs with many in flight, while `worker-heavy` handles heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.
- `src/infrastructure/adapters/limits-redis.ts` — Manages the connection to the dedicated `limits` Redis instance, which holds data that must not be evicted: rate-limit counters and single-use claims (e.g. spent ALTCHA solutions). It is separate from the `allkeys-lru` cache Redis so cache pressure can never reset a budget or make a solution replayable. There is deliberately no fallback to the cache's URL.
- `src/infrastructure/adapters/log-scrub.ts` — Decides what of an error and of free-form message text may reach a log line or a span. It holds the key-name redaction policy, scrubbing for known error classes, and regex masks for addresses and credential shapes in message text, which key-name redaction never inspects. It is written to be import-light (relative imports only, no winston) so it can sit on jest `globalSetup`'s chain and be loaded by `otel-sdk.ts` before instrumentations patch.
- `src/infrastructure/adapters/logger.ts` — Structured logging layer built on winston. It defines the narrow `Logger` port the rest of the codebase depends on, and the redaction pipeline that scrubs credentials and personal data from log records before they reach a transport. It uses relative imports rather than the `@infrastructure` alias because it sits on an import chain (via `scenarios/support/ephemeral-mongo.ts`) that is loaded outside jest's normal module resolution.
- `src/infrastructure/adapters/mail-transports.ts` — The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Transports that merely pretend to send (`log`, `outbox`) are test doubles registered from `scenarios/support/doubles/`. The file is deliberately light, with no `nodemailer` or `ejs` imports at runtime, because jest setup and the development doubles load it before the application.
- `src/infrastructure/adapters/mailer.ts` — The mail adapter: it renders EJS email templates and delivers them through the configured named transport. It can do this inline or through the job queue. Controllers and services call it so that a slow SMTP server doesn't stretch out request latency.
- `src/infrastructure/adapters/managed-connection.ts` — Defines the lifecycle for one optional Redis-style dependency, shared by the cache adapter and the rate-limit store. Unconfigured is a supported deployment and unreachable is a degraded one, and neither may turn a request into an error. The file centralises the memoised handle, shared in-flight connect, warn-once latch, fail-open getter, status reader and close, so each adapter supplies only its own open, check and close logic. It does not retry on a timer. Recovery happens on demand, when the next call arrives.
- `src/infrastructure/adapters/media-bucket.ts` — One-time bucket preparation for a stack using the S3 storage driver. It switches on the bucket's website endpoint (the edge reads `/images/*` from it) and uploads the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404, because `/images/*` is served from the bucket rather than from the app image.
- `src/infrastructure/adapters/orphaned-images.ts` — Implements the nightly `reap:orphaned-images` job's work as a testable function. It deletes stored images (originals and thumbnails) that no live document references. Orphans arise from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases reseeded under files on a persistent disk.
- `src/infrastructure/adapters/pinned-https.ts` — Provides the single outbound HTTPS path for URLs supplied by a user or provider. Each request is SSRF-checked, DNS-pinned to the validated address, and never redirected. Webhook delivery and the avatar download both use it. It lives in its own file so that `ssrf-guard.ts` can be mocked whole by `remote-image.test.ts` while the request itself stays behind that seam.
- `src/infrastructure/adapters/queue.ts` — RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the process's single confirm channel, queue declaration and consumer binding. When the broker isn't configured or is unreachable, its functions no-op (`publishToQueue` returns `false`). Producers go through `job-dispatch.ts`, which either holds the job in a durable fallback queue (broker down) or tells the caller to run it inline (no broker configured).
- `src/infrastructure/adapters/redis.ts` — Holds what every Redis-backed adapter shares: assembling the Redis URL from environment config, the node-redis client options, the shared client type, graceful shutdown, and classification of "server unreachable" errors. Per-adapter concerns (the `error` listener, retry behaviour around `connect()`) are deliberately left to each adapter.
- `src/infrastructure/adapters/remote-image.ts` — Re-hosts a remote picture (e.g. a provider-supplied avatar): downloads it once, runs it through the same digest pipeline an upload uses, and returns the two local URLs to persist. No third-party URL is stored, so viewers' IPs are not sent to another host on each render. Failures reject; whether a missing picture matters is left to the caller.
- `src/infrastructure/adapters/semantic-names.ts` — Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) on the emitted log line. Dashboards and alerts written against the standard therefore work on Loki, a SIEM or any other collector without translation.
- `src/infrastructure/adapters/smtp-transport.ts` — Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. That keeps a test's own `jest.mock('nodemailer')` effective.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — Holds a process-wide registry of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The registry is empty in production, since nothing in `src/` registers an origin. Development or demo processes and test setups may register their own sink before the application loads. The file has no imports, so doubles and the jest setup can register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.
- `src/infrastructure/adapters/ssrf-guard.ts` — SSRF guard for outbound requests this server makes on someone else's behalf (currently outbound webhooks and avatar re-hosting). It resolves the hostname, validates every resolved address, then pins the connection to the validated address. This closes the DNS-rebinding TOCTOU window, where a second lookup could return a different answer. It lives in infrastructure rather than `domain/` because it does DNS I/O. The ranges refused, the role of the `ipaddr.js` library, and what is left to callers (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.
- `src/infrastructure/adapters/template-registry.ts` — Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute file path it renders from. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls `registerTemplateDirectories` from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load the real `nodemailer` and make it un-mockable.
- `src/infrastructure/adapters/top-app-frame.ts` — Extracts the first stack frame that belongs to the repository's own code from an `Error` stack string, and returns it as a small structured object. Production log lines carry no stack (it exposes paths and dependency internals), and the first stack line repeats the unmasked message. The top app frame names no data but still answers which line failed.

---
[[target-repo_INDEX|← target-repo index]]
