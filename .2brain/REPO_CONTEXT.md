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
- `api()` (316 edges)
- `setupTestDb()` (236 edges)
- `asStub()` (236 edges)
- `createUser()` (225 edges)
- `t` (202 edges)
- `setEnvironment()` (173 edges)
- `catchAs()` (152 edges)
- `Logger` (149 edges)
- `generateReject()` (133 edges)
- `successResponse()` (131 edges)

## Cross-cutting flows
- Mutation-report-driven test audits
- Credential shapes and cookies hidden from logs and traces
- api-keys authorization rules, sets and role grants
- Personal token authorization sets granted to roles
- Per-module authorization rules, role grants and OpenAPI security requirements
- Module alert rules and their promtool test cases
- Module webhook fragments sharing the Standard Webhooks envelope and headers
- Backup server stack (init, append-only rest, maintenance prune)
- Audit skills governed by shared RULES.md
- Authorization model: key definitions and cross-backend cases
- People-floor modules depending on access, account and users
- Bearer-style credential security schemes (api key, personal token, metrics)
- Webhooks rules, sets and role grants

## Index Metadata
- Provider: `claude-code`
- Model: `claude-sonnet-5-5`
- Index revision: `7e1935f994def718ea8c54700b42d9ca029dd3afd9a948741a568b753df7535a`
- Indexed chunks: `6810`
- Memory entries: `0`

## Query
- Semantic query: `2brain query <repo-path> "your question" --top-k 5`
- Structure (how things connect, JSON): `2brain structure <repo-path> overview`, `find <words>`, `show <file-or-symbol>`, `path <from> <to>`
- Add durable memory: `2brain remember <repo-path> "fact/decision/runbook" --kind fact`

