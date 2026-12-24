---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/adapters/
files: 36
updated: 2026-12-24T23:48:55.717965+00:00
---

# src/infrastructure/adapters/

## Purpose

This module holds the infrastructure adapters, which are the code that talks to the outside world or to the host. That covers Redis, RabbitMQ, SMTP, S3 or the local disk for images, outbound HTTPS, and logging. It also holds the anti-automation ladder. Each adapter puts a narrow port in front of its dependency. Callers in the kernel and modules don't touch `winston`, `sharp`, `amqplib`, `nodemailer` or the storage backend directly, so swapping one is a local change. Optional dependencies such as Redis and the broker degrade the app instead of turning requests into errors.

## Key parts

- **Anti-automation** (`antibot.ts`, `antibot-verdict.ts`, `antibot-providers/`)
  - `antibot-verdict.ts` defines the single yes/no verdict type shared by every rung.
  - `antibot.ts` is rung 2, an email-domain policy. It is off by default.
  - `antibot-providers/` is rung 3, the human-challenge port. `index.ts` selects the provider via `NODE_ANTIBOT_PROVIDER`. The implementations are `none` (the default no-op), `turnstile` (Cloudflare) and `altcha` (self-hosted proof-of-work). `altcha-store.ts` makes a solved ALTCHA challenge single-use.
- **Redis plumbing** (`redis.ts`, `managed-connection.ts`, `cache.ts`, `limits-redis.ts`)
  - `redis.ts` builds the URL and client options.
  - `managed-connection.ts` gives each optional connection the same lifecycle: unconfigured is supported, unreachable is degraded, and recovery happens on demand.
  - `cache.ts` is a fail-open byte cache with tag invalidation.
  - `limits-redis.ts` connects to a separate `noeviction` instance for rate-limit counters and single-use claims.
- **Jobs and queue** (`queue.ts`, `job-dispatch.ts`, `job-drain.ts`, `job-kinds.ts`)
  - `queue.ts` is the RabbitMQ adapter and is a no-op when no broker is configured.
  - `job-dispatch.ts` is the entry point for producers. It publishes to the broker or holds the job in a durable fallback queue if the broker is down.
  - `job-drain.ts` runs the held jobs on the worker side.
  - `job-kinds.ts` maps `light`, `external` and `heavy` jobs to worker roles.
- **Mail** (`mailer.ts`, `mail-transports.ts`, `smtp-transport.ts`, `template-registry.ts`, `email.worker.ts`)
  - `mailer.ts` renders EJS templates and sends them. Controllers call `enqueueEmail`.
  - The transport registry is chosen by `NODE_MAIL_TRANSPORT`, and `smtp-transport.ts` is the real sender.
  - `template-registry.ts` resolves template names to paths. It and `mail-transports.ts` are kept free of `ejs` and `nodemailer` imports so test setup can load them first.
  - `email.worker.ts` consumes queued email jobs.
- **Images and storage** (`image-store.ts`, `image-signatures.ts`, `image.ts`, `image.worker.ts`, `media-bucket.ts`, `orphaned-images.ts`, `remote-image.ts`, `filesystem.ts`)
  - `image-store.ts` is the single port for storing, reading and deleting uploads. The backend is a local disk or an S3-compatible bucket, chosen by `NODE_MEDIA_DRIVER`.
  - `image-signatures.ts` checks the magic bytes of an upload instead of trusting `Content-Type`.
  - `image.ts` wraps `sharp`.
  - `image.worker.ts` promotes a quarantined upload and creates its thumbnail. It writes the URLs back to the document through a port registered at boot.
  - `media-bucket.ts` does one-time bucket preparation.
  - `orphaned-images.ts` is the nightly sweep of unreferenced images.
  - `remote-image.ts` re-hosts a remote picture through the same pipeline.
  - `filesystem.ts` holds the shared disk helpers.
- **Outbound safety** (`ssrf-guard.ts`, `ssrf-exemptions.ts`, `pinned-https.ts`)
  - `ssrf-guard.ts` resolves, validates and pins the address.
  - `ssrf-exemptions.ts` is an origin set that is empty in production.
  - `pinned-https.ts` is the one HTTPS path for user-supplied or provider-supplied URLs. It never follows redirects.
- **Logging** (`logger.ts`, `log-scrub.ts`, `semantic-names.ts`, `top-app-frame.ts`)
  - `logger.ts` defines the `Logger` port and redacts records.
  - `log-scrub.ts` masks error and message text.
  - `semantic-names.ts` renames fields to OpenTelemetry conventions.
  - `top-app-frame.ts` extracts the first stack frame from the repository's own code.
- **Config** (`config.ts`): one `defineConfig` slice per adapter, so invalid values are reported under the adapter they belong to.

## How it connects

- **`src/infrastructure/config/`**: `config.ts` declares the adapter slices through `defineConfig`. This is where the `NODE_*` selectors for the media, mail and antibot drivers are read.
- **`src/kernel/` and `src/modules/` (`notes`, `site`)**: these sit above the adapters and call their ports, such as `enqueueEmail`, the image store, `job-dispatch` and the `Logger`. The adapters cannot import them. `image.worker.ts` therefore uses an inverted port for the document writeback, which the upper layers register at boot.
- **`src/infrastructure/persistence/`**: the `jobs` store backs the durable fallback queue that `job-dispatch.ts` and `job-drain.ts` use, and the image sweep checks it for live references.
- **`src/infrastructure/observability/` and `http/`**: the logging helpers feed log lines and spans. The cache and rate-limit Redis connections serve HTTP-layer concerns such as response caching and throttling.
- **`src/infrastructure/runtime/`, `src/app/`**: these hold the worker roles and the startup wiring that consume the job kinds and register the boot-time ports. The module does not itself show how that wiring is done.
- **`scenarios/`, `scripts/`, `docs/`, `shared/rules/`**: scenario doubles register pretend mail transports and SSRF exemptions. Scripts and cron jobs run the sweeps. `shared/cases/log-redaction.cases.yaml` pins the log masks, and the PHP twin runs the same cases. `docs/understand/defences/ssrf.md` documents the SSRF rationale.

## Where to start

- `job-dispatch.ts`: the clearest example of the module's approach. It shows how the broker, the durable fallback and the no-broker inline path fit together. Read `queue.ts` and `job-kinds.ts` after it.
- `image-store.ts`: the model for a port with swappable backends. Read it together with `managed-connection.ts` to see how optional dependencies degrade gracefully.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_adapters["src/infrastructure/adapters/"]
    m_docs["docs/<br/>11 files"]
    m_k8s["k8s/<br/>24 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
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
    m_src_infrastructure_adapters --- m_docs
    m_src_infrastructure_adapters --- m_k8s
    m_src_infrastructure_adapters --- m_scenarios
    m_src_infrastructure_adapters --- m_scripts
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

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs|docs/]] · [[boilerplate-node-backend_k8s|k8s/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_shared_rules|shared/rules/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · … and 4 more

## Files
- `src/infrastructure/adapters/antibot-providers/altcha-store.ts` — Single-use record for ALTCHA challenges, so a solved challenge cannot be spent twice. It works in two steps around altcha-lib's `verify`: a read-only peek (`isSpent`) before verification, and a claim (`claim`) only after `verify` returned `verified: true`. Nothing unsigned ever writes, because the id is read from the payload before it is trusted. Otherwise an attacker could fill memory and Redis with random ids.
- `src/infrastructure/adapters/antibot-providers/altcha.ts` — Self-hosted implementation of the human-challenge port using ALTCHA, a proof-of-work challenge that this server issues and verifies itself. It needs no vendor or third-party script, and no traffic leaves the deployment, which is the reason to choose it over `turnstile`. The trade-off is that the work runs on the visitor's device.
- `src/infrastructure/adapters/antibot-providers/index.ts` — Defines the human-challenge port (rung 3 of the anti-automation ladder) and selects which implementation serves it. The provider is a deployment decision (`NODE_ANTIBOT_PROVIDER`), not a code path. The boilerplate ships `none`, and a live project adds one adapter file plus one registry line.
- `src/infrastructure/adapters/antibot-providers/none.ts` — The no-op human-challenge (antibot) provider that ships by default. It always passes verification and renders no widget, so tests, the demo, and a fresh boilerplate checkout never load a third-party widget or send visitor traffic to an external service.
- `src/infrastructure/adapters/antibot-providers/turnstile.ts` — Reference implementation of the `HumanChallengeProvider` port using Cloudflare Turnstile. It exposes the public site key and script URL to the client, and verifies a client-submitted token server-side against Cloudflare's `siteverify` endpoint. Selecting it means a third-party script ends up in the deployment's pages, which carries data-protection implications.
- `src/infrastructure/adapters/antibot-verdict.ts` — Defines the single verdict type that every anti-automation "rung" returns: either the caller may proceed or the request is refused. It is shared so that rung 2 (`checkEmailPolicy`) and rung 3 (`HumanChallengeProvider.verify`) use one vocabulary for the same yes/no question instead of drifting into two.
- `src/infrastructure/adapters/antibot.ts` — Rung 2 of the anti-automation ladder: decides whether an email address may proceed, based on its domain. It can refuse known disposable-inbox domains or (optionally) domains with no mail target. It is off by default, because blocklists take maintenance and aggressive ones refuse real users of legitimate forwarding services. It only answers yes/no; each caller decides what a `refused` verdict means for its endpoint.
- `src/infrastructure/adapters/cache.ts` — A Redis cache adapter that works as an opaque byte store with tag-based invalidation. Every function fails open: if Redis is unreachable or caching is disabled, the app keeps serving without a cache and doesn't error. This module doesn't decide what gets cached (today, HTTP responses) or how it's serialized. Callers decide that.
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
- `src/infrastructure/adapters/log-scrub.ts` — Decides what of an error and of free-form message text may reach a log line or a span. It holds the sensitive-key-name list, a scrubber for known error classes, and two regex-based maskers for message text (addresses, and credential shapes), which redaction by key name never inspects. The masks are pinned by `shared/cases/log-redaction.cases.yaml` (kinds `message`, `traceUrl`), which the PHP twin also runs. The regexes themselves are not shared between backends.
- `src/infrastructure/adapters/logger.ts` — Structured logging for the codebase, built on winston. It defines the `Logger` port that other tiers depend on instead of winston itself. It also holds the redaction logic that scrubs credentials and personal data from log records before they reach a transport.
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
- `src/infrastructure/adapters/ssrf-guard.ts` — SSRF guard for outbound requests this server makes on behalf of a person-supplied URL (e.g. an outbound webhook, an avatar re-host). It follows resolve, then validate, then pin, so a second DNS lookup can't return a different answer once a target is chosen (the DNS-rebinding TOCTOU). It lives in infrastructure because it does DNS I/O. Range rationale and caller responsibilities (redirects, timeouts) are documented in `docs/understand/defences/ssrf.md`.
- `src/infrastructure/adapters/template-registry.ts` — Resolves an EJS template name (e.g. `<module>.<mail-name>`) to the absolute path of its `.ejs` file. It was split out of `mailer.ts` and deliberately imports neither `ejs` nor `nodemailer`. `tests/support/setup.ts` calls it from jest's `setupFiles`, which runs before a test file's `jest.mock('nodemailer', …)` is hoisted. Importing `mailer.ts` there would load a real, un-mockable `nodemailer`.
- `src/infrastructure/adapters/top-app-frame.ts` — Extracts the first stack frame that belongs to the repository's own code and returns it as a small structured object (file, line, function). Production log lines carry no stack, and the first line of a stack repeats the unmasked message. The top app frame names no data, yet it answers which line failed when a 500 occurs.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
