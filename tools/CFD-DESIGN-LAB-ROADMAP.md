# CFD Design Lab — development and release gates

Development branch: `develop/cfd-design-lab`. The stable production branch `main` remains unchanged until the complete Design Lab is validated and specifically approved for release.

## Milestones
- [x] 1.0 — initial in-browser parametric DPM study; reproducible inputs, independent runs, pressure/capture Pareto frontier, comparable velocity fields and export/Studio transfer.
- [ ] 2 — reusable parametric study engine across classical CFD, Euler–Lagrange and VOF; consistent physical objectives, constraints, sampling and saved/exportable study definitions.
- [ ] 3 — geometry editor and parameterized designs; mesh and geometry validity, dimensional consistency, sensible bounded configuration, accessible mobile controls.
- [ ] 4 — multi-objective optimization and sensitivity analysis; non-dominated designs with explicit convergence/budget limits, failure handling, and independent CFD reevaluation of finalists.
- [ ] 5 — scientifically defensible surrogate acceleration where feasible; deterministic training/holdout, uncertainty and out-of-domain checks, direct CFD verification and transparent limits.
- [ ] Release candidate — numerical regression, reference/benchmark comparisons within documented domains, mesh/time-step sensitivity where applicable, conservation, reproducibility, performance, accessibility, seven-language and device-width audit, no regression to existing Studio or site. Document model assumptions and limitations; no claim of industrial validation without supporting evidence.

## Workflow
Keep each milestone isolated in focused commits. Test numerical validity and UI before updating private previews. Record known limitations and failed cases; do not silently score failed simulations. Use realistic browser computation budgets and cancellation. Integrate updates from production without rewriting validated work. No merge into production until Carlos explicitly approves the complete release candidate.
