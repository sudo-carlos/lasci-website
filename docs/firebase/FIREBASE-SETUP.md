# Nereida — Google sign-in, cloud progress and leaderboard

The owner-controlled project `lasci-nereida` uses Firebase Authentication (Google) and
Realtime Database in the US (us-central1) on the Spark free plan. No billing upgrade or
Analytics was enabled. Guest campaigns still work locally without an account, with
JSON import/export. Firebase configuration in the static web app is a public web identifier,
not an administrative credential.

## Deployment and maintenance

- The production hostname and private preview hostname are authorized for Google sign-in.
- The active database rules are `database.rules.json` (deploy in Realtime Database,
  Rules tab). The earlier Firestore rules are an unused draft; do not deploy them.
- `saves/{uid}` is owner-only. The game stores a versioned private save, an opaque rank ID,
  revision and server time; it does not store Google email, display name, avatar, or credentials
  in the database. Firebase Authentication itself manages the Google identity.
- `owners/{rankId}` binds a random public identifier to its owner; it is not publicly readable.
  `leaderboard/{rankId}` contains only the optional call sign, chapters, stars, order score,
  and update timestamp; anonymous queries are restricted to indexed top-20 queries.
  Ranking writes must be consistent with the private save in a single atomic update.
- Local save is scoped to guest or the signed-in UID. A guest merge is explicit; validated
  records retain their best stars. Revision checks detect concurrent writes.
- Players can opt out of the hall, delete their cloud progress, sign out and export their journal.
  The leaderboard is recreational, not a grade or a tamper-proof competitive system.
- Monitor free-plan quotas in the Firebase console; do not upgrade billing without approval.
- Run the RPG model tests and cloud tests when modifying game logic or persistence. Re-test
  authorized domains, Google sign-in, save/reload, rank opt-in/out, and erase before releases.
  The rules simulator verified private-owner access, rejected anonymous and cross-account reads,
  accepted consistent private and ranking writes, and rejected out-of-range scores.

## Documentation
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/database/security
- https://firebase.google.com/docs/database/web/read-and-write
- https://firebase.google.com/docs/projects/learn-more#config-files-objects

Never commit server credentials, private keys, access tokens or unrestricted database rules.
