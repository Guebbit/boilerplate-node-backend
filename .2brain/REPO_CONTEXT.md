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

- **First contact with an unfamiliar codebase** → `.2brain/llm-wiki/OVERVIEW.md` for orientation, then `.2brain/modules/boilerplate-node-backend_INDEX.md` for the module map.
- **Editing or reading a source file** → read `.2brain/llm-wiki/<path>.md` first (page path = source path + `.md`). It carries the file's purpose, key elements, graph neighbours, and gotchas not in the source.
- A wiki page that `2brain check <repo-path>` lists as stale, or that `2brain query` marks `stale`, was written from an older version of its file: prefer the source for that file and say so.
- **"How is this structured?" / "where does X live?"** → `.2brain/arch/overview.md`, then the component page it points to.
- **"How do I run / build / test / deploy this?"** → `.2brain/EXECUTION.md`.
- **"How does X reach Y?" / "what depends on X?"** → `2brain structure <repo-path> path <fileA> <fileB>` or `show <file>` (JSON, from the dependency graph).
- **Anything else, or you don't know which file** → `2brain query <repo-path> "question"`.

## Most-used code
Change these with care — widely depended on:
- `asStub()` (180 edges)
- `scripts` (94 edges)
- `Logger` (82 edges)
- `setEnvironment()` (80 edges)
- `rejectResponse()` (63 edges)
- `t` (63 edges)
- `file()` (57 edges)
- `setupTestDb()` (54 edges)
- `REPO_ROOT` (47 edges)
- `modulesWith()` (37 edges)

## Cross-cutting flows
- Scheduled workflows reporting red runs through notify-failure
- Compose base plus dev and production overlays
- Logs to Loki rules to Alertmanager routing and Gatus heartbeat
- Backup toolchain (restic, rclone, mongo tools, Garage mirror)
- Deployment target options
- Request-bounding controls against denial of service
- Four-tier downward-only dependency hierarchy
- Public traffic path: Gateway, HTTPRoute, allow-gateway policies, media and app Services
- Local kind rig: cluster, Envoy proxy, GatewayClass, overlay
- Spectral contract lint rulesets
- Log redaction inputs: redaction list, cookie secrets and semantic names
- Modules shipped in the empty tier
- Scheduled workflows that report failure through the notify-failure action
- Append-only backup server and restore drill flow
- Backup, restore drill and restoring flow
- First-deploy guide split across pages
- Logs and traces correlation stack
- Error response pipeline to problem+json
- Analytics emit, consent and provider flow
- Regenerate-driven generated artifacts
- Module declaration and extension docs
- Layering and DDD structure docs
- Authorization model docs
- Redis cache key, scope and bypass decision
- Durable async delivery: outbox, queue and held jobs
- Request id and error handling flow
- Silo, Bridge and Pooled tenancy models
- Write Methods documentation set
- Optimistic locking via ETag, If-Match and editRevision
- App-code workloads sharing one image and env (app, worker, worker-heavy, cron, setup)
- SSRF guard flow: resolve once, validate IP, pin, https only
- Audit skills bound by shared RULES.md
- Authorization bundle generated from root plus module fragments
- Shared authorization artefacts both backends read
- Credential shapes and cookies hidden from logs and traces

## Index Metadata
- Provider: `claude-code`
- Model: `claude-sonnet-5-5`
- Index revision: `36bc89ed39f43921a06d0a19900e29476e1179baa835e550f362cd1ca678eb85`
- Indexed chunks: `9453`
- Memory entries: `0`

## Query
- Semantic query: `2brain query <repo-path> "your question" --top-k 5`
- Structure (how things connect, JSON): `2brain structure <repo-path> overview`, `find <words>`, `show <file-or-symbol>`, `path <from> <to>`
- Add durable memory: `2brain remember <repo-path> "fact/decision/runbook" --kind fact`

