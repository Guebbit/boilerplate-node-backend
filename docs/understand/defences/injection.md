---
type: concept
audience: [developer, architect]
---

# Injection

Untrusted data reaches an interpreter — a query planner, a shell, a template engine, a regex
engine, a log parser — without being separated from the instructions. The oldest family and still
the most damaging, because the interpreter is doing exactly what it was told.

The mechanism is always the same shape: **a value crosses into a position where syntax is
meaningful.** Every defence below is a variation on keeping it a value.

## Into a database query

| Attack                        | How it works                                                                 | This boilerplate                                                                                                                                                                                                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL injection (SQLi)          | string concatenation into a statement; error-based, union, blind, time-based | No surface — there is no SQL database. The store is MongoDB through Mongoose.                                                                                                                                                                                                         |
| Second-order SQLi             | value sanitised on entry, re-used raw in a later query                       | No surface, same reason. The general shape — "sanitise on entry" — is not the strategy anywhere here; values are typed at the boundary and stay typed.                                                                                                                                |
| ORM / query-builder injection | raw fragments, unsafe `where` strings, dynamic sort/order fields             | A client sort exists (`?sort=-createdAt,title` on notes), but only through a per-repository whitelist: a field absent from `sortable` is unsortable however it is spelled, and the default is the repository's own `DEFAULT_SORT` — `infrastructure/persistence/create-repository.ts` |
| LDAP injection                | unescaped `*`, `(`, `)`, `\|`, `&` in a directory query                      | No surface: no directory server, no LDAP client.                                                                                                                                                                                                                                      |
| XPath / XQuery injection      | SQLi's shape, against XML documents                                          | No surface: nothing queries XML.                                                                                                                                                                                                                                                      |
| GraphQL injection             | string-built queries; resolvers passing arguments to SQL or a shell          | No surface: REST only — see [The API surface](api-surface.md#which-routes-exist).                                                                                                                                                                                                     |

A filter on a path the schema does not declare is refused with `StrictModeError` rather than dropped
(`strictQuery: 'throw'`), so a mistyped field cannot widen a query — see
[An undeclared path in a filter is an error](../mongodb-mongoose.md#an-undeclared-path-in-a-filter-is-an-error).
It does not stop an operator on a declared path.

Zod is the guard against that, and the lookups keyed by a value an outsider supplied add a second one:
per-query `sanitizeFilter` (`infrastructure/persistence/external-key-query.ts`). It wraps an operator
object in `$eq`, so `{ "$ne": null }` standing where a string belongs fails the cast instead of
matching every row. The sinks are the lookups a caller's value reaches: a sign-in resolver compares the
bearer in constant time and queries nothing. A lookup keyed by a digest cannot be widened: the hash is
a string whatever the caller sent.

The global switch, `mongoose.set('sanitizeFilter', true)`, was weighed and declined. About 200 filters
carry an operator of their own (`$in`, `$ne`, `$gt`) and would each need `mongoose.trusted()`; one that
is missed fails silently with an empty result, and every future query pays the same tax. Per query puts
the cost where the outsider's value is.

Search text is the one place a request value legitimately becomes part of a pattern, and it is
handled in [Into a pattern](#into-a-pattern) below.

## Into the operating system or the runtime

| Attack                   | How it works                                                                    | This boilerplate                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OS command injection     | `exec`-style calls with interpolated strings — `;`, `\|`, `$( )`, backticks     | No surface: `child_process`, `exec` and `spawn` appear nowhere in `src/`.                                                                                                                                                                                                                                                                                        |
| Argument injection       | a safe `spawn`, but a value beginning with `-` is read as a flag                | No surface, same reason.                                                                                                                                                                                                                                                                                                                                         |
| Code injection / `eval`  | `eval`, `new Function`, `vm` sandboxes, dynamic `import`                        | No `eval`, `new Function` or `vm`. Dynamic `import()` exists, but only with a fixed literal specifier (`main.ts`, `adapters/mail-transports.ts`), never a request value.                                                                                                                                                                                         |
| JNDI / lookup injection  | `${jndi:ldap://…}` resolved by a logger or config layer (Log4Shell)             | No surface: winston performs no lookups in the strings it writes — `infrastructure/adapters/logger.ts`.                                                                                                                                                                                                                                                          |
| Insecure deserialization | serialised payloads with gadget chains; `pickle`, YAML, language-native         | `JSON.parse` only (directly or through the toolkit's `getJson`). It runs on untrusted bytes in `cache.ts` and `queue.ts` (a miss or a dead-letter, never a throw) and in `http/request.ts#parseFormJson` (a malformed multipart JSON field is left untouched for the validator) — `infrastructure/http/middlewares/cache.ts`, `infrastructure/adapters/queue.ts` |
| Prototype pollution      | a recursive merge or a `__proto__` key makes later logic read attacker defaults | Two deep merges exist, both over translation trees only: `i18n/catalog.ts#deepMerge` (module files) and `i18n/overrides.ts` (`addResourceBundle` with `deep`). The one library-level exposure was mongoose's dotted-path variant, closed by the upgrade recorded in [Supply chain](supply-chain.md#the-package-itself).                                          |

## Into a template

| Attack                                | How it works                                                            | This boilerplate                                                                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Server-side template injection (SSTI) | user text goes into the template STRING rather than a template variable | EJS interpolates with `<%= %>`, which HTML-escapes; `<%- %>` appears only on `include(…)` of a fixed layout path — `src/modules/*/templates/` |
| Expression-language injection         | SpEL, OGNL, JEXL, MVEL evaluated from request parameters                | No surface: no expression evaluator in the stack.                                                                                             |
| Server-side includes (SSI) injection  | `<!--#exec … -->` in a page the server processes for includes           | No surface: no include-style loader, no SSI processor.                                                                                        |
| Client-side template injection        | user text reaches a browser framework's expression evaluator            | The frontend's row — see [Client-side](client-side.md#script-execution-in-the-origin).                                                        |

## Into a protocol or a document

Every row here is the same bug: a value carries a delimiter the protocol treats as structure.

| Attack                    | How it works                                                      | This boilerplate                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Log injection / forging   | newlines or ANSI codes in a value written to a log line           | a client `x-request-id` is recorded as `clientRequestId` when it has a safe shape, and becomes the request id only behind a trusted ingress (`NODE_TRUSTED_INGRESS`); otherwise the request id is generated; no other request-controlled value reaches a log line unstructured, and winston writes JSON, where a newline is escaped by the serialiser — `app/request-context.ts` |
| CRLF injection            | `\r\n` inside a header value, a log line or an SMTP dialogue      | Same answer as log injection above for logs; for mail, see [Email](email.md#mail-this-app-sends); for headers, the row below.                                                                                                                                                                                                                                                    |
| HTTP header injection     | CRLF inside a redirect target, a cookie value or a custom header  | No response header is built from request input. Node's `http` core rejects a header value containing CR or LF outright, whatever the framework.                                                                                                                                                                                                                                  |
| HTTP response splitting   | CRLF injection producing a second, attacker-shaped response       | Same answer as HTTP header injection above.                                                                                                                                                                                                                                                                                                                                      |
| Email header injection    | a newline in `subject`/`from` adds `Bcc:` or new recipients       | A user-supplied value that reaches a mail header goes through nodemailer, whose `mime-node` strips CR/LF from every header value, so the stop is the LIBRARY's                                                                                                                                                                                                                   |
| XML external entity (XXE) | a DTD with external entities enabled → local file read, SSRF, DoS | No surface: nothing parses XML. Express is given exactly two parsers — JSON and multipart — so there is no XML branch to negotiate into — `app/security.ts`                                                                                                                                                                                                                      |
| XML injection             | unescaped angle brackets in generated XML                         | No surface: nothing generates XML.                                                                                                                                                                                                                                                                                                                                               |

## Into a pattern

| Attack          | How it works                                                 | This boilerplate                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regex injection | a user value passed to `new RegExp` → ReDoS or filter bypass | `new RegExp` appears nowhere. The only `$regex` patterns come from `toSearchPattern`, which strips C0/DEL and escapes every metacharacter — `infrastructure/persistence/search.ts#toSearchPattern` |
| ReDoS           | nested quantifiers backtracking catastrophically             | Same answer — an escaped pattern has no quantifier to nest. `tests/cross-cutting/search-regex.test.ts` pins that a catastrophic search pattern is escaped into a literal.                          |

## Into a path or a model

| Attack                         | How it works                                                                 | This boilerplate                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL injection (SQLi)           | string concatenation into a statement; error-based, union, blind, time-based | No surface — there is no SQL database. The store is MongoDB through Mongoose.                                                                                                                                                                                                                                                                               |
| Second-order SQLi              | value sanitised on entry, re-used raw in a later query                       | No surface, same reason. The general shape — "sanitise on entry" — is not the strategy anywhere here; values are typed at the boundary and stay typed.                                                                                                                                                                                                      |
| ORM / query-builder injection  | raw fragments, unsafe `where` strings, dynamic sort/order fields             | A client sort exists (`?sort=-createdAt,title` on notes), but only through a per-repository whitelist: a field absent from `sortable` is unsortable however it is spelled, and the default is the repository's own `DEFAULT_SORT` — `infrastructure/persistence/create-repository.ts`                                                                       |
| LDAP injection                 | unescaped `*`, `(`, `)`, `\|`, `&` in a directory query                      | No surface: no directory server, no LDAP client.                                                                                                                                                                                                                                                                                                            |
| XPath / XQuery injection       | SQLi's shape, against XML documents                                          | No surface: nothing queries XML.                                                                                                                                                                                                                                                                                                                            |
| GraphQL injection              | string-built queries; resolvers passing arguments to SQL or a shell          | No surface: REST only — see [The API surface](api-surface.md#which-routes-exist).                                                                                                                                                                                                                                                                           |
| Host header injection          | absolute URLs, reset links or cache keys built from `Host`                   | The `Host` header is read only for telemetry — analytics (`analytics/index.ts`) and OTel (`runtime/otel-sdk.ts`) — never to build a link, a redirect or a cache key. Every generated link is built from `NODE_URL` / `NODE_FRONTEND_URL` — `account/emails.ts`, `account/oauth/config.ts`                                                                   |
| Path / URL parameter injection | a user value concatenated into a filesystem path or an internal URL          | The client's filename is discarded whole: the staged name is 16 random bytes of hex plus an extension from a closed set (`infrastructure/http/middlewares/upload.ts#resolveUploadFilename`) and the served name is server-derived, `<ownerId>-<digest hash>` — see [Files and uploads](files-and-uploads.md#where-it-gets-stored-and-where-it-is-read-from) |

## The one rule behind all of it

Every write endpoint parses its body against the Zod schema orval generates from `openapi.yaml`,
in `parseBody`. That is not a sanitiser — it is a **type gate**: a value that is not the declared
shape never becomes a value of the wrong shape, it becomes a 422. Most rows above are closed by
that gate rather than by anything written for the attack by name.

## Read next

- [Files and uploads](files-and-uploads.md) — the path half of this family
- [Email](email.md) — the SMTP half
- [Data layer](data-layer.md) — where a filter that survived this page actually runs
