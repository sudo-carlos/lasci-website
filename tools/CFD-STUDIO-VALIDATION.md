# CFD Studio v1 — independent numerical verification
**Scope:** deterministic local regression and numerical benchmark checks of `dist/cfd-studio-solver.js` (v1.0.0). Tested solver SHA-256: `3c781a96228a64e8b31a36dea9da92179eec0b15d25fb538d028997d9de92688`. This is an educational 2D laminar solver; this note is **not** a general validation, a certified CFD procedure, or an experimental validation.

## Reproduce
From the site checkout:
```bash
node tools/test-cfd-studio.cjs
node tools/test-cfd-studio.cjs --quick
```
The full script provides per-test machine-readable JSON and a final summary, with nonzero exit status on failure. It uses Node only, no network or external numerical libraries. All comparisons use the solver's returned fields, independently evaluated or sampled, not built-in reference answers.

## Governing conventions and limits
The implementation uses an incompressible Newtonian fluid with constant density and kinematic viscosity, staggered MAC velocity faces and Cartesian pressure cells, explicit first-order donor-cell convective fluxes, centered diffusion, and a compatible pressure projection using Jacobi-preconditioned CG. Coordinates are physical SI units; cell-center row index increases upward. The solver sets no penetration on wall-normal velocities; no-slip is enforced with tangential ghost values, and a moving lid in the closed cavity. Open-domain pressure is zero gauge at the outlet, and transverse outlet velocity uses extrapolation. Pressure in the cavity has zero spatial mean. Geometry is represented by a binary cell mask (staircase approximation).

The initial open-domain field is not incompressible until its first pressure projection, because the inlet normal velocities are applied while much of the interior is initialized to zero. Continuity results below refer to advanced states, not the unprojected initial field.

## 1. Plane Poiseuille solution — analytic verification
Stationary parallel plates separated by H, with mean inlet velocity U and constant kinematic viscosity ν:
```
u(y) = 6 U (y/H) (1-y/H)
-dp/dx = 12 ρ ν U/H²
v(y) = 0
```
This follows by integrating the steady one-dimensional x-momentum equation with no-slip at both plates and enforcing the mean flow. [Caltech, C. E. Brennen, Couette and Planar Poiseuille Flow](https://brennen.caltech.edu/fluidbook/basicfluiddynamics/Navierstokesexactsolutions/couetteflow.pdf).

Test parameters: Lx=3 m, H=1 m, U=0.4 m/s (mean of parabolic inlet), ρ=1 kg/m³, ν=0.05 m²/s; Re based on H is 8 (not pipe diameter). Velocity sampled at x=2.1 m and each y cell center; pressure gradient estimated using cross-section-averaged pressures at x=0.75 and 2.25 m. Expected pressure gradient 0.24 Pa/m. The exact profile is continuous; the inlet profile is discretely normalized to the requested inlet flow, which accounts for some coarse-grid error. No wall endpoint values are added to lower errors.

| Grid | Final time (s) | RMS u/U (%) | Pressure-gradient error (%) | RMS div (s⁻¹) | Relative inlet/outlet flow mismatch |
|---|---:|---:|---:|---:|---:|
| 36 × 12 | 5.335253 | 0.694924 | 1.376166 | 3.960689×10⁻¹⁰ | 1.449198×10⁻⁹ |
| 72 × 24 | 4.317903 | 0.176845 | 0.347021 | 3.560780×10⁻¹⁰ | 4.354127×10⁻¹⁰ |

Both the velocity and pressure-gradient errors decrease with refinement by approximately fourfold. This is consistent with the centered viscous discretization in this highly simplified developed-flow limit; it **does not** establish second-order accuracy of the general method. The tested two grids and different cell-center sample sets are not a formal grid convergence index study.

## 2. Lid-driven square cavity — numerical benchmark at Re=100
Reference: U. Ghia, K. N. Ghia and C. T. Shin, 1982, *High-Re solutions for incompressible flow using the Navier-Stokes equations and a multigrid method*, J. Comput. Phys. 48(3), 387–411. [Original publication, DOI 10.1016/0021-9991(82)90058-4](https://doi.org/10.1016/0021-9991(82)90058-4), Tables I and II. The Re=100 centerline values were checked against the original tables reproduced in [this full-text copy](https://www.academia.edu/116476134/High_Re_solutions_for_incompressible_flow_using_the_Navier_Stokes_equations_and_a_multigrid_method); OCR sign/spacing ambiguities were cross-checked against the table column values. The reference is a numerical benchmark on a 129×129 grid, not measured experimental data.

Test parameters: Lx=Ly=1 m, lid U=1 m/s, ν=0.01 m²/s, ρ=1 kg/m³. The cavity has stationary lower and side walls, moving upper wall and no obstacles. RMS metrics compare the cell-centered interpolated u(x=0.5,y)/U and v(x,y=0.5)/U with the 15 interior values in Tables I/II; wall interpolation uses the known prescribed value and adjacent cell centers, not false insertion of matching wall values. Endpoint values at 0 and 1 are excluded from the RMS. Integration stops only after three successive sampled intervals meeting a nondimensional velocity rate-of-change criterion (RMS <2×10⁻⁴ and max <2×10⁻³, scaled by L/U², sampled at physical-time intervals ≥0.5 s, after t≥8 s), or the maximum target time 35 s. All listed runs met the quasi-steady criterion.

| Grid | Final time (s) | u RMS (% U) | v RMS (% U) | u max abs (% U) | v max abs (% U) | Final RMS div (s⁻¹) |
|---|---:|---:|---:|---:|---:|---:|
| 24 × 24 | 10.59221 | 1.824798 | 1.191406 | 3.067136 | 3.023266 | 2.479986×10⁻⁹ |
| 40 × 40 | 10.93689 | 1.064220 | 0.673901 | 1.848737 | 1.644910 | 2.955613×10⁻⁹ |
| 56 × 56 | 11.64461 | 0.727468 | 0.474392 | 1.275667 | 0.994283 | 3.484194×10⁻⁹ |

Both component errors decrease with grid refinement. The tests measure a limited centerline profile, not global error, secondary-vortex accuracy, or a full Richardson/GCI study. The first-order upwind scheme introduces numerical diffusion, especially at higher Reynolds numbers and near small obstacles. This comparison does not validate Re=400, 1000, turbulent flows or arbitrary geometries.

## 3. Other cases — conservation and stability smoke tests only
Three open test cases were advanced on 48×24 grids with Lx=2 m, Ly=1 m, U=0.5 m/s, ν=0.02 m²/s, ρ=1 kg/m³ and a uniform inlet, using the built-in obstacle/step geometry or unobstructed free domain. Re based on channel height is 25. These are **not** quantitative validation cases; no forces, recirculation-length benchmark, wall shear convergence, or Strouhal-number agreement is asserted.

| Case | Time (s) | Final RMS div (s⁻¹) | Relative inlet/outlet flow mismatch |
|---|---:|---:|---:|
| Obstacle | 4.049029 | 2.258180×10⁻⁹ | 3.092813×10⁻¹⁰ |
| Backward-facing step | 4.019813 | 1.644799×10⁻⁹ | 4.518494×10⁻¹⁰ |
| Free (empty geometry) | 4.119211 | 1.517283×10⁻⁹ | 7.801093×10⁻¹¹ |

The separate geometry test exercises editable circle, rectangle, triangle, and the step with parabolic flow; it independently recomputes face-flux divergence, closure of every solid and wall normal face, inlet flux and outlet flux. This checks a compatible projection and zero normal flow, not direct tangential no-slip accuracy (ghost values are not in the returned face field).

### DFG cylinder benchmark — reference for future work, not validated in v1
M. Schäfer and S. Turek, *Benchmark Computations of Laminar Flow Around a Cylinder*, 1996. [TU Dortmund original paper](https://www.mathematik.tu-dortmund.de/lsiii/cms/papers/SchaeferTurek1996.pdf); [Featflow DFG 2D-1 reference setup and values](https://wwwold.mathematik.tu-dortmund.de/~featflow/en/benchmarks/cfdbenchmarking/flow/dfg_benchmark1_re20.html).
The DFG 2D-1 steady setup requires Lx=2.2 m, Ly=0.41 m, D=0.1 m, cylinder center (0.2,0.2) m, ρ=1 kg/m³, ν=0.001 m²/s, a parabolic inlet with peak speed 0.3 m/s (mean 0.2 m/s), and no-slip walls/cylinder. Re based on mean speed and cylinder diameter is 20. Featflow high-order reference values: C_D≈5.5795352, C_L≈0.01061895 and front-to-back pressure difference ≈0.11752017 Pa. The Studio default geometry is not DFG geometry and staircase boundaries do not furnish validated surface forces. The correct geometry, boundary treatment, systematic mesh refinement, force integration and pressure probes must be implemented and compared before claiming DFG agreement.

## 4. Regression criteria and safeguards
- Deterministic equality of u, v, p, ω and mask for 10 steps in one batch versus 3+7 steps. Earlier returned snapshots do not mutate after advancing.
- Invalid grid sizes, domain sizes, density, viscosity, nonfinite speed, unsupported case/inlet, and disconnected fluid topology are rejected.
- Positive finite timestep, sampled CFL ≤1, and finite returned fields. Increasing viscosity and speed separately reduces the adaptive timestep.
- Independently recompute divergence and boundary flux from MAC faces; exact zero on closed normals. Fluid-cell pressure and velocity scaling tested for density change and for scaling U and ν together at constant Re.
- Regression gates (engineering tolerances, not experimental uncertainty): final normalized divergence RMS <1×10⁻⁶, max <1×10⁻⁵; relative flow mismatch <1×10⁻⁶; channel profile RMS <2% U and pressure-gradient error <3%; cavity u RMS <3.5% U and v RMS <2.5% U; refined errors must decrease.

## 5. Educational operating recommendation
Use the tested parameter combinations as starting points. For initial demonstrations, prefer Re_H ≤100 for open channels (H=channel height), Re_L ≤100 for the cavity, no thin gaps, and geometries that are well represented on the selected grid. The tests provide quantitative evidence only for plane Poiseuille at Re_H=8 and cavity at Re_L=100; the recommendation is deliberately conservative and is **not** a proven stability envelope. Warn users that Re>100 is outside the quantitatively tested cases (except unrelated reference literature); at Re>1000, make the high-Re/coarse-grid caution especially prominent. Physical units may vary at fixed Re, but too-small ν/high U, narrow passages, poorly resolved obstacle features, or long integrations can lead to inaccurate results or instability. A low pressure residual or divergence does not demonstrate mesh-independent momentum accuracy, physical laminar validity, nor engineering safety. Avoid using this model for design, turbulence prediction, industrial integrity or validation claims beyond the evidence.

## 6. Additional independent regression results
The full expanded run completed **16/16 checks**. At a common 30-step run density ×7 produced maximum velocity difference 1.82×10⁻¹² m/s and pressure difference after dividing by seven of 2.13×10⁻⁸ Pa. Doubling both U and ν produced zero displayed-array difference after appropriate U/pressure scaling, and halved elapsed physical time (0.840413947→0.420206973 s). The independent MAC-face audit reproduced the solver continuity and flux diagnostics within 10⁻¹² in its internal double-precision arrays. It checked 228 closed normals in a three-shape editable free case, 96 in the cavity and 314 in the backward step. After 30 steps, their independently computed RMS divergences were 3.64×10⁻⁹, 2.08×10⁻⁹ and 3.59×10⁻¹⁰ s⁻¹, respectively. All closed normal velocities were exactly zero. The pressure residual uses a combined relative and absolute stopping criterion; the relative number alone can be larger when the right-hand-side norm is very small even though post-projection divergence remains tiny.

Adaptive timestep experiment (30×15, Lx=2, Ly=1): at ν=.01 and U=.2, first Δt=0.05930309 s; increasing ν to .2 reduced it to 0.004336278 s; increasing U to 2 at ν=.01 reduced it to 0.01447654 s. Maximum first-step CFL of these comparisons was 0.65.

A brief 10-step grid-size smoke test (U=.1, ν=.001, ρ=1) verified the practical computation cost or continuity at larger UI meshes, **not** steady-state accuracy:

| Case / grid | Final RMS div (s⁻¹) | Wall-clock ms per solver step |
|---|---:|---:|
| Channel 96×48 | 9.71×10⁻¹¹ | 25.0 |
| Obstacle 160×80 | 4.45×10⁻¹⁰ | 115.4 |
| Cavity 80×80 | 4.15×10⁻¹⁰ | 36.1 |

Timings are specific to this Node process and machine; browser devices can differ greatly. Initial pressure projections may be particularly costly. A Web Worker and limited step batches are appropriate for interactive use; never infer real-time browser performance from this table.

## CFD Studio v2: analysis and time-matched comparison
The v1 numerical scheme is unchanged in unrestricted execution. Solver v1.1.0 adds an optional final physical time, clipping only the last adaptive time step. SHA-256 of the retested solver: `e075147c1d6baf6f8ab78e98d3da2b5d16cecf17c39c68ad40096767112f2bad`.
The full 16-case numerical regression suite passed again and reproduced the above benchmark metrics to the reported precision.

Run the nine additional v2 tests:
```bash
node tools/test-cfd-studio-analysis.cjs
python tools/check-cfd-i18n.py
```
The same plane channel case (Re=50 based on channel height, U=1 m/s, ν=0.02 m²/s, H=1 m) was integrated to a target t=0.517 s:
| Mesh | Steps | Final physical time (s) | RMS divergence (s⁻¹) |
|---|---:|---:|---:|
| 48 × 24 | 56 | 0.517 | 7.87×10⁻¹⁰ |
| 96 × 48 | 171 | 0.517 | 9.35×10⁻¹⁰ |

This is a check of target-time matching and continuity, not a new accuracy benchmark. A/B captures retain independent immutable solver snapshots and configuration; a shared color range spans both. Profiles use the closest cell-center row/column and omit solid cells. Pressure is relative to each case's gauge reference. Temporal probe samples record actual returned worker snapshots rather than every internal step; histories are bounded at 2,000 samples through thinning, without resampling or interpolating a fictitious signal. VTK legacy structured-point output uses 2D cell data, Cartesian SI spacing, velocity vectors, speed, gauge pressure, vorticity, and a binary solid mask. Configuration JSON restores geometry and parameters, not the transient solution.

Browser tests: capture and compare different meshes at the same target time; probe selection and trace; VTK/CSV/JSON download; reimport exported setup; capture and exact end-time messages in all seven languages. Exported profile CSV contained the current, A and B data (120 total rows at t=0.517 s); VTK contained 4,608 cell records. The 204 static/dynamic translation pairs were checked, with no missing keys or placeholder mismatch.

## CFD Studio v3: thermal transport and dilute particle tracking
The additional models are opt-in. Isothermal runs preserve the v2 MAC method, including the time cap.
The final solver SHA-256 is `5f2c600947c858f6e12886d8a65bcdcb48f9900f6f44cabb34f2b97f5d1deda2` (v1.2.0). Full baseline numerical regression: 16/16; v2 analysis: 9/9; v3 physics: 12/12. To reproduce:
```bash
node tools/test-cfd-studio-physics.cjs
node tools/test-cfd-studio-physics.cjs --quick
```

### Energy and buoyancy
The conserved dimensionless scalar θ=(T−Tc)/(Th−Tc) is advected by the projected staggered face fluxes; diffusion is centered and Dirichlet boundary values are a half-cell away. Solids are thermally insulated. In an open channel, the inlet/backflow temperature equals Tc and the bottom fluid-contact wall has Th, the top and obstacles are insulated, and outgoing scalar diffusion is zero. A closed cavity has hot left and cold right walls, with adiabatic horizontal walls. In natural convection the lid is fixed and a vertical acceleration gβΔT(θ−1/2) is applied at the vertical faces (Boussinesq). The interface prescribes Ra, deriving β from ν, α and ΔT; the reference velocity is the buoyant free-fall scale (diffusive ν/H when Ra=0). Bounds Ra≤10⁴, βΔT≤0.1 and reference Re≤200 keep this a didactic model. The scalar timestep limit accounts for diffusion and the Dirichlet stencil. The scalar is not artificially clipped; if its numerical bounds are exceeded the solver stops. Initial temperature in a cavity is linear between sidewalls; in an open domain it is uniform Tc.

Conduction test at Ra=0 obtained Nu=1 and the analytical linear T distribution to numerical precision. Forced heat transport was checked for stability, bounded temperature, solid masking and continuity, not quantitatively benchmarked against a forced-convection experiment.

**Reference:** G. de Vahl Davis (1983), *Natural convection of air in a square cavity: A bench mark numerical solution*, International Journal for Numerical Methods in Fluids 3, 249–264, [DOI 10.1002/fld.1650030305](https://doi.org/10.1002/fld.1650030305). Table V reports the hot-wall integral Nu₀ = 1.117 and 2.238 for Ra=10³ and 10⁴, respectively. We compare the same wall flux (not the domain mean Nu), at Pr=0.71, H=1 m, Tc=293 K, Th=313 K, with dimensionless final time αt/H²=0.6 and balanced hot/cold fluxes.
| Ra | Grid | ν (m²/s) | Final t (s) | Nu_hot | Relative error | RMS div (s⁻¹) |
|---:|---:|---:|---:|---:|---:|---:|
| 1000 | 24² | .02 | 21.3 | 1.137715740 | 1.8546% | 7.25e−10 |
| 1000 | 48² | .02 | 21.3 | 1.126751225 | 0.8730% | 7.37e−10 |
| 10000 | 24² | .006 | 71 | 2.302756411 | 2.8935% | 6.34e−10 |
| 10000 | 40² | .006 | 71 | 2.269780699 | 1.4200% | 6.23e−10 |

Hot/cold wall Nusselt disagreement <1e−7 at the final time. This only verifies the listed integrated heat-transfer metric; it does not establish full-field accuracy, experimental validity, or high-Rayleigh behavior. The first-order donor-cell method remains intentionally diffusive.

### One-way dilute particles
Each of the 64 point particles is released at t=0, either across the open inlet or on a regular distribution in the cavity. The carrier velocity is interpolated from fluid cell centers. The model integrates dv/dt=(u−v) F/τ + g(1−ρ/ρp), with τ=ρp dp²/(18ρν) and F=1+0.15 Re_p^0.687 (Schiller–Naumann), holding carrier velocity and F constant inside a limited particle substep. The local drag correction is reevaluated each substep. Position and velocity use exact exponential relaxation for those frozen terms; substeps bound path length to 0.23 cell widths and check midpoint and endpoint. The ideal perfectly sticking wall is represented by the staircase mask; impacts are not impact-resolved trajectories or a calibrated erosion/capture model. Particles are stopped if Re_p>1000, nonfinite, or the 512-substep budget is exceeded. The method does not exert forces back on the carrier, model particle collisions or resolve gas–liquid interfaces.
The test suite checks analytic frozen Stokes relaxation/settling, exact carrier-field equality with particles enabled/disabled for the same integration steps, particle accounting and mask checks, and explicit stopping above the drag correlation's range. No quantitative deposition validation is claimed.
The temperature field is available in CSV/JSON/VTK and probe/profile exports, and particle data in CSV/JSON. Case links encode only configuration JSON, not transient fields, and are validated on reopening. The seven localized pages were exercised in a browser with computed thermal and particle results. No third-party computation or new service is used.

## CFD Studio v3.1: guided workflow and performance audit
The current solver (v1.3.0) SHA-256 is `ca00030a419dc3f358e0f2e966bd2234e43a99cecaee97b633ac0bd892282ffa`. The reference v3 Jacobi-PCG solver used in this comparison is preserved as `tools/reference/cfd-studio-solver-v3.js` (SHA-256 `5f2c600947c858f6e12886d8a65bcdcb48f9900f6f44cabb34f2b97f5d1deda2`); it is not loaded by the website.

### Numerical optimization
Replace the diagonal Jacobi pressure preconditioner with a modified incomplete Cholesky LDLᵀ factor (MIC(0), dropped-fill compensation 0.97, positive-pivot safeguard). The static pressure operator and physical discretization are unchanged; factor construction occurs once per geometry, and triangular applications use precomputed coefficients. The original relative and scaled absolute pressure residual criteria, continuity checks, CFL/diffusion restrictions, thermal and particle integration and scalar precision remain unchanged. Matrix multiplication/dot and residual norm scans are fused to reduce redundant iteration work. All 37 existing numerical/analysis/physics regressions and five direct comparisons passed.

Reproduce the direct comparison (Node.js only):
```bash
node tools/test-cfd-studio-preconditioner.cjs tools/reference/cfd-studio-solver-v3.js 3
```
Each case warms up for 16 physical steps, then measures 96 steps in batches of four; three alternating repetitions, median timing. Host timings are not performance guarantees, and are not a benchmark of the browser UI.
| Case | Grid | Before (ms/step) | After (ms/step) | Speedup |
|---|---:|---:|---:|---:|
| Plane channel | 96×48 | 22.42 | 5.42 | 4.14× |
| Lid-driven cavity | 64² | 13.50 | 3.90 | 3.46× |
| Natural convection | 48² | 4.54 | 1.68 | 2.70× |
| Obstacle + thermal + particles | 96×48 | 16.99 | 5.86 | 2.90× |
| Free geometry | 96×48 | 20.23 | 5.05 | 4.01× |

Across the five comparisons, pressure iterations dropped substantially (for example, free geometry approximately 334 to 48). Maximum field differences relative to the v3 snapshots were under 6e−8 m/s for the velocity components and 1.5e−8 Pa for pressure; maximum vorticity difference 1.43e−6 s⁻¹. The tested temperature and particle arrays remained identical at the stored Float32 precision. The maximum sampled divergence was 2.73e−8 s⁻¹ and relative open-domain flux imbalance at most 2.98e−10. Fine-mesh stress checks also passed (160×80 channel, 128² cavity, 160×80 near-blocking obstacle passage); measured speedup varied approximately 2.6–5.1×, not a guarantee for arbitrary cases or hardware.

### Browser and interface
The first step now contains case cards, general settings, optional physics and geometry, a schematic preview, configuration save/import/share, immediate invalid-parameter feedback and explicit preparation. No worker is started for draft changes. The simulation view enables the run controls only after preparation; changing setup clears the current calculation but retains captured A/B cases. Direct dragging in the simulation remains immediate and restarts the case.

The worker's adaptive message batch increases from a maximum of 8 to 24 steps and removes a 16 ms inter-batch delay; internal numerical steps and exact end time are unchanged. Rendering only occurs when the field canvas is near the visible viewport, UI diagnostics are throttled during computation, and the expensive streamline rendering refresh is bounded to about 15 fps while running; the paused field is always rendered from its final snapshot. Browser observation at t=0.3 s showed 96×48 obstacle 1.717→0.675 s wall time (100 steps), and 96² cavity 7.360→1.880 s (188 steps). These are single interactive observations on the same cloud browser; the numerical harness above is the repeatable performance measurement.

The browser QA exercised the complete configure→prepare→run→capture workflow in all seven languages, compared A/B across changed setups, opened a generated case link as a draft, and tested invalid parameter handling and direct obstacle dragging. A same-origin local responsive fixture tested actual browser layout at widths 320, 375, 600, 768, 1024, 1440 and 1920 pixels (49 width/language combinations, zero horizontal overflow), plus expanded physics/geometry in all seven languages at 320 px and a real fluid/thermal/particle calculation in a 320 px iframe. The fixture was excluded from deployable source.
