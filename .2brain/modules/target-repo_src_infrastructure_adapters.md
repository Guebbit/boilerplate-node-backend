---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/adapters/
files: 36
updated: 2026-12-19T04:55:31.912375+00:00
---

# src/infrastructure/adapters/

## Purpose

`src/infrastructure/adapters/` holds the boundary code between the application and the outside world: Redis, RabbitMQ, SMTP, image storage and processing, outbound HTTPS, anti-automation checks, and logging. Other tiers depend on narrow ports from this module, such as `Logger`, the image store, the job dispatcher, and the human-challenge provider. They don't depend on the underlying libraries (winston, sharp, amqplib, nodemailer). Optional dependencies fail open: an unconfigured or unreachable Redis or broker degrades the app instead of turning requests into errors.

## Key parts

- **Background jobs**
  - `job-dispatch.ts` is the single entry point for producers. It publishes to the broker, or holds the job in a durable fallback queue if the broker is down.
  - `queue.ts` is the `amqplib` adapter. It is a no-op when no broker is configured.
  - `job-drain.ts` drains the fallback queue on the worker side.
  - `job-kinds.ts` maps the channel kinds `light`, `external` and `heavy` to worker roles.
- **Mail**
  - `mailer.ts` has `enqueueEmail` and `sendTemplatedEmail`.
  - `email.worker.ts` is the queue consumer.
  - `mail-transports.ts` is the transport registry, and `smtp-transport.ts` is the `smtp` sender.
  - `template-registry.ts` resolves EJS template paths.
  - The last three are kept free of `nodemailer` and `ejs` imports where needed, so jest mocks stay effective.
- **Images**
  - `image-store.ts` is the only port for storing, reading and deleting images, with a local-disk backend and an S3-compatible one (`NODE_MEDIA_DRIVER`).
  - `image.ts` wraps `sharp`.
  - `image-signatures.ts` checks magic bytes.
  - `image.worker.ts` promotes quarantined uploads and makes thumbnails.
  - `remote-image.ts` re-hosts remote pictures.
  - `orphaned-images.ts` sweeps unreferenced images.
  - `media-bucket.ts` prepares the bucket.
  - `filesystem.ts` holds the shared disk helpers.
- **Redis**
  - `redis.ts` has the shared URL and client options.
  - `managed-connection.ts` defines the lifecycle for optional connections.
  - `cache.ts` is the tag-invalidating response cache, which fails open.
  - `limits-redis.ts` connects to the separate `noeviction` instance used for rate-limit counters and single-use claims.
- **Anti-automation** (`antibot.ts`, `antibot-verdict.ts`, `antibot-providers/`)
  - `antibot.ts` is rung 2, an email-domain policy that is off by default.
  - `antibot-providers/` is rung 3, the `HumanChallengeProvider` port. `index.ts` selects the provider by `NODE_ANTIBOT_PROVIDER`.
  - The providers are `none` (the default), self-hosted `altcha` with single-use tracking in `altcha-store.ts`, and Cloudflare `turnstile`.
  - Both rungs return the verdict type from `antibot-verdict.ts`.
- **Outbound safety**
  - `ssrf-guard.ts` resolves DNS, validates the addresses and pins the connection.
  - `pinned-https.ts` is the single outbound HTTPS path for webhooks and avatar downloads.
  - `ssrf-exemptions.ts` is a dependency-free allow set that is empty in production.
- **Logging**
  - `logger.ts` is the winston-backed `Logger` port with redaction.
  - `log-scrub.ts` masks sensitive keys and free text.
  - `semantic-names.ts` renames fields to OpenTelemetry names.
  - `top-app-frame.ts` extracts the first repo-owned stack frame.
- **`config.ts`** declares a separate `defineConfig` slice for each adapter (mail, RabbitMQ, Redis, media, outbound requests, antibot).

## How it connects

- **`src/infrastructure/config/`**: `config.ts` defines the adapter config slices. This is where values such as `NODE_MEDIA_DRIVER`, `NODE_MAIL_TRANSPORT` and `NODE_ANTIBOT_PROVIDER` are read and validated.
- **`src/infrastructure/persistence/`**: `job-drain.ts` claims held jobs from the `jobs` store. The image worker writes URLs back onto the waiting document.
- **`src/kernel/` and `src/modules/`** (`notes`, `site`): `image.worker.ts` sits below `@kernel` and `@modules` and cannot import them. The document writeback is an inverted port registered at boot. Controllers and modules call the ports here, such as `enqueueEmail`, the image store and the job dispatcher.
- **`src/infrastructure/observability/`**: the logging files here supply the `Logger` port, redaction and OpenTelemetry-style field names that observability code uses.
- **`src/infrastructure/http/`, `runtime/` and `src/app/`**: these tiers sit alongside or above the adapters. The adapters expose the response cache, rate-limit Redis, antibot verdicts and worker consumers. Callers decide what a refused verdict means for their endpoint.
- **`scenarios/` and `tests/`**: development and test doubles register themselves with the mail transport and SSRF exemption registries. Those registry files are deliberately import-light so they can load before a test's mocks.
- **`scripts/`, `shared/rules/`, `k8s/`**: `shared/cases/log-redaction.cases.yaml` pins the log masks, and the PHP twin runs the same cases. The `reap:orphaned-images` job calls the sweep in `orphaned-images.ts`. `k8s/` hosts the worker roles and Redis instances these adapters assume. I inferred that last link from the `worker`, `worker-heavy` and `limits` descriptions, so treat it as less certain.

## Where to start

- `job-dispatch.ts`: it shows the pattern used across the module, which is a port with a broker path, a durable fallback and an inline path. Read `queue.ts` and `job-kinds.ts` after it.
- `image-store.ts`: it is the clearest example of an opaque-handle port that hides its backend. `managed-connection.ts` is the second file to read, for the fail-open rule that applies to every Redis-backed adapter.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_adapters["src/infrastructure/adapters/"]
    m_k8s["k8s/<br/>23 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
    m_scripts_audit["scripts/audit/<br/>30 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_shared_rules["shared/rules/<br/>27 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_adapters --- m_k8s
    m_src_infrastructure_adapters --- m_scenarios
    m_src_infrastructure_adapters --- m_scripts
    m_src_infrastructure_adapters --- m_scripts_audit
    m_src_infrastructure_adapters --- m_scripts_contracts
    m_src_infrastructure_adapters --- m_scripts_docs
    m_src_infrastructure_adapters --- m_shared_rules
    m_src_infrastructure_adapters --- m_src
    m_src_infrastructure_adapters --- m_src_app
    m_src_infrastructure_adapters --- m_src_infrastructure
    m_src_infrastructure_adapters --- m_src_infrastructure_config
    m_src_infrastructure_adapters --- m_src_infrastructure_http
    m_src_infrastructure_adapters --- m_src_infrastructure_observability
    m_src_infrastructure_adapters --- m_src_infrastructure_persistence
    m_src_infrastructure_adapters --- m_src_infrastructure_runtime
    style m_src_infrastructure_adapters stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_k8s|k8s/]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_audit|scripts/audit/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_shared_rules|shared/rules/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · … and 4 more

## Files
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts` — Single-use record for ALTCHA challenges, so a solved challenge cannot be spent twice. It works in two steps around altcha-lib's `verify`: a read-only peek (`isSpent`) before verification, and a claim (`claim`) only after `verify` returned `verified: true`. Nothing unsigned ever writes, because the id is read from the payload before it is trusted. Otherwise an attacker could fill memory and Redis with random ids.
- `src/infrastructure/adapters/antibot-providers/altcha.ts` — Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. It needs no vendor or third-party script, and no traffic leaves the deployment, which is the reason to choose it over `turnstile`. The trade-off is that the work runs on the visitor's device.
- `src/infrastructure/adapters/antibot-providers/index.ts` — Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation serves it. The provider is a deployment decision (`NODE_ANTIBOT_PROVIDER`), not a code path. The boilerplate ships `none`, and a live project adds one adapter file plus one registry line.
- `src/infrastructure/adapters/antibot-providers/none.ts` — The no-op human-challenge (antibot) provider that ships by default. It always passes verification and renders no widget, so tests, the demo, and a fresh boilerplate checkout never load a third-party widget or send visitor traffic to an external service.
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` — Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL to the client, and verifies a client-submitted token server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script ends up in the deployment's pages, which carries data-protection implications.
- `src/infrastructure/adapters/antibot-verdict.ts` — Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting apart.
- `src/infrastructure/adapters/antibot.ts` — Rung 2 of the anti-automation ladder: decides whether an email address may proceed, based on its domain. It can refuse known disposable-inbox domains or (optionally) domains with no mail target. It is off by default, because blocklists take maintenance and aggressive ones refuse real users of legitimate forwarding services. It only answers yes/no; each caller decides what a `refused` verdict means for its endpoint.
- `src/infrastructure/adapters/cache.ts` — A Redis cache adapter that acts as an opaque byte store with tag-based invalidation. Every function fails open: if Redis is unreachable or caching is disabled, the app continues without a cache instead of erroring. What is cached (currently HTTP responses) and how it is serialized is left to callers.
- `src/infrastructure/adapters/config.ts` — Declares the configuration slices for the infrastructure adapters: mail, RabbitMQ, Redis, images/media storage, outbound requests, and the anti-abuse (antibot) ladder. Each adapter gets its own `defineConfig` slice, so an invalid value is reported under the name of the adapter it belongs to.
- `src/infrastructure/adapters/email.worker.ts` — Consumer side of the email pipeline. It handles one queued email job by rendering the EJS template and sending it over SMTP. It is the counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts` and is wired up by `consumeFromQueue` when a broker is configured. It does no locale handling: the producer has already resolved every string before publishing.
- `src/infrastructure/adapters/filesystem.ts` — Small, dependency-light filesystem helpers shared by other disk-touching adapters: a cross-mount move, a non-throwing delete, an atomic write, and two directory sweeps (age-based and reference-based). It centralises the `EXDEV` fallback, the log-and-swallow pattern, and the `readdir`/`stat`/`unlink` loop so adapters don't re-implement them.
- `src/infrastructure/adapters/image-signatures.ts` — Identifies uploaded images by their leading bytes (magic numbers) rather than the client-supplied `Content-Type`, which is trivially spoofable. It guards against stored XSS, SVG script uploads, and attacker-controlled input reaching decoders. It deliberately avoids a dependency like `file-type`, keeping the signature table small enough to audit.
- `src/infrastructure/adapters/image-store.ts` — The single port through which all code outside this module stores, reads, and deletes uploaded images. `imageUrl` is treated as an opaque handle, and only this file knows whether it names a file under `public/`, a bucket object, or something it doesn't own. Two backends exist, selected by `NODE_MEDIA_DRIVER`: local filesystem under `NODE_PUBLIC_PATH/images/`, and an S3-compatible bucket. Centralizing this means moving uploads to a bucket is a one-file change.
- `src/infrastructure/adapters/image.ts` — A thin wrapper around `sharp` that exposes two pure `Buffer → Buffer` image transforms: `digestImage` and `thumbnailImage`. It keeps all sharp-specific code in one file, so replacing the library means rewriting these two functions rather than searching the whole codebase.
- `src/infrastructure/adapters/image.worker.ts` — Turns a quarantined upload into a promoted original plus a thumbnail, then writes the resulting URLs back onto the waiting document. A single pipeline, `digestQuarantinedImage`, is shared by the queued worker path and the no-broker inline path. The file sits below `@kernel`/`@modules` and cannot import them, so the document writeback is an inverted port registered at boot.
- `src/infrastructure/adapters/job-dispatch.ts` — Single entry point for producers to hand off a background job. It publishes the job to the message broker, or, if the broker is configured but down, holds it in a durable fallback queue. This keeps a broker outage from pushing slow work (mail SMTP waits, image decodes, whole-account exports) onto web request threads.
- `src/infrastructure/adapters/job-drain.ts` — The worker-side half of the durable fallback queue. It runs loops that claim held jobs from the `jobs` store and run them through the same handler and schema the broker's consumer uses, so a held job ends the same way a delivered one does. It also runs consumers' `fallbackSweep`s while the broker is down.
- `src/infrastructure/adapters/job-kinds.ts` — Defines what kind of work each job channel carries (`light`, `external`, `heavy`) and which worker role takes which kind. It exists because a single process can't be sized for all three. The standard `worker` handles cheap, I/O-bound jobs with many in flight. `worker-heavy` handles CPU- or memory-heavy jobs one at a time under a memory cap, so a burst of uploads can't starve mail delivery.
- `src/infrastructure/adapters/limits-redis.ts` — Manages the connection to the `limits` Redis instance, which holds data that must not be evicted: rate-limit counters and single-use claims (e.g. a spent ALTCHA solution). Eviction is per Redis instance, and the response cache runs `allkeys-lru`, so these keys live on a separate `noeviction` instance. A flood of cache keys can't reset a budget or make a solution replayable.
- `src/infrastructure/adapters/log-scrub.ts` — Decides what of an error and of a message text may reach a log line or a span. It holds the sensitive-key lists, scrubs known error classes (database, SMTP) of data-bearing messages, and masks email/IP addresses and credential-shaped strings in free text, which key-name redaction never reads. The masks are pinned by `shared/cases/log-redaction.cases.yaml`, which the PHP twin also runs. The regular expressions themselves are not shared between backends.
- `src/infrastructure/adapters/logger.ts` — Structured logging for the codebase, built on winston. It defines the narrow `Logger` port that other tiers depend on instead of winston itself. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport. See `docs/operate/winston.md#two-log-streams`.
- `src/infrastructure/adapters/mail-transports.ts` — The mail transport registry: it decides how an email leaves the process, selected by the `NODE_MAIL_TRANSPORT` config value. Production registers only `smtp`. Pretend transports (`log`, `outbox`) are test doubles that live in `scenarios/support/doubles/` and register themselves. The file is deliberately light: it imports no `nodemailer` or `ejs` at runtime, because the jest setup and the development doubles load it before the application.
- `src/infrastructure/adapters/mailer.ts` — The mail adapter. It renders an EJS template into a nodemailer envelope and delivers it through the transport named in config. It can send inline or go through the job queue. Controllers call `enqueueEmail`. The queue worker and the inline fallback path use `sendTemplatedEmail`.
- `src/infrastructure/adapters/managed-connection.ts` — Defines the lifecycle for one optional Redis connection (and similar optional dependencies), shared by the cache adapter and the rate-limit store. An unconfigured dependency is a supported deployment and an unreachable one is a degraded one. Neither may turn a request into an error. The module holds the shared pieces so adapters supply only what is specific to them: a memoised handle, a shared in-flight connect, a warn-once latch, a non-rejecting getter, a status reader, and a close. It deliberately does not retry on a timer. Recovery happens on demand, when the next caller asks for the handle.
- `src/infrastructure/adapters/media-bucket.ts` — One-time bucket preparation for stacks using the S3 storage driver. It switches on the bucket's website endpoint (which the edge reads `/images/*` from) and carries the committed fixture images (`public/images/seed/`, `public/images/system/`) into the bucket. Without this, seeded images would 404 because the app image ships the fixtures but the bucket is what serves `/images/*`.
- `src/infrastructure/adapters/orphaned-images.ts` — Implements the sweep behind the nightly `reap:orphaned-images` job. It deletes stored images that no live document references. Orphans come from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases (`npm run demo`, e2e) reseeded under files on a persistent disk. The logic lives here, as a tested function, instead of inside a cron script.
- `src/infrastructure/adapters/pinned-https.ts` — Provides the single outbound HTTPS path for URLs supplied by users or providers (webhook delivery and avatar download). Each request is SSRF-checked, DNS-pinned to the validated address, and never redirected. It lives in its own file so that `ssrf-guard.ts` can be mocked whole in `remote-image.test.ts` while the request logic stays a separate seam.
- `src/infrastructure/adapters/queue.ts` — RabbitMQ (AMQP 0-9-1) adapter built on `amqplib`. It owns the single confirm channel this process publishes and consumes on, and it keeps that channel alive across reconnects. When the broker is not configured, every function is a no-op and `publishToQueue` returns `false`. Producers go through `job-dispatch.ts`, which either holds the job in the durable fallback queue (broker down) or has the caller run it inline (no broker configured).
- `src/infrastructure/adapters/redis.ts` — Holds what every Redis-backed adapter shares: how the Redis URL is built from environment config, the node-redis client options (timeouts, keepalive, protocol), and how a client is closed on shutdown. Adapter-specific behavior (the `error` listener and the retry logic around `connect()`) is deliberately left to each adapter.
- `src/infrastructure/adapters/remote-image.ts` — Re-hosts a remote picture (e.g. a provider-supplied avatar). It downloads the image once, pushes it through the same quarantine and digest pipeline an upload uses, and returns the two local URLs (image and thumbnail) to persist. No third-party URL is stored, so viewers' IPs are never sent to another host on render. Failures reject. Whether a missing picture matters is left to the caller.
- `src/infrastructure/adapters/semantic-names.ts` — Renames the camelCase fields that code logs (`actorUserId`, `statusCode`) to OpenTelemetry semantic-convention names (`user.id`, `http.response.status_code`) just before the line is written. Collectors such as Loki or a SIEM then see standard names, so dashboards and alerts written against the standard work unchanged. Fields with no standard name go under an `app.*` namespace.
- `src/infrastructure/adapters/smtp-transport.ts` — Implements the sender for the `smtp` mail transport: a nodemailer SMTP client that is built on first use and then reused. It lives in its own file so that `./mail-transports` (loaded early by the jest setup and the development doubles) never imports nodemailer. This keeps a test's own `jest.mock('nodemailer')` effective.
- `src/infrastructure/adapters/ssrf-exemptions.ts` — Holds the set of origins that the SSRF guard (`./ssrf-guard`) allows to resolve to a private address. The set is empty in production: nothing in `src/` registers an origin. A development or demo process may register its own sink before the application loads. The file has no imports, so development doubles and the jest setup can register an origin without loading the guard and its DNS imports before a test's own DNS mock is in place.
- `src/infrastructure/adapters/ssrf-guard.ts` — SSRF guard for outbound requests the server makes on someone else's behalf, such as a user-supplied webhook URL or an avatar re-host. It resolves DNS first, then validates every resolved address, then pins the connection to the validated address. A second DNS lookup therefore can't return a different answer (DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and what is left to the caller (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.
- `src/infrastructure/adapters/template-registry.ts` — Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute path of its `.ejs` file. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls it from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load a real, un-mockable `nodemailer`.
- `src/infrastructure/adapters/top-app-frame.ts` — Extracts the first stack frame that belongs to the repository's own code and returns it as a small structured object (file, line, function). Production log lines carry no stack, and the first line of a stack repeats the unmasked message. The top app frame names no data, yet it answers which line failed when a 500 occurs.

---
[[target-repo_INDEX|← target-repo index]]
