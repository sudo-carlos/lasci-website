# Nereida final audit (2026-12-26)

## Observed results
- 12 chapters completed end to end with 3 stars each; all 24 rooms reachable; invalid and valid calibration and assembly tested.
- 980 responsive layout checks: 7 languages (pt, en, fr, es, de, zh, ja), 10 representative viewport sizes from 320×568 to 1920×1080, including portrait and landscape, across the welcome screen, map, journal, exploration, contextual dialogue, clue notebook, calibration, assembly, trial, result, sharing, and exit states. No measured document/internal horizontal overflow, cropped modals, or distorted stage.
- Guest session, blocked navigation, cancel/continue, discard, native beforeunload guard, mock Google sign-in canceled/failed, pending/offline transfer, retry, successful save and sign-out, and recover mid-chapter tested.
- Real browser (Chromium): actual game welcome page, Google control available after SDK loaded, guest play, contextual clue interaction, exit dialog, continuation and confirmed guest discard checked visually and interactively.
- Numerical checks: 9,692 parameter combinations; 288 discrete assemblies; all models, room routes, localization keys and cloud merge/score/field isolation checks passed.

## Scope and limitations
The test adapter uses the real application's merge and validation logic with an isolated in-memory account, not the production Firebase database. A live Google account authorization and real persistence round-trip should be confirmed on the authorized deployment before public release. The layout checks are representative Chromium viewport simulations, not physical Safari/Firefox devices. Browser tab-close/back may only display the browser's native beforeunload warning (subject to browser policy); the in-game exit and same-tab navigation provide the three explicit choices. Guests have session-scoped storage; explicit unsaved departure clears it.

## Reproduce locally
From a disposable checkout of the public site's root:
```sh
node tests/rpg/final-audit/prepare.cjs .
python -m http.server 4173
```
Open http://localhost:4173/__qa_harness.html, click Run local audit and wait for DONE. The generated QA files disable the real Firebase configuration and preserve/restore browser test storage. Run only in a local test browser / origin.
After testing:
```sh
node tests/rpg/final-audit/prepare.cjs . --clean
```
Never deploy the generated __qa files.
