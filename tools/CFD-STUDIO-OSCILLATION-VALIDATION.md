# CFD Studio 5, stage 2a — capillary oscillation verification

## Reference problem and derivation

The experiment is **planar 2D** (unit out-of-plane depth, equivalent to a cylindrical interface), not a spherical 3D drop. Let an initially circular liquid drop of radius R have a small perturbation η(t) cos(mθ) and let the unbounded liquid and gas be incompressible, inviscid and irrotational. For m≥2, the regular interior and decaying exterior velocity potentials solving Laplace's equation and matching normal interface velocity are

- φL = (R/m) η̇ (r/R)^m cos(mθ);
- φG = −(R/m) η̇ (R/r)^m cos(mθ).

The interface curvature perturbation is (m²−1)η cos(mθ)/R². Linear Bernoulli pressure jump gives −(ρL+ρG)R η̈/m = σ(m²−1)η/R², hence

**ω² = m(m²−1)σ/[(ρL+ρG)R³], f = ω/(2π), T = 2π/ω.**

This agrees with Stéphane Popinet's primary Gerris [inviscid planar oscillating droplet benchmark](https://gerris.dalembert.upmc.fr/gerris/tests/tests/oscillation.html), which reports the same two-density planar formula and explicitly distinguishes numerical damping. See Popinet (2009), DOI 10.1016/j.jcp.2009.04.042 for balanced-force surface-tension numerical methods. It is also consistent with the negligible exterior density limit derived in Aalilija et al. (2020), *On the analytical and numerical simulation of an oscillating drop in zero-gravity*, Computers & Fluids 197, 104362, DOI 10.1016/j.compfluid.2019.104362. Their analytical and numerical work treats planar and spherical geometry separately.

For m=2, the coefficient is **6**, not the spherical coefficient 8. In our benchmark, R=0.01 m, ρL=998.2 kg/m³, ρG=1.204 kg/m³, σ=0.072 N/m, giving f=3.308959589 Hz and T=0.302209795 s.

### Finite tank and viscosity

The actual CFD tank is a finite, square, no-slip container of side L=0.04 m. The unbounded inviscid expression is a **reference**, not its exact eigenvalue.

For an inviscid circular annulus with impermeable wall at radius B>R, exterior potential has form A(r^m+B^(2m)r^(−m))cos(mθ) to enforce ∂φG/∂r=0 at B. Normalizing at R adds a gas inertia factor F=(B^(2m)+R^(2m))/(B^(2m)−R^(2m)) to the unbounded formula: ρL+ρG F replaces ρL+ρG. For m=2, a circular wall of radius 0.02 m (inscribed in the square) yields F=1.133333 and f=3.308694 Hz; radius 0.028284 m (circumscribed) gives F=1.031746, f=3.308896 Hz. These circular proxies shift frequency by just −0.0080% and −0.0019% relative to the unbounded result because exterior density is small.

For a prescribed normal interface velocity, potential flow minimizes kinetic energy among divergence-free, impermeable fields. One may extend the velocity of a smaller impermeable container by zero outside its wall, preserving weak normal continuity; therefore exterior added kinetic energy of a fixed trial mode is bounded by the energies in inscribed and circumscribed circles. However, a square can couple angular modes, and its no-slip viscous walls differ from the inviscid circular wall. Consequently the circular proxy frequencies are **not asserted as exact square eigenfrequency bounds**. They show why the exterior *inviscid* confinement effect is small for this particular density ratio.

A leading-order bulk dissipation estimate can be derived by evaluating the Newtonian strain dissipation on the unbounded potential fields. Their kinetic energy is K=(1/2)Mη̇² with M=πR²(ρL+ρG)/m. Integrating 2μD:D over the two domains gives P=4π[(m−1)μL+(m+1)μG]η̇². Thus the approximate amplitude-decay parameter of a damped oscillator is β_bulk=2m[(m−1)μL+(m+1)μG]/[(ρL+ρG)R²]. For m=2, μL=0.001002 Pa·s, μG=0.0000181 Pa·s, β_bulk≈0.04228 s⁻¹; f remains nearly inviscid under this weak-damping approximation.

This estimate neglects the viscous layers associated with tangential velocity/stress continuity, viscous wall conditions, and numerical momentum diffusion. It is **not** an exact damping reference for the coupled finite square. For a weak-viscosity, clean planar drop in vacuum, see the primary work Rush & Nadim (2000), *The shape oscillations of a two-dimensional drop including viscous effects*, Engineering Analysis with Boundary Elements 24, 43–51, DOI 10.1016/S0955-7997(99)00037-5. A finite, two-viscous-fluid damping validation requires an appropriate independent benchmark or eigenvalue computation. No spherical Lamb damping formula has been used here.

## Numerical observable

The initially elliptical shape preserves area, with semiaxes R(1+d), R/(1+d). Define the signed quadrupole from discrete area moments about the fixed tank center:

Q = (Mxx−Myy)/(Mxx+Myy), Mxx=Σα(x−L/2)^2, Myy=Σα(y−L/2)^2.

Q>0 is horizontal elongation; Q<0 is vertical elongation. The relative perturbation d is not Q itself. Q is recorded in the solver at **every physical step**, independent of the worker snapshot/batch cadence. First negative and positive extrema are detected after respective sign changes, using a local quadratic interpolant with unequal timestep support. Measured full period is time from initial release at rest to first subsequent positive maximum; independent estimate is twice the separation of consecutive zero crossings. Effective decay rate is ln(Q0/Qfirst-positive)/T. This is measured one-cycle amplitude loss, incorporating physical and numerical dissipation; it is not a validated material damping coefficient.

## Frequency gate (independent exploratory runs before enabling)
V5.0.3 hybrid PLIC–FCT solver, water–air properties above, d=5%, 4 cm square, fill=50%, gravity=0. Original numerical operators/tolerances unchanged; only the exploratory test horizon was temporarily extended in memory to 0.35 s. Q sampled every 0.005 s; period from a local quadratic fit. The table lists independently obtained data (subsequent production per-step diagnostics differ slightly due to sample/step timings).

| Grid | Period (s) | Frequency (Hz) | Frequency error vs inviscid | Effective decay (s⁻¹) | Initial Q | First positive Q |
|---|---:|---:|---:|---:|---:|---:|
| 48² | 0.308578 | 3.240671 | −2.064% | 0.07987 | 0.097138 | 0.094773 |
| 96² | 0.304551 | 3.283522 | −0.769% | 0.06686 | 0.097169 | 0.095211 |
| 128² | 0.303862 | 3.290972 | −0.544% | 0.06996 | 0.097244 | 0.095198 |

All completed 0.35 s stable; height-function curvature coverage 100% at every sample. Maximum sampled relative phase volume error 1.14e-15; maximum sampled RMS divergence 1.31e-8 s⁻¹; maximum raw alpha bound exceedance 1.46e-12, repaired by existing conservative roundoff procedure. Frequency approaches the independent 2D inviscid expression with refinement and satisfies the gate: <3% relative period error, stable complete cycle, conserved phase and high curvature coverage. Effective damping varies with mesh and is greater than the bulk estimate; it is **not** quantitatively validated.

Sensitivity checks:

- Reduced initial deformation d=2% on 48²: T=0.307620 s, f=3.250766 Hz, effective decay 0.04060 s⁻¹, HF 100%. Demonstrates near-linear frequency trend; not used to expand the permitted benchmark configurations.
- Halved capillary timestep coefficient from 0.25 to 0.125 in an in-memory copy, 48² d=5%: f=3.241560 Hz, T=0.308493 s, β_eff=0.08004 s⁻¹, HF 100%, compared with production physical-step diagnostics f=3.240778 Hz, T=0.308568 s; frequency difference 0.0241%. Numerical operators/tolerances untouched.
- Extended algebraic FCT, d=5%: 48² stops at 0.170848 s, 96² at 0.112998 s with existing curvature-coverage guard. The previously verified 0.05 s deformed-drop horizon is retained for algebraic FCT.
- Circular equilibrium water–air PLIC, t=0.01 s, same grids: pressure error 0.3202%, 0.07492%, 0.04445%; maximum spurious speed 4.20773e-5, 9.07093e-6, 5.02723e-6 m/s on 48², 96², 128² respectively, all HF coverage 100%. These decrease with refinement. In the deformed drop, peak speeds of about 0.009–0.010 m/s strongly exceed static parasite levels, but the moving velocity is a physical+numerical field and cannot be identified as spurious velocity. Existing pressure-jump, volume, curvature and stability indicators are retained.

## Production restrictions and reproducibility

Only exact benchmark config — PLIC, water-air properties, d=.05, fill=.5, σ=.072 N/m, zero gravity, 0.04 m square, equal grid dimensions 48/96/128 — permits 0.35 s. No other deformed drop exceeds 0.05 s; circular remains capped at 0.2 s. All guards and timestep restrictions are unchanged. No long dynamic validation at other properties, deformation amplitudes, radii, capillary waves or rising bubbles.

`node tools/test-cfd-studio-oscillation.cjs` checks the exact benchmark, cadence-independent diagnostic reproducibility at 48², and strict invalidation of horizon when any specified property differs. `--full` additionally computes the entire verified interval on 96² and 128², requiring frequency convergence and conservative, bounded stable results. Fine 128² simulation takes more physical computation than coarse; all execution remains in worker.

Snapshot field `interfaceStats.oscillation` is available for PLIC deformed droplets with σ>0 and includes signed quadrupole, inviscid reference frequency/period, approximate bulk-viscous decay reference, eligibility/horizon, independently measured period/frequency/zero-crossing period, effective damping, and first extrema (null until detected). The analytic frequency is a reference, not the forcing or source of the animation; every frame and measured diagnostic comes from numerical Navier–Stokes calculation.

### Final production run (all gates passed)

The actual solver with strict horizon and physical-step measurement was run using `--full` (not the temporary horizon override).

| Grid | Steps | Period (s) | Frequency (Hz) | Effective decay (s⁻¹) | Two-crossing period (s) | Min sampled HF | Max sampled relative volume error |
|---|---:|---:|---:|---:|---:|---:|---:|
| 48² | 1239 | 0.308567834 | 3.240778488 | 0.079750698 | 0.308673401 | 100% | 1.01e-15 |
| 96² | 3503 | 0.304551406 | 3.283517925 | 0.066974176 | 0.304645423 | 100% | 1.64e-15 |
| 128² | 5392 | 0.303863227 | 3.290954317 | 0.069950420 | 0.303913537 | 100% | 1.56e-15 |

The full production suite passed cadence invariance, strict horizon, spatial convergence and conservation gates. Maximum sampled RMS divergence over all production runs was 1.91e-8 s⁻¹. Existing capillary `--baseline` and PLIC `--baseline` suites passed, including bitwise identical prior algebraic snapshots.

## Interactive preview 5.1.0

A one-click preset loads the exact verified configuration on 48² (other two grids selectable). The UI uses the same parameter gate as the solver, reverts the capillary horizon when parameters change, and reveals the display only for the verified configuration. The normalized Q/Q₀ trace comes from received solver snapshots (bounded history); the dashed comparison is cos(2π f₀t), explicitly labeled inviscid, planar, unbounded. The measured frequency/period and effective decay come directly from the solver's internal physical-step extrema, not display cadence. A CSV exports the sampled curve; JSON and captures retain solver diagnostics. No external script or package.
Browser QA: all seven languages × 320, 375, 768 and 1440 CSS px, 28 runs without errors or overflow/missing runtime keys; complete 48² cycles on PT and EN mobile-width views both reached .35 s, frequency 3.24078 Hz, period .308568 s. Swapping to algebraic restored the .05 s horizon and hid the benchmark panel. Static translation checker: 388 pairs, zero missing or placeholder mismatches. These are simulated viewports in Chrome, not a physical-device speed guarantee.
MathML: 49 language/viewport combinations, 539 formula instances, all native horizontal MathML with no overflow; previous card styles preserved. Reproduction browser fixture tools/test-cfd-studio-oscillation-browser.html can be temporarily copied to dist/qa-osc.html; remove it before deployment.
