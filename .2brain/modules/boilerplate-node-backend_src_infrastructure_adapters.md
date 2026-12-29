---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/adapters/
files: 36
updated: 2026-12-29T06:48:38.963632+00:00
---

# src/infrastructure/adapters/

## Purpose

This module holds the infrastructure adapters: the code that talks to the outside world or the machine. That covers mail, the RabbitMQ broker and background jobs, Redis (cache and rate limits), image storage and processing, outbound HTTPS with SSRF protection, anti-automation checks, and logging. Each adapter hides one technology behind a small port. Most degrade gracefully when the dependency is unconfigured or unreachable, instead of turning a request into an error.

## Key parts

- **Configuration**: `config.ts` defines one config slice per adapter (mail, broker, Redis, media, outbound requests, anti-abuse). Cross-field rules are checked at boot.
- **Redis plumbing**: `redis.ts` (shared URL, client options and close), `managed-connection.ts` (the optional-connection lifecycle), `cache.ts` (a fail-open, tag-grouped byte cache), and `limits-redis.ts` (a separate non-evicting instance for rate-limit counters and single-use claims).
- **Jobs and queue**: `queue.ts` (the amqplib adapter), `job-dispatch.ts` (the producer entry point, with a durable fallback queue or inline execution), `job-drain.ts` (the worker side of that fallback), and `job-kinds.ts` (light, external or heavy work, mapped to worker roles).
- **Mail**: `mailer.ts` is the public surface for sending. Around it are `mail-transports.ts` (the registry), `smtp-transport.ts`, `template-registry.ts` and `email.worker.ts` (the queue consumer). The last three are separate files so that tests can mock `nodemailer` and `ejs`.
- **Images**:
  - `image-store.ts` is the single port for reading, writing and deleting images, with a local-filesystem backend and an S3-compatible backend.
  - `image.ts` is the `sharp` wrapper.
  - `image-signatures.ts` identifies files by magic bytes.
  - `image.worker.ts` promotes quarantined uploads and makes thumbnails.
  - `remote-image.ts` re-hosts remote avatars.
  - `orphaned-images.ts` and `media-bucket.ts` handle cleanup and bucket setup.
  - `filesystem.ts` holds the shared disk helpers.
- **Outbound request safety**: `ssrf-guard.ts` (DNS validation and pinning), `ssrf-exemptions.ts` (an empty-in-production allowlist of origins) and `pinned-https.ts` (the single outbound HTTPS path, with no redirects followed).
- **Anti-automation**: `antibot.ts` (rung 2, the email-domain policy), `antibot-verdict.ts` (the shared `ok`/`refused` verdict type), and `antibot-providers/` (rung 3, the human-challenge port). The providers there are `none` (the default), `altcha` (self-hosted proof-of-work, with `altcha-store.ts` making each solution single-use) and `turnstile` (Cloudflare).
- **Logging**: `logger.ts` (the Winston-backed `Logger` port and redaction), `log-scrub.ts` (what may reach a log line or span), `semantic-names.ts` (OpenTelemetry field names) and `top-app-frame.ts` (the first in-repo stack frame).

## How it connects

- The module sits under `src/infrastructure/` and is a sibling of `config/`, `http/`, `observability/` and `persistence/`. It defines its config slices in `config.ts`, and its logging and redaction code feeds the observability side.
- It sits below `@kernel` and `@modules`, so it can't import them. Where it needs domain behaviour, it uses an inverted port. For example, `src/app/workers.ts` supplies the image writeback used by `image.worker.ts` at boot.
- `src/app/` wires the workers and consumers at startup. Feature modules such as `users`, `account`, `webhooks`, `notes` and `api-keys` call the adapters to send mail, enqueue jobs, store images, re-host avatars, deliver webhooks and run anti-abuse checks. Only the dependency graph supports this, so check the individual call sites before relying on it.
- `log-scrub.ts` is pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. `scripts/` is also linked in the dependency graph, but this module's docs don't say how.

## Where to start

- `config.ts`: it shows every adapter and its environment switches (`NODE_MAIL_TRANSPORT`, `NODE_MEDIA_DRIVER`, `NODE_ANTIBOT_PROVIDER`, and so on).
- `job-dispatch.ts`: it shows the broker-up, broker-down and no-broker behaviour that most adapters follow.
- `managed-connection.ts`: it explains the fail-open pattern used by the Redis adapters.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_adapters["src/infrastructure/adapters/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules["src/modules/<br/>15 files"]
    m_src_modules_access["src/modules/access/<br/>18 files"]
    m_src_modules_account["src/modules/account/<br/>70 files"]
    m_src_modules_account_controllers["src/modules/account/controllers/<br/>44 files"]
    m_src_modules_account_services["src/modules/account/services/<br/>38 files"]
    m_src_infrastructure_adapters --- m_scripts
    m_src_infrastructure_adapters --- m_scripts_contracts
    m_src_infrastructure_adapters --- m_scripts_docs
    m_src_infrastructure_adapters --- m_src_app
    m_src_infrastructure_adapters --- m_src_infrastructure
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_kernel
    m_src_infrastructure_adapters --- m_src_modules
    m_src_infrastructure_adapters --- m_src_modules_access
    m_src_infrastructure_adapters --- m_src_modules_account
    m_src_infrastructure_adapters --- m_src_modules_account_controllers
    m_src_infrastructure_adapters --- m_src_modules_account_services
    style m_src_infrastructure_adapters stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules|src/modules/]] · [[boilerplate-node-backend_src_modules_access|src/modules/access/]] · [[boilerplate-node-backend_src_modules_account|src/modules/account/]] · [[boilerplate-node-backend_src_modules_account_controllers|src/modules/account/controllers/]] · … and 11 more

## Files
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts` — Single-use record for ALTCHA challenges, so a solved challenge cannot be spent twice. It works in two steps around altcha-lib's `verify`: a read-only peek (`isSpent`) before verification, and a claim (`claim`) only after `verify` returned `verified: true`. Nothing unsigned ever writes, because the id is read from the payload before it is trusted. Otherwise an attacker could fill memory and Redis with random ids.
- `src/infrastructure/adapters/antibot-providers/altcha.ts` — Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. Nothing leaves the deployment (no vendor, no third-party script), which is the reason to choose it over `turnstile`. The cost is that the work runs on the visitor's device.
- `src/infrastructure/adapters/antibot-providers/index.ts` — Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation answers it. The choice is a deployment decision via `NODE_ANTIBOT_PROVIDER`. The boilerplate ships `none`, and a live project adds one adapter file plus one registry entry.
- `src/infrastructure/adapters/antibot-providers/none.ts` — The no-op human-challenge (antibot) provider that ships by default. It always passes verification and renders no widget, so tests, the demo, and a fresh boilerplate checkout never load a third-party widget or send visitor traffic to an external service.
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` — Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL for the client, and verifies client tokens server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script is loaded in pages, with the data-protection implications that follow.
- `src/infrastructure/adapters/antibot-verdict.ts` — Defines the single verdict type that every anti-automation "rung" returns: `ok` lets the caller proceed, `refused` refuses. It is shared so rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting into two.
- `src/infrastructure/adapters/antibot.ts` — Implements rung 2 of the anti-automation ladder: deciding whether an email address may proceed, based on its domain. Depending on the `NODE_ANTIBOT_EMAIL_POLICY` setting, it refuses known disposable-inbox domains or, more strictly, domains that cannot receive mail. The policy is off by default. This module only answers yes/no. Each caller decides what a `refused` verdict means for its own endpoint.
- `src/infrastructure/adapters/cache.ts` — A Redis cache adapter that works as an opaque byte store with tag-based grouping. Every function fails open. If Redis is unreachable or caching is disabled, calls resolve as a miss or a no-op instead of erroring, so the app keeps serving without a cache. This module doesn't decide what is cached (currently HTTP responses) or how it is serialized. Callers do that.
- `src/infrastructure/adapters/config.ts` — Defines the configuration slices for the infrastructure adapters: mail, the message broker (RabbitMQ), Redis, images/media storage, outbound requests, and the anti-abuse ladder. Each adapter gets its own slice, so an invalid value names the adapter it belongs to. Cross-field rules are checked at boot through each slice's `check` function.
- `src/infrastructure/adapters/email.worker.ts` — Queue consumer for email jobs. It takes one queued job, renders the EJS template and sends it over SMTP through the mailer. It is the consumer counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`. `consumeFromQueue` wires it up when a broker is configured. It does no locale handling, because the producer has already resolved every string before publishing.
- `src/infrastructure/adapters/filesystem.ts` — Small, dependency-light filesystem helpers shared by every adapter that touches disk. They centralize the cross-mount move fallback, the log-and-swallow delete pattern, an atomic write, and two directory sweeps (age-based and reference-based). That way no adapter has to re-derive them.
- `src/infrastructure/adapters/image-signatures.ts` — Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It protects against mislabelled or malicious uploads (for example, an SVG carrying script, or valid PNG bytes stored under an `.html` extension). It is deliberately dependency-free: a small signature table is easier to audit than a library like `file-type`.
- `src/infrastructure/adapters/image-store.ts` — The single port through which the rest of the codebase reads, writes and deletes uploaded images. `imageUrl` is treated as an opaque handle: only this module knows whether it names a file under `public/`, a bucket object, or something it doesn't own. This keeps storage-backend changes (for example, moving uploads to a bucket) confined to one file. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket.
- `src/infrastructure/adapters/image.ts` — A thin wrapper around `sharp` that provides two pure `Buffer → Buffer` image transforms: `digestImage` (sanitise and re-encode an upload) and `thumbnailImage` (make a WebP thumbnail). All sharp-specific code is kept in this file, so replacing the library means rewriting these two functions and nothing else.
- `src/infrastructure/adapters/image.worker.ts` — Turns a quarantined upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. A single pipeline, `digestQuarantinedImage`, backs both the queued worker (`handleImageDigestJob`) and the no-broker inline path (`enqueueImageDigest`). The file sits below `@kernel`/`@modules` and can't import them. The writeback is therefore an inverted port that `src/app/workers.ts` supplies at boot.
- `src/infrastructure/adapters/job-dispatch.ts` — Single entry point for producers to hand off a background job. It publishes the job to the broker, or, if a broker is configured but down, stores it in a durable fallback queue so it is neither dropped nor run on a request thread. When no broker is configured at all, it tells the caller to run the work itself.
- `src/infrastructure/adapters/job-drain.ts` — The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and process them with the same handler and schema the broker's consumer uses. A held job and a delivered one therefore end the same way. It also runs consumers' `fallbackSweep` hooks while the broker is down.
- `src/infrastructure/adapters/job-kinds.ts` — Classifies the work carried by job channels into kinds (`light`, `external`, `heavy`) and decides which worker role processes which kind. It exists because one process can't be sized for all three: the standard `worker` handles cheap, I/O-bound jobs with many in flight, while `worker-heavy` handles heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.
- `src/infrastructure/adapters/limits-redis.ts` — Manages the connection to the `limits` Redis instance. This instance holds data that must not be evicted: rate-limit counters and single-use claims, such as a spent ALTCHA solution. Eviction happens per Redis instance. The response cache runs `allkeys-lru` and could drop these keys under pressure, which would reset budgets or make solutions replayable. So they live on a separate `noeviction` instance. There is no fallback to the cache's URL. If `NODE_RATE_LIMIT_REDIS_URL` is unset, the in-process stores are used.
- `src/infrastructure/adapters/log-scrub.ts` — Decides what of an error or a message text may reach a log line or a span. It holds the credential key-name lists, the stand-in for personal values, error scrubbing for database and mail errors, and masks for addresses and credential-shaped strings in free text. The masks are pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. The regular expressions themselves are not shared.
- `src/infrastructure/adapters/logger.ts` — Structured logging built on Winston. It defines the `Logger` port that the rest of the codebase depends on, so no other tier imports Winston directly. It also holds the redaction logic that strips credentials and handles personal data before a log record reaches a transport. The module doc references the "two log streams" design in `docs/operate/winston.md`.
- `src/infrastructure/adapters/mail-transports.ts` — The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Transports that only pretend to send (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and are registered by the development doubles and by jest. The file is deliberately light (no `nodemailer` or `ejs` imports at runtime) because jest setup and the development doubles load it before the application.
- `src/infrastructure/adapters/mailer.ts` — The mail adapter. It renders EJS templates into complete nodemailer messages and delivers them through the configured named transport. It can do this inline or through the job queue. Callers use it as the single public surface for sending email.
- `src/infrastructure/adapters/managed-connection.ts` — Defines the lifecycle for one optional Redis-style connection, shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment, and an unreachable one is a degraded deployment. Neither may turn a request into an error. The file holds the shared rules: a memoised handle, a shared in-flight connect, a warn-once latch, a getter that resolves `undefined` instead of rejecting, a status reader and a close. Adapters supply only the parts specific to them. It deliberately has no retry timer, so recovery happens only when a caller asks for the handle again.
- `src/infrastructure/adapters/media-bucket.ts` — One-time bucket preparation for a stack using the S3 storage driver. It switches on the bucket's website endpoint (the edge reads `/images/*` from it) and uploads the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404, because `/images/*` is served from the bucket rather than from the app image.
- `src/infrastructure/adapters/orphaned-images.ts` — Implements the nightly `reap:orphaned-images` job's work as a testable function. It deletes stored images (originals and thumbnails) that no live document references. Orphans arise from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases reseeded under files on a persistent disk.
- `src/infrastructure/adapters/pinned-https.ts` — This file is the single outbound HTTPS path for URLs supplied by a user or a provider. Every request is SSRF-checked and DNS-pinned, and redirects are never followed. Webhook delivery and the avatar download both use it. It is a separate file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts`, and keeping the request here preserves that seam.
- `src/infrastructure/adapters/queue.ts` — RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the broker connection, a single confirm channel, and consumer registration. When the broker isn't configured or is unreachable, the adapter degrades to no-ops. For example, `publishToQueue` returns `false`. Producers go through `job-dispatch.ts`, which holds the job in a durable fallback queue (broker down) or runs it inline (no broker configured).
- `src/infrastructure/adapters/redis.ts` — Holds what every Redis-backed adapter shares: how the Redis URL is built from environment config, the node-redis client options, how a client is closed on shutdown, and how to recognise a "server unreachable" error. It deliberately leaves out the `error` listener and the retry behaviour around `connect()`, because each adapter differs there.
- `src/infrastructure/adapters/remote-image.ts` — Re-hosts a remote picture (e.g. a provider-supplied avatar): downloads it once, runs it through the same digest pipeline an upload uses, and returns the two local URLs to persist. No third-party URL is stored, so viewers' IPs are not sent to another host on each render. Failures reject; whether a missing picture matters is left to the caller.
- `src/infrastructure/adapters/semantic-names.ts` — Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) on the emitted log line. Dashboards and alerts written against the standard therefore work on Loki, a SIEM or any other collector without translation.
- `src/infrastructure/adapters/smtp-transport.ts` — Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. That keeps a test's own `jest.mock('nodemailer')` effective.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — Holds the registry of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The registry is empty in production, because nothing in `src/` registers an origin. A development or demo process can register its own sink before the application loads. The file has no imports. This lets development doubles and the jest setup register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.
- `src/infrastructure/adapters/ssrf-guard.ts` — SSRF guard for outbound requests the server makes to a URL a person supplied (e.g. outbound webhooks, avatar re-hosting). It resolves DNS, validates every resolved address, and then pins the connection to the validated address. This closes the DNS-rebinding TOCTOU window, where a second lookup could return a different answer. It lives in infrastructure rather than `domain/` because it does DNS I/O. The file's docblock points to `docs/understand/defences/ssrf.md` for the refused ranges and for what is left to callers (redirects, timeouts).
- `src/infrastructure/adapters/template-registry.ts` — Resolves an EJS template name to an absolute file path. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls `registerTemplateDirectories` from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. If setup imported `mailer.ts`, the real `nodemailer` would be loaded and could no longer be mocked.
- `src/infrastructure/adapters/top-app-frame.ts` — Extracts the first stack frame that belongs to the repository's own code from an `Error` stack string, and returns it as a small structured object. Production log lines carry no stack (it exposes paths and dependency internals), and the first stack line repeats the unmasked message. The top app frame names no data but still answers which line failed.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
