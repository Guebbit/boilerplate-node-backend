---
type: concept
audience: [developer, architect]
---

# Client-side

Attacks that run in the victim's browser. The site's own **origin** is the prize: anything that
executes or reads inside it inherits the victim's cookies, storage and permissions, which is why
one XSS is worth more than it looks — it is not "a popup", it is the attacker running as the user.

This is a backend repo, so most of this family belongs to the paired Vue frontend and is walked on
its own
[Web Attack Defences](https://github.com/Guebbit/boilerplate-vue-frontend/blob/main/docs/understand/web-attack-defences.md)
page. What lives **here** is the half of each shared row this API owns — and those are the rows
worth reading, because a control split across two repos is the kind that gets half-implemented.

## Rows that need both halves

Marked **shared**: neither repo closes them alone.

| Attack                        | How it works                                                                 | This backend's half                                                                                                                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clickjacking / UI redress     | the page loaded in an invisible iframe under a decoy                         | `secureHeaders` sets `frame-ancestors 'none'` and `X-Frame-Options: DENY` on every response of this app; the frontend's static server sets the equivalent for the HTML pages an attacker would actually frame — `app/secure-headers.ts` |
| Drag-and-drop / cursorjacking | clickjacking variants — an offset cursor, or drag data carried across frames | Same answer as clickjacking above: the frames the attacker wants are the frontend's HTML pages, and their own `frame-ancestors` is what refuses them. This API's JSON responses are not framable content.                               |
| CORS misconfiguration         | a reflected `Origin`, `null` allowed, or a wildcard with credentials         | An explicit origin allowlist, never `*` — load-bearing, because the frontend sends every request with `withCredentials: true`, which a browser refuses to honour against a wildcard — `app/security.ts`                                 |
| Missing security headers      | no HSTS, `nosniff`, `Referrer-Policy`                                        | `helmet()` globally on this app's responses — see [Infrastructure](infrastructure.md#headers-the-browser-acts-on) for the full set. The frontend's static server sets the equivalent for the HTML this app never touches.               |
| Web cache deception           | a path like `/notes/me.css` tricks a cache into storing a private page       | The response cache is keyed by route, parameters and locale, and only for answers that are the same for every caller; a caller whose answer would differ bypasses it (`scopeKey`) — see [HTTP and caches](http-and-caches.md#caches).   |

## Script execution in the origin

The XSS family. **None of it is closed by this repo** — a JSON API has no HTML for a payload to
land in — but two things here shape how much an XSS would be worth.

| Attack                         | How it works                                                         | Whose row                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| XSS — reflected                | an unescaped parameter rendered in HTML, delivered by a crafted link | Frontend. This API reflects no request value into a response body.                                                             |
| XSS — stored                   | unescaped user content rendered later to many victims                | Frontend rendering; this API stores what it is given and escapes on the way into EMAIL templates only.                         |
| XSS — DOM-based                | client code writes `location`, `hash` or `postMessage` into the DOM  | Frontend, entirely.                                                                                                            |
| XSS — mutation (mXSS)          | markup safe as text that mutates into script on re-serialisation     | Frontend.                                                                                                                      |
| XSS — blind                    | the payload fires in a support task or admin dashboard               | Frontend — but the contact form is this API's intake, and it stores text, never markup.                                        |
| XSS — universal (UXSS)         | a browser bug crossing origins                                       | Nobody's — the browser's. Reduce impact, cannot prevent.                                                                       |
| HTML / CSS injection           | phishing forms or attribute-selector leaks inside a trusted page     | Frontend.                                                                                                                      |
| Dangling markup injection      | an unclosed tag swallows the following HTML, tokens included         | Frontend.                                                                                                                      |
| DOM clobbering                 | `<a id="config">` shadows a global scripts trust                     | Frontend.                                                                                                                      |
| Client-side template injection | user text reaches a framework's expression evaluator                 | Frontend.                                                                                                                      |
| Service-worker abuse           | an XSS registers a worker that outlives the original bug             | Frontend.                                                                                                                      |
| Formjacking / Magecart         | an injected third-party script skims form data                       | Frontend — and [Supply chain](supply-chain.md#things-served-from-elsewhere) on this side: this process loads no remote script. |

**What this backend does to limit the blast radius.** Where the credential is one the browser holds in `sessionStorage` (the shared secret of `admin-key`, in a dev or e2e build of the frontend), an XSS reads it: the page keeps it out of any URL and any cookie. A rule that demands a RECENT proof (`stepUp`) is a kernel mechanism that only a rule of an installed module declares. Where that key is the only sign-in, an XSS is very bad: it is the whole sign-in, so the defence is not letting a script run at all (see the rows above).

## Cross-origin reading and navigation

| Attack                             | How it works                                                 | Whose row                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tabnabbing (reverse)               | `window.opener` without `noopener` rewrites the original tab | Frontend.                                                                                                                                          |
| `postMessage` abuse                | a listener without an origin check; a sender to `*`          | Frontend.                                                                                                                                          |
| Cross-site script inclusion (XSSI) | a JS-shaped response read via `<script src>`; JSONP          | No surface: every response is `application/json` or `application/problem+json`, and there is no JSONP endpoint.                                    |
| Cross-site leaks (XS-Leaks)        | timing, frame counting, error events, cache probing          | Frontend, mostly. This API's uniform error shapes reduce the signal — see [Enumeration](disclosure.md#the-response-saying-more-than-the-ui-shows). |
| Cross-site WebSocket hijacking     | a cookie-authenticated upgrade with no origin check          | No surface — see [Real-time](real-time.md#opening-the-stream).                                                                                     |

## Policy and delivery

| Attack                        | How it works                                                     | Whose row                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSP bypass                    | `unsafe-inline`, a permissive `script-src`, a missing `base-uri` | Shared, and mostly the frontend's. `helmet()` DOES set a default CSP on this API's own responses (`default-src 'self'`, `object-src 'none'`, `script-src 'self'`, `base-uri 'none'`, `frame-ancestors 'none'`) — but a JSON response has no script to govern, so the CSP that matters is the one over the frontend's HTML, which this app never serves. |
| Subresource without integrity | a CDN script altered in transit or at source                     | Frontend. Nothing is loaded from a CDN on this side.                                                                                                                                                                                                                                                                                                    |
| Mixed content                 | an HTTPS page loading HTTP resources                             | Frontend, plus the terminating proxy.                                                                                                                                                                                                                                                                                                                   |
| Drive-by download             | a compromised page or ad triggers a download                     | Frontend, plus ad-network choices.                                                                                                                                                                                                                                                                                                                      |

## Data the browser holds

| Attack                          | How it works                                        | Whose row                                                                                             |
| ------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Client-side prototype pollution | query-string parsers and deep-merge utilities       | Frontend.                                                                                             |
| Client-side path traversal      | `../` in a value used to build a fetch URL          | Frontend. This API's routes are contract-declared, so a traversed path is a 404.                      |
| Clipboard / autofill abuse      | hidden fields autofilled, `copy` events rewritten   | Frontend.                                                                                             |
| History sniffing                | timing side channels on `:visited`                  | The browser's.                                                                                        |
| Browser fingerprinting          | canvas, fonts, audio, hardware quirks               | Frontend, and a privacy question more than an exploit — see [Data protection](../data-protection.md). |
| Browser cache poisoning         | a cacheable response with injected content persists | No surface here: nothing reflects request input into a response body.                                 |

## Read next

- [Infrastructure](infrastructure.md#headers-the-browser-acts-on) — the headers half
- [HTTP and caches](http-and-caches.md) — cache deception, from the server side
- The frontend's own [Web Attack Defences](https://github.com/Guebbit/boilerplate-vue-frontend/blob/main/docs/understand/web-attack-defences.md) — every row marked "frontend" above
