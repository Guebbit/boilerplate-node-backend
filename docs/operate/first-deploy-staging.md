---
type: task
audience: [operator]
---

# A staging copy

Rehearse a deploy on a copy before the real one.

## Before you start

- A small throwaway machine and a hostname for it.
- You have read [Getting Started — Production](./first-deploy.md).

## Steps

### 1 · A staging copy

The test suite proves the code. It cannot prove the install: a real certificate, mail that lands in
an inbox, a firewall, a reboot. Staging is where those get checked, before a customer does it for you.

Staging is production in everything but its data: same compose file, same image, a throwaway machine.

```mermaid
flowchart TD
    VM["1 · a small VM with Podman + Docker Compose"] --> DNS["2 · staging.&lt;domain&gt; points at it"]
    DNS --> Conf["3 · clients/staging/.env + secrets/<br/>payments in test mode"]
    Conf --> Up["4 · build + up -d"]
    Up --> Smoke["5 · walk the money path by hand"]
    Smoke --> Break["6 · fire an alert, reboot, scan from outside"]
    Break --> Redo["7 · now and then: delete it, build it again"]

    classDef step fill:#dbeafe,stroke:#2563eb,color:#111827;
    classDef done fill:#dcfce7,stroke:#16a34a,color:#111827;
    class VM,DNS,Conf,Up step;
    class Smoke,Break,Redo done;
```

1. **A machine.** Any small VM that runs Podman, with Docker Compose as its
   [compose provider](../build/docker-and-podman.md#the-compose-provider-behind-podman-compose).
   [Hosting](./hosting.md) has what it needs.
2. **A name.** A DNS record for `staging.<domain>` pointing at the VM, then the proxy:
   [Putting a reverse proxy in front](./first-deploy-proxy-and-storage.md#putting-a-reverse-proxy-in-front).
3. **Configuration.** A client called `staging`, exactly as in [First run](./first-deploy.md#first-run) and [Secrets](./first-deploy.md#secrets).
    - Mail: a real SMTP account, so you see what a customer sees, with
      [SPF, DKIM and DMARC](./deployment-hardening.md#email-authentication-spf-dkim-dmarc) published.
    - Payments: the provider's **test** keys, never live ones.
4. **Boot it.** The same two commands as [First run](./first-deploy.md#first-run), with `COMPOSE_PROJECT_NAME=staging`,
   then [Check it worked](./first-deploy.md#check-it-worked).
5. **Walk the money path by hand**, at `https://staging.<domain>`, and again after every deploy:
    - `/livez` and `/readyz` answer;
    - sign up, and the verification mail arrives;
    - log in, add a product, check out, pay with a test card;
    - the order turns `paid`, and the confirmation mail arrives;
    - delete the account.
6. **The three things only a real host can show:**
    - an alert reaches you: [Prove it once](./first-deploy-monitoring.md#monitoring-and-alerts);
    - a reboot brings everything back: [Surviving a reboot](./first-deploy.md#surviving-a-reboot);
    - from outside, only 80 and 443 answer, TLS is clean and the headers survive the proxy: run the
      `outside-scan` workflow (Actions, "Run workflow") after setting the
      repository variable `OUTSIDE_SCAN_TARGETS` to `["https://staging.<domain>"]`. It runs nmap, testssl and a
      ZAP baseline from a GitHub runner and fails only if HSTS, CSP or `nosniff` is missing. Read the uploaded
      reports; each ZAP finding is a decision, not a to-do.
      The reports stay downloadable for 7 days by anyone signed in to GitHub when the repository is public, and
      a port scan can break a cloud provider's rules: read yours before the first run.
7. **Rebuild from scratch now and then.** A stack only ever upgraded in place hides what works only
   because of leftovers.

## Read next

- [Getting Started — Production](./first-deploy.md)
