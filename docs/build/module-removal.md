---
type: task
audience: [developer]
---

# Remove a module

The other half of [Adding & removing a module](./module-lifecycle.md): delete the folder, re-bundle, read the failures.

## Before you start

- The module is not one another module depends on: `npm run check:architecture` names every dependant (step 7).
- A clean tree, so the failures you read are only this removal's.

## Steps {#removing-a-module}

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 45}}}%%
flowchart LR
    U["1 · npm uninstall<br/>the module's own packages"] --> A["2 · rm -rf<br/>src/modules/&lt;name&gt;/"]
    A --> B["3 · npm run regenerate<br/>drops it from the registry"]
    B --> C["4 · nothing else<br/><i>the order lists are a preference</i>"]
    C --> D["5 · npm run regenerate +<br/>copy to the frontend"]
    D --> E["6 · npm run complete"]
    E --> F["whatever fails is<br/><b>real coupling</b>"]
    classDef s fill:#fee2e2,stroke:#dc2626,color:#111827;
    class U,A,B,C,D,E,F s;
```

### 1–4 · Delete the folder

Before deleting, read the "Owned by a module" row of
[Package Dependencies](../reference/package-dependencies.md) (there only when a module owns one) and `npm uninstall` each package
listed there for this module. One left behind stops `npm run regenerate`, which names it.

```bash
rm -rf src/modules/<name>
npm run regenerate                  # the registry (src/modules.generated.ts) drops it
```

Its paths leave the contract, its probes leave the collections and its `module.yaml` entries leave
the docs with the folder — each is read from disk.

Deleting a module another one imports stops `tsc` on the importing file, naming the line. Either
delete the dependant too, or drop the import.

`tsc` also stops on a `scripts/ops/` script that runs the module — delete the script itself to fix it.
From there the chain flags the rest step by step rather than needing to be walked by hand:
`tests/cross-cutting/scheduled-jobs.test.ts` fails the `package.json` entry that named the
now-deleted script, and once that entry is gone too, the same test fails the `docker/crontab` line
that named IT.

A module that owns more outside `src/modules/` lists it on its own page — see
[webhooks](../modules/webhooks.md#not-wanted-remove-the-module).

### 5 · The page

```bash
rm docs/modules/<name>.md
# and any sub-pages it had, e.g. docs/modules/<name>-<flow>.md
```

Its index entry, its sidebar entry and its pairing statement all lived in its own `module.yaml`,
which went with the folder, so there is nothing to un-register. Deleting the page itself is still a
step you do by hand; nothing currently refuses a leftover one.

### 6 · Re-bundle and mirror

```bash
npm run contracts:bundle
npm run lint:openapi
```

Spectral will report `oas3-unused-component` **warnings** for shared components in
`shared/contracts/` whose only referrers are gone. Warnings, not errors, and correct as far as the
tool can see — but they are the thing the next deletion trips over, so prune them while you know
which domain they belonged to.

Then copy the shared bundles to the frontend.

### 7 · Read the failures — they are not all equal

This is the part that makes the exercise worth running. Classify every failure by **which tier it
is in**, because only one tier is a verdict on the architecture:

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 35, 'rankSpacing': 45}}}%%
flowchart TD
    F["a file breaks"] --> Q{"which tier?"}
    Q -->|"src/** · scripts/db/**"| BAD["<b>FAIL</b><br/>the application tier knew<br/>which domains exist"]
    Q -->|"tests/** · scripts/**"| RES["<b>residue</b><br/>read it, rank it, fix it —<br/>but it is not the architecture"]
    Q -->|"asserts the deleted domain"| OK["<b>correct</b><br/>do not 'fix' it"]
    classDef bad fill:#fee2e2,stroke:#dc2626,color:#111827;
    classDef warn fill:#fef3c7,stroke:#d97706,color:#111827;
    classDef good fill:#dcfce7,stroke:#16a34a,color:#111827;
    class BAD bad;
    class RES warn;
    class OK good;
```

**A break in `src/**`or`scripts/db/**` is the only real failure.** It means something in the application
tier named a domain, and that is the thing the four tiers exist to prevent.

Breaks under `tests/**` and `scripts/**` are residue. They are worth fixing, but they do not
invalidate the claim — and some of them are **supposed** to break:

| Break                                                             | Verdict                                                                                   |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| an integration test asserting a race between two deleted modules  | correct — no modules, no race                                                             |
| `spec-identity` reporting the shared bundles as forked            | correct — deleting a domain **is** a two-repo change, and this is it saying so            |
| a sweep canary whose floor was calibrated to a fixed module count | residue — compare the sweep against the disk instead, see [What it finds](#what-it-finds) |
| a central spec importing the deleted module                       | residue — the spec used a domain as sample data                                           |

### What to clean up by hand

Deleting a module leaves residue in the shared files. Take it out yourself, then let `npm run complete` find what you missed:

- **A test that imports the removed module is deleted**, and so is every test that imports one of
  those — `tests/support` helpers included. A test may also say `// requires-module: a, b` on a line
  of its own when it drives the kernel through a module's subjects without importing it
  (it posts to the route without importing it).
  `git grep "requires-module:.*\bnotes\b"` finds them. The backend has no checker for that header,
  and none is added: it is the grep target, nothing more. The seed harness (`scenarios/`) and the
  operator scripts (`scripts/ops`, `scripts/db`) need the same pass.
- **The shared authorization files lose the module's keys.** The module's own
  `authorization-roles.yaml` goes with its folder, with its grants and roles. Clear the removed sets,
  and the comment above each, from `shared/rules/authorization-roles.root.yaml` and from the other
  modules' files (a role of one module may list sets of another), and drop every case in
  `shared/cases/authorization.cases.yaml` about a subject only that module declared.
  `npm run regenerate` then rebuilds `shared/rules/authorization-roles.generated.yaml`.
- **The shared link rows go with the module's folder.** Its `frontend-links.yaml` holds the mail
  links, staff pages and static pages it owns, and `npm run regenerate` rebuilds
  `shared/rules/frontend-links.generated.yaml` without them. A surviving module that reads one of those rows
  (`ownLinkRows` in its config) fails at boot naming the row, so it is found by starting the app.
- **The module's cookie rows go with its folder.** Its `cookies.yaml` holds the cookies it sets, and
  `npm run regenerate` rebuilds `shared/rules/cookies.generated.yaml` (and so the frontend's privacy table, after
  `sync:frontend`) without them. Code that still reads one of those names stops compiling.
- **The alert rules on the module's own metrics go**, with their `promtool` cases (a module that ships its own rules; the host rules are not a module's). A module's own
  `alerts.yaml` and `alerts.test.yaml` go with its folder; <!-- doc-paths:ignore --> clear what the root files
  still read (`docker/observability/prometheus.alert-rules*.root.yaml`), and `npm run regenerate`
  rebuilds the two alert files from them. A metric is the module's when only its folder registers it.
- **Its own validation labels go with its folder** (`validation.attributes` in its `locales/`). A shared
  label stays even when only one module still takes it: an unused label is harmless, and the shared file is
  the same on every tier.
- **The scenario files go with it**: `scenarios/<name>.ts` (its fixtures),
  `scenarios/values/<name>.ts` (its example values for the generated client collections) and
  `scenarios/support/doubles/<name>/`. Nothing is edited to unlist them — the registries that
  collected them are generated from the files on disk, see
  [the scenario registries](demo-profile.md#the-scenario-registries-are-generated).

Writing a test that survives this is one rule: **a test that needs a module to say something says so
in its imports, and a core test never borrows one as sample data.** A test about a core
module that also has a second module's cases keeps those cases in a file of their own, so deleting the module removes exactly them. A sweep with an exact expected set filters it
through `isDeployed(<module>)` from `@tests/paths`, and a canary floor is `≥ 1` against the disk
(see below).

A rule that holds for every module but is easiest to prove on another module's sample has two homes, so
deleting the sample never takes the rule with it: the generic file proves it on a core entity such as `notes`, and the other module's rows live in a sibling file or in
that module's own `tests/`. Examples: `conditional-writes-core.test.ts` and
`etag-on-every-answer-core.test.ts` (their shared doors and census are
`tests/support/etag-answers.ts`).

The app-wide sweeps (fuzz, negative, request-contract, method-not-allowed, malformed-ids) need rows
for `{id}` to name, and a module owns the row it seeds: it ships `tests/spec-world.ts` exporting a
`specWorld` (`SpecWorldContribution`, in `tests/support/spec-world.ts`), found from disk. A removed
module takes its seeder with it, and the sweeps run on what is left.

---

## The shared contract, in both directions

`openapi.yaml` and its sibling bundles are shared **byte-identically** with the paired frontend.
Neither repo owns them alone, so both procedures end the same way:

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 40, 'rankSpacing': 40}}}%%
flowchart LR
    BE["backend<br/><i>fragments → bundle</i>"] -->|copy| FE["frontend"]
    FE -.->|"spec-identity check"| GATE{"identical?"}
    BE -.-> GATE
    GATE -->|no| RED["FORKED — red on both sides"]
    classDef n fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef r fill:#fee2e2,stroke:#dc2626,color:#111827;
    class BE,FE,GATE n;
    class RED r;
```

So a red `spec-identity` in the middle of either procedure is a **step you have not done yet**, not
a bug. It goes green when the paired repo has the same bytes.

---

## Re-running the deletability check

The removal procedure doubles as an acceptance test, and it is worth running deliberately after any
significant change — not because it is expected to fail, but because the failures it finds are
invisible to `tsc`, to lint, and to a fully green suite.

Run it on a throwaway copy so nothing in the repo is touched:

```bash
SB=$(mktemp -d)                                   # outside the repo
rsync -a --exclude node_modules --exclude .git ./ "$SB"/
cp -al node_modules "$SB"/node_modules            # same filesystem, or copy it
cd "$SB"

# first `npm uninstall` what "Owned by a module" (Package Dependencies) lists for them
rm -rf src/modules/<module> [...]
npm run regenerate                                # the registry drops them
npx tsc --noEmit                                  # THE assertion: 0 errors in scripts/db/**, and none
                                                  # in src/** from a module that did not DECLARE
                                                  # the dependency in its manifest

# probes are discovered by directory scan, so there is no list to edit
npm run contracts:bundle
npx spectral lint openapi.yaml --ruleset shared/contracts/spectral.yaml
npm test                                          # everything else: a report, not a verdict
```

Pick domains that are **depended upon**, not leaves — deleting a leaf proves very little. On a tier
with dependent modules, the interesting set is the one whose edges are declared in manifests; a
build whose modules declare none has nothing to remove here.

### What it finds

Read the output in three piles, because only one is a problem, and it must stay empty.

**Legitimate: a dependent module stops compiling.** A module that genuinely imports what was
deleted fails loudly at the file and line that holds the coupling. The answer is to delete the
dependents too or pick a different set. **`scripts/db/**` must stay at zero\*\*, and that is the
number this exercise defends.

**Correct: specs that assert a deleted domain.** The co-located `tests/unit` and `tests/contract`
files of the dependent modules go with their modules.

**Residue: central specs using a domain as sample data.** For example a mechanism test that
imports several modules' mail or analytics builders to render or sweep them, or a spec that
drives a race between two deleted modules. Also sibling `tests/` reaches that
`eslint-plugin-boundaries` permits and only this exercise makes visible.

A sweep canary states its floor against the disk (`owners` equals the modules that have a `tests/`
directory, floor `≥ 1`), never as a literal calibrated to today's module count: a literal goes slack
as modules are added and stops asserting anything.

### Why this is a procedure and not a test

Nothing in the suite runs the deletion, and that is deliberate — the interesting failures are the
ones a sweep cannot express:

- **A count calibrated to the current build.** `expect(files.length).toBeGreaterThanOrEqual(6)` is
  a copy of the module registry expressed as an integer, in a file that mentions no domain and
  therefore reads as domain-free. There is no name to grep for. The fix is per-canary — assert the
  sweep is consistent with the disk (`found.length === onDisk.length`) with a floor of `≥ 1`.
- **A mechanism test using a domain as sample data.** A test that renders every mail template
  imports each module's mail builder; `mailer-templates.test.ts` holds that one. Every such import is through a legitimate public
  surface, so no import rule can distinguish it from a correct one. What makes it fragile is
  the _reason_ for the import, and that is a judgement call.
- **A named export from a generated file.** The client-collection generator reads
  `scenarios/subjects.ts`, which states only ids and credentials, rather than domain-shaped
  identifiers pulled from a generated file. The fix for that kind of coupling is removing the reason
  the import exists, not a lint rule.

    The generator does import `src/modules/<name>/probes.ts` for the modules that declare probes,
    and that is deliberate. A probe is a thing the module genuinely owns and nothing else can
    supply, so the break it produces when the module goes away is informative rather than
    annoying. An import that fails loudly when a module goes away is not coupling to design out; it
    is the checklist entry the compiler is holding for you.

- **A whole-word scan for domain names.** Tried and rejected: a module name can also be an
  infrastructure folder name, and a module's `scenarios/<name>.ts` names
  collections forever by design. The false-positive rate makes it unusable.

What the suite does cover is the neighbouring ground: `eslint-plugin-boundaries` holds a
co-located spec to its sibling's barrel, and `tests/contract/route-spec-parity.test.ts` keeps every mounted route in
the spec and every spec operation mounted. Neither is a substitute for actually deleting a folder.

## Read next

- [Adding & removing a module](./module-lifecycle.md)
- [Module scaffolder](./module-scaffolder.md)
