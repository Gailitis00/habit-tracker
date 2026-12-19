# Habit packages – design (to be built in Phase 2)

Decisions made on 19 Dec 2026:

| Question | Decision |
|---|---|
| What joining does | Habits are copied into the member's app **and** they can optionally join the package challenge |
| What members see about each other | Nickname + their **package completion %**. Never any other habit. Members agree to this on a consent screen before joining the challenge |
| How people find/join | Built together with the Phase 2 backend (Google Sheets now, Supabase later) |
| Updates | The **creator can push updates**. Members' copies follow the package |

## How it works for the user

1. **Create:** In Ieradumi, choose "Izveidot paku" (create package). Pick existing habits or add new ones,
   then add a name, an icon and a description. You get a code like `PAKA-4821` and a link.
2. **Join:** Enter the code or open the link. The app shows the package's habits and two choices:
   - **Tikai ieradumi** (habits only): the habits are copied in. They are still linked to the package, so they get updates, but you stay invisible to the group.
   - **Ieradumi + izaicinājums** (habits + challenge): also join the package leaderboard. The consent text says exactly
     what others will see: your nickname, avatar and package %. They see nothing else.
3. **Updates from the creator:** when the app is online, it checks the package version. If the version is newer:
   - new habits are added
   - changed name, icon, difficulty or schedule are updated
   - habits the creator removed are **archived**, not deleted, so the member's history and streaks are kept
   - a toast says "Paka 'X' atjaunināta" (package updated)
4. **Personal settings stay personal:** reminder time is never overwritten.
   Habits from a package show a 📦 badge. If a member edits a linked field, the app asks whether to
   **detach** that habit. A detached habit becomes the member's own and stops getting updates.
5. **Leave:** leaving the challenge deletes the member's rows on the server. Leaving the package can either keep the habits (detached) or archive them.

## Privacy, enforced on the server, not only hidden in the UI

- The package definition (habit names in the package) is public to anyone with the code. The creator chose to publish it.
- For each member, the server stores **only**: nickname, avatar, join date, and per day `{ done, total }`
  for the **package habits only**. The app computes this before sending, so nothing about the member's other habits is ever sent.
- Members in "habits only" mode send **nothing** after the join. The join itself is not recorded either; the app downloads the package anonymously.
- The Apps Script API rejects any request field it does not expect (for example a habit name in a score update).

## Fairness / anti-cheat (same rules as the leaderboard)

- The package score is consistency (%), not XP, so changing a habit's difficulty doesn't change anyone's ranking.
- Habits can only be checked off for today. A daily cap applies.
- Joining in the last week of a month doesn't count toward that month's package ranking.

## Data model

**Local (already prepared in Stage 1):** every habit has `package: null`. Linked habits will get
`package: { id, habitId, version }`.

**Server (Google Sheets tabs):**
- `Packages`: id, code, name, icon, description, version, habitsJson, creatorUserId, createdAt
- `PackageMembers`: packageId, userId, joinedAt, inChallenge (only for members who joined the challenge)
- `PackageScores`: date, packageId, userId, done, total

**Sync layer methods to add** (`js/services/sync/`): `createPackage`, `updatePackage`, `getPackage(code)`,
`joinChallenge`, `leaveChallenge`, `queuePackageScore({ packageId, date, done, total })`, `packageLeaderboard(packageId)`.
