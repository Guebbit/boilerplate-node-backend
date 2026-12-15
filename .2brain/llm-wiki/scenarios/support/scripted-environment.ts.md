---
source: scenarios/support/scripted-environment.ts
source_sha256: 509e6c25b43dbc39fcc6fe425a056bd102ea8bf1c0efe71c97f425725b33f0c6
context_sha256: 60c55558f11eb34fbe980bdd2612ede5863c6517e4f2a99805de7d267bb28a49
generated_at: 2026-12-14T09:54:46.806405+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/scripted-environment.ts

## Purpose
Sets up the environment a seed script runs under, as a side effect of being imported. It is a separate module because ES imports are hoisted: statements placed in `apply.ts` would run after every static import had already loaded. Settings that are read at load time (mail and broker) must see the overrides first. So this module is imported right after dotenv and before anything else.

## Key elements
- `deploymentRateLimitRedisUrl` — the `limits` Redis URL as the deployment configured it, from `limitsRedisUrl()`. `--reset` uses it to clear the counters a reseed leaves behind.
- `installEnvironment({ NODE_MAIL_TRANSPORT: 'log' })` — makes mail render through the `log` transport, so a broken template still fails but no socket is opened. This stops real send attempts to the invented recipient addresses.
- `installEnvironment({ NODE_RABBITMQ_ENABLED: '0' })` — disables the broker for this process, so email jobs run inline through the `log` transport instead of being published.

## Relationships
- `src/infrastructure/config/store.ts` — provides `installEnvironment`, which applies both overrides.
- `src/infrastructure/adapters/limits-redis.ts` — provides `limitsRedisUrl`, which is called to capture the deployment's limits-Redis URL.
- `scenarios/apply.ts` — the seed entry point. Per the module comment, this file is imported right after dotenv and before anything else, and its `deploymentRateLimitRedisUrl` export is what `--reset` relies on.

## Notes
- The mail override deliberately wins over `.env`. This protects against a `.env` that names a real mail server.
- Without the broker override, a reachable broker would get the job published. A live backend's consumer would then send the seed's mails through its real SMTP transport, filling a live e2e run's emptied mailbox.
- `deploymentRateLimitRedisUrl` is evaluated at import time, so import order matters here too. The seed sends no request, so no raised rate-limit budgets are applied.
