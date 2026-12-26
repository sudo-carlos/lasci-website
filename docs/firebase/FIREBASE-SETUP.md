# Optional Google sign-in and private cloud progress — activation plan

Nereida currently stores a versioned expedition in the visitor's local browser and allows portable JSON backups. The website is static GitHub Pages. No Firebase project, identity provider, storage service, billing plan, or third-party data transfer is configured by this change.

When the LaSCI owner approves cloud synchronization:

1. Create **one owner-controlled Firebase project** (without Analytics; start on Spark, no billing upgrade) and register a Web application.
2. Enable the Google provider in Firebase Authentication, with an owner-approved project name and support contact. Authorize the production origin `sudo-carlos.github.io` and, only if the owner wishes to test it, the actual private preview hostname. Use the official OAuth popup flow from a user click, optionally a redirect flow only after verifying its browser/storage requirements. Never ask for a Google password and do not store credentials or refresh tokens in game data.
3. Create a Firestore database in production mode; choose the region after the owner approves the data location. Deploy owner-only rules, using a dedicated collection `nereidaSaves/{uid}`. The student's signed-in Firebase UID is the document ID. Never store their email, real name, profile image, OAuth access token, or credentials unless separately requested and justified. Store only the validated game-save JSON (including optional player-chosen call sign), version and server timestamp. Keep the local-only mode available for guests.
4. Integrate with the existing RPG state validator and server revision: on first sign-in, offer to retain/merge the local expedition or restore existing cloud progress; never overwrite a higher-progress expedition silently. Preserve best per-chapter valid scores and current configuration when possible. Save after missions and on debounced changes, not each slider event. Use Firestore transactions or optimistic revision checks to handle two devices. Avoid cloud writes when signed out; retain explicit export/import fallback. On shared devices, isolate local user-scoped save from guest/other account state and clear account-specific memory when signing out.
5. Provide a visible sign-out and delete-cloud-save action, a short privacy notice before opting in, and local export/download. Social sharing remains separate from account login and never includes account identifiers by default.
6. Validate with two test accounts: A can read/write/delete only its own save; B cannot list or read/write A's; anonymous requests are denied; revisiting on two devices restores valid progress; conflicts are reconciled; offline and failed sync never lose local progress. Confirm the public build on desktop and mobile before enabling login. The draft rules in this directory are a proposed starting point, NOT a deployed rule set.

References:
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://firebase.google.com/docs/firestore/pricing
- https://firebase.google.com/docs/auth/faq-and-troubleshooting

The Firebase web config is a public identifier, not a service account secret. Never commit an administrative key, OAuth client secret, private credentials, or unrestricted database rules to GitHub. Cloud scores would be self-reported gameplay achievements, not externally certified grades.
