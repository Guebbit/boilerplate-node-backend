---
source: src/modules/account/two-factor/typed-code.ts
source_sha256: dbadccb862e3e6b1c4ecc36dd01e32210bd4dc4b4041cc2262bdd76685daf874
context_sha256: e44de1bf8644d10a04759cecfaa021eb06fcbd4ebb3854e9fd411480cf212bb8
generated_at: 2026-12-14T11:43:06.848226+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/two-factor/typed-code.ts

## Purpose
Defines the single normalization rule for a code a person types into a code field. Every entry point that accepts a typed code uses this rule, so they all treat the same input the same way.

## Key elements
- `cleanTypedCode(code: string): string` is the only export.
  - It removes every character outside `0-9a-z`, matched case-insensitively. That drops spaces, dashes and other separators, and also non-ASCII digits, which are removed rather than folded into ASCII digits.
  - It then lower-cases the result.
  - It returns an empty string when nothing usable was typed.

## Relationships
- `src/modules/account/two-factor/index.ts` sits in the same directory. It is the likely public entry point for this module, but its contents aren't shown here.
- `src/modules/account/services/reauth.ts`, `two-factor-enrollment.ts` and `two-factor-lockout.ts` are dependency-graph neighbors. They are presumably the "doors" that share this rule. The file doesn't show how they call it.
- `src/modules/account/tests/unit/code-normalization-conformance.test.ts` is a graph neighbor and presumably checks this function against the shared case file.

## Notes
- The rule is also expressed as a shared case file, `src/modules/account/cases/code-normalization.cases.yaml`. Changes to the behavior should keep that file in step. The doc comment points to `docs/understand/shared-rules.md#_6-·-adding-a-case` for how to add a case.
- The function only cleans the input. It does not validate length or check the code's correctness.
