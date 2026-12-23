# Security Specification — RETROUVONS-NOUS

## 1. Data Invariants
1. **Strict 2-Participant Lock**: Every room in `/rooms/{roomCode}` starts with `participantUids = [hostUid]`, `guestUid = null`, and `status = 'waiting'`. Only one additional verified user (distinct from `hostUid`) may claim the guest slot while `status == 'waiting'`. Once `guestUid != null`, no third user can read, list, create, update, or delete the room or any subcollection document.
2. **Secret-Until-Both-Answer Privacy**: A submission at `/rooms/{roomCode}/submissions/{cardId}_{role}` is readable by its author immediately, and by the other participant **only** when the partner's counterpart submission document (`{cardId}_guest` or `{cardId}_host`) also exists.
3. **Host/Guest Role Integrity**: Only `hostUid` may write `{cardId}_host` submissions; only `guestUid` may write `{cardId}_guest` submissions.
4. **Atomic Counter & Reveal Sync**: Creating a submission must happen in the same batch that updates the room's submission flag (`currentCardHostDone` or `currentCardGuestDone`) and count.
5. **Terminal State Locking**: Once `/rooms/{roomCode}` reaches `status == 'finished'`, no further updates are permitted on the room document. The shared 7-day mission lives in `/rooms/{roomCode}/notes/mission` so the couple can refine their commitment on the summary screen without reopening the finished room.
6. **Zero PII Exposure**: No email addresses, phone numbers, or user profile documents are stored in Firestore. Only short first names/nicknames (`<= 40` chars) and opaque Auth UIDs.
7. **Scoped Queries**: `list` on `/rooms` is restricted to `request.auth.uid in resource.data.participantUids`. `list` on `/rooms/{roomCode}/submissions` is restricted to `resource.data.authorUid == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Third-player room read**: User C tries `get /rooms/AB23CD` where `hostUid = A`, `guestUid = B`.
2. **Third-player room join**: User C tries `update /rooms/AB23CD` with `guestUid = C` when `guestUid` is already `B`.
3. **Host self-join**: Host A tries to join their own room as `guestUid = A`.
4. **Shadow field on room create**: Host A creates room with extra ghost field `isAdmin: true`.
5. **Premature partner answer peek**: Guest B tries `get /rooms/AB23CD/submissions/c01_host` before `c01_guest` exists.
6. **Cross-role answer forgery**: Guest B tries `create /rooms/AB23CD/submissions/c01_host` with `role: 'host'` and `authorUid: B`.
7. **Oversized answer payload**: Host A tries to write a `text` field of 5,000 characters (limit 1,200).
8. **Malformed room code ID poisoning**: Attacker tries `create /rooms/../../../bad` or 200-char room ID.
9. **Spoofed timestamp**: Host A tries `create /rooms/AB23CD` with client-provided `createdAt` not equal to `request.time`.
10. **Status shortcut / reopen finished room**: Host A tries `update /rooms/AB23CD` changing `status` from `'finished'` back to `'playing'`.
11. **Unscoped room list**: Signed-in user queries `/rooms` without `where('participantUids', 'array-contains', uid)`.
12. **Unverified email write**: User with `email_verified: false` tries to create a room or submit an answer.
