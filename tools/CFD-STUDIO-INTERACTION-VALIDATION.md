# CFD Studio — symmetrical pre-contact pair interactions

## Verified numerical scope

A dedicated planar two-phase **pre-contact approach** case models two initially circular liquid inclusions ("drops") in the lighter phase, or two circular gas inclusions ("bubbles") in the denser liquid. This is not a simulation of molecular film rupture, physical coalescence, breakup, entrainment, or an empirical collision-regime prediction. In particular planar circles represent unit-depth cylinders rather than spherical 3D droplets.

Fixed geometry and physical properties: closed 0.048 × 0.024 m rectangular no-slip tank, radius R=0.005 m, centers (0.016,0.012) and (0.032,0.012) m, initial nominal gap 0.006 m. Gravity zero. The phases are **idealized**: ρL=1000 kg/m³, ρG=100 kg/m³, μL=.005 Pa·s, μG=.0005 Pa·s, σ=.072 N/m. Density/viscosity ratio 10, not literal ambient air and water. Equal-sized inclusions, opposing motion along x, zero nominal impact parameter. The PLIC–FCT variable-density MAC solver and CSF force are the same operators as previous experiments, with no new forcing after initialization.

The exact case config `caseId:'interaction'`, `vof.interactionPreset:'drops'|'bubbles'`, `vof.impulseSpeed:.08`, `vof.fill:5/12` (diameter/tank height), `vof.perturbation:0`, `vof.transport:'plic'` admits only 96×48 and 160×80 meshes (square cells, radii ~10 and 16.7 cells respectively) and the fixed parameter values above. No obstacles, gravity, additional turbulence or arbitrary material settings. Planned horizon 0.06 s for drops and 0.12 s for bubbles, with earlier resolution stop.

## Physical initial condition and measurable guard

Each circle's phase fraction is evaluated by analytic circle–cell area intersection, not sampled pixels. The two phase inclusions do not overlap. To generate a conservative, divergence-free impulsive initial velocity field, define a scalar streamfunction at grid vertices

ψ = U₀ (y−yc) [B(rL)−B(rR)], U₀=.08 m/s,

where rL,rR are distances from the two centers and B is 1 up to radius r0=.0055 m, zero beyond r1=.0078 m, and smoothly transitions between via 1−z³(10−15z+6z²), z=(r−r0)/(r1−r0). A discrete curl (u=∂ψ/∂y, v=−∂ψ/∂x) on MAC faces has exactly zero discrete divergence up to roundoff and zero wall normal velocities. Phase velocities start nearly uniform ±.08 m/s, while the surrounding carrier has a smooth oppositely signed vortical taper (peak local speed ≈.385 m/s). Thus the initial velocity field is explicit, **not a uniform imposed stream after initialization**. Subsequent velocities, deformation and gap come solely from solving the numerical momentum, pressure and VOF equations. Initial pressure is the solver's zero gauge field; the first projection establishes the pressure response. The total initial mixture impulse cancels by symmetry. Both presets use the same initial velocity field; the dispersed phase and its surrounding phase are interchanged, so their initial kinetic energies are not equal.

Using nominal dispersed relative phase speed 2U₀≈.16 m/s, diameter .01 m and liquid density, an illustrative liquid-density Weber number is We≈3.56. The solver reports the value computed using initial integrated dispersed phase mean velocity, not the evolving local peak velocity. It is a dimensional indicator, **not a 3D collision-regime classifier**.

Let φ be the dispersed phase fraction: α for drops, 1−α for bubbles. Each half of the symmetric tank is used to integrate the dispersed centroid and mean x velocity. The nearest positive separation is estimated independently for each horizontal row by linearly interpolating the φ=.5 threshold crossings at the right edge of the left body and left edge of the right body, then taking the minimum. For mirror-symmetric bodies this row-wise horizontal gap is the relevant nearest separation. It is a **grid-dependent contour estimate**, not a subcell thin-film thickness measurement.

At every physical step, if the estimated gap is at most three horizontal grid spacings, the solver stops further numerical evolution, preserving the stable last snapshot if no numerical guard failed. The dynamic `horizonS` becomes that stop time, `contactGuard:true`, `stable:true`, and future step requests do not advance. Pressure, phase-volume, CFL, and height-function failure guards remain active; a numerical failure is not reclassified as a clean precontact stop. The final finite-step sample can lie just below three cells, but the verified gap remains strictly positive. This stop is deliberately **before the two φ=.5 components merge**; physical films and rupture are not resolved on these grids.

## Verification and references

Droplet collision regimes depend on ambient phase properties, relative velocity, impact parameter, surface tension, viscosity and intervening film. See J. Qian and C. K. Law (1997), *Regimes of coalescence and separation in droplet collision*, JFM 331, 59–80, DOI [10.1017/S0022112096003722](https://doi.org/10.1017/S0022112096003722) (primary experiments). Film formation for colliding bubbles can require adaptive grids resolving micron-to-nanometer scales: W. Yang, T. Li, Y. Tang, X. Zhu, Z. Zhang, Q. Liu, N. G. Deen (2025), *Liquid film formation during bubble collision: A direct numerical simulation study*, Chemical Engineering Science 309, 121428, DOI [10.1016/j.ces.2025.121428](https://doi.org/10.1016/j.ces.2025.121428) (primary DNS). Balanced-force methodology context: Popinet (2009), *An accurate adaptive solver for surface-tension-driven interfacial flows*, JCP 228, 5838–5866, DOI 10.1016/j.jcp.2009.04.042. These studies motivate the distinction between pre-contact hydrodynamic approach and thin-film rupture; the present setup does not reproduce their quantitative experimental or adaptive DNS outcomes.

The numerical checks below test conserved area, near-zero net mixture momentum, symmetry, bounded liquid fraction, divergence, positive gap and two distinct threshold components, and convergence/reproducibility over common times. They are not physical experimental validation. Total mixture momentum per unit depth is measured as ∫ρu dA, ∫ρv dA (units kg·m/s per m). The normalized momentum residual is |P|/(ρ_disperse A_initial U₀), which is a stricter measure for the lighter dispersed bubbles. Because the finite no-slip walls can exert forces, conservation of arbitrary net momentum is not asserted; near-zero net impulse follows the symmetric geometry/initial data. Symmetry error is max(Σ|φ−φ_xmirror|,Σ|φ−φ_ymirror|)/(2Σφ).

### Numerical comparison at same physical times

| Preset | Grid | Common time (s) | Gap (mm) | Centroid separation (mm) | Left mean phase velocity (m/s) |
|---|---|---:|---:|---:|---:|
| Drops | 96×48 | .025 | 2.548125 | 12.130075 | .07338444 |
| Drops | 160×80 | .025 | 2.452619 | 12.112570 | .07434283 |
| Bubbles | 96×48 | .060 | 2.808206 | 10.971404 | .01923863 |
| Bubbles | 160×80 | .060 | 3.048016 | 11.274828 | .01465272 |

Common-time gap differences are .0955 mm for drops (about 3.9% relative to the finer gap) and .2398 mm for bubbles (about 7.9% relative to the finer gap); centroid separation differences .0175 mm and .3034 mm. This demonstrates same approach tendency and quantifies residual resolution effects, **not** grid-independent film drainage or a converged collision time. The final resolution thresholds depend on grid spacing, so final stop times/gaps are intentionally not compared as physical contact times.

### Independent full-horizon preliminary solver gates

| Preset | Grid | Actual stop time (s) | Positive gap at stop (mm) | Gap in cells | Height curvature coverage at stop |
|---|---|---:|---:|---:|---:|
| Drops | 96×48 | .033492 | 1.481689 | 2.963 | 90.24% |
| Drops | 160×80 | .038242 | .875357 | 2.918 | 92.54% |
| Bubbles | 96×48 | .088623 | 1.474834 | 2.950 | 80.00% |
| Bubbles | 160×80 | .095380 | .898141 | 2.994 | 86.36% |

All four reached the resolution guard with positive gap and stable solver. Initial nominal gap 6 mm reduced by approximately 75–85% depending on grid. Sampled absolute phase area relative errors remained at roundoff level (~1e−15 for drops, ~1e−13 for bubbles), x/y symmetry errors ≤~2e−7, normalized net momentum residual ≤~2e−6 and RMS divergence ≤~5e−8 s⁻¹ during the sampled tests. Larger bubble-area relative roundoff reflects subtraction of the larger carrier volume from the domain, not physical gas loss.

## Reproducibility and user-facing limits

Run `node tools/test-cfd-studio-interaction.cjs --full --baseline` to independently recompute staggered continuity, impermeable walls, phase area, phase centroids/velocities, symmetry, momentum and count the two 4-connected φ≥.5 bodies at every sampled batch. Tests enforce fixed physical inputs and mesh restrictions, exact graceful guard/horizon behavior, no advancement after stop and batch-independent diagnostics. Common-time two-grid comparison uses .025 and .06 s. `--baseline` checks all 12 prior VOF test configurations (old algebraic/PLIC cases, Hysing and three waves) bitwise against approved 5.3 solver commit 4acea76.

This is an intentionally narrow first step for interactions. No mixed drop–bubble–free-surface case, unequal diameters, oblique impacts, wetting, surfactants, film lubrication subgrid closures, contact, coalescence or breakup prediction is released. The planar geometry and idealized material properties should be visible in the UI. The gap stop threshold of three cells is a numerical resolution protection, not a physical critical film thickness. No animation fakes the approach: all images/fields are solver snapshots.

### Formal production test with common-time checkpoints

The full test also aligns both grids at exact common times before continuing to their guard. Shortening a step to the common checkpoint changes the last guard sample by a small fraction of a timestep, so the formal numbers below differ slightly from uninterrupted preliminary runs. This is expected, not a changed stop criterion.

| Preset | Grid | Stop time (s) | Positive gap (mm) | Gap (cells) | Min sampled HF | Steps |
|---|---|---:|---:|---:|---:|---:|
| Drops | 96×48 | .033407464 | 1.497958 | 2.995916 | 90.70% | 243 |
| Drops | 160×80 | .038195604 | .880969 | 2.936564 | 92.42% | 597 |
| Bubbles | 96×48 | .088392419 | 1.485487 | 2.970974 | 80.00% | 642 |
| Bubbles | 160×80 | .095423150 | .884891 | 2.949635 | 86.36% | 1490 |

Full formal suite passed on all four combinations: exactly two connected dispersed-phase threshold bodies at every sampled batch (no numerical merger), independently recomputed phase area/centroids/mean velocities/momentum/symmetry/staggered divergence, guard with positive gap and stable solver, no-op after stop, exact batch-16 vs batch-23 reproducibility at 96×48, common-time two-grid comparison, and bitwise identity of all twelve previous VOF configurations. Max absolute relative phase area error 2.89e−15 drops and 2.58e−13 bubbles; max symmetry error 5.43e−7, max normalized momentum residual 2.18e−6, max RMS divergence 4.12e−8 s⁻¹. The only result enabled is the verified pre-contact interval.
