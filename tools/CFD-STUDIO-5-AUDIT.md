# CFD Studio 5.0 final numerical audit

Baseline: private preview commit ae14e20. No numerical method or tolerance was relaxed. Classical single-phase MAC solver, thermal and particle models, algebraic VOF, CSF curvature, and capillary horizon unchanged. The independent tests here are numerical verification and stress checks, not laboratory validation of arbitrary cases.

## Regression status

- `node tools/test-cfd-studio.cjs`: pass, including Poiseuille and Ghia cavity checks, independently recomputed continuity, wall faces, mass flow, and UI mesh sizes.
- `node tools/test-cfd-studio-physics.cjs`: 12 tests pass, including heat conduction, de Vahl Davis natural convection, and particle relaxation.
- `node tools/test-cfd-studio-preconditioner.cjs`: all five baseline/optimized comparisons pass.
- `node tools/test-cfd-studio-interface.cjs`: 13 tests pass, including phase volume/bounds, hydrostatic balance, dam and gas pocket, max density ratio.
- `node tools/test-cfd-studio-capillary.cjs`: pass, including static Laplace convergence, zero-tension stationary drop and early deformation.
- `node tools/test-cfd-studio-plic.cjs`: pass (both before and after PLIC optimization), including independent geometric polygon arithmetic, vortex reversal/refinement, coupled smoke cases and capillary tests.
- `node tools/test-cfd-studio-analysis.cjs`: 9 tests pass.
- `node tools/test-cfd-studio-audit.cjs`: new focused checks: exact pure-donor fluxes, worker init/failure handling and stale revision, all fine classic cases at Re=200, fine VOF extremes, capillary parameter extremes, unsupported geometry rejection.

## Corrections and performance

1. `cfd-studio-plic.js`: precompute neighboring index maps for Youngs-weighted gradients, preserving the exact expression order and mathematical normal. For exactly pure donor cells, geometric liquid flux is exactly the donor-cell flux (0 or face velocity). Avoid an unnecessary area→velocity roundtrip that could create sub-roundoff artificial antidiffusive candidate correction. Genuine mixed-cell strip geometry and multidimensional limiter are unchanged.
2. `cfd-studio-worker.js`: reset simulation before processing a new initialization and on exception. A failed initialization can no longer answer a subsequent step using the old simulation under the new revision. Stale revisions still ignored and snapshot buffer transfers preserved.
3. `cfd-studio-interface-solver.js`: correct obsolete source header that described earlier algebraic-only version (now hybrid PLIC–FCT optional).

Node CPU profiles identified pressure projection as the dominant cost (roughly 75–85% of sampled numerical time including its preconditioner) on fine meshes. It already uses MIC-preconditioned CG and strict true-residual checks. Changing tolerances, timestep restrictions, resolution, or the pressure algorithm merely for speed would invalidate the current verification; none changed.

Independent A/B timing after optimization: same initial configs, same 90 physical steps, four alternating baseline/current runs per case, first run omitted, medians of remaining three. Node process timings, not browser guarantee.

| PLIC case | Grid | Baseline ms | Optimized ms | Speedup |
|---|---|---:|---:|---:|
| Dam break | 96×48 | 649.4 | 555.4 | 1.17× |
| Gas pocket | 48×96 | 650.0 | 619.4 | 1.05× |
| Deformed drop | 96² | 1363.6 | 1291.2 | 1.06× |
| Dam break | 160×80 | 2379.7 | 2186.5 | 1.09× |
| Deformed drop | 128² | 2823.4 | 2730.8 | 1.03× |

Maximum sampled absolute differences between float32 snapshot velocities ≤3.73e−9 m/s, pressure ≤3.06e−5 Pa (gas-pocket pressure scale ~9439 Pa), liquid fraction ≤3.73e−9, curl ≤1.12e−6 s⁻¹. Largest physical time difference ~9.93e−13 s, divergence RMS remains at original tolerances. The tiny differences come from exact pure-phase flux arithmetic replacing the roundtrip, not from changed limits or approximate calculations. All other methods remain unchanged.

## Scope and stress results

At the 60-step sampling horizon, classical 160×80 channel, obstacle, step and free geometries and 128² cavity at Re=200 remained stable, max final divergence RMS ~3.02e−9 s⁻¹. Fine VOF 160×80 landscape / 80×160 portrait with density ratio 1000, g=20 m/s², low fill/diameter and near-max relative sinusoidal perturbation remained stable for 60 steps in both transports, with bounded alpha and relative volume error <3e−15. Circular/deformed drop extrema (diameter 35/65% of tank, deformation 30%, sigma 0.2 N/m and sigma=0) remained bounded and stable through sampled times or the established horizon. These are sampled stress checks, not evidence of indefinite stability.

The solver intentionally stops or rejects under-resolved curvature, invalid/disconnected geometry, failed pressure convergence or unacceptable volume/bounds. Explicit viscous and capillary restrictions can force extremely small physical time increments for extreme viscosity or density values; fine-grid arbitrary cases may run slowly. Do not remove restrictions or extend the capillary deformed-drop 0.05 s horizon without independent time/grid and frequency validation. The hybrid PLIC–FCT method is not pure geometrical unsplit VOF, nor an experimental validation of breakup, wetting, or capillary waves.

## Browser, interaction and graphics audit (5.0.1)

- All seven localized pages were exercised in Chrome with nine viewport widths: 320, 375, 430, 600, 768, 1024, 1280, 1440 and 1920 CSS px. All nine presets were selected in each combination. 63 language/width combinations, 665 layout checks (including extra run and comparison states), 70 end-to-end simulations, with no page-level horizontal overflow or missing runtime translation keys. The first full pass identified clipped navigation step labels on very narrow German and Japanese screens. Fixed inherited nowrap, allowed safe label wrapping and stacked step badges at ≤430px. Repeated the entire affected mobile subset (21 combinations, 238 checks, 35 simulations) with zero reported errors or overflow.
- Browser run checks included classic channel, both dam-break transports, rising gas pocket and capillary droplet on mobile and desktop. Tested preparation, run to prescribed time, capture and export availability, A/B comparison, invalid blank sigma, and switching setup while a worker was active. Final diagnostic values are now committed synchronously with final solver state.
- A capillary droplet has a square canvas (not the default 2:1 letterbox). Non-editable canvases permit vertical swiping/pinch zoom; editable obstacle canvases retain dragging. Geometry editor min/max and increments agree with internal shape limits and displayed three-decimal precision. Blank physical inputs are rejected, not silently coerced to zero; loading a new configuration clears stale stop time. Worker error callbacks are revision-safe and clear pending work.
- Renderer caches immutable snapshot color ranges and raster pixels; still redraws visual overlays at original quality and uses full grid data. Case A/B caches common color range until snapshot or field changes. Canvas chart backing buffers only resize when necessary; unchanged text avoids DOM writes. No reduction in physical grid, precision, overlay integration, or color scale.
- Node renderer test verified pixel byte equivalence against pre-audit renderer across fields and grids. A real Chrome canvas comparison used 300, 640 and 1000 CSS px, simulated pixel ratios 1, 2, 3 (existing 2.5 cap retained), and five fields (speed with vectors, pressure, vorticity, liquid, mesh); all 45 pixel-by-pixel comparisons exact, zero mismatches. The 30-repeat same-snapshot raster microbenchmark was roughly 30–43 ms before and 0.2–0.3 ms after in this browser. This intentionally isolates re-rendering an unchanged snapshot; it does not represent complete simulation speed or guarantee GPU/device performance.
- Static integrity across the site: 186 HTML pages, 7,372 relative asset/navigation references, zero missing targets, zero pages with duplicate IDs. Static CFD UI translation test: 367 pairs, 0 missing keys, 0 placeholder mismatches. Browser/device dimensions and high-DPI were simulated; physical iOS/Android/Safari/Firefox hardware and thermal constraints were not directly tested.
- Browser harnesses are retained under tools only. Reproduce by copying test-cfd-studio-browser.html to dist/qa-studio-audit.html and serving the local site. For the pixel comparison, copy test-cfd-studio-render-browser.html to dist/qa-studio-render.html and obtain the baseline renderer from the previous preview commit (git show ae14e20:dist/cfd-studio-render.js > dist/qa-render-baseline.js). Remove fixtures from dist before localization or packaging.
- Asset version 5.0.1 synchronizes HTML, locale loader, controller, worker and worker imports. The private preview is the release candidate; published main is unchanged.

## 5.0.2 documentation-layout refinement

Separated VOF, hybrid PLIC–FCT and capillarity into identical full-width method cards. The PLIC reconstruction line is now centered native MathML with vector notation; the Laplace relation uses the same typography. PLIC reversal and capillary reference figures live in the shared verification section, with semantic table headers. All numerical values and solver algorithms are unchanged. Rechecked 49 language/viewport combinations (seven languages × seven widths 320/375/430/768/1024/1440/1920): no card or equation overflow, no missing runtime translations, identical card widths, spacing and heading styles. Asset cache generation updated consistently to 5.0.2.

## 5.0.3 native MathML rendering correction

Visual inspection revealed that `display:block` overrides the native MathML inner display type in Chromium, causing stacked operators and stretched fractions despite otherwise valid card bounds. All nine formulas in the fundamentals section now use a scroll-safe wrapper with `display:block math` on the MathML element; centered math retains its intrinsic width. Browser test checks computed native math display, child horizontal ordering, centering, wrapper vertical overflow, card styles, translations and reference grouping. All 441 formula instances across the 49 language/viewport combinations pass, no horizontal/vertical overflow; visual inspection confirms arrows and fractions render correctly. No solver changes beyond synchronized cache versions. Reproduce by temporarily copying tools/test-cfd-studio-math-layout.html into dist/qa-method.html, then remove before deployment.
