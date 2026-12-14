---
source: tests/support/sitemap-xmllint.stub.ts
generated_at: 2026-12-14T08:51:45.763436+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/sitemap-xmllint.stub.ts

## Purpose
Test-only stub that replaces the `sitemap` package's `xmllint` module (`lib/xmllint.js` inside that dependency), swapped in for the whole test suite via Jest's `moduleNameMapper`. `sitemap` 10 is ES-modules-only, and the real module reads `import.meta.dirname` to locate its bundled XSD. babel-jest compiles module syntax to CommonJS, where `import.meta` doesn't exist, so the package would fail to parse. The stub avoids that.

## Key elements
- `xmlLint()` is the only export. It takes no arguments and returns a `Promise<void>` that always rejects with `Error('xmlLint is stubbed in tests; see tests/support/sitemap-xmllint.stub.ts')`.

## Relationships
No graph neighbors. The file is wired in by the Jest `moduleNameMapper` configuration, which is not shown here, and it stands in for the `sitemap` dependency's own xmllint module.

## Notes
- Nothing in the suite calls the real `xmlLint`, which shells out to the `xmllint` binary.
- The stub rejects instead of resolving, so a test that needs validation has to provide its own mock.
- The comments say the real function rejects with an `[error]` shape. Nothing in the stub reproduces or reads that shape.
- Production is unaffected. Node runs the real `sitemap` module as an ES module there.
