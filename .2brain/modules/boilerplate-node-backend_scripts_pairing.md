---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: scripts/pairing/
files: 6
updated: 2026-12-29T05:31:02.608285+00:00
---

# scripts/pairing/

## Purpose

This module keeps the backend repo and its paired frontend checkout (a sibling repo) in agreement. It does this in two ways. It copies backend-owned contract files into the frontend. It also checks that files both repos keep in common haven't forked.

## Key parts

- **Locating the frontend**
  - `paired-frontend-path.ts` is the single source of truth for finding the paired frontend checkout. Every pairing script resolves the frontend through it, so they all agree on which checkout is meant. This holds even though `npm run` doesn't load `.env`.
- **Pushing backend files to the frontend**
  - `sync-to-frontend.ts` backs `npm run sync:frontend`. It copies each backend-owned file in `SHARED_FILES` into the frontend, then runs the frontend's `npm run regenerate`. The frontend's copies are outputs, so the backend may overwrite them. Files that are only kept identical by convenience are not on the list and are never touched.
  - `linked-worktree.ts` detects whether a checkout is a linked `git worktree` rather than a repo's main working tree. It decides whether a cross-checkout write should be refused. This lets `sync:frontend` enforce that frontend main only takes a contract from backend main.
- **Identity checks**
  - `spec-identity.ts` implements the check. Specs, the TLS pair and generated YAML must be byte-identical (sha256 equality) in both repos. It tests identity, not semantic equivalence, because a forked spec is still valid and neither CI would notice it.
  - `check-spec-identity.ts` is the CLI entry point (`npm run check:pairing`). It runs in `ci.yml`, which checks out the sibling and passes `FRONTEND_PATH`. It also runs in `npm run complete`. The frontend runs the mirror-image check against `BACKEND_PATH`.
  - `audit-twin.ts` checks the audit files that either side may author, which must stay identical. It is kept apart from `SHARED_FILES` because that list covers files this repo produces and copies across. The frontend carries a byte-identical copy of this script.

## How it connects

- These are `npm run` scripts (`check:pairing`, `sync:frontend`) under the wider `scripts/` tree.
- The dependency graph also links this module to `scripts/docs/`. The evidence here doesn't say how the two interact, so check the code if you need that.
- Outside the repo, it is coupled to the frontend checkout: it writes into it, runs its `regenerate` script, and has mirror-image checks and a twin script on the frontend side.
- CI (`ci.yml`) and `npm run complete` call into it.

## Where to start

- `paired-frontend-path.ts`: short, and every other script depends on how it resolves the frontend.
- `spec-identity.ts`: it holds the core contract check and explains why identity is checked rather than equivalence. After that, read `sync-to-frontend.ts` for the write direction.

## Connected modules
```mermaid
flowchart LR
    m_scripts_pairing["scripts/pairing/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_scripts_pairing --- m_scripts
    m_scripts_pairing --- m_scripts_docs
    style m_scripts_pairing stroke-width:3px
```

[[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]]

## Files
- `scripts/pairing/audit-twin.ts` — Checks that the audit files shared by this repo and its sibling repo (the frontend) stay identical, so a change made on one side can't silently fork. It is kept apart from `SHARED_FILES` because that list covers files this repo produces and copies across, while these files are authored on either side. The frontend carries a byte-identical copy of this script.
- `scripts/pairing/check-spec-identity.ts` — CLI entry point for the cross-repo contract check (`npm run check:pairing`). It verifies that files shared between this repo and its paired frontend checkout are identical, and fails if they have forked. It runs in `ci.yml` (which checks out the sibling and passes `FRONTEND_PATH`) and in `npm run complete`. The frontend runs the mirror-image check against `BACKEND_PATH`.
- `scripts/pairing/linked-worktree.ts` — Detects whether a checkout is a linked `git worktree` (as opposed to a repository's main working tree), and uses that to decide whether a write from one checkout into another should be refused. It exists so `sync:frontend` can enforce that frontend main only takes a contract from backend main.
- `scripts/pairing/paired-frontend-path.ts` — Single source of truth for locating the paired frontend checkout (a sibling repo of this backend). Every pairing script resolves the frontend through this file so they all agree on which checkout is meant, regardless of whether `.env` was loaded by `npm run` (it isn't).
- `scripts/pairing/spec-identity.ts` — Implements the cross-repo contract check. A set of files (specs, TLS pair, generated YAML) must be byte-for-byte identical in this backend repo and the paired frontend. A one-line edit on one side would silently fork what both sides' codegen believes they share, and a forked spec is still a valid spec, so neither CI would notice. The check tests IDENTITY (sha256 equality), not semantic equivalence.
- `scripts/pairing/sync-to-frontend.ts` — CLI script (`npm run sync:frontend`) that copies every backend-owned shared file listed in `SHARED_FILES` into the paired frontend checkout, then runs the frontend's `npm run regenerate`. The frontend's copies are outputs, so the backend may overwrite them. Files the two repos merely keep identical by convenience are not on the list and are never touched.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
