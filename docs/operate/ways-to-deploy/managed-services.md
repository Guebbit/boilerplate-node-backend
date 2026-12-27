---
type: concept
audience: [operator]
---

# Managed services

A managed MongoDB, Redis, RabbitMQ or object store is compatible, not identical. Every "compatible" claim here is **not tested here**.

```mermaid
flowchart LR
    App["app"] -->|"connection URL"| Bundled[("Bundled container")]
    App -->|"connection URL"| Managed[("Managed service")]
```

## What changes

| Service      | Setting                                                                                                               | Risk                                                                         | Tested here     |
| ------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------- |
| MongoDB      | `NODE_DB_URI` at the managed cluster                                                                                  | Wire protocol is shared, features may not be                                 | No              |
| Redis        | `NODE_REDIS_URL` and `NODE_RATE_LIMIT_REDIS_URL` at the managed instances                                             | Two instances are needed: cache and `limits`                                 | No              |
| RabbitMQ     | `NODE_RABBITMQ_URL` at the managed broker                                                                             | Queue and exchange names are created by the app                              | No              |
| Object store | `NODE_MEDIA_S3_ENDPOINT`, `_BUCKET`, `_REGION`; key id in `MEDIA_ACCESS_KEY_ID`, secret in `secrets/media_secret_key` | Needs path-style URLs and a bucket website endpoint (`setup` switches it on) | No: Garage only |

Wire-compatible stores (Cosmos DB for MongoDB, DocumentDB) can lack an aggregation operator or index type. Check each against the vendor's compatibility page.

The full comparison, the Atlas free-tier limits and the data-protection angle: [Hosting § managed backing services](../hosting.md#_5-·-managed-backing-services-—-compatible-not-identical).

## Read next

- [Two Client Stacks](../two-client-stacks.md)
- [Container PaaS](./container-paas.md)
