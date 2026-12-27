# CFD Studio 6.0 — confined wind tunnel

## Scientific scope

A two-dimensional incompressible, Newtonian, laminar flow in a 2.2 × 0.41 m channel, with a stationary nominally 0.1 m obstacle at (0.2, 0.2) m. The circle, square and upward-pointing triangular section have the same nominal height. Fluid density = 1 kg/m³, kinematic viscosity = 0.001 m²/s, mean inlet speed = 0.2 or 1 m/s; the diameter/height Reynolds number is 20 or 100. These are the DFG benchmark's normalized fluid properties, not ambient air. Inlet parabolic, top/bottom no slip, outlet pressure prescribed, tangential velocity extrapolated. The DFG reference prescribes a natural outflow traction; this solver does not exactly duplicate that condition.

The classic MAC finite-volume solver is unchanged for existing cases. Wind mode uses a central flux with 5% donor-cell upwind blending, variable-step explicit Adams–Bashforth with first-order startup and fallback for large step increase, a compatible pressure projection, and a conservative CFL/diffusion timestep. Obstacle boundaries are stair-stepped. The parabolic profile is initialized throughout the available fluid, so the transient is not the original benchmark's quiescent startup.

Main force estimate: total hydrodynamic force per unit span is reconstructed from a rectangular outer control surface (nominal x = 0.08–0.40, y = 0.05–0.35 m, snapped to grid faces), with the time rate of change of fluid momentum inside the control volume subtracted. The face stress uses the DFG gradient-stress convention, μ∇u − pI. Interpolated fluxes and one-step momentum derivative make this an approximate diagnostic, not an exactly discrete momentum identity. An independently computed stair-face pressure and viscous traction is also provided. Both use 2/(ρU²D) for nondimensionalization. The difference between these force estimates is informative; do not use the direct wall integration as an exact force on the mathematical circular geometry.

Force histories are sampled at intervals of at least 0.02 s, independent of worker display batches. Strouhal is estimated from quadratic interpolation of successive CL maxima; four peaks, nontrivial amplitude, t ≥ 2.5 s and period consistency within 8% are required. No frequency is emitted when the signal fails the periodicity gate. The final-window average uses trapezoidal time weights. The graph omits startup samples below 0.1 s once later samples exist; CSV includes all retained samples.

The optional sequential grid study runs the same shape, Re and physical end time on 110×41, 220×41 and 330×82, can be cancelled and preserves completed rows. It uses a separate local web worker and does not overwrite A/B captures. It is stopped if the page is hidden. GCI is not presented: spatial refinement ratios are unequal, stair-step geometry changes with grid, and no asymptotic regime or temporal independence has been established.

## References and quantitative checks

- M. Schäfer, S. Turek, F. Durst, E. Krause and R. Rannacher (1996), *Benchmark Computations of Laminar Flow Around a Cylinder*, Notes on Numerical Fluid Mechanics 52, 547–566.
- Featflow, DFG 2D-1 reference: https://wwwold.mathematik.tu-dortmund.de/~featflow/en/benchmarks/cfdbenchmarking/flow/dfg_benchmark1_re20.html — CD = 5.57953523384, CL = 0.010618948146.
- Featflow, DFG 2D-2: https://wwwold.mathematik.tu-dortmund.de/~featflow/en/benchmarks/cfdbenchmarking/flow/dfg_benchmark2_re100.html — level 6, dt=1/200, St=0.30188. The source measures a cycle at t=25–30 s, whereas the interactive preset runs to 6 s. Do not interpret this comparison as replication of the full published protocol.

Cylinder, Re=20, all runs t=8 s. Approximate late-time values:
| Grid | CD momentum estimate | CL momentum estimate | Absolute relative CD discrepancy |
|---|---:|---:|---:|
| 110 × 41 | 6.1476 | 0.0205 | 10.18% |
| 220 × 41 | 5.9590 | 0.0192 | 6.80% |
| 330 × 82 | 5.7467 | 0.0156 | 3.00% |

Cylinder, Re=100, all runs t=6 s with stable solution. Coarse and medium estimates approximately St=0.277 and 0.278; on 330×82 the late-window peak estimate is St=0.29726 at t=5.641 s (~1.53% below 0.30188). Late-window CD mean on fine grid ≈3.326, lift range ≈−0.941 to +0.907; these are not exact published peak coefficients. The actual browser coarse run returned St=0.27683 at t=6 s. Frequency and force results depend on grid; note the coarse square's period-gate rejection even when it exhibits obvious oscillations.

Exploratory 110×41 full runs at both Re for square and triangle reached their horizons (8 s / 6 s) without nonfinite fields or pressure failure. The four max sampled pressure-projection divergence RMS values were below 4×10⁻⁹ s⁻¹; relative mass mismatch below 1.4×10⁻¹⁰. The 18 short runs across all grids/shapes/Re had maximum sampled RMS divergence 5.04×10⁻⁹ s⁻¹ and mass mismatch 5.37×10⁻¹¹. No benchmark accuracy is claimed for square/triangle.

Reproduction:
`node tools/test-cfd-studio-wind.cjs` — config round trips, invalid configurations, synthetic frequency and rejection, deterministic cadence, tiny-step restart and 18 short numerical runs.
`node tools/test-cfd-studio-wind.cjs --full` — also runs six full cylinder and four full alternative-shape cases (slow, particularly fine Re=100).
`node tools/test-cfd-studio-wind.cjs --case=circle,100,2,6` — one full fine run.

Other QA: previous classic cases (channel, cavity, obstacle, step, free, particles, natural convection) bitwise unchanged for 100 steps vs 5.6.0; 13 analysis tests and six additional audit groups passed; browser QA: 28 layout configurations, 30 actual short simulations, 644 math-equation checks, zero errors or missing runtime translations after interaction. A separate 49-layout audit checked 1,127 equations; no alignment or overflow error occurred, with one Japanese locale still loading at the 350 ms check (the interactive Japanese 320 px retest passed). Full Re=20 sequential browser comparison completed all 3 rows and downloaded CSV: CD means 6.1476413, 5.9589811, 5.7467420; CL means 0.0204923, 0.0192403, 0.0156144. Wall-clock times on the cloud browser were about 4.9 s, 26 s and 263 s respectively; local devices vary. The math/translation audit is retained in the tool fixtures. No experimental validation, formal order of convergence or independence from grid is claimed.
