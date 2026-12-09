---
name: audit-event-delivery
description: Audit whether domain events are delivered the way the outbox promises — consumers that dedupe where a duplicate does harm, the outbox-or-in-process choice, payloads that match the contract, dead rows that reach an alert
argument-hint: <module|path|--diff|whole-repo>  (default: whole-repo)
allowed-tools: Read, Glob, Grep, Write, Bash(git diff:*), Bash(git status:*), Bash(git branch --show-current), Bash(git log:*), Bash(ls:*), Bash(rg:*), Bash(2brain query:*), Bash(npm run audit:check-clean:*)
---

Read `scripts/audit/event-delivery/SKILL.md` and follow it. The scope is: $ARGUMENTS

The audit lives under `scripts/audit/` so any AI tool can run it; this file only registers it with
Claude Code. See `docs/build/ai-auditing.md`.
