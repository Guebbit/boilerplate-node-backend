---
type: concept
audience: [operator]
---

# Operate

Deploy it, configure it, back it up, and watch it run.

```mermaid
flowchart LR
    Deploy["Deploy"] --> Configure["Configure"] --> Backup["Back up"] --> Observe["Observe"]
```

## Where to go

| You want to                      | Read                                                             |
| -------------------------------- | ---------------------------------------------------------------- |
| Choose where to run it           | [Ways to deploy](./ways-to-deploy/index.md)                      |
| Run it for the first time        | [Getting Started — Production](./first-deploy.md)                |
| Ship an update or roll one back  | [Deploy and rollback](./deploy-and-rollback.md)                  |
| Check which hosts can run it     | [Hosting](./hosting.md)                                          |
| Run two clients on one host      | [Two Client Stacks](./two-client-stacks.md)                      |
| Harden the deployment            | [Deployment hardening](./deployment-hardening.md)                |
| Probe liveness and readiness     | [Health checks](./health-checks.md)                              |
| See what a down dependency does  | [The dependency drill](./dependency-drill.md)                    |
| Set environment variables        | [Configuration](./configuration.md)                              |
| Answer somebody about their data | [A request without an account](./requests-without-an-account.md) |
| Back up and restore              | [Backups](./backups.md)                                          |

## Every page, by group

| Group     | Pages                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy    | [Ways to deploy](./ways-to-deploy/index.md) · [Getting Started — Production](./first-deploy.md) · [Hosting](./hosting.md) · [Deploy and rollback](./deploy-and-rollback.md) · [Two Client Stacks](./two-client-stacks.md) · [Deployment hardening](./deployment-hardening.md) · [Health checks](./health-checks.md) · [The dependency drill](./dependency-drill.md) · [Garage](./garage.md) |
| Configure | [Configuration](./configuration.md) · [A request without an account](./requests-without-an-account.md)                                                                                                                                                                                                                                                                                      |
| Backups   | [Backups](./backups.md) · [Backup server](./backup-server.md) · [restic](./restic.md) · [rclone](./rclone.md) · [MongoDB Database Tools](./mongodb-database-tools.md)                                                                                                                                                                                                                       |

## Read next

- [Getting Started — Production](./first-deploy.md)
