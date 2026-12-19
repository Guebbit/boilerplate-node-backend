---
source: tests/support/sitemap-xmllint.stub.ts
source_sha256: c5a88ac34a424ec715e53a9d48711b95bb169ecfc00efe7bb086e9b326448b1f
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:44:59.336574+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/sitemap-xmllint.stub.ts

## Purpose
A Jest stub that replaces the `sitemap` package's xmllint module for the whole test suite via `moduleNameMapper`. `sitemap` 10 ships ES modules only, and its real xmllint module reads `import.meta.dirname` to find its bundled XSD. babel-jest compiles module syntax to CommonJS, where `import.meta` doesn't exist, so the package would fail to parse without this stub. In production, Node runs `sitemap` as an ES module and the real module loads normally.

## Key elements
- `xmlLint` — a function that takes no arguments and returns a `Promise<void>` that always rejects. The error message is `xmlLint is stubbed in tests; see tests/support/sitemap-xmllint.stub.ts`.

## Relationships
No graph neighbors. The file is wired in through Jest's `moduleNameMapper`, which lives in config outside this file's dependency graph. It has no imports of its own.

## Notes
- The stub rejects instead of resolving so that a test which means to validate must provide its own mock. A silent pass would hide the missing mock.
- The real `xmlLint` shells out to the `xmllint` binary. Nothing in the stub does, and nothing calls `xmlLint` during the suite.
- The real function rejects with an `[error]` shape. The stub doesn't reproduce it, and nothing reads it.
