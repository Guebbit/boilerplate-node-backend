---
type: reference
audience: [developer]
---

# Outside scan

`outside-scan.yml` looks at a deployed host the way a stranger does: from a GitHub runner, over the public
internet. It runs by hand, after a deploy, and never on a schedule.

## What it catches

Per target, four checks. ZAP baseline (passive), nmap (every TCP port, expected 80 and 443) and testssl (TLS
quality) only report: a finding is a card to decide. The headers check (HSTS, CSP, nosniff after the proxy) is the
one that fails the run.

```mermaid
flowchart LR
    Var["vars.OUTSIDE_SCAN_TARGETS<br/>(JSON array of URLs)"] --> Matrix["one job per target"]
    Matrix --> Zap["ZAP baseline"]
    Matrix --> Nmap["nmap -p-"]
    Matrix --> Tls["testssl"]
    Matrix --> Hdr["headers"]
    Zap --> Art["report artifact"]
    Nmap --> Art
    Tls --> Art
    Hdr --> Gate{"header missing?"}
```

## Tools

[ZAP baseline](https://www.zaproxy.org/docs/docker/baseline-scan/), [nmap](https://nmap.org/docs.html) and
[testssl.sh](https://testssl.sh/). The container images are pinned by digest and listed by the weekly
[pending updates](./dependency-vetting.md#pending-updates).

## Example

`.github/workflows/outside-scan.yml`, the header comment on what it reads:

```yaml
# Looks at a deployed host the way a stranger does: from a GitHub runner, over the public internet.
# Run by hand after a deploy (docs/operate/first-deploy-staging.md#steps); never on a schedule.
#
# Targets:  the repository variable `OUTSIDE_SCAN_TARGETS`, a JSON array of base URLs, e.g.
#           ["https://api.example.com", "https://app.example.com"]. There is no URL input on purpose:
#           a dispatcher cannot aim the runner at a host the operator did not list. An empty or malformed
#           variable fails the run.
# Per target, four checks:
#   ZAP baseline  passive scan, report only (`-I`). A finding is a card to decide, never a failure.
```

## When it runs

Only on `workflow_dispatch`. How to run it, and when in a first deploy:
[First deploy: staging](../operate/first-deploy-staging.md). No cron ([CI calendar](./ci-calendar.md)).

## Commands

Actions, "Run workflow" on `outside-scan`, after setting `OUTSIDE_SCAN_TARGETS`.
