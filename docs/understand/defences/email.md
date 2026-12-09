---
type: concept
audience: [developer, architect]
---

# Email and notifications

Mail is a security surface twice over: on a tier with accounts it is the channel account recovery runs through, so whoever
holds the mailbox effectively holds the account — and it is an outbound capability an attacker can
borrow, to send spam or phishing with your domain's reputation behind it.

Three directions, and they are genuinely different problems:

| Direction                    | The risk                                   |
| ---------------------------- | ------------------------------------------ |
| Mail this app sends          | content and headers an attacker influenced |
| Mail claiming to be this app | spoofing, because nothing proves otherwise |
| How much mail                | the send endpoint as an amplifier          |

## Mail this app sends

| Attack                       | How it works                                                                                   | This boilerplate                                                                                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Template injection in email  | names or messages rendered into a template without escaping                                    | EJS interpolates with `<%= %>`, which HTML-escapes; the only `<%- %>` in the templates is `include(…)` of a fixed layout path — `src/modules/*/templates/`                          |
| Header injection             | a newline in `subject` or `from` adds `Bcc:` or new recipients                                 | A user-supplied value that reaches a mail header goes through nodemailer, whose `mime-node` strips CR/LF from every header value, so the stop is the LIBRARY's, not this codebase's |
| Address parser differentials | the validator and the mailer disagree — `user@victim.com(@attacker.com)`, punycode look-alikes | The recipient is always a stored, validated `user.email` or the operator mailbox from config — never a value assembled at send time — `infrastructure/adapters/mailer.ts`           |
| Tracking pixels / privacy    | mail opens tracked without consent                                                             | No tracking pixel is embedded in any template — `src/modules/*/templates/`                                                                                                          |

**Why the header-injection row names the library rather than a guard.** It is the honest verdict:
this codebase does not strip CR/LF from that subject, nodemailer does. Writing "sanitised" here
would claim a control that is not in `src/` — and the day nodemailer is swapped for something
else, this row is the note that says what the replacement has to do.

## Mail claiming to be this app

| Attack         | How it works                                    | This boilerplate                                                                                                                                                                                                                   |
| -------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email spoofing | no SPF, DKIM or DMARC on the sending domain     | DNS records, not code — the domain owner's. The recipe, including why `p=reject` published too early destroys your own mail, is [Email authentication](../../operate/deployment-hardening.md#email-authentication-spf-dkim-dmarc). |
| Open relay     | a misconfigured SMTP server sends anyone's mail | No surface: this application is an SMTP CLIENT, never a server.                                                                                                                                                                    |

## How much mail

An unbounded send endpoint is two attacks at once: a bomb aimed at one victim's inbox, and a way
to burn your domain's sending reputation using your own credits. This tier has no send endpoint of its own; a tier that adds one lists its cooldown and per-mailbox budget in its own pages.

## The address itself

Whether the address a person typed is theirs is a question only a tier with sign-in has. This tier has no sign-in, so it has no row here; a tier that adds one lists its rows in its account page.

## Boot-time refusal

An SMTP host configured without its credentials stops the boot rather than failing silently on the
first mail — the check on `mailConfig` in `adapters/config.ts`, folded into the boot gate by
`app/config.ts`. Mail that quietly does not send is worse than mail that fails loudly: the
send appears to work and the person simply never receives it.

## Read next

- [Injection](injection.md#into-a-protocol-or-a-document) — the CRLF family this page's header row belongs to
- [Denial of service](denial-of-service.md#making-the-server-do-the-work-outward) — outbound amplification
- [Email and rendering](../email-and-rendering.md) — how the templates work
