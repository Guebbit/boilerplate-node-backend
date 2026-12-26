---
type: reference
audience: [operator]
---

# Deployment hardening

Recipes for the controls this codebase **cannot** implement, because they live in DNS, in CI, in
the network, or in a reverse proxy — not in `src/`.

Every row in [Web Attacks & Defences](../understand/defences/index.md) that reads _"Not this layer"_ or _"the
deployment's"_ points here. That verdict is honest but useless on its own: naming an owner is not
the same as telling them what to do. This page is the other half.

**Provider-neutral on purpose.** Each recipe gives the shape, the record, or the command — not a
vendor. Where a concrete tool is named (cosign, syft) it is because an open-source de-facto
standard exists, and an equivalent is always noted.

## The recipes

| Recipe                                                                   | Answers                                         | Status here          |
| ------------------------------------------------------------------------ | ----------------------------------------------- | -------------------- |
| [1 · TLS termination](#tls-termination)                                  | §9 missing TLS, weak ciphers, SSL stripping     | documented elsewhere |
| [2 · Email authentication](#email-authentication-spf-dkim-dmarc)         | §17 email spoofing                              | **recipe below**     |
| [3 · Supply-chain provenance](#supply-chain-provenance-sbom-and-signing) | §14 unsigned artefacts, no SBOM                 | **recipe below**     |
| [4 · Edge rate limiting](#edge-rate-limiting-and-waf)                    | §13 no WAF at the edge, §11 volumetric DDoS     | **recipe below**     |
| [5 · Egress and cloud metadata](#egress-filtering-and-cloud-metadata)    | §7 cloud metadata, §13 missing egress controls  | **recipe below**     |
| [6 · Network segmentation](#network-segmentation)                        | §13 flat network, exposed management interfaces | **recipe below**     |
| [7 · Backups and restore](#backups-and-tested-restore)                   | §13 backup and DR gaps                          | documented elsewhere |
| [8 · Uploads and the host volume](#object-storage-for-uploads)           | §11 storage exhaustion, §13 public buckets      | **recipe below**     |
| [9 · Clock](#clock)                                                      | §13 time drift                                  | **recipe below**     |
| [10 · Encryption at rest](#encryption-at-rest)                           | MongoDB Security Checklist, encryption at rest  | **recipe below**     |

## TLS termination

Already written up — do not duplicate it here:

- [Putting a reverse proxy in front](first-deploy.md#putting-a-reverse-proxy-in-front)
  — why `compose.production.yaml` binds the API to loopback, and the nginx / Caddy
  options.

The app already sends `Strict-Transport-Security` via `helmet()`. **HSTS preload** is the one piece
neither the app nor the proxy can do: submit the apex domain at
[hstspreload.org](https://hstspreload.org/), and only once you are certain every subdomain can
serve HTTPS forever — preload removal takes months.

## Email authentication (SPF, DKIM, DMARC)

Without these, anyone can send mail claiming to be your domain, and your genuine
transactional mail lands in spam. Three DNS records, in this order — **DMARC last**, and only after the first two
are verified passing.

```text
; SPF — who may send as this domain. One record only; more than one is a permanent failure.
example.com.        TXT  "v=spf1 include:_spf.your-provider.example -all"

; DKIM — the provider gives you the selector and the public key.
sel1._domainkey.example.com.  TXT  "v=DKIM1; k=rsa; p=MIGfMA0GCSq..."

; DMARC — start at p=none and WATCH the reports before tightening.
_dmarc.example.com. TXT  "v=DMARC1; p=none; rua=mailto:dmarc@example.com; adkim=s; aspf=s"
```

| Step | Do                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------ |
| 1    | Publish SPF with `-all` (hard fail), not `~all` — a soft fail is widely ignored                              |
| 2    | Publish DKIM, then send a test mail and confirm `dkim=pass` in the received headers                          |
| 3    | Publish DMARC at `p=none` and read the aggregate reports for a few weeks                                     |
| 3b   | Send a real transactional mail to [mail-tester.com](https://www.mail-tester.com/); fix until it scores 10/10 |
| 4    | Move to `p=quarantine`, then `p=reject`, once no legitimate source is failing                                |

**The trap:** every system that sends as your domain — the app, invoicing, a CRM, a newsletter tool
— needs to be in SPF and DKIM. `p=reject` published before you have inventoried them silently
destroys mail from the one you forgot. That is what `p=none` plus reports is for.

Related: [Email rendering](../understand/email-and-rendering.md) for the SMTP side this app controls.

## Supply-chain provenance: SBOM and signing

Answers §14 "unsigned / unverified artefacts". Two separate wins, and **the SBOM is the one that
pays off first** — signing matters when other people run your images; an SBOM matters the first
time a CVE lands and you need to know whether you are affected.

### SBOM

```bash
# syft — CycloneDX or SPDX from the built image. Anchore, Apache-2.0.
syft <image>:<tag> -o cyclonedx-json > sbom.cdx.json
```

Attach it to the image rather than leaving it in a CI log, which expires with the log. Then a CVE
question becomes a query over stored SBOMs instead of a rebuild.

`docker sbom` produces the same thing if syft is unwelcome. Trivy is deliberately not used here: it was ruled out after the March 2026 `trivy-action` supply-chain compromise (see `.github/workflows/image-scan.yml`).

### Signing

```bash
# cosign keyless — the signature is bound to the CI workflow identity via OIDC.
# No key to store, rotate, or leak. Sigstore, Apache-2.0.
cosign sign --yes <image>@<digest>
cosign attest --yes --predicate sbom.cdx.json --type cyclonedx <image>@<digest>

# Verify, at deploy time:
cosign verify <image>@<digest> \
  --certificate-identity-regexp '^https://github\.com/<org>/<repo>/' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

**Sign the digest, never the tag.** A tag is mutable; signing `:latest` proves nothing about what
is actually running.

| Constraint                     | Consequence                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Keyless needs an OIDC issuer   | works in GitHub Actions / GitLab CI. Elsewhere, use `cosign generate-key-pair` and accept owning a key |
| Registry must accept referrers | any OCI 1.1 registry does; some older self-hosted ones do not                                          |
| Verification must be enforced  | a signature nobody checks at deploy is decoration                                                      |

**Where it stands in this repo:** the "produce" side is closed.

- `.github/workflows/image-scan.yml` runs Syft and Grype over every image this repo builds (a report
  on a push or a pull request, a gate on the Friday schedule, 01:52 UTC; core's own run is at 02:22).
- The `publish-image` job in `.github/workflows/ci.yml` pushes the image with an SBOM and signs the
  pushed **digest** with `actions/attest-build-provenance` (`push-to-registry`, keyless through
  GitHub's OIDC), so the signature sits next to the image in any OCI registry that accepts referrers.
  It replaces BuildKit's unsigned provenance. The same job scans the digest right after the push, and
  only reports: this repo publishes on every merge, so there is no release to hold back, and a finding
  in a base-image package must not block the merge that published it.
- Verifying at deploy time stays alert-only and is the operator's step, for example
  `gh attestation verify oci://<image>@<digest> --repo <owner>/<repo>`. A missing signature must not
  block a rollback.

Attestations need a repository GitHub allows them on (a private repository on a personal account does
not get them) and a registry that accepts OCI referrers. This path has been run only against a local
registry, not yet against a real one.

### What the scan covers

| Image                     | Source                                                                                                                                                                               | Scan                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `runtime`                 | `docker/Dockerfile`, target `runtime` (with Chromium where the `browser` module is present)                                                                                          | gate                                    |
| `backup`                  | `docker/Dockerfile.backup`                                                                                                                                                           | gate                                    |
| `docs`                    | `docker/Dockerfile`, target `docs`                                                                                                                                                   | gate                                    |
| Pinned third-party images | every `image: name:tag@sha256:…` in `compose.yaml`, `compose.production.yaml`, `compose.backup-server.yaml` and `k8s/base` (not `compose.override.yaml`: the dev stack, not shipped) | report only, never fails the run        |
| Published image           | the digest the repository's `latest` tag points at in `IMAGE_REGISTRY`; no build, the registry digest is pulled and scanned (see below)                                              | gate (Friday only)                      |
| `dev`                     | `docker/Dockerfile`, target `dev`                                                                                                                                                    | not scanned: no production file uses it |

A "gate" gates the Friday schedule only. A push to `main` or `core`, and a pull request, that changes the Dockerfiles,
the compose files, `k8s/`, `.github/grype/` or `package-lock.json` runs the same scan as a report: its table is in the job
summary and the artifact, and its findings go to the Security tab like any other run's.

A red weekly run opens an issue and comments on it every Friday, naming each program, its hole and the version
that repairs it ([the report](../build/image-scan.md#the-report)); the next green run closes it
([the alarm](../reference/ops.md#the-red-run-alarm)). An image that failed to build or scan is listed apart, so a
broken build is not read as a CVE to patch.

The `backup` cell carries a short, dated list of accepted holes, `.github/grype/backup-known.yaml`: those of
restic, the MongoDB tools and rclone that wait for their makers' next release, one line per hole and program. The
cell is green while only those remain, and any new hole turns it red. Once the `known-until` date of that file has
passed, the Friday run fails, and so does `npm run check:expiry` in the commit check, which warns 14 days ahead. A new
line or a later date needs the owner's yes. The Security tab still shows every finding.

CI scans a rebuild from the same sources, not the bytes a deploy host builds itself (the no-registry
path of `docker/deploy.sh`); only a registry-pushed digest is the very image that runs.

That digest is scanned too, in the `published` job of the Friday run (not core's), resolving `<IMAGE_REGISTRY>/<repository name>:latest` to its
digest and running Grype on it, so a CVE disclosed after the push is found without a new push. It runs only
where `vars.PUBLISH_IMAGE` is `true` and is skipped when `IMAGE_REGISTRY` is unset. With a registry set, a
missing tag or a login failure turns the job red, never a silent skip. A repository that publishes nothing has
no such job. The tag it reads is pushed by `publish-image` on a push to `main`, so the job is red until
the repository's first push.

### Reviewing the weekly scan

Each Friday the scan reports. A finding in a third-party image shows in the Security tab, the job summary and the
`image-scan-third-party-<slug>` artifact; a critical one also at the top of the weekly
[pending-updates issue](../build/dependency-vetting.md#pending-updates). It never fails the run: we do not build those images, so the fix is a
newer pin. Dependabot opens the image PR; the images our checks start
[merge by themselves](../build/dependency-vetting.md#dependabot-policy), the others when you merge them. Our own images (`runtime`, `backup`,
`docs`, the published one) still gate: a fixable `high` finding turns the run red and opens the issue.

```mermaid
flowchart LR
    Fri["Friday scan"] --> Own{"own image red?"}
    Own -->|"yes"| Fix["fix it, the issue names program, hole and repair"]
    Own -->|"no"| Rep["third-party: Security tab,<br/>critical ones in the pending-updates issue"]
    Dep["Dependabot image PR"] --> CI{"CI green?"}
    CI -->|"yes"| Merge["tested-images: merges itself<br/>others: merge it"]
```

The bump PRs come from Dependabot, in three entries, on `main` only: `docker-compose` for the compose files,
`docker` for the Dockerfiles, and `docker` for `/k8s/base` and `/k8s/overlays/*`. The last one reads
every `*.yaml` of those folders and takes every `image:` string, so the kind rig's node image
(`kind-cluster.yaml`) is covered too. Two things are left to hand: mongo, whose patch PR comes from
the compose entry and moves `k8s/base/mongo.yaml` and `package.json` with it
(`tests/cross-cutting/mongo-version-pin.test.ts` keeps the three in step), and a `kindest/node`
minor or major, which must match the kind CLI `k8s/rig.sh` runs. A pin the compose files and
`k8s/base` share lands as one PR per entry, and only the compose one may merge by itself: merge the Kubernetes one too.

An image that only this tier has gets no pull request, because Dependabot reads `main`: Grafana, Tempo, the
OpenTelemetry collector and webhook-tester are bumped by hand. So is a second pin of an image that `main` has once:
`alloy-faro` in `compose.production.yaml`, and Caddy for `webhook-tester-tls` in `compose.override.yaml`; an update
of the first pin leaves them behind. A test keeps Alloy's two in step; nothing checks Caddy's.

### After a RabbitMQ update {#after-a-rabbitmq-update}

The broker keeps its data across an update, so the new version runs on the old one's. Once the deploy of a new
`rabbitmq` image is healthy, switch its new features on, with `COMPOSE_PROJECT_NAME` exported:

```bash
docker compose --env-file "clients/$COMPOSE_PROJECT_NAME/.env" -f compose.yaml -f compose.production.yaml \
  exec -u rabbitmq queue rabbitmqctl enable_feature_flag all
```

- **Every time.** A later version may refuse to start on data whose features were never switched on
  ([feature flags](https://www.rabbitmq.com/docs/feature-flags#how-to-enable-feature-flags)).
- **Not every jump is allowed.** 4.0 and 4.1 must first go to 4.2, and only then to 4.3 or later
  ([upgrade paths](https://www.rabbitmq.com/docs/upgrade#rabbitmq-version-upgradability)).
- **There is no way back.** RabbitMQ does
  [not support downgrades](https://www.rabbitmq.com/docs/upgrade#downgrades), and `docker/deploy.sh --rollback`
  changes the app's image only.

## Edge rate limiting and WAF

The app has a per-address burst brake plus credential budgets
([rate limits](../understand/security.md#the-rate-limit-budgets)), and every one of them is keyed on an IP
address — which [is a weak key](../understand/defences/automation-and-abuse.md#why-the-table-above-is-weaker-than-it-looks).
None of it helps against a volumetric flood, because the packets still arrive.

What to put at the edge, in order of value:

| Control                    | Why it must be upstream                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| Volumetric DDoS absorption | a single origin cannot absorb a botnet; only a network with capacity can |
| Connection / request caps  | cheaper than the app's, and applied before the process is touched        |
| Geo or ASN rules           | blunt, but effective against a scripted run from one hosting ASN         |
| Managed rule sets          | catches generic scanner traffic before it reaches the app                |

**Two rules that matter more than the choice of product:**

1. **Preserve the client IP** — the app reads `X-Forwarded-For` by HOP COUNT (`NODE_TRUST_PROXY_HOPS`).
   Adding an edge means adding a hop; if the count is not updated, every caller buckets together and
   the app's own limits become worthless. See
   [`trust proxy`](../understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong).
2. **Do not let the edge replace the app's limits.** The credential budgets are per-identity and
   spent only by failures — an edge product cannot see that distinction.

## Egress filtering and cloud metadata

Outbound requests to a caller-supplied URL (a fork's webhook delivery or avatar download) go through
the SSRF guard; every other `fetch` has a hard-coded host ([SSRF](../understand/defences/ssrf.md)).
Egress filtering is the belt to that braces — it bounds the damage if the guard is bypassed, or if a
dependency is compromised.

| Control             | Recipe                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cloud metadata      | require IMDSv2 (token-based) and set the hop limit to 1, so a container cannot reach it                                                                                                                |
| Link-local          | block `169.254.0.0/16` and `fd00:ec2::254` outbound from the app's network                                                                                                                             |
| Private ranges      | block outbound to `10/8`, `172.16/12`, `192.168/16` except the compose network                                                                                                                         |
| Default-deny egress | allow only the OAuth providers, the SMTP host, the analytics collector, the webhook subscribers' hosts, and the phone-push targets that are on: `api.telegram.org`, `api.pushover.net`, your ntfy host |

The phone-push targets are Alertmanager's own calls, made from the monitoring stack, not the app's, so they belong on that network's allowlist ([phone push](prometheus.md#phone-push)). The allowlist is short precisely because the app's outbound surface is small — that is what makes
default-deny practical here rather than aspirational.

## Network segmentation

`compose.production.yaml` already does the important half: Mongo, Redis and RabbitMQ publish
**no ports**, and the app publishes one, bound to loopback. The compose network is the segment.

What a deployment adds beyond that:

| Risk                             | Recipe                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| Host reachable from anywhere     | firewall the host itself; the compose port binding is not a firewall                       |
| Backing services on a shared LAN | put them on their own network or VPC subnet, not the one the app shares with other tenants |
| Management interfaces            | never publish a database UI. Reach them through an SSH tunnel or a bastion                 |
| SSH                              | key auth only, no password auth, no root login                                             |

**Compose has one flat `default` network.** Every service names it, so every service can reach every other: the
segment is the host, not the service. Splitting it (a `data` network that only the app-code services join) is a
deployer's change. On Kubernetes the same job is a `NetworkPolicy`, below.

### On Kubernetes

`k8s/base/networkpolicy.yaml` ships the shape ([Kubernetes](./ways-to-deploy/kubernetes.md) says what is yours to add):

| Policy                 | Who may connect                                                                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default-deny-ingress` | nobody: every pod in the namespace refuses connections unless a rule below admits them                                                                   |
| `allow-mongo`          | `app`, `worker`, `worker-heavy`, `cron`, and the `setup` and `mongo-init` Jobs, on 27017                                                                 |
| `allow-cache`          | `app`, `worker`, `worker-heavy` and `cron`, on 6379                                                                                                      |
| `allow-gateway`        | the Gateway's proxy pods, on the app's port 3000: it lives in `k8s/components/gateway`, and each overlay names the controller's namespace and pod labels |

- **It needs an enforcing CNI.** A cluster whose network plugin ignores `NetworkPolicy` (flannel on its own) accepts the
  objects and filters nothing. kindnet, the rig's CNI, enforces; the rig's drill proves it by timing a connection out
  ([Kubernetes testing](../build/kubernetes-testing.md#the-drill)). Run the same check on your own cluster.
- **Ingress only.** Egress stays open: the app reaches the SMTP host and the analytics collector. Default-deny
  egress is recipe 5.
- **Your own Ingress needs its own allow rule.** `base` alone admits nothing to `app`, so the deployer who skips the gateway
  component adds a policy for their controller's pods, shaped like `allow-gateway`.
- **Your metrics scraper needs its own allow rule:** from its namespace and pods to `app` on 3000 and `worker`/`worker-heavy` on 3010.
- **Keep the client IP at the load balancer.** The app reads `X-Forwarded-For` by hop count and
  `NODE_TRUST_PROXY_HOPS` stays as it is (one proxy), so the proxy must see the real caller. On a cloud load balancer that means
  `externalTrafficPolicy: Local` on the Gateway's Service, or the PROXY protocol v2 between the balancer and the proxy; with
  the default `Cluster` the node's SNAT hides the caller, and every address buckets together
  ([edge rate limiting, rule 1](#edge-rate-limiting-and-waf)).

## Backups and tested restore

Already written up: [Backups](./backups.md): the `backup` container, its knobs, the `backup` database role and
`--oplog`; and [Backup server](./backup-server.md), the off-site copy.

Two things worth repeating, because they are the failures everyone actually has:

- **An untested restore is not a backup.** Run `restore-drill` against the real repository, on a calendar:
  `docker compose ... --profile restore-drill run --rm restore-drill`. It restores into a throwaway
  Mongo, compares counts, checks the repository and prints how long the site would be down.
- **A backup the app server can delete is not a defence against ransomware.** An attacker who owns the
  server finds the restic password on it. Point `BACKUP_REPOSITORY` at the append-only second machine
  and set `BACKUP_PRUNE=false`: it accepts new backups and refuses deletes.

## Uploads and the media bucket {#object-storage-for-uploads}

Promoted images live in a bucket the stack runs itself: [Garage](./garage.md), the `media` service, on the
host's own disk. That keeps [no third-party sub-processor](../understand/data-protection.md), one host per
stack by decision (2026-09-30), and an object store every replica and worker shares.
`ImageStore` (`src/infrastructure/adapters/image-store.ts`) is the port; `NODE_MEDIA_S3_*` point it at
another S3-compatible server instead.

What a deployment inherits:

- **A full disk takes the whole app down**, not just uploads. Until a per-account quota exists
  (tracked as an open item), a disk watermark alarm is the cheap backstop.
- **The bucket's volume (`media-data`) must outlive the container.** Back it up: the `backup` service mirrors
  the bucket into restic ([Uploaded images](./backups-restoring.md#uploaded-images)).
- **`/images/*` is served from the bucket's web endpoint, through your proxy.** Garage shows no listing and
  sends the `Content-Type` the app stored, taken from a closed set; the proxy adds
  `Cross-Origin-Resource-Policy` and `X-Content-Type-Options`
  ([the proxy snippets](./first-deploy-proxy-and-storage.md#serve-images-from-the-bucket)). Quarantined
  uploads never reach the bucket: they wait on a local volume until the digest step promotes them.

## Clock

Token expiry and log ordering all assume the clock is right: nothing tolerates a host that
is minutes out.

Run NTP (`systemd-timesyncd` or `chrony`) and alert on offset. In a container, the clock is the
host's — fix it there.

## Encryption at rest

`mongo-data` in `compose.production.yaml` is a plain Docker named volume. MongoDB Community
Edition — the image this repo bundles, `docker.io/library/mongo:9.0` — has
[no native encrypted storage engine](https://www.mongodb.com/docs/manual/core/security-encryption-at-rest/);
WiredTiger's own encryption option is Enterprise-only. That makes this a host job, not an app job:

| Host                       | What to turn on                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Bare metal / VM you run    | LUKS (`cryptsetup`) or `dm-crypt` under the volume's backing disk                                                 |
| Managed block storage      | the provider's own "encrypted volume" flag — on by default at most of them, worth confirming rather than assuming |
| A laptop / single-box demo | full-disk encryption (LUKS, FileVault, BitLocker) covers this along with everything else on the box               |

**restic already covers the backup half.** [Backups](./backups.md)'s repository is encrypted
client-side by default — a stolen bucket or a leaked snapshot of the _backup_ is not a plaintext
exposure. This recipe is only about the LIVE `mongo-data` volume the running database writes to.

**Field-level encryption for PII that needs it beyond this** is a separate, narrower control —
`@infrastructure/security/versioned-secret.ts`; see [Secrets at rest](../understand/defences/crypto-and-secrets.md#secrets-at-rest).

**Considered and deferred:** swapping the base image to
[Percona Server for MongoDB](https://docs.percona.com/percona-server-for-mongodb/8.0/index.html)
gets native at-rest encryption AND free audit logging (the other Community-Edition gap, see
[MongoDB Security Checklist](https://www.mongodb.com/docs/manual/administration/security-checklist/))
without an Enterprise license. It is a real base-image swap, not a config flag — it touches every
compose file and needs `mongo-entrypoint.sh`/`mongo-init.js` compatibility checked — so it stays a
separate decision from this recipe rather than bundled into it.

## Keeping this true

These recipes describe systems this repo does not control, so nothing here is machine-checked. Two
habits keep it honest:

- When a defence row's verdict changes from "the deployment's" to a control in `src/`, delete the
  recipe rather than leaving both.
- Re-read the DNS and CI recipes when the provider changes. A DKIM selector or an OIDC issuer is
  provider-specific even though the shape is not.

## Read next

- [Web Attacks & Defences](../understand/defences/index.md) — the rows each recipe answers
- [Security](../understand/security.md) — the controls this app DOES implement
- [Hosting](./hosting.md) — choosing a host that can satisfy the above
- [Getting started (production)](first-deploy.md) — the deploy itself
