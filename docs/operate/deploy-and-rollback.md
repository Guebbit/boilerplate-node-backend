---
type: task
audience: [operator]
---

# Deploy and rollback

One command ships a release, checks it came up healthy, and puts the previous release back when it
did not. No orchestrator is needed: it is a bash script over the production compose file.

## Before you start

- A client stack created as in [Getting Started — Production](./first-deploy.md).
- The client directory `clients/<name>/` with its `.env` and `secrets/`.

## Steps

### 1 · What a deploy does {#what-a-deploy-does}

```bash
docker/deploy.sh acme                      # build here, tag with the git sha, start, check
docker/deploy.sh acme registry.example/api@sha256:…   # run a pushed image by digest
docker/deploy.sh acme --rollback           # run the previous good image again
```

`acme` is the client: the directory under `clients/` that holds its `.env` and `secrets/`
([First run](first-deploy.md#first-run)). `CONTAINER_ENGINE` picks `podman`
(default) or `docker`, the same switch `npm run compose` uses.

An image built here also gets the ISO week as the `APK_REFRESH` build argument (the `app` and `backup` images). It is a
cache key and nothing else: a new week re-runs the OS-package upgrade layer, so redeploying the same commit weeks later
still pulls that week's security fixes.

```mermaid
flowchart LR
    CI["CI green where PUBLISH_IMAGE is true"] -->|"vars.IMAGE_REGISTRY set"| Push["push image as sha<br/>and the moving latest tag"]
    Push --> Deploy
    Local["no registry: build on host,<br/>tag boilerplate-api-&lt;client&gt;:&lt;sha&gt;"] --> Deploy
    Deploy["docker/deploy.sh &lt;client&gt; [image]"] --> Setup["setup: add-only db:sync"]
    Setup --> Wait["up, then poll health + /readyz"]
    Wait -->|healthy| Log["append to clients/&lt;client&gt;/deploys.log"]
    Wait -->|unhealthy| Auto["redeploy previous image,<br/>no setup, exit 1"]
    Manual["deploy.sh &lt;client&gt; --rollback"] --> Auto
```

A deploy is **good** only when all of these hold:

- `setup` (indexes and the media bucket) exited 0;
- `app`, `worker`, `worker-heavy` and `cron` are running, have not restarted, and report `healthy`, and so is `backup` when the
  `backup` profile is on (a stack whose backups cannot start is not good);
- `/readyz` answers from inside `app` (it checks Mongo, not just the process).

Anything else is a failed deploy: a `setup` that exits non-zero, a container that exits or restarts,
an `unhealthy` check, or no good state within `DEPLOY_TIMEOUT` (240 s). The script then prints the
last log lines of `setup`, `app`, `worker`, `worker-heavy`, `cron` and `backup`, redeploys the previous good image with
`up -d --no-deps app worker worker-heavy cron` (**without** `setup`, so a rollback never touches the data, and checking
only those two) and exits 1.

| Exit code | Meaning                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| 0         | The new image is running and healthy.                                                    |
| 1         | The new image failed; the previous good image is running again.                          |
| 2         | Nothing healthy is running: there was no previous image, or the rollback failed as well. |

## The two image sources

| Source          | How you call it               | What happens                                                                                                                                                                                                        |
| --------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No registry** | `docker/deploy.sh acme`       | `build app`, tagged `boilerplate-api-<client>:<git short sha>` (`-dirty` when the tree has changes). Old tags of that client are pruned: only its last 5 good ones stay. Another client's images are never touched. |
| **A registry**  | `docker/deploy.sh acme <ref>` | `pull` (skipped when the exact ref is already on the host), then run it. Pass the **digest**, which never changes. A registry keeps its own history, so nothing is pruned.                                          |

With the `backup` profile on (`COMPOSE_PROFILES` in the shell, else in `clients/<client>/.env`) the script
also builds the backup image from this checkout, on either path, and tags it `boilerplate-backup-<client>:<git short
sha>`; it sets `BACKUP_IMAGE`, which `compose.production.yaml` reads, to that tag. The backup image is never in
a registry, so without this step `up --no-build` had no image to start. Backup tags of that client other than the one in use
(and its `latest`) are removed after a good deploy.

`APP_IMAGE` has no default in `compose.production.yaml` any more. The old `latest` tag was
overwritten by every build, so there was nothing to go back to. The script sets it; set it by hand
only when you run compose yourself.

## With a registry

`publish-image` in `.github/workflows/ci.yml` builds the `runtime` stage of `docker/Dockerfile` once per push to
`main` of a repository that publishes (`vars.PUBLISH_IMAGE` is `true`) and pushes it, so a deploy runs the exact bytes CI proved. It is **off** until a registry
exists: with `IMAGE_REGISTRY` unset the job is skipped, and a run shows it as skipped.

| Input (repository settings)    | Meaning                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `vars.PUBLISH_IMAGE`           | `true` on a repository that publishes; unset otherwise             |
| `vars.IMAGE_REGISTRY`          | host and namespace, e.g. `registry.example/team`; any OCI registry |
| `vars.IMAGE_REGISTRY_USER`     | the login name                                                     |
| `secrets.IMAGE_REGISTRY_TOKEN` | the login token or password                                        |

Chromium (the `browser` module's PDF rendering) is baked in when the `browser` module is in the repository: there is no setting for it.

```mermaid
flowchart LR
    Push["push to main, PUBLISH_IMAGE true"] --> Gate["ci + boot green"]
    Gate -->|"IMAGE_REGISTRY set"| Build["build + push<br/>SBOM"]
    Gate -->|"IMAGE_REGISTRY unset"| Skip["job skipped"]
    Build --> Sign["signed provenance<br/>+ report-only scan"]
    Sign --> Digest["digest in the job summary"]
    Digest --> Deploy["docker/deploy.sh client ref@digest"]
```

The image is named after the repository (`<registry>/<repository name>`), tagged `<sha>` and the moving `latest`; the job summary prints the **digest**, which is what `deploy.sh` takes. A
tag can be moved, a digest cannot. The job is not part of the `ci` aggregate: a registry outage
never turns the merge gate red.

After the push the job signs the digest (build provenance, stored next to the image in the registry)
and scans it. The scan only reports: its table is in the job summary and never fails the merge. What
the signature is and how to check it:
[Supply-chain provenance](./deployment-hardening.md#supply-chain-provenance-sbom-and-signing).

## The log

Every good state is appended to `clients/<client>/deploys.log` (`clients/` is gitignored):

```text
2026-10-20T09:14:02Z deploy boilerplate-api-acme:3f9c2ab
2026-10-20T11:40:51Z deploy boilerplate-api-acme:b71e0d4
2026-10-20T11:52:10Z auto-rollback boilerplate-api-acme:3f9c2ab
```

That file is the whole record. `--rollback` runs the newest entry whose image differs from the last
one, so two rollbacks in a row swap between the same two releases, like `kubectl rollout undo`.

## What a rollback does not undo

A rollback replaces the code. It does not replace anything else:

| Not undone              | Why                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Data**                | Rows written by the newer release stay. A script under `scripts/ops/` that changed fields is not reversed; whether to roll back across one is the deployer's call. |
| **Indexes**             | `db:sync` is [add-only](../reference/data.md#it-adds-and-drops-only-what-it-was-told-to), so the newer release's indexes stay and the older release ignores them.  |
| **Retired index names** | Dropped by the release that retired them; an older release that still declares one rebuilds it on its next `setup`.                                                |
| **Secrets and `.env`**  | They are the client's, not the image's.                                                                                                                            |

The frontend and the backend deploy independently, so a rollback of one never needs the other.

## Why the script polls instead of using `up --wait`

`podman-compose` 1.6 accepts `up -d --wait --wait-timeout n` but exits **0** for a container that
crashed or went unhealthy (checked with a container that exits after two seconds and one whose
check always fails). `docker compose` does what the flag says, but the script has to work with the
default engine, so it reads `inspect` itself and treats a restart as a failure too. `up` runs with
`--no-build`: compose must never rebuild over the image the deploy chose.

## The drill

`npm run deploy:drill` (`docker/deploy-drill.sh`) proves all of this on the real production compose
file, with a throwaway client and generated secrets:

1. deploy an image built here under a name of its own (`boilerplate-api:deploy-drill-<pid>`, so no other local tag is touched): healthy, `/livez` answers, the log records it;
2. deploy a broken image (the same image with a `CMD` that exits): refused, the first image is
   running again, the log ends in `auto-rollback`, exit code 1;
3. deploy a second good image, then `--rollback`: the first image runs again, `setup` was not
   recreated, the log ends in `rollback`.

Before any of that, with no stack at all, it puts two clients' tiny images on the host and runs the prunes of
`docker/deploy-prune.sh` for one of them (a deploy that builds here is the only one that prunes, and the drill's
deploys all pass an image). Its stale images go; the other client's images (its rollback tag too) and the unscoped
`boilerplate-backup:drill` and `boilerplate-api:dependency-drill-*` stay.

The stack, its volumes, the drill images, the layers its builds added and the client directory are removed at
the end, whatever happened. An image that was there before, or that the run only pulled, stays. Nothing is pruned:
each build's log names the layers it made, and only those go (`docker/drill-lib.sh`). So the next drill builds them
again. A Ctrl-C, a closed terminal or a TERM during a build takes effect when that build ends, since a build cut
half way leaves a container behind that nothing names. A second one does not cut the removal short. Needs Docker or Podman; set `DEPLOY_DRILL_PORT` if 3996 is taken.

The project and its containers are named `boilerplate-deploy-drill-<pid>` and every container carries
`crew=boilerplate`, so a leftover is traced to its owner. The throwaway client (its secrets are read from
`compose.production.yaml`, so a new secret needs no edit) and the labels come from `docker/drill-lib.sh`, shared
with [the dependency drill](./dependency-drill.md). The labels reach the stack through
`DEPLOY_COMPOSE_OVERLAY`, a hook of `docker/deploy.sh` that adds one compose file; it is for drills and unset on a server.

## Remediation windows {#remediation-windows}

How fast a deployment applies a security fix to what it runs (the image, the OS). These are
defaults: each deployment sets its own and writes them down. What this repository allows its own
dependencies is in [the dependency page](../build/dependency-vetting.md#remediation-time-frames).

| Severity       | Roll out within |
| -------------- | --------------- |
| critical, high | 7 days          |
| medium         | 30 days         |
| low            | 90 days         |

- Severity names and what "moderate" means: [dependency vetting](../build/dependency-vetting.md#remediation-time-frames).
- The clock starts when the fixed release exists. A rollout is [a deploy](#what-a-deploy-does).

## Read next

- [Getting Started — Production](./first-deploy.md)
- [Backups](./backups.md)
