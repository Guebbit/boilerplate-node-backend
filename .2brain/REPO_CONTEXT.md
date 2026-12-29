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
- `asStub()` (181 edges)
- `scripts` (94 edges)
- `setEnvironment()` (84 edges)
- `Logger` (80 edges)
- `t` (63 edges)
- `rejectResponse()` (60 edges)
- `file()` (58 edges)
- `setupTestDb()` (56 edges)
- `REPO_ROOT` (47 edges)
- `modulesWith()` (37 edges)

## Cross-cutting flows
- Compose base plus dev and production overlays
- Audit skills bound by shared RULES.md
- Shared authorization artefacts both backends read
- Credential shapes and cookies hidden from logs and traces
- Shared authorization artefacts both backends read
- Log redaction inputs: redaction list, cookie secrets and semantic names
- Note lifecycle transition doors
- Note by-id read/write operations
- Note collection operations

## Index Metadata
- Provider: `claude-code`
- Model: `claude-sonnet-5-5`
- Index revision: `d48367d5b8745ce5b5bf9aa9ae3efa91d4eefa3d4c911e6111b18f1ce0daf974`
- Indexed chunks: `3905`
- Memory entries: `0`

## Query
- Semantic query: `2brain query <repo-path> "your question" --top-k 5`
- Structure (how things connect, JSON): `2brain structure <repo-path> overview`, `find <words>`, `show <file-or-symbol>`, `path <from> <to>`
- Add durable memory: `2brain remember <repo-path> "fact/decision/runbook" --kind fact`

