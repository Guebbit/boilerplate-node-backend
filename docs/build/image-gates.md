---
type: reference
audience: [developer]
---

# Image gates

Three jobs prove the container lane rather than the code: `container-gate`, `boot` and `scaffold-measure`.
They duplicate other jobs on purpose: the others say _which_ thing broke, these say whether the lane works at all.

| Job                | Question                                                                                                           | Image                                 | Cap     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------- | ------- |
| `container-gate`   | Does `npm run complete` pass inside the `dev` image, with no network and no services?                              | `docker/Dockerfile`, target `dev`     | 180 min |
| `boot`             | Does the `runtime` image start fail-closed and answer `/livez`, with the `node` user unable to write under `src/`? | `docker/Dockerfile`, target `runtime` | 20 min  |
| `scaffold-measure` | Does a freshly scaffolded module pass the repository's own checks?                                                 | none (a scratch copy)                 | 30 min  |

```mermaid
flowchart LR
    Dev["build target dev"] --> Gate["container-gate:<br/>npm run complete, no network"]
    Run["build target runtime"] --> Boot["boot-check.sh:<br/>Mongo + /livez + read-only src"]
    Copy["scratch copy"] --> Scaf["scaffold:module, then the checks"]
```

## What it catches

A missing tool or file in the image (the baked `mongod` included), a production image that does not start with
the fail-closed environment, a template that drifted from the `notes` module. `container-gate` is what makes CI
run the whole gate even after a `--no-verify` commit. `boot` and `scaffold-measure` are not in the `ci` job's
`needs:` yet.

## Tools

[Docker](https://docs.docker.com/engine/) on the runner (`CONTAINER_ENGINE` switches the local engine to podman),
`docker/boot-check.sh`, `npm run measure:scaffold`. What the scanner finds _inside_ the image is
[Image scan](./image-scan.md).

## Example

`.github/workflows/ci.yml`, the gate's run:

```yaml
- name: Run the gate inside it — no services, no network
  run: >
      docker run --rm --network=none
      -v "$PWD/.git:/app/.git:ro"
      boilerplate-api-gate:${{ github.sha }}
      sh -c 'git config --global --add safe.directory /app && npm run complete'
```

## When it runs

`ci.yml`, every push and pull request; no cron ([CI calendar](./ci-calendar.md)).

## Commands

| Command                                                                                                 | Effect                               |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `docker build -f docker/Dockerfile --target runtime -t boot-check . && docker/boot-check.sh boot-check` | The `boot` job, locally.             |
| `npm run measure:scaffold`                                                                              | The `scaffold-measure` job, locally. |
