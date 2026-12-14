---
source: scenarios/support/scripted-environment.ts
source_sha256: 509e6c25b43dbc39fcc6fe425a056bd102ea8bf1c0efe71c97f425725b33f0c6
context_sha256: 60c55558f11eb34fbe980bdd2612ede5863c6517e4f2a99805de7d267bb28a49
generated_at: 2026-12-14T07:06:05.330704+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/scripted-environment.ts

## Purpose
Sets up the environment a seed script runs under. It does this as an import side effect, so it must be imported right after dotenv and before anything else. ES imports are hoisted, so statements placed in `apply.ts` would run after every static import had already loaded. Anything that reads the environment at load time (the mail and broker settings) would then miss the overrides.

## Key elements
- `deploymentRateLimitRedisUrl` (export): the limits-Redis URL as the deployment configured it, from `limitsRedisUrl()`. `--reset` uses it to clear the counters a reseed leaves behind.
- `installEnvironment({ NODE_MAIL_TRANSPORT: 'log' })`: switches mail to the `log` transport. The `log` transport renders each mail, so a broken template still fails, but it opens no socket. This stops a seed from attempting real sends to invented addresses. It overrides `.env`, including a `.env` that names a real mail server.
- `installEnvironment({ NODE_RABBITMQ_ENABLED: '0' })`: disables the broker for this process, so email jobs run inline through the `log` transport. With a broker reachable, the job would be published instead. A live backend's consumer could then send the seed's mails through its real SMTP transport.

## Relationships
- `src/infrastructure/config/store.ts`: provides `installEnvironment`, which applies the overrides.
- `src/infrastructure/adapters/limits-redis.ts`: provides `limitsRedisUrl`, which is evaluated once at import to produce the exported URL.
- `scenarios/apply.ts`: the seed entry point. Per the file's doc comment, it imports this module early, right after dotenv, and the `--reset` flag uses `deploymentRateLimitRedisUrl`.

## Notes
- Import order matters. Importing this module later defeats its purpose.
- `deploymentRateLimitRedisUrl` is captured before the overrides below it are installed, so it reflects the deployment's configuration. The overrides touch only mail and broker settings.
- The seed sends no request, so no raised rate-limit budgets are needed.
