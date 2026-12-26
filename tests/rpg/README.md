# NEREIDA — guide for maintenance and QA
An original 12-chapter, seven-language, local-first RPG for the LaSCI virtual laboratory. `jogo-nereida.html` uses the existing LaSCI menu and language selector. `fluid-rpg-model.js` contains deterministic, SI-unit mission models and criteria; `fluid-rpg-text.js` contains the seven-language narrative and labels; `fluid-rpg-visuals.js` contains schematic artwork; `fluid-rpg.js` implements progression, input, and localStorage/JSON export/import. No external services or accounts are used, and no student data are collected by the game. Clearing browser storage deletes local saves unless the player exports a backup. Portable files include the call sign and solved configurations; importing validates contiguous solved chapters rather than trusting scores.

Run from the repository root:
```sh
node tests/rpg/validate-rpg.cjs
```

Every chapter must have multiple feasible parameter combinations, a failing default design, and an attainable 3-star outcome. The test enumerates the discrete control ranges and checks all localized labels, guardrails and scalar finite-volume conservation. Three-star thresholds are game scores, not universal engineering criteria.

The water, air, particle and device scenarios are fictional and intended for education, not safety-critical design. The gate uses hydrostatic pressure at the centroid and the resultant magnitude; the raft assumes static floating equilibrium; the Venturi is inviscid, horizontal and incompressible; the pump and system curves are deliberately fictional; the Strouhal approximation uses a subcritical cylindrical wake and is not a CFD field; the ideal settler assumes dilute, independent particles and ideal plug flow. The Oka, Brown–Lawler, Taitel–Dukler, Ergun and Darcy–Weisbach/Colebrook models reuse the separately validated LaSCI virtual-lab models. The last chapter is actual periodic 1D conservative upwind transport, with a known exact translated Gaussian and a relative L₂ error; graphics in other missions are didactic schematics. References appear in the in-game science journal.
