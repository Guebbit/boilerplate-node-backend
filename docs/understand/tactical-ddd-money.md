---
type: concept
audience: [developer, architect]
---

# Tactical DDD: money

Money as a value object, from cents to the response.

## 3. Money

`src/domain-primitives/money.ts` — a branded integer count of minor units.

### The boundary, which is the whole design

The contract's type for an amount is a decimal string (`DecimalAmount` in `openapi.root.yaml`),
padded to the currency's places; rates stay numbers. The arithmetic _between_ the boundaries runs in
integers.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart LR
    IN["price<br/>shippingCost<br/><i>decimal, unknown</i>"] -->|toMinorUnits| M["Money<br/><i>integer cents</i>"]
    M -->|addMoney / scaleMoney| M
    M -->|toDecimalString| OUT["totalPrice<br/><i>decimal, contract</i>"]

    classDef exact fill:#dcfce7,stroke:#16a34a,color:#111827,stroke-width:2px;
    class M exact;
```

One function in (`toMinorUnits`) and one out (`toDecimalString`), both taking the currency they
convert for. Every intermediate is an integer, so the sum is exact and
order-independent — no accumulator can round differently depending on the sequence it saw the lines
in. The rounding rule exists once, in this file.

`money.ts` owns ROUNDING and the arithmetic (`addMoney`, `scaleMoney`). A module that composes an
amount reads these rather than adding numbers itself, so no two places can total the same lines
differently.

### At rest: Decimal128

A stored amount is a BSON `Decimal128`, MongoDB's own recommendation for money (a `double` is
"unsuitable for monetary arithmetic"). It is exact on disk and in the database, so a `$sum` over it
needs no conversion. A hydrated, lean or JSON read hands it up as decimal text; `toObject()` and an
aggregation hand back the stored `Decimal128`.

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart LR
    W["decimal string<br/><i>#quot;19.99#quot;</i>"] -->|"cast by the schema"| D[("Decimal128<br/><i>stored</i>")]
    D -->|"path getter · lean hook · serializer"| R["string at the currency's scale<br/><i>#quot;19.99#quot;, the wire</i>"]
    D -->|"$sum"| S["Decimal128<br/><i>exact sum</i>"]
    S -->|"toMinorUnits, read as text"| M["Money<br/><i>integer cents</i>"]

    classDef exact fill:#dcfce7,stroke:#16a34a,color:#111827,stroke-width:2px;
    class D,S,M exact;
```

- **One definition.** `decimalPath()` and `decimalPlugin`, in
  `src/infrastructure/persistence/decimal-field.ts`, store and read any exact decimal. `moneyPath()` in
  `money-field.ts` is how a model declares a money field (a `decimalPath()` marked as money), and
  `decimalPlugin` is what a lean read needs. Decimal128 has no `min`, so `nonNegative` is a validator.
- **Reading a sum.** `toMinorUnits` takes the `Decimal128` of a `$sum` as text and moves the digits;
  it never multiplies a float. A `number` is still multiplied and rounded, for the callers that hold one.
- **On the wire.** Every amount is a decimal string padded to its currency's ISO 4217 places (`"19.90"` EUR, `"1000"` JPY, `"1.500"` KWD), so two equal amounts are equal strings. `Decimal128` drops trailing zeros and `$inc`/`$sum` lose the scale, so `applySerialization` pads every money path last, from the schema's `moneyPath` list, with the document's own currency (a fork's products use the live shop currency). `toDecimalString` moves digits, never divides. A JSON number is refused with 422; more places than the currency has is refused with 422; rates (`taxRate`) stay numbers.
- **Not every aggregation is revived.** A lean read and `toJSON` hand back decimal text. An aggregation's
  output is whatever its pipeline shaped, so a pipeline that returns stored money row by row
  revives it with `stringifyDecimals` (`decimal-field`); the serializer pads it on the way out. `toObject()`
  runs no getter: read its amounts with `toMinorUnits`.

### Which decimals a currency has

`minorUnitExponent` reads a table pinned in `money.ts` from ISO 4217, never `Intl`. CLDR's display
digits say 0 for HUF, IDR, COP, PKR, LBP and IQD, where ISO says 2, 2, 2, 2, 2 and 3: a HUF shop
would lose the fillér. A code the table does not list gets 2. The six are pinned by a unit test.

`fitsCurrency(amount, currency)` is the write-side rule: a price, a delivery rate or a refund with
more places than the minor unit is refused, so the stored value is always the charged value
(19.999 EUR is a 422, not a stored 19.999 charged as 20.00). It cannot be a contract `multipleOf`,
because that cannot vary by currency, so it is a refinement beside each schema.

### Why a brand rather than a class

A class would give the domain layer an object identity to maintain, a `toJSON` every serialization
path must know about, and a shape Mongoose would try to store. A branded number is **the same
integer at runtime** and a distinct type at compile time — which is the whole benefit:
`toDecimalString` is the only way back out, as decimal text, so an amount cannot be summed with a raw
price by accident or written to a document without passing the boundary that rounds it.

### Totality is checked at every step, not at the end

`Number.MAX_VALUE` is a finite price whose product with a quantity is not. Once one term is
`Infinity`, a later negative term makes the running total `NaN` — which reaches the reader as a
blank price. So every construction point funnels through one private `asMoney`, which answers
"nothing owed" for anything non-finite, and normalises `-0` away as a second spelling of an amount
with one meaning.

That is a property over every possible input, which is why
`tests/unit/domain-primitives/money.property.test.ts` is property-based rather than a table of
examples. It found the `-0` case.

### Why it lives in `src/domain-primitives/`

Money arithmetic is not one module's business: any module that prices things adds, scales
or converts amounts. A type that many modules need
has no single owner, so it sits in its own tier, `src/domain-primitives/`.

There is also a hard constraint. The domain layer may not import `@kernel/*`, `@infrastructure/*`,
`@modules/*` or even `../*` — see the folder rule in `eslint.config.ts`. A jointly-owned value type
therefore has to sit somewhere a `domain/` folder CAN reach, without loosening that rule. The
`domain-primitives` tier does it: it is the Shared Kernel (generic, npm only), and every tier may
import it. See [the rulebook](./layers.md#the-rulebook-one-small-shared-kernel).

```mermaid
%%{init: {'flowchart': {'nodeSpacing': 30, 'rankSpacing': 40}}}%%
flowchart TD
    K["@kernel/*"] -.->|"❌ lint"| D["domain/ folders"]
    I["@infrastructure/*"] -.->|"❌ lint"| D
    S["@modules/*"] -.->|"❌ lint"| D
    SK["src/domain-primitives/money.ts<br/><i>npm and @types only</i>"] -->|"✅"| D
    SK -->|"✅"| C["services, repositories, stats<br/><i>every other tier</i>"]

    classDef pure fill:#dcfce7,stroke:#16a34a,color:#111827;
    classDef banned fill:#fee2e2,stroke:#dc2626,color:#111827;
    class D,SK pure;
    class K,I,S banned;
```

### Currency is an argument, not part of the type

A currency's minor unit is not always a hundredth (JPY has none, KWD has three), so
`toMinorUnits(value, currency)` and `toDecimalString(amount, currency)` take the code they convert
for. The `Money` brand itself carries no
currency, so `addMoney` cannot refuse a mismatch: a deployment is single-currency, and a tag on the type would have one possible value.

The day two currencies mix in one sum, the currency belongs **on this type** rather than beside
the amount — an `addMoney` that refuses a mismatch is precisely the reason to put it there.

---

## Read next

- [tactical-ddd](./tactical-ddd.md): the hub this page belongs to.
