# Repo Context

_Canonical 2brain context source for AI editors._

## Core Artifacts
- `.2brain/graphify-out/GRAPH_REPORT.md` — structural and semantic code graph report
- `.2brain/EXECUTION.md` — runnable build/test/CI/migration knowledge
- `.2brain/llm-wiki/` — per-file machine-oriented pages, one per source file (page path = source path + `.md`)
- `.2brain/modules/` — human-oriented module notes, mirrored into Obsidian
- `.2brain/arch/` — component/topic pages with Mermaid diagrams
- `.2brain/repo-index.json` — semantic retrieval index backing `2brain query` (a query backend, not a document to open directly)

## Where to look

- **First contact with an unfamiliar codebase** → `.2brain/llm-wiki/OVERVIEW.md` for orientation, then `.2brain/modules/target-repo_INDEX.md` for the module map.
- **Editing or reading a source file** → read `.2brain/llm-wiki/<path>.md` first (page path = source path + `.md`). It carries the file's purpose, key elements, graph neighbours, and gotchas not in the source.
- **"How is this structured?" / "where does X live?"** → `.2brain/arch/overview.md`, then the component page it points to.
- **"How do I run / build / test / deploy this?"** → `.2brain/EXECUTION.md`.
- **"How does X reach Y?" / "what depends on X?"** → `2brain structure <repo-path> path <fileA> <fileB>` or `show <file>` (JSON, from the dependency graph).
- **Anything else, or you don't know which file** → `2brain query <repo-path> "question"`.

Artifacts describe commit `411d7d2f05bb1e4d78404ea10b0859c026d063e6`. Before relying on a wiki page, check its source: `git diff --quiet 411d7d2f05bb1e4d78404ea10b0859c026d063e6 -- <file>` (and `git status` for uncommitted edits). Changed → prefer the source for that file and say so. Unchanged → trust the page.

## Most-used code
Change these with care — widely depended on:
- `api()` (252 edges)
- `asStub()` (227 edges)
- `setupTestDb()` (208 edges)
- `t` (192 edges)
- `createUser()` (192 edges)
- `setEnvironment()` (155 edges)
- `catchAs()` (143 edges)
- `Logger` (142 edges)
- `successResponse()` (125 edges)
- `generateReject()` (125 edges)

## Cross-cutting flows
- Alerting heartbeat chain (Watchdog route, Alertmanager config, Gatus watcher)
- Mutation sweep pipeline (sweep, waves, runner, failure notice)
- Three-file compose stack (base, dev override, production)
- Collector trace pipeline forking into Tempo and service graph metrics
- Alert rules and tests generated from root fragments
- Sessions page and its deeper pages
- Password, 2FA challenge and OAuth sign-in converge on issueSession
- Layered defences against credential guessing
- Audit write path: call sites, infrastructure port, sink, auditlogs collection
- Webhook delivery pipeline
- Backup, off-site copy, drill and restore lifecycle
- Operator-facing observability surface
- Self-hosted observability stack (Prometheus, Loki, Tempo, Grafana, OTel, Gatus)
- Backup toolchain (restic, rclone, MongoDB Database Tools, Garage bucket)
- First production deploy flow (first-deploy pages)
- Five ways to deploy this app
- Contract fragments bundled and generated into code
- Log line pipeline: redact, rename to semconv, JSON to stdout
- Contract regenerate pipeline (permission vocab, bundle, generate, sync)
- Analytics event emission flow (emit, consent gate, provider)
- Authorization model (rules, sets, roles, ability, query filter)
- GDPR data protection, retention and erasure documentation
- Domain layer and DDD documentation
- Event, signal and provider-seam documentation
- Image upload, quarantine, digest and conditional writeback flow
- Transactional outbox write, relay and sweep flow
- RabbitMQ work, retry and dead-letter queue topology
- Redis response cache: adapter, middleware, scope key, refresh-ahead
- Error handling pipeline: requireId, parseBody, databaseErrorInterpreter, global handler
- Machine credential flow: getAuth, CredentialResolver, api-keys, hashToken
- Observability pipeline: logs, traces and metrics into Grafana
- Conditional write mechanism (ETag, If-Match, editRevision)
- Request refusal guards (415, 405, OPTIONS)
- OAuth login defences (state, PKCE, config-derived redirect, linking rules, 2FA)
- Fail-closed owner scoping and permission guards
- Rate limits, timeouts, stream caps and anti-bot ladder bounding availability and abuse
- App-code workloads sharing the app image, env ConfigMaps, secrets and data claim
- Public traffic path: Gateway, HTTPRoute, allow-gateway policy and app Service
- Favicon and app-icon set of the teal g at-sign logo
- Audit skills governed by shared RULES.md
- Mutation-report-driven test audits
- Shared cross-backend conformance case files
- Cross-backend shared conformance cases
- Authorization model definition files
- Root plus module fragments merged into generated artifacts
- Account step-up re-authentication flow
- Account two-factor policy, rules and cases
- api-keys authorization rules, sets and role grants
- Module webhook fragments sharing the Standard Webhooks envelope and headers
- Per-module authorization rules, role grants and OpenAPI security requirements
- Module alert rules and their promtool test cases

## Index Metadata
- Provider: `claude-code`
- Model: `claude-sonnet-5-5`
- Index revision: `6a561e746e91c897b35dd8844ffaf1a4a4616ffe63b4f46afdd63f9c01355ed2`
- Indexed chunks: `14812`
- Memory entries: `0`

## Query
- Semantic query: `2brain query <repo-path> "your question" --top-k 5`
- Structure (how things connect, JSON): `2brain structure <repo-path> overview`, `find <words>`, `show <file-or-symbol>`, `path <from> <to>`
- Add durable memory: `2brain remember <repo-path> "fact/decision/runbook" --kind fact`

