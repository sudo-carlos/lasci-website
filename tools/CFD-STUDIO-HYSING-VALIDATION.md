# CFD Studio — Hysing rising bubble, test case 1

## Primary reference and exact configuration

Hysing, S.-R.; Turek, S.; Kuzmin, D.; Parolini, N.; Burman, E.; Ganesan, S.; Tobiska, L. (2009), *Quantitative benchmark computations of two-dimensional bubble dynamics*, International Journal for Numerical Methods in Fluids 60, 1259–1288. DOI: [10.1002/fld.1934](https://doi.org/10.1002/fld.1934). [Author paper PDF](https://www.karlin.mff.cuni.cz/~hron/NMMO403/1934_ftp.pdf), Section 2 and Table I (physical setup), Section 4.4 Table XII (comparison of three codes), Table V (TP2D mesh refinement).

Planar domain 1 × 2 m, initially stationary bubble radius .25 m and center (.5,.5) m. The heavier outer phase has ρL=1000 kg/m³, μL=10 Pa·s; interior gas ρG=100 kg/m³, μG=1 Pa·s; gravity .98 m/s² downward; surface tension 24.5 N/m. The wall conditions are no-slip top/bottom and free-slip on vertical sides, not no-slip all around. The published reference is a **numerical** benchmark, not laboratory measurements. Re=35, Eo=10 with their stated scales. The test tracks an isolated ellipsoidal bubble up to t=3 s.

The new dedicated case `hysing1` requires these exact properties and the hybrid PLIC–FCT transport. Only 48×96 and 80×160 grids are enabled. Equal-width/height cells, no obstacles, no thermal or particle model, no additional perturbation. Initial gas area is integrated analytically from the circle-cell intersections, rather than counting sample pixels. The existing VOF solver uses liquid volume fraction α; gas is 1−α. Curvature thus naturally changes sign for an interior gas bubble compared to a liquid droplet; the balanced-force surface tension still uses the same face gradient and density as pressure projection.

The new boundary treatment explicitly zeroes the shear stress txy on vertical sidewall MAC vertices (with zero normal velocity); tangential ghosts on these walls use even reflection, rather than the previous no-slip odd reflection. Top/bottom tangential velocities use odd reflection as before, with zero normal velocity. Existing pressure Neumann operator and conservative advective wall fluxes unchanged. No other cases use the new sidewall condition. Previous simulations, including capillary oscillation, retain their exact original horizons and physics.

## Independent reference data

The preserved TU Dortmund FeatFlow benchmark [reference data page](https://wwwold.mathematik.tu-dortmund.de/~featflow/en/benchmarks/cfdbenchmarking/bubble/bubble_reference.html) defines columns: time, bubble area, circularity, centroid y, and mean rise velocity. The finest group-1 TP2D case-1 file [c1g1l7.txt](https://wwwold.mathematik.tu-dortmund.de/~featflow/media/bubble/quantities/c1g1l7.txt) contains 15,361 numeric rows and corresponds to the Table V 1/h=320 reference. Downloaded original SHA-256: `4eef7d53ba2766c6250e31ec28c82ce3c16b33f1cc7d6d596fce7efa6c63f6ca`.

`tools/hysing1-reference-tp2d.csv` includes every 128th original row (121 rows, t=0, .025, …, 3 s) with the original numerical values, no fabricated curve or extrapolation. The original final centroid is 1.08132 m (rounded 1.0813 in Table V). Reference curve data record small volume variation specific to TP2D; this is not an instruction to reproduce phase volume loss.

Three-group published Table XII ranges: minimum circularity .9011–.9013 at 1.875–1.9041 s; maximum rise velocity .2417–.2421 m/s at .9213–.9313 s; final centroid 1.0799–1.0817 m. Use markers from Table XII for comparison and actual TP2D curve from the data file, distinguishing the sources.

## Measured quantities, not an animation

- Area: A_g = ∫(1−α)dA, using discrete cell areas. Relative gas phase error is (A_g−πR²)/(πR²).
- Centroid: y_g = ∫(1−α)y dA / A_g.
- Mean rise velocity: V_g = ∫(1−α)v dA / A_g. The cell velocity is the arithmetic average of the two staggered vertical faces. This is the mean gas-phase velocity, not the peak local speed or a difference of successive browser frames. Peak measured on every solver step.
- Perimeter P_g: continuous α=0.5 marching-squares contour reconstructed on the cell-center dual grid, with linearly interpolated edge crossings and consistently oriented segments (gas on left). Four-edge ambiguous cases resolved by cell-mean sign; no breakup/contact in the verified cases. A contour reaching the domain perimeter is marked unavailable. The method avoids gaps between independently calculated PLIC segments. The primary circularity is **2√(π A_g)/P_g**, matching Hysing's equal-area perimeter definition; perimeter remains a grid-dependent contour estimate. For a consistency check the exact shoelace area of the polygon and its own contour-only circularity are also computed. No clipping of the primary circularity to 0–1 or adjustment to reference. Minimum tracked on the first solver step at/after a 0.005 s elapsed-time sampling threshold (interval ≤0.005+dt), plus final state, independent of display snapshot cadence for the same physical time stepping.
- Existing phase bounds, conservative repair, pressure projection, height-function coverage, adaptive capillary/viscous/convective timestep and unstable-solution guards remain intact. The solver limits the benchmark to 3 s.

## Verification results

Production calculations, reference TP2D time series sampled at the same 121 time points. Relative discrete L2 error = sqrt[Σ(q−q_ref)²/Σq_ref²]. No interpolation of the reference sample was required.

| Grid | Circularity L2 | Centroid L2 | Mean rise L2 | Peak rise (m/s) | Peak time (s) | Min circularity | Min time (s) | y(3) (m) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| TP2D finest (table V) | — | — | — | .2417 | .9213 | .9013 | 1.9041 | 1.0813 |
| 48×96 | 0.493303% | 0.410684% | 2.087102% | .2410854 | .950000 | .8984615 | 1.999115 | 1.0897107 |
| 80×160 | 0.398037% | 0.403926% | 1.610783% | .2418319 | .943679 | .9068105 | 1.911208 | 1.0887346 |

Refinement decreases all three complete-trajectory relative L2 errors. Final-center bias remains ~0.7–0.8%; peak velocity errors are ~0.05–0.25%. Minimum circularity errors ~0.3–0.6%, occurrence time better on fine grid. These discrete tests do not claim that every individual scalar converges monotonically or establish universal order. Final circularity .92739 and .92218 versus TP2D .920648.

Both ran to 3 s with stable projection, bounded volume fractions, maximum sampled gas-relative area error <6e−13, max sampled RMS divergence <1.6e−9 s⁻¹; min sampled HF coverage 92.0% and 98.78%; max contour-area mismatch relative to integrated gas area .825% and .338%, respectively. The 48×96 grid is the faster default and the 80×160 fine option yields more accurate overall trends. The coarse 24×48 mesh was explored but had severe shape error (min contour circularity ~.725, HF coverage as low as ~59%) despite conserved mass, and is not enabled. Intermediate 40×80 mesh had an inaccurate time of min circularity (~2.56 s, reference ~1.9 s), and is not offered. No result is artificially snapped to the published reference.

## Reproducibility and limits

Run `node tools/test-cfd-studio-hysing.cjs` for complete 48×96 test with independent face-field mass/divergence and gas weighted velocity/centroid verification, and `--full` for both grids, complete time-series errors and refinement. It asserts fixed physical parameters, permitted meshes, strict t=3 cap, relative time-series errors <1.5% circularity, <1% center, <3% velocity; stable/bounded phase and all impermeable normal faces. Surface tension and viscous wall limits are maintained. The finer grid can require substantially more physical timestep computation on slower devices.

The gas-pocket benchmark **case 2 is not enabled**. Its density ratio 1000, surface tension 1.96 and expected thin films/breakup require separate geometry, curvature, grid and convergence verification; the original publication itself reports discrepancies in breakup. The current positive result applies only to the exact reference case 1, not to arbitrary water–air rise, wetting, coalescence, or three-dimensional industrial simulations.

## Interactive CFD Studio 5.2.0

The dedicated Hysing I card uses fixed physical settings and boundary conditions, with only verified 48×96 and 80×160 meshes selectable. The new UI shows trajectories from the solver snapshots alongside the authors' exact sampled TP2D CSV (121 rows), individual published extrema of the three groups from Table XII, and live diagnostics. The two CSV downloads are distinct (sampled browser solution versus sampled reference). No synthetic reference time series or external library is used; the 121 reference rows are served locally and loaded on demand. Numerical extrema are evaluated in the solver independently of browser snapshot cadence; circularity uses the conserved gas area and reconstructed α=0.5 contour perimeter. Browser UI case changes restore prior ordinary VOF fluid settings. Data/parameters are included in the case export and import validator.

Browser QA in Chrome: 28 language/viewport combinations (all seven languages × 320, 375, 768 and 1440 CSS px), 28 successful runs, 392 formula renderings, no layout errors or missing runtime translations. Full PT mobile-width run at 48×96 reached t=3, y=1.08968 m, Vmax=.241091 m/s, Cmin=.898289; EN mobile-width run at 80×160 reached t=3, y=1.08873 m, Vmax=.241834 m/s, Cmin=.906804. The slight difference from the controlled .025s numerical test is due to adaptive browser batching/shortened final time steps and contour sampling, not relaxed tolerances. Both verified downloaded reference path data and computed CSV availability; switching to ordinary bubble restores original water-air parameters/available grids. Static translation test: 425 pairs, zero missing/placeholder mismatch. Viewport tests are simulated; no physical device performance guarantee. To reproduce, copy tools/test-cfd-studio-hysing-browser.html to dist/qa-hysing.html temporarily, run against local preview, remove fixture prior to packaging.
5.2.1 visual review: expanded axis gutters and rendered subscript notation as SVG tspans; no solver change. Repeated all 28 language/viewport short-run checks (392 math renderings) after the graphic change, zero failures.
