---
type: concept
audience: [developer, architect]
---

# Human and social

Attacks on people, not code. The family every other page's controls route around: no amount of
token rotation helps when someone pastes their sign-in secret into a convincing copy of your sign-in screen,
and no authorization model helps when someone is talked into handing the key over.

Included rather than omitted for one reason: **software decides how much a successful social
attack is worth.** Phishing is not preventable from a codebase, but "a phished key equals
full control" versus "a phished credential equals one factor of two" is entirely a design decision. A build whose only sign-in is one shared key has the first: the key is the whole sign-in.

## Getting the credential from the person

| Attack                              | How it works                                          | What this codebase changes about it                                                                                                                     |
| ----------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spear phishing / whaling            | a researched pretext aimed at one person              | Same, and more so — the highest-value accounts are the ones step-up protects hardest, since staff writes carry permission keys.                         |
| Smishing / vishing / quishing       | the same idea over SMS, voice or a QR code            | No SMS is sent by this application, so a message claiming to be from it over that channel is prima facie false.                                         |
| Typosquatted domains                | `exmaple.com` registered by an attacker               | The domain owner's, defensively.                                                                                                                        |
| Open-redirect-assisted phishing     | a trusted domain in the link that bounces away        | **Closed here.** No redirect target is caller-supplied — see [Cross-origin reading and navigation](client-side.md#cross-origin-reading-and-navigation). |
| Consent phishing                    | an OAuth app that looks legitimate harvests scopes    | No surface: this application is never an OAuth provider, so there is no consent screen here to imitate.                                                 |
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
- **The rest is blast radius.** Step-up on anything that
  matters, a key rotated by changing one variable, and an audit trail on staff writes. Each one converts "compromised"
  into "compromised, and here is exactly how far it got".

## Read next

- [Email](email.md#mail-claiming-to-be-this-app) — SPF/DKIM/DMARC, the anti-spoofing half
- [Authorization](../authorization.md) — least privilege for staff accounts
- [Infrastructure](infrastructure.md#seeing-it-happen) — the audit trail
