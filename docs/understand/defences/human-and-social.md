---
type: concept
audience: [developer, architect]
---

# Human and social

Attacks on people, not code. The family every other page's controls route around: no amount of
token rotation helps when the user types their password into a convincing copy of your login page,
and no authorization model helps when support is talked into changing an email address.

Included rather than omitted for one reason: **software decides how much a successful social
attack is worth.** Phishing is not preventable from a codebase, but "phished credential equals
full account takeover" versus "phished credential equals one factor of two, and still cannot
change the email" is entirely a design decision.

## Getting the credential from the person

| Attack                              | How it works                                          | What this codebase changes about it                                                                                                                     |
| ----------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spear phishing / whaling            | a researched pretext aimed at one person              | Same, and more so — the highest-value accounts are the ones step-up protects hardest, since staff writes carry permission keys.                         |
| Smishing / vishing / quishing       | the same idea over SMS, voice or a QR code            | No SMS is sent by this application, so a message claiming to be from it over that channel is prima facie false.                                         |
| Typosquatted domains                | `exmaple.com` registered by an attacker               | The domain owner's, defensively.                                                                                                                        |
| Open-redirect-assisted phishing     | a trusted domain in the link that bounces away        | **Closed here.** No redirect target is caller-supplied — see [Cross-origin reading and navigation](client-side.md#cross-origin-reading-and-navigation). |
| Consent phishing                    | an OAuth app that looks legitimate harvests scopes    | No surface: this application is an OAuth CLIENT, never a provider, so there is no consent screen here to imitate.                                       |
| Fake browser updates / tech support | injected banners persuade the user to install malware | Outside any application's control.                                                                                                                      |
| Baiting / malvertising              | malicious ads or fake downloads                       | Outside; no ad network is embedded.                                                                                                                     |
| Watering hole                       | a third-party site the target visits is compromised   | Outside.                                                                                                                                                |

## Getting it from the staff

The attack that actually works against well-built systems: don't break the control, ask someone
with the authority to disable it.

| Attack         | How it works                                            | What this codebase changes about it                                                                                                                                                                                                                                                          |
| -------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Insider threat | legitimate access misused; no least privilege, no audit | Permission keys are per-action, not per-role-blob, and auditable actions are a closed union the compiler enforces, and `tests/cross-cutting/audit-actions.test.ts` keeps two modules from claiming the same action. A staff write leaves a record; see [Authorization](../authorization.md). |
| SIM swap       | the carrier moves the victim's number                   | Out of reach by construction — no SMS factor exists.                                                                                                                                                                                                                                         |

## What a boilerplate can honestly claim here

Not much, and the honest framing is the deliverable:

- **Almost nothing on this page is closed by code.** Every row's real control is a process — training,
  a verification script for support, a registrar lock.
- **Three rows ARE closed**, and only because the feature they attack was never built: consent
  phishing, MFA fatigue and SIM swap. Not building a factor is a legitimate defence, and it is the
  cheapest one available.
- **The rest is blast radius.** Two factors, short-lived access tokens, step-up on anything that
  matters, revocable sessions, and an audit trail on staff writes. Each one converts "compromised"
  into "compromised, and here is exactly how far it got".

## Read next

- [Email](email.md#mail-claiming-to-be-this-app) — SPF/DKIM/DMARC, the anti-spoofing half
- [Authorization](../authorization.md) — least privilege for staff accounts
- [Infrastructure](infrastructure.md#seeing-it-happen) — the audit trail
