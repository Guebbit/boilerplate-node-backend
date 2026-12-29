---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/adapters/
files: 36
updated: 2026-12-29T05:32:06.184469+00:00
---

# src/infrastructure/adapters/

## Purpose

This module holds the infrastructure adapters: the code that talks to the outside world (SMTP, RabbitMQ, Redis, S3 or local disk, remote HTTPS hosts) and the cross-cutting plumbing around it (logging, log scrubbing, anti-automation checks). Each adapter hides one dependency behind a narrow port. Callers in higher tiers don't import winston, nodemailer, sharp or a broker client directly. Optional dependencies fail open: an unconfigured one is a supported deployment, and an unreachable one is a degraded deployment. Neither turns a request into an error.

## Key parts

- **Background jobs**
  - `job-dispatch.ts` is the single entry point for producers. It publishes to the broker, or holds the job in a durable fallback queue when the broker is down.
  - `queue.ts` is the RabbitMQ adapter. It no-ops when no broker is configured.
  - `job-drain.ts` runs the worker-side loops that drain the fallback queue.
  - `job-kinds.ts` defines the `light`, `external` and `heavy` job kinds and which worker role takes each.
- **Mail**
  - `mailer.ts` renders EJS templates and sends inline or via the queue.
  - `email.worker.ts` is the queue consumer.
  - `mail-transports.ts` is the transport registry, selected by `NODE_MAIL_TRANSPORT`.
  - `smtp-transport.ts` is the nodemailer sender.
  - `template-registry.ts` resolves template names to `.ejs` paths. Mail transport and template files are kept free of `nodemailer` and `ejs` imports so jest mocks stay effective.
- **Images and media**
  - `image-store.ts` is the only port for storing, reading and deleting uploads. It has a local-filesystem backend and an S3-compatible backend, chosen by `NODE_MEDIA_DRIVER`.
  - `image.ts` wraps `sharp`.
  - `image-signatures.ts` identifies images by magic bytes.
  - `image.worker.ts` promotes a quarantined upload and creates a thumbnail.
  - `remote-image.ts` re-hosts a remote picture such as an avatar.
  - `orphaned-images.ts` is the sweep that deletes unreferenced images.
  - `media-bucket.ts` prepares the bucket.
  - `filesystem.ts` holds shared disk helpers.
- **Redis and caching**
  - `redis.ts` holds the shared URL and client options.
  - `managed-connection.ts` defines the connection lifecycle.
  - `cache.ts` is the fail-open, tag-invalidated cache.
  - `limits-redis.ts` is a separate `noeviction` instance for rate-limit counters and single-use claims.
- **Outbound request safety**
  - `ssrf-guard.ts` follows resolve, validate, then pin.
  - `pinned-https.ts` is the single outbound HTTPS path for user-supplied URLs.
  - `ssrf-exemptions.ts` is the origin allowlist for private addresses. It is empty in production.
- **Anti-automation ladder**
  - `antibot.ts` is rung 2, an email-domain policy that is off by default.
  - `antibot-providers/` is rung 3, the human-challenge port, with `none` (default), `altcha` (self-hosted proof-of-work), and `turnstile` (Cloudflare) providers.
  - `altcha-store.ts` makes ALTCHA solutions single-use.
  - `antibot-verdict.ts` holds the shared proceed-or-refuse verdict type.
- **Logging**
  - `logger.ts` defines the `Logger` port over winston.
  - `log-scrub.ts` redacts sensitive keys and masks addresses and credential-shaped strings in free text.
  - `semantic-names.ts` renames fields to OpenTelemetry names.
  - `top-app-frame.ts` extracts the first in-repo stack frame.
- **`config.ts`** declares one configuration slice per adapter (mail, RabbitMQ, Redis, media, outbound requests, antibot). It uses `defineConfig` and the field helpers from `@infrastructure/config/*`.

## How it connects

- **`src/infrastructure/config/`**: `config.ts` builds its slices with `defineConfig` and the field helpers from here.
- **`src/kernel/` and `src/modules/`**: These sit above this module, and the adapters cannot import them. `image.worker.ts` therefore writes back to the waiting document through an inverted port registered at boot. Controllers and modules such as `notes` and `site` consume the adapters (for example the mailer), and they don't need to know which transport or broker is in use.
- **`src/infrastructure/` siblings**: These cover persistence (the `jobs` store behind the fallback queue and the Mongo documents the image sweep checks), observability, security, http, i18n and runtime. They sit beside this module and interact with it through its ports. Logging, scrubbing and span-safe error text (`log-scrub.ts`, `top-app-frame.ts`) serve the observability side.
- **`scripts/` and the root**: Scripts such as the nightly `reap:orphaned-images` job and the test and demo tooling use the sweep logic here and the test-double hooks (`mail-transports.ts`, `ssrf-exemptions.ts`). Jest setup also loads some of these files early. The reference docs for the SSRF defence live under `docs/understand/defences/`.

## Where to start

- `job-dispatch.ts`: it shows the broker or fallback queue or inline hand-off pattern that the mail and image pipelines share.
- `managed-connection.ts`: it explains the fail-open, optional-dependency lifecycle that the Redis-backed adapters follow.

For the media flow, read `image-store.ts` next.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_adapters["src/infrastructure/adapters/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_testing["scripts/testing/<br/>10 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_infrastructure_adapters --- m_scripts
    m_src_infrastructure_adapters --- m_scripts_contracts
    m_src_infrastructure_adapters --- m_scripts_docs
    m_src_infrastructure_adapters --- m_scripts_testing
    m_src_infrastructure_adapters --- m_src
    m_src_infrastructure_adapters --- m_src_app
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_i18n
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_infrastructure_runtime
    m_src_infrastructure_adapters --- m_src_infrastructure_security
    m_src_infrastructure_adapters --- m_src_kernel
    m_src_infrastructure_adapters --- m_src_modules_notes
    style m_src_infrastructure_adapters stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_scripts_testing|scripts/testing/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · … and 4 more

## Files
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts` — Single-use record for ALTCHA challenges, so a solved challenge cannot be spent twice. It works in two steps around altcha-lib's `verify`: a read-only peek (`isSpent`) before verification, and a claim (`claim`) only after `verify` returned `verified: true`. Nothing unsigned ever writes, because the id is read from the payload before it is trusted. Otherwise an attacker could fill memory and Redis with random ids.
- `src/infrastructure/adapters/antibot-providers/altcha.ts` — Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. It involves no vendor, no third-party script and no outbound traffic, which is the reason to choose it over `turnstile`. The cost is that the work runs on the visitor's device.
- `src/infrastructure/adapters/antibot-providers/index.ts` — Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation serves it. The provider is a deployment decision (`NODE_ANTIBOT_PROVIDER`), not a code path. The boilerplate ships `none`, and a live project adds one adapter file plus one registry line.
- `src/infrastructure/adapters/antibot-providers/none.ts` — The no-op human-challenge (antibot) provider that ships by default. It always passes verification and renders no widget, so tests, the demo, and a fresh boilerplate checkout never load a third-party widget or send visitor traffic to an external service.
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` — Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL to the client, and verifies a client-submitted token server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script ends up in the deployment's pages, which carries data-protection implications.
- `src/infrastructure/adapters/antibot-verdict.ts` — Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or the request is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting into two.
- `src/infrastructure/adapters/antibot.ts` — Rung 2 of the anti-automation ladder: decides whether an email address may proceed, based on its domain. It can refuse known disposable-inbox domains or (optionally) domains with no mail target. It is off by default, because blocklists take maintenance and aggressive ones refuse real users of legitimate forwarding services. It only answers yes/no; each caller decides what a `refused` verdict means for its endpoint.
- `src/infrastructure/adapters/cache.ts` — A Redis cache adapter that acts as an opaque byte store with tag-based invalidation. Every operation fails open: if Redis is unreachable or caching is disabled, the app keeps serving without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.
- `src/infrastructure/adapters/config.ts` — Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse ("antibot") ladder. Each adapter gets its own slice, so an invalid value is reported under the adapter it belongs to. Each slice is built with `defineConfig` and the field helpers from `@infrastructure/config/*`.
- `src/infrastructure/adapters/email.worker.ts` — Consumer side of the email pipeline. It handles one queued email job by rendering the EJS template and sending it over SMTP. It is the counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts` and is wired up by `consumeFromQueue` when a broker is configured. It does no locale handling: the producer has already resolved every string before publishing.
- `src/infrastructure/adapters/filesystem.ts` — Small, dependency-light filesystem helpers shared by other disk-touching adapters: a cross-mount move, a non-throwing delete, an atomic write, and two directory sweeps (age-based and reference-based). It centralises the `EXDEV` fallback, the log-and-swallow pattern, and the `readdir`/`stat`/`unlink` loop so adapters don't re-implement them.
- `src/infrastructure/adapters/image-signatures.ts` — Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It guards against stored XSS, SVG script uploads, and attacker-controlled input reaching decoders. It deliberately avoids a dependency like `file-type`, keeping the signature table small enough to audit.
- `src/infrastructure/adapters/image-store.ts` — The single port through which all code outside this module stores, reads, and deletes uploaded images. `imageUrl` is treated as an opaque handle, and only this file knows whether it names a file under `public/`, a bucket object, or something it doesn't own. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket. Centralizing this means moving uploads to a bucket is a one-file change.
- `src/infrastructure/adapters/image.ts` — A thin wrapper around `sharp` that exposes two pure `Buffer → Buffer` image transforms: `digestImage` and `thumbnailImage`. It keeps all sharp-specific code in one file, so replacing the library means rewriting these two functions rather than searching the whole codebase.
- `src/infrastructure/adapters/image.worker.ts` — Turns a quarantined upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. A single pipeline, `digestQuarantinedImage`, is shared by the queued worker path and the no-broker inline path. The file sits below `@kernel`/`@modules` and cannot import them, so the document writeback is an inverted port registered at boot.
- `src/infrastructure/adapters/job-dispatch.ts` — Single entry point for producers to hand off a background job. It publishes the job to the message broker, or, if the broker is configured but down, holds it in a durable fallback queue. This keeps a broker outage from pushing slow work (mail SMTP waits, image decodes, whole-account exports) onto web request threads.
- `src/infrastructure/adapters/job-drain.ts` — The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job and a delivered one end the same way. It also runs consumers' `fallbackSweep`s while the broker is down.
- `src/infrastructure/adapters/job-kinds.ts` — Defines what kind of work each job channel carries (`light`, `external`, `heavy`) and which worker role takes which kind. It exists because a single process can't be sized for all three. The standard `worker` handles cheap, I/O-bound jobs with many in flight. `worker-heavy` handles CPU- or memory-heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.
- `src/infrastructure/adapters/limits-redis.ts` — Manages the connection to the `limits` Redis, a separate instance from the response cache that must not evict keys (`noeviction`). It holds rate-limit counters and single-use claims, such as a spent ALTCHA solution. The cache runs `allkeys-lru`, so a dropped counter would reset a budget and a dropped claim would make a solution replayable. Keeping them on their own instance prevents that.
- `src/infrastructure/adapters/log-scrub.ts` — Decides what of an error or a message text may reach a log line or a span. It holds the sensitive-key lists, the stand-in for personal values, scrubbing of known error classes, and masks for addresses and credential-shaped strings in free text. Redaction by key name never reads message text, so the message masks cover that gap.
- `src/infrastructure/adapters/logger.ts` — Structured logging for the codebase. It defines a narrow `Logger` port, so other tiers don't depend on winston directly. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport. The file is built on winston formats and transports.
- `src/infrastructure/adapters/mail-transports.ts` — The mail transport registry: it decides how an email leaves the process, selected by `NODE_MAIL_TRANSPORT`. Production registers only `smtp`. Pretend transports (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and are registered by the development doubles and by jest. The file is deliberately light: it imports no `nodemailer` or `ejs` at runtime, because jest setup and the development doubles load it before the application.
- `src/infrastructure/adapters/mailer.ts` — The mail adapter. It renders EJS templates into a complete nodemailer envelope and delivers it through the configured named transport. It can send inline or hand the job to a queue for a worker to send. Controllers use it to send mail without knowing which transport or broker is in use.
- `src/infrastructure/adapters/managed-connection.ts` — Defines the lifecycle for one optional Redis-style connection, shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment and an unreachable one is a degraded deployment. Neither may turn a request into an error. The module holds the shared pieces: a memoised handle, a shared in-flight connect, a warn-once latch, a getter that resolves `undefined` instead of rejecting, a health-status reader and a close. Adapters supply only how to open, check and close. It does not retry on a timer. Recovery happens on demand, when the next `get()` call finds the connection down.
- `src/infrastructure/adapters/media-bucket.ts` — One-time bucket preparation for stacks using the S3 storage driver. It switches on the bucket's website endpoint (which the edge reads `/images/*` from) and carries the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404 because the app image ships the fixtures but the bucket is what serves `/images/*`.
- `src/infrastructure/adapters/orphaned-images.ts` — Implements the sweep behind the nightly `reap:orphaned-images` job. It deletes stored images that no live document references. Orphans come from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases (`npm run demo`, e2e) reseeded under files on a persistent disk. The logic lives here, as a tested function, instead of inside a cron script.
- `src/infrastructure/adapters/pinned-https.ts` — Provides the single outbound HTTPS path for URLs supplied by users or providers (webhook delivery and avatar download). Each request is SSRF-checked, DNS-pinned to the validated address, and never redirected. It lives in its own file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts` while the request logic stays a separate seam.
- `src/infrastructure/adapters/queue.ts` — RabbitMQ (AMQP 0-9-1) adapter for the app. It owns the broker connection, a single confirm channel, and consumer re-binding. When the broker isn't configured, its functions no-op. For example, `publishToQueue` returns `false`. Producers don't call it directly. They go through `job-dispatch.ts`, which either holds the job in a durable fallback queue (broker down) or tells the caller to run it inline (no broker configured).
- `src/infrastructure/adapters/redis.ts` — Holds what every Redis-backed adapter shares: how the Redis URL is built from environment config, the node-redis client options (timeouts, keepalive, protocol), and how a client is closed on shutdown. Adapter-specific behavior (the `error` listener and the retry logic around `connect()`) is deliberately left to each adapter.
- `src/infrastructure/adapters/remote-image.ts` — Re-hosts a remote picture (e.g. a provider-supplied avatar). It downloads the image once, pushes it through the same quarantine and digest pipeline an upload uses, and returns the two local URLs (image and thumbnail) to persist. No third-party URL is stored, so viewers' IPs are never sent to another host on render. Failures reject. Whether a missing picture matters is left to the caller.
- `src/infrastructure/adapters/semantic-names.ts` — Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) just before the line is written. Collectors such as Loki or a SIEM then see standard names, so dashboards and alerts written against the standard work unchanged. Fields with no standard name go under an `app.*` namespace.
- `src/infrastructure/adapters/smtp-transport.ts` — Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. This keeps a test's own `jest.mock('nodemailer')` effective.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — Holds the set of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The set is empty in production: nothing in `src/` registers an origin. A development or demo process may register its own sink before the application loads. The file has no imports, so development doubles and the jest setup can register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.
- `src/infrastructure/adapters/ssrf-guard.ts` — SSRF guard for outbound requests this server makes on behalf of a person-supplied URL (e.g. an outbound webhook, an avatar re-host). It follows resolve, then validate, then pin, so a second DNS lookup can't return a different answer once a target is chosen (the DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and caller responsibilities (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.
- `src/infrastructure/adapters/template-registry.ts` — Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute path of its `.ejs` file. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls it from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load a real, un-mockable `nodemailer`.
- `src/infrastructure/adapters/top-app-frame.ts` — Extracts the first stack frame that belongs to the repository's own code and returns it as a small structured object (file, line, function). Production log lines carry no stack, and the first line of a stack repeats the unmasked message. The top app frame names no data, yet it answers which line failed when a 500 occurs.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
