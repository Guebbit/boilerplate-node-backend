# Install checklist

What this backend needs from outside the code before it is yours: an account, a key, a domain, a
legal text, a hands-on check. One line each; the linked page is the real guide. Nothing here lists
settings: `npm run setup` and the boot refusal already do that.

If you pair it with the Vue frontend, that repository has its own `INSTALL.md`.

## Which command starts it

- [ ] Containers or production: `npm start` (the image does), scale with orchestrator replicas, or N `npm start` processes behind your proxy on one host: [Which command runs the app](docs/build/run-locally.md#which-command-runs-the-app)

## Required to boot

- [ ] Secrets: [Secrets](docs/operate/first-deploy.md#secrets), [First run](docs/operate/configuration.md#first-run-npm-run-setup)
- [ ] Session mode: [Choosing the session mode](docs/modules/account-sessions.md#choosing-the-session-mode)
- [ ] A domain and TLS: [Reverse proxy](docs/operate/first-deploy.md#putting-a-reverse-proxy-in-front)
- [ ] The first admin: [The first admin](docs/operate/first-deploy.md#the-first-admin)

## Features, each off until you act

- [ ] Mail over SMTP: [SMTP configuration](docs/understand/email-and-rendering.md#smtp-configuration), [hosted provider](docs/understand/email-and-rendering.md#using-a-hosted-provider), [SPF, DKIM, DMARC](docs/operate/deployment-hardening.md#email-authentication-spf-dkim-dmarc)
- [ ] Social login: register an app per provider, then sign in once with each by hand: [Registering the provider apps](docs/modules/account-oauth.md#registering-the-apps)
- [ ] Human challenge: [Choosing a provider](docs/modules/antibot.md#choosing-a-provider)
- [ ] Breached-password lookups: [Guessing the credential](docs/understand/defences/authentication.md#guessing-the-credential)
- [ ] Analytics: [Configuration](docs/understand/analytics.md#configuration)
- [ ] Alerts that reach a person: [Monitoring and alerts](docs/operate/first-deploy.md#monitoring-and-alerts)
- [ ] An outside watcher on a second machine: [Gatus](docs/operate/gatus.md#production-the-second-machine), rehearsed locally first: [Rehearse the dead man's switch](docs/build/run-locally.md#rehearse-the-dead-man-s-switch)
- [ ] Backups, and a restore drill: [Backups](docs/operate/first-deploy.md#backups)
- [ ] Uploads on a volume: [Uploaded images](docs/operate/first-deploy.md#uploaded-images-do-not-outlive-the-container)
- [ ] The operator's legal identity: [Operator identity](docs/modules/site.md#operator-identity) (optional to boot; the pages show a missing-text box until it is set)
- [ ] A disclosure contact: [Publish a disclosure contact](docs/operate/first-deploy.md#publish-a-disclosure-contact)

## Before the first customer: a staging copy

Production with test data, to check what the test suite cannot: [A staging copy](docs/operate/first-deploy.md#a-staging-copy)

- [ ] A machine, any small VM that runs Podman, with Docker Compose behind `podman compose`: [Hosting](docs/operate/hosting.md), [compose provider](docs/build/docker-and-podman.md#the-compose-provider-behind-podman-compose)
- [ ] A name, `staging.<domain>` pointing at it: [Reverse proxy](docs/operate/first-deploy.md#putting-a-reverse-proxy-in-front)
- [ ] Configuration, a client called `staging`: [First run](docs/operate/first-deploy.md#first-run), [Secrets](docs/operate/first-deploy.md#secrets)
- [ ] Boot it: [First run](docs/operate/first-deploy.md#first-run)
- [ ] Every service healthy, no password in the app's environment: [Check it worked](docs/operate/first-deploy.md#check-it-worked)
- [ ] Walk the main path by hand, from signup to a published note (and again after every deploy): [A staging copy](docs/operate/first-deploy.md#a-staging-copy)
- [ ] Fire one alert on purpose and see it arrive: [Monitoring and alerts](docs/operate/first-deploy.md#monitoring-and-alerts)
- [ ] Reboot the VM, and every service comes back by itself: [Surviving a reboot](docs/operate/first-deploy.md#surviving-a-reboot)
- [ ] Scan it from another machine: only 80 and 443 answer, TLS is clean: [A staging copy](docs/operate/first-deploy.md#a-staging-copy)
- [ ] Now and then, delete it and build it again: [A staging copy](docs/operate/first-deploy.md#a-staging-copy)

## Once per new project

- [ ] GitHub settings (main branch rule, private vulnerability reporting, secret scanning): [Right after you clone](docs/build/new-project.md#right-after-you-clone-the-github-settings)
- [ ] CI pairing with a frontend, or delete that job: [The paired-frontend job](docs/build/new-project.md#ci-pairing)
- [ ] Start from the tier you want (empty, core or shop): [Choose the tier](docs/build/new-project.md#choose-the-tier)
- [ ] The licence holder and the AGPL section 13 source offer: [License](README.md#license)
- [ ] The accepted licences include copyleft ones (GPL, AGPL, LGPL, MPL), so a project that ships them may have to offer its own code under compatible terms: check before choosing the project's licence.
