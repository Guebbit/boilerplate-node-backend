---
type: reference
audience: [developer]
---

# Storage testing

`npm run test:storage` runs the S3 image store against a real [Garage](https://garagehq.deuxfleurs.fr/), the
S3-compatible server the compose stacks run. The in-memory bucket of the unit suite cannot say what a server does
with the same calls.

## What it catches

A behaviour the filesystem store and the S3 store must share, asserted once and run against both
(`tests/storage/image-store.contract.test.ts`): the url a promote answers, what `remove` takes with it and what it
leaves, which files a sweep may touch. `tests/storage/media-bucket.test.ts` covers the bucket recipe itself.

```mermaid
flowchart LR
    Spec["one behavioural spec"] --> Fs["filesystem store<br/>(temp directory)"]
    Spec --> S3["S3 store<br/>(throwaway Garage)"]
    Garage["tests/storage/support/garage.ts<br/>starts the pinned image"] --> S3
```

## Tools

[Jest](https://jestjs.io/) with its own config (`jest.config.storage.js`: one worker, 60 s timeout, no database),
the [AWS SDK S3 client](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/s3/) and a container engine
(`CONTAINER_ENGINE`, default podman; CI sets docker). The Garage image is the one `compose.yaml` pins, so a
Dependabot bump of the pin moves the suite with it.

## Example

`tests/storage/support/garage.ts`:

```ts
/**
 * @module
 * A throwaway Garage — the S3-compatible server the image store runs against in production — with
 * one bucket and one key, for `tests/storage`.
 *
 * It starts the way the `media` service of the compose stacks does: the image `compose.yaml` pins,
 * the committed `docker/garage.toml`, and `--single-node --default-bucket`, which lays the cluster
 * out and creates the bucket and key from the environment. So the suite proves that very recipe, and
 * a Dependabot bump of the pin moves the suite with it.
```

## When it runs

The `storage` job of `ci.yml` on every push and pull request; by hand with `complete:manual`. Not in
`npm test` or `complete`: it starts a container. No cron ([CI calendar](./ci-calendar.md)).

## Commands

| Command                | Effect                                                |
| ---------------------- | ----------------------------------------------------- |
| `npm run test:storage` | Starts Garage, runs the suite, removes the container. |
