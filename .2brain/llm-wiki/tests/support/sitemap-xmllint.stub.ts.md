---
source: tests/support/sitemap-xmllint.stub.ts
source_sha256: c5a88ac34a424ec715e53a9d48711b95bb169ecfc00efe7bb086e9b326448b1f
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T13:32:11.309422+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/sitemap-xmllint.stub.ts

## Purpose
A Jest stub that replaces the `sitemap` package's `xmllint` module for the whole test suite, via `moduleNameMapper`. `sitemap` 10 is ES-modules-only, and the real module reads `import.meta.dirname` to find its bundled XSD. babel-jest compiles module syntax to CommonJS, where `import.meta` doesn't exist, so the package would fail to parse. The stub avoids that. Production still loads the real module, because Node runs `sitemap` as an ES module there.

## Key elements
- `xmlLint()` is the only export. It takes no arguments and returns a `Promise<void>` that always rejects with `Error('xmlLint is stubbed in tests; see tests/support/sitemap-xmllint.stub.ts')`.

## Relationships
The graph lists no neighbors. The file's own comments say it is wired in through Jest's `moduleNameMapper`. The config that does this is not shown here.

## Notes
- The stub rejects instead of resolving, so a test that wants validation has to supply its own mock. The real `xmlLint` shells out to the `xmllint` binary, and nothing here does that.
- The real function rejects with an `[error]` shape. Nothing in this stub reads or reproduces that shape.
