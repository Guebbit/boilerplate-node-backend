---
type: concept
audience: [developer, architect]
---

# Business logic and money

No parser and no bug involved. The application does exactly what it was told, and what it was told
was wrong. These are the ones scanners never find, because every request is well-formed and every
value is in range — the RULE is the flaw.

What makes this page short is that the arithmetic and the transitions each live in one place:
`domain-primitives/money.ts` owns the arithmetic, and a module's own `domain/` (`notes/domain/lifecycle.ts`)
its transitions, which its services read rather than restate. A rule stated twice is a rule that will
disagree with itself.

## Arithmetic and money

The single decision under every row here: **money is a branded integer count of minor units**, and
the only conversion back to decimals happens on the way out, as a decimal string padded to the
currency's places (`"19.90"`, JPY `"1000"`). At rest it is a `Decimal128`, never a double, and a
JSON number in a request is refused, so no float enters or leaves.

| Attack                            | How it works                                               | This boilerplate                                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Amount sign / unit tricks         | `-100`, `0.001`                                            | The contract's own bounds, checked before a service sees the value; then an amount with more places than the currency's minor unit is refused — `domain-primitives/money.ts#fitsCurrency`. |
| Integer overflow / precision loss | large totals, floating-point money, rounding per line item | `addMoney` / `scaleMoney` normalise a non-finite result to zero — `domain-primitives/money.ts`                                                                                             |
| Rounding and precision            | pennies harvested at scale by rounding each line           | There is no per-line rounding to harvest: `toMinorUnits` rounds ONCE per unit price, and everything after it is integer addition — `domain-primitives/money.ts#toMinorUnits`               |

`tests/unit/domain-primitives/money.property.test.ts` asserts the arithmetic as a property
rather than by example, which is the only way to catch a rounding rule that is wrong only on
certain inputs.

## Who the server derives, and who the client supplies

| Attack                                  | How it works                                        | This boilerplate                                                                                                                                       |
| --------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Trusting user-supplied identifiers      | `ownerId` chosen by the caller                      | The owner is `authContext.id`, taken from the caller and never from a body field — `notes/services/crud.ts`                                            |
| Trusting client-side validation         | JavaScript rules, HTML `required` and `max`         | Every rule that matters is in the contract and enforced by the generated Zod schema server-side. The frontend's copy is a convenience, never the gate. |
| Inconsistent validation across channels | the web form validates, the API or import does not  | There is ONE channel: the contract. The frontend, the tests and the fuzzer all generate from the same `openapi.yaml`.                                  |
| Feature-flag / config exposure          | flags evaluated client-side, toggled by a parameter | Module enablement is server-side config read at boot — `kernel/registry.ts`. No request parameter changes which modules are mounted.                   |

## Order of operations

| Attack                     | How it works                                                    | This boilerplate                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| State-machine violations   | publish an archived note, archive twice                         | Same answer as [State-machine violations](authorization.md#order-and-state) — `NOTE_EVENTS` lists every legal move with its `from` set, so an illegal move is an absent event rather than a missing `if`.                                                                                                                                                                                                                                                                      |
| Replay of one-time actions | a resent webhook or a resubmitted form, with no idempotency key | Two layers. DOMAIN idempotence: the conditional write on the status the note was read at IS the guard, so a replayed publish moves nothing — `notes/repository.ts#moveFrom`. TRANSPORT idempotence: `Idempotency-Key` is mounted on `POST /signup` and `POST /notes`, so a client retrying a request the server already committed replays the stored response instead of acting twice — `infrastructure/http/middlewares/idempotency.ts`, and [Idempotency](../idempotency.md) |

## Concurrency

Two requests pass the same check before either commits. The answer is never "check harder" — it is
to make the WRITE carry the precondition.

| Attack                        | How it works                                            | This boilerplate                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Race condition / double spend | parallel requests pass one check before any commits     | A note's move out of a status is written under the status it was read at, so exactly one of two racing moves wins and the loser answers 409 — `notes/repository.ts#moveFrom` |
| Coupon / voucher reuse        | a race, missing uniqueness, or case/whitespace variants | No surface: there is no coupon or voucher feature.                                                                                                                           |

## Abuse of a legitimate feature

| Attack                         | How it works                                            | This boilerplate                                     |
| ------------------------------ | ------------------------------------------------------- | ---------------------------------------------------- |
| Referral / promo abuse         | self-referral, fake accounts, bonus before verification | No surface: there is no referral or promo feature.   |
| Gift-card / wallet enumeration | short codes, no rate limit on a balance check           | No surface: there are no gift cards or wallets.      |
| Insufficient anti-automation   | signups, reviews, votes and polls scripted              | See [Automation and abuse](automation-and-abuse.md). |

## Read next

- [Authorization](authorization.md) — the actor half of the state machine
- [Data layer](data-layer.md) — the conditional writes these races rely on
