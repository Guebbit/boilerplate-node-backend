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
- `asStub()` (171 edges)
- `scripts` (95 edges)
- `Logger` (82 edges)
- `setEnvironment()` (80 edges)
- `rejectResponse()` (63 edges)
- `t` (63 edges)
- `file()` (59 edges)
- `setupTestDb()` (55 edges)
- `REPO_ROOT` (47 edges)
- `modulesWith()` (37 edges)

## Cross-cutting flows
- Alerting heartbeat chain (Prometheus, Alertmanager, Gatus)
- Scheduled workflows that report red streaks through notify-failure
- Three-file compose stack (base, dev override, production)
- Alerting pipeline self-monitoring rules
- Backup, restore and off-site backup documentation set
- First deploy guide pages
- Observability signals: traces, logs, metrics and alerts
- Backup toolchain: restic client, rclone server and mirror, backups page
- Contract bundle and regenerate flow
- Reference folder map pages
- Analytics consent and emission flow
- Authorization model docs and concepts
- Module-declares, collector-gathers mechanisms
- Domain layer documentation cluster
- Modules hub and its split detail pages
- Transactional outbox write, nudge and relay flow
- RabbitMQ job dispatch, fallback and worker flow
- Redis cache key, serve, refresh and invalidate lifecycle
- Write Methods documentation family
- Defences pages indexed by the A to Z attack table
- Tactical DDD patterns adopted selectively
- App-code workloads sharing the app image, env ConfigMaps, secrets and data claim
- Public traffic path: Gateway, HTTPRoute, allow-gateway policy and app/media Services
- Local kind rig: GatewayClass, EnvoyProxy and gateway component
- Favicon and app icon set of the teal 'g' logo
- Local kind rig: cluster config, Envoy proxy, GatewayClass and overlay kustomization
- Audit skills governed by the shared RULES.md
- Audit skills governed by RULES.md
- Cross-backend shared conformance cases
- Authorization keys bundle assembled from root and fragments
- Root + module fragments merged into generated shared rules
- Notes module contract and rules bundle
- Spectral house lint rules for OpenAPI contracts

## Index Metadata
- Provider: `claude-code`
- Model: `claude-sonnet-5-5`
- Index revision: `f112d3de0f79fe5b13c22acb8a4cb4c68fd016af73047e723cb9b4e8d6e3a216`
- Indexed chunks: `9336`
- Memory entries: `0`

## Query
- Semantic query: `2brain query <repo-path> "your question" --top-k 5`
- Structure (how things connect, JSON): `2brain structure <repo-path> overview`, `find <words>`, `show <file-or-symbol>`, `path <from> <to>`
- Add durable memory: `2brain remember <repo-path> "fact/decision/runbook" --kind fact`

