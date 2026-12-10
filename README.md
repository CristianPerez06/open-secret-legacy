# open-secret

## Semaphore

**What it is.** Semaphore is a zero-knowledge protocol from Privacy & Scaling Explorations, an Ethereum Foundation team. It lets someone prove they belong to a group and send a message without revealing which member they are. It also stops them from sending twice on the same topic. This app uses Semaphore V4 through `@semaphore-protocol/core`.

**What it does.** It answers "Is this message from one of us, and has that person already spoken on this topic?" without ever answering "Who is it?"

**The four fundamentals:**

1. **Identity.** A secret key that stays on the user's device. The public value made from it, the **commitment**, is the only part anyone else sees.
2. **Group.** The list of members' commitments, stored as a Merkle tree. The tree's **root** is a fingerprint of the whole group.
3. **Proof.** A zero-knowledge proof that says "I own one of the commitments under this root, and I send this **message** on this **scope**." It doesn't say which commitment. The message is the content, and changing it breaks the proof. The scope is the topic you may act on only once.
4. **Nullifier.** The hash of the scope and the user's secret key. It's always the same for one person on one scope, so a repeat is caught without learning who sent it.

Semaphore usually runs on a blockchain. This project's pitch is that **the privacy comes from the proof, not from the chain**, so Supabase takes the blockchain's place.

## What the app (OpenSecret) can do

"Open to verify, secret to trace": anonymous votes for verified employees. Each feature maps to one of the four concepts.

1. **Sign in with Google.** Your company is your email domain, so a company has nothing to set up.
2. **Join anonymously (Identity).** This happens automatically on sign-in. The browser creates the identity, keeps it in local storage and publishes only the commitment. Each account gets one, and it is tied to the browser you joined from. A browser without the identity shows the polls read-only.
3. **Company membership (Group).** Each company's member list only grows, and the group used for a vote is "the first N members." People can keep joining while a poll is open, and late joiners can still vote. Voting needs at least 5 members, because a smaller group wouldn't hide who voted. Below that, a waiting screen shows a "Copy invite link" button.
4. **Vote anonymously (Proof).**
   - Polls are created automatically: a daily mood check (1 · Rough to 5 · Great), a petition and general polls.
   - The scope is the poll, and the message is the option number.
   - The browser builds the proof and sends it with no session, cookies or API key to the `cast-vote` Edge Function.
   - The function checks the poll, scope, option, group size, group root and the proof itself.
   - The stored vote has **no user id, email, timestamp or IP**.
5. **One vote per poll (Nullifier).** A database unique constraint on (poll, nullifier) rejects a second vote. Each day's mood check is its own poll, which gives one mood vote per day.
6. **Live results.** Results update on every open screen through Supabase Realtime.
7. **Check the count.** Anyone can audit a poll in the browser. It re-checks every stored vote, including that the stored columns match the proof and that no nullifier repeats, then recounts. If someone edits a vote in the table editor, the check flags it.
8. **Friendly interface.**
   - plain-language messages, with no technical terms
   - tabs: Today's mood, Petitions, Polls
   - a dot on any tab that still has a poll you can vote on

For diagrams of all this, open `docs/how-it-works.html` in a browser. More detail is in `docs/technical-plan.md` and the OpenSpec changes in `openspec/`.
