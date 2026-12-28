---
type: task
audience: [operator]
---

# A request without an account

Somebody who has no account asks what you hold about them, or asks you to delete it. These are the steps for the staff,
and for the technician who does what no screen can. A plain email is enough: no form is needed.

## Before you start

- A list of your own for these requests: the day each arrived, the address, what was done, the day you answered. Keep
  it outside the app. After a restore from a backup it is the only record of what must be deleted again.
- The person who reads the support mail, an administrator of the app for the screens, and a technician for what no screen
  shows.

## Steps

### 1 · The same day: note the date and confirm {#note-the-date}

- Write the date the mail arrived into your list, and confirm that you got it.
- Always type the address yourself, never press Reply: a sender line can be faked.
- **The deadline:** answer as soon as possible, at the latest within one month from the day the mail arrives, even if
  nobody has read it. Count one day early: for a request of 5 March, 4 April is the last day.

### 2 · Make sure it is them {#make-sure}

- **A copy, asked for from the address itself:** no code. The answer goes to that address anyway.
- **A deletion, or a mail from another address:** send a code to the address in question, and they send it back.
- **No code back:** still answer in time: you cannot act, why, and their right to complain. Do not say what you hold.

> [Legal text needed] The answer that refuses, because nobody showed that the address is theirs, or that a note is about
> them: that you cannot act, why, and how to complain. And the answer for an old address that is kept: until which day,
> why, and how to complain. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.

### 3 · Search {#search}

One role does it on the screens: the administrator. Support staff see only their own notes. Search for each way the person
can be written: the address, the full name, the surname alone.

#### Accounts {#search-accounts}

In the users list, type the address into **Email** and set **Deleted** to **Include deleted**: without it, a deleted
account is not shown. An account found there was opened with this address.

#### Notes {#search-notes}

In the notes list, type into **Search**: it reads the title and the text of every note, drafts and archived ones too. A title
translated into another language is found only while the app is in that language. For each other language in the language
menu, those marked **(draft)** too: choose the language, then search again.

- A note found by name alone is theirs only if its text, or a detail they give before you tell them what it says, shows
  it is about them. If you cannot tell, neither send nor delete that note: say so in your answer, with the reason and
  their right to complain.
- The answer is also the copy. A note's cover image is on the note's own page.

#### Webhooks {#search-webhooks}

In the webhooks list, read the URL and the description of each subscription: somebody may have typed the person there.

#### Waiting addresses and unsent mail {#search-by-hand}

No screen shows these, so the technician searches the database:

- The address waiting as the **new address** of somebody else's account: 7 days, or, if that account never confirmed
  its own address, until it is erased (day 37 with the defaults). The link mailed for it keeps a copy for 24 hours, or
  until that erasure.
- The **old address** of an account, kept 7 days so that the change can be undone: a hit has
  [its own step](#old-address).
- A **mail** to the person, or naming them, that waits to be sent: until it is sent, or 7 days once it has failed for good.

Open the database shell:

```bash
docker compose --env-file "clients/<name>/.env" -f compose.yaml -f compose.production.yaml \
    exec database mongosh --tls --tlsCAFile /keyfile-dir/mongo-ca.crt \
    -u "$MONGO_ROOT_USER" -p --authenticationDatabase admin "<MONGO_DB>"
```

Paste the whole block, with the address in small letters, as the app stores it. It only reads:

```js
const address = 'anna@example.com';

// A held mail can print the address anywhere in its text, so every string of it is read. An address
// that only ends or starts with this one (joanna@…, …@example.com.au) is another person's.
const escaped = address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const whole = new RegExp('(?<![\\w.+%-])' + escaped + '(?!\\.?[\\w+%-])', 'i');
const mentions = (value) => {
    if (typeof value === 'string') return whole.test(value);
    return value !== null && typeof value === 'object' && Object.values(value).some(mentions);
};

const held = db.jobs.find().toArray();
const mails = held.filter((job) => mentions(job.payload));

const undoFields = { previousEmail: 1, emailUndoUntil: 1 };
const oldAddressOf = db.users.find({ previousEmail: address }, undoFields).toArray();
// The mail that carries the undo link to that old address: the general delete leaves it alone.
const undoMails = mails.filter(
    (job) =>
        oldAddressOf.length > 0 &&
        job.payload.templateName === 'account.email-change-notice' &&
        job.payload.request.to === address
);

printjson({
    waitingOn: db.users.find({ pendingEmail: address }, { pendingEmail: 1 }).toArray(),
    oldAddressOf,
    links: db.verificationtokens.find({ address }, { type: 1, expiresAt: 1 }).toArray(),
    mails: mails.map((job) => ({
        _id: job._id,
        channel: job.channel,
        status: job.status,
        template: job.payload.templateName
    }))
});
```

#### The old address of an account {#old-address}

A hit under `oldAddressOf` means that an account exists, probably this person's. Never answer "nothing found" or
"deleted" because of it. [The check of the person](#make-sure) comes first, as for every request. Do it the same day: the
undo link may have only hours left (`emailUndoUntil` is its end). If that date has passed, the link no longer works, and
the next nightly job removes the address.

Ask what happened, and never name the new address:

- **"I changed it":** they sign in with the new address, then download or delete there.
- **"It was not me":** they use the undo link mailed to the old address, before its last day, choose a new password, then
  download or delete. If they are still asked for a code they never set up, see
  [a takeover by an email change](./locked-out-account.md#the-order).
- **"I never had an account":** do not send them to the undo link, the account is somebody else's. Only once the code
  mailed to them has come back, the technician [removes the old address](#delete-old-address).

For the first two the old address ends by itself. Tell them until which day it is kept, why, and their right to complain
(the expert's words, [above](#make-sure)).

Never delete the account, or send a copy of it, on the strength of the old address alone.

#### Internet addresses {#search-addresses}

Apart from the security history below, with the default settings the app keeps a full one for 24 hours at most (a
backup holds it until it ages out), and in coded form in its log. The security history (sign-ins and other recorded
actions) keeps full ones for 180 days (`NODE_AUDIT_RETENTION_DAYS`). The image storage and the frontend's web server
write none: there is nothing to search there. The proxy's own log can hold full ones: if it is on, search it.

#### Outside the app, and what ends by itself {#search-outside}

- The company that sends your mails has the address and the text of each mail: ask it separately.
- Nobody can look these up, and they end by themselves: failed mails in the mail queue (7 days), and the address in coded
  form in the counters against abuse (24 hours).

### 4 · Answer {#answer}

- Whether you hold anything about them, and a copy of it.
- Why you have it, for how long and who gets it: take them from [Data protection](../understand/data-protection.md#processing-register-art-30).
- Where it came from. For an account opened with their address: "it was typed in our sign-up form". Never say who, and
  hand over nothing that person typed into the account (no name, phone or notes).
- Their rights, and the right to complain to the supervisory authority.
- Nothing about anybody else: a note that names other people too is handed over only as far as it is about them.
- Nothing found is an answer too, and it is due by the same day.

> [Legal text needed] The answer when all you have is an internet address and you cannot tell whose it is. Lorem ipsum
> dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.

### 5 · Delete {#delete}

#### Accounts {#delete-accounts}

Delete twice, both times from the users list:

1. **Delete**, the same day. It can be undone with **Restore**.
2. **Hard delete**, some days later and before the last day. It cannot be undone.

Both may ask you to prove who you are again.

No job finishes a first delete: without the second one the address stays for good. Write the day of the second into your
list, and say "deleted" only after it.

**Somebody else's account.** If a person mistyped their own address, this account is theirs, and you cannot warn them. If
they write before the last day, restore it: they sign in with the address as they typed it, and correct it. Never tell
them that address. If their browser did not save it, they cannot get in: the account is lost.

An account whose address nobody confirms [ends by itself](../understand/data-retention-accounts.md#never-confirmed-locked-then-erased),
by day 37 with the defaults. Delete one by hand only when somebody asks sooner.

#### Notes {#delete-notes}

**Delete** in the notes list. It is for good: there is no undo, and the cover image goes with it.

Never delete the row in the database by hand: the cover image stays behind, and no audit line is written.

#### Webhooks {#delete-webhooks}

Edit the subscription and take the person out of the text, or delete the subscription.

#### Waiting addresses and unsent mail {#delete-by-hand}

The technician, in the same shell, right after [the search](#search-by-hand). The old address of an account, and the mail
with its undo link, stay; see [the step](#old-address).

```js
const spared = undoMails.map((job) => String(job._id));
db.users.updateMany({ pendingEmail: address }, { $unset: { pendingEmail: '' } });
db.verificationtokens.deleteMany({ address });
db.jobs.deleteMany({
    _id: { $in: mails.map((job) => job._id).filter((id) => !spared.includes(String(id))) }
});
```

#### The old address, only for somebody who never had an account {#delete-old-address}

Only for that answer, and only once the code has come back. Open the shell again and run [the search](#search-by-hand)
first: days may have passed since the first search. The old address, its two dates, the undo link and its unsent mail go
together: removing the address but not the link leaves a link that misleads.

```js
const owners = oldAddressOf.map((user) => user._id);
db.verificationtokens.deleteMany({ userId: { $in: owners }, type: 'email-change-undo' });
db.jobs.deleteMany({ _id: { $in: undoMails.map((job) => job._id) } });
db.users.updateMany(
    { _id: { $in: owners }, previousEmail: address },
    { $unset: { previousEmail: '', emailUndoUntil: '', emailChangeRequestedAt: '' } }
);
```

The link goes first on purpose: if the block stops half-way, what is left is an old address that ends by itself, not a
link that misleads.

The list of deletions does not record these. Write them into your own list: after a restore, do them again before the app
starts. An old address only needs it when the backup is restored before its date; later the nightly job clears it.

Rehearsed on 2026-12-28: the three blocks as written here, fed line by line into `mongosh` on `mongo:9.0.8` (the stack's
own image), on a test database with a planted address. The search found the waiting address, the old address with its end
date, the link and three held mails, one of them naming the address inside its text after a line break. The general delete
removed the waiting address, the link and two of those mails, and left the old address, its undo link and the mail with
that link. Then, in a new shell, the search and the removal block took those three. The rows of a neighbour
(`joanna@example.com` beside `anna@example.com`) stayed. The `docker compose exec … mongosh` line itself was not run.

### 6 · Say it is done {#say-it-is-done}

- Say "deleted" only once it is, and that backups keep a copy for up to about six months.
- There is no need to find out whether somebody used their address by mistake or on purpose: their right is the same.
- Write what you did into your list. After a [restore](./backups-restoring.md#erasures-after-a-restore), delete it
  again.

## Read next

- [Data protection](../understand/data-protection.md): every place the app keeps personal data, and for how long.
