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
- The person who reads the support mail, and a technician for the search and the delete.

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
> them: that you cannot act, why, and how to complain. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do
> eiusmod tempor.

### 3 · Search {#search}

#### Notes {#search-notes}

A note can name a person, in its title or its text. Without accounts and without a notes screen, the technician searches
with the admin key (`NODE_ADMIN_KEY`, in the client's `.env`):

```bash
API=https://api.example.com
KEY='the value of NODE_ADMIN_KEY'
curl -sS "$API/notes/search" -H "Authorization: Bearer $KEY" \
    -H 'Content-Type: application/json' --data-binary @- <<'END'
{"text": "anna@example.com", "page": 1, "pageSize": 100}
END
```

- A `POST`, not a `GET`: the words stay out of the URL, which the proxy's log and the traces would keep.
- Every note with that text comes back, whatever its case, drafts and archived ones too, in `items`. `meta.totalPages`
  above 1: ask again with `"page": 2`, and so on.
- Search for each way the person can be written: the address, the full name, the surname alone.
- A note found by name alone is theirs only if its text, or a detail they give before you tell them what it says, shows
  it is about them. If you cannot tell, neither send nor delete that note: say so in your answer, with the reason and
  their right to complain.
- The answer is also the copy. A note's cover image is at `imageUrl`.

#### Internet addresses {#search-addresses}

With the default settings the app keeps a full one for 24 hours at most (a backup holds it until it ages out), and in
coded form in its log. The image storage and the frontend's web server write none: there is nothing to search there. The
proxy's own log can hold full ones: if it is on, search it.

### 4 · Answer {#answer}

- Whether you hold anything about them, and a copy of it.
- Why you have it, for how long and who gets it: take them from [Data protection](../understand/data-protection.md#processing-register-art-30).
- Where it came from, without saying who typed it.
- Their rights, and the right to complain to the supervisory authority.
- Nothing about anybody else: a note that names other people too is handed over only as far as it is about them.
- Nothing found is an answer too, and it is due by the same day.

> [Legal text needed] The answer when all you have is an internet address and you cannot tell whose it is. Lorem ipsum
> dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.

### 5 · Delete {#delete}

#### Notes {#delete-notes}

A note's delete is for good: there is no undo. Its cover image goes with it. No output means deleted.

```bash
curl -sS -X DELETE "$API/notes/THE_NOTE_ID" -H "Authorization: Bearer $KEY"
```

Never delete the row in the database by hand: the cover image stays behind, and no audit line is written.

### 6 · Say it is done {#say-it-is-done}

- Say "deleted" only once it is, and that backups keep a copy for up to about six months.
- There is no need to find out whether somebody used their address by mistake or on purpose: their right is the same.
- Write what you did into your list. After a [restore](./backups-restoring.md#erasures-after-a-restore), delete it
  again.

## Read next

- [Data protection](../understand/data-protection.md): every place the app keeps personal data, and for how long.
