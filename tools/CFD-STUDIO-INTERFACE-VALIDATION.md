# CFD Studio: gas–liquid interfaces — numerical verification and scope

## What the module solves

This is a separate two-dimensional, immiscible, incompressible, laminar **two-fluid** calculation, not an equilibrium map or a pre-rendered animation. A uniform Cartesian staggered MAC grid represents a closed, stationary no-slip rectangular tank, with unit out-of-plane depth. The liquid volume fraction is `α ∈ [0,1]`. The gas fraction is `1−α`; density and dynamic viscosity are piecewise mixtures:

- `ρ = αρL + (1−α)ρG`
- `μ = αμL + (1−α)μG`
- `∂α/∂t + ∇·(αu) = 0`
- `∂(ρu)/∂t + ∇·(ρu⊗u) = −∇p + ∇·[μ(∇u+∇uᵀ)] + ρg`
- `∇·u = 0`

The implemented method is explicit in time. The unsplit algebraic volume-fraction transport uses conservative donor-cell fluxes and a centred candidate; shared face flux-correction limiters maintain global fraction bounds. This is an algebraic **FCT-type VOF**, not piecewise-linear geometric VOF/PLIC. Centred corrective fluxes were retained rather than a more aggressive downwind candidate: on the tested dam-break configuration, the stronger alternative reduced the count of mixed cells but produced approximately twice the maximum speed and required many more steps. No claim of interface reconstruction accuracy is made.

The accepted liquid face flux is also used to construct each mixture-mass face flux,
`ρG u_f + (ρL−ρG) F_{α,f}`. Averaging adjacent face mass fluxes gives the mass fluxes of the dual staggered momentum control volumes. This phase-consistent advective update is conservative in flux form; velocities advance using the corresponding updated dual-volume densities. Viscous stresses include cross derivatives, with normal stresses at cell centres, shear stresses at corners and harmonic corner viscosities. Gravity is applied to vertical momentum.

The pressure projection uses the same arithmetic face density as the momentum control volume. In the scaled unknown `q=Δt p/ρL`, solve
`−∇·[(ρL/ρ_face)∇q] = −∇·u*` with homogeneous Neumann boundaries and a zero-mean pressure gauge. The MIC(0)-preconditioned conjugate gradient iteration uses absolute scale tolerance `10⁻⁹ Uref/Lmin × √N` and relative L2 tolerance `10⁻⁸`. The final true residual is checked before accepting convergence (same 5× final residual safeguard as the single-phase module). No pressure or velocity values are synthesized. Time steps are bounded by convective CFL 0.4, explicit viscous diffusion number 0.18 and a gravity scale `0.22 √(min(Δx,Δy)/g)`, plus combined and requested end-time limits.

A finite projection residual can introduce tiny fraction violations in pure cells. The code bounds and conservatively redistributes these roundoff-sized corrections, rejecting any raw bound excess >10⁻⁷ or global correction >10⁻⁸ times cell count. It separately records `maxBoundExcess`, `maxRawVolumeError`, and cumulative `roundoffRepair` (both area and relative area). The latter must remain negligible; near-zero corrected mass error alone is not evidence of accuracy. The tiny repair does not modify accepted fluxes, so density/dual momentum consistency is exact up to that reported correction.

## Presets and interpretation

- Dam break: water column touches left and bottom walls, width 0.30 tank length, height `fill × Ly`. The front is the rightmost bottom-row `α=0.5` location estimated by linear interpolation (null if none). This is a closed tank rather than an unbounded horizontal plane.
- Stratified: water lies below gas at height `fill × Ly`; an optional cosine perturbation has amplitude `perturbation × Ly`. For a flat interface the sub-cell fraction is exact; a perturbed interface uses eight midpoint samples of the local height.
- Buoyant gas pocket: a nearly circular gas region is initialized in an otherwise liquid-filled tank, centered at `(0.5Lx,0.25Ly)` with diameter `fill × min(Lx,Ly)`; its discrete initial fraction uses an 8×8 subcell area sample. Gas centroid follows all gas, independent of its topology.

Phase volume is computed from the discrete fraction, in m² per unit depth. Density ratio permitted is 1–1000; water/air at 20 °C (998.2/1.204 kg/m³, 0.001002/0.0000181 Pa·s) is about 829.1 and was exercised below. Grid dimensions up to 160 in either direction are accepted independently; a fine mesh is slower. These are numerical guards, not proof of model validity for all parameter combinations.

**Surface tension is not implemented**, and `σ≠0` is rejected. No curvature, contact-angle, wetting, film, phase change, compressibility, turbulence closures, interfacial turbulence, 3D breakup/coalescence or capillary equilibrium are resolved. A rising pocket is a zero-capillarity gravity-driven demonstration, not a validation of bubble terminal velocity or shape. The algebraic method can spread the interface across several cells. High-Reynolds water/air breakup or wall-impact details are resolution dependent; the model must not be used for engineering design, erosion loads, or physical safety decisions without independent verification and validation.

## Reproducible checks

Run:

```bash
node tools/test-cfd-studio-interface.cjs --full
```

The independent harness checks deterministic replay, snapshot isolation, input validation, exact requested time, no-gravity rest, equal-density no-buoyancy, hydrostatic pressure and rest, a non-grid-aligned interface, perturbed motion, three dam-break meshes, front refinement sensitivity, two buoyant-pocket meshes, and the maximum density ratio / tall fine geometry. At every sampled time the harness independently computes continuity from staggered faces, verifies impermeable wall fluxes, verifies the mixture density relation and volume, tests fraction bounds, and checks timestep numbers.

### Closed-tank hydrostatic analytical check

For the water/air flat stratified 2×1 m tank, 96×48 grid and `fill=.5`, integrate `dp/dy=−ρg` on each phase, with pressure continuous at the interface and the analytical mean subtracted. At t=1.2 s: absolute pointwise pressure error approximately **0.0001165 Pa** (Float32 published snapshot; analytical pressure variation several kPa); mean gauge error about 3.50×10⁻⁶ Pa; maximum speed 1.09×10⁻⁷ m/s; maximum fraction change 6.40×10⁻¹⁰; final divergence RMS 9.91×10⁻¹⁰ s⁻¹. This is a direct analytical equilibrium verification, not a claim of transient external validation.

### Water/air dam break: mesh sensitivity before the front reaches wall

2×1 m tank, initial column 0.6 m wide and 0.6 m high, no surface tension, no-slip closed walls. Rightmost α=0.5 bottom-row front, metres, at common requested physical times:

| Grid | t=0.1 s | t=0.2 s | t=0.3 s | t=0.4 s |
|---|---:|---:|---:|---:|
| 48×24 | 0.68203 | 0.92743 | 1.25619 | 1.62284 |
| 96×48 | 0.70377 | 0.96484 | 1.30138 | 1.68227 |
| 160×80 | 0.71398 | 0.97849 | 1.31732 | 1.70483 |

The numerical front moves consistently and differences shrink between these sampled meshes. The 48×24 and 96×48 cases were also advanced through the first wall impact and reflected waves to t=1.2 s. These observations are **internal numerical sensitivity and conservation checks**, not a formal grid-independence study or quantitative reproduction of published experiments. Martin & Moyce (1952) is cited as the experimental context for liquid-column collapse. Their apparatus, initial release and measurement definitions are not reproduced exactly here, and no experimental curve was fitted or claimed.

### Water/air buoyant pocket

1×2 m tank, initial pocket diameter 0.25 m, gas centroid y=0.5 m. At t=1.2 s:

| Grid | Gas centroid y (m) |
|---|---:|
| 24×48 | 1.25159 |
| 48×96 | 1.19446 |

Both cases preserve phase volume, keep the centroid near the tank symmetry axis, and exhibit gravity-induced rise; the two estimates differ by about 0.057 m. The method deliberately omits capillary forces, so this is a qualitative buoyancy and conservation verification, not a quantitative benchmark for a physical capillary bubble.

Additional sampled runs of the 48×24 dam-break and 24×48 pocket to 3 s remained stable; max raw fraction overshoots and repair are tracked rather than silently discarded. The fine-grid option can be significantly slower than the fast grid. In the full harness, final sampled phase volume errors were below 7×10⁻¹⁶, raw phase conservation errors below 1.1×10⁻¹⁴, largest relative cumulative roundoff repair below 3.74×10⁻¹⁰, and the largest sampled pointwise divergence across the dam grids was 3.55×10⁻⁶ s⁻¹; final RMS was at most 3.56×10⁻⁸ s⁻¹.

## Primary references (methodological context)

1. Harlow, F. H.; Welch, J. E. (1965). *Numerical Calculation of Time-Dependent Viscous Incompressible Flow of Fluid with Free Surface*. **Physics of Fluids**, 8, 2182–2189. https://doi.org/10.1063/1.1761178 (MAC background).
2. Hirt, C. W.; Nichols, B. D. (1981). *Volume of fluid (VOF) method for the dynamics of free boundaries*. **Journal of Computational Physics**, 39, 201–225. https://doi.org/10.1016/0021-9991(81)90145-5 (volume-fraction background).
3. Zalesak, S. T. (1979). *Fully multidimensional flux-corrected transport algorithms for fluids*. **Journal of Computational Physics**, 31, 335–362. https://doi.org/10.1016/0021-9991(79)90051-2 (multidimensional shared-flux limiting background).
4. Rudman, M. (1998). *A volume-tracking method for incompressible multifluid flows and large density variations*. **International Journal for Numerical Methods in Fluids**, 28, 357–378. DOI 10.1002/(SICI)1097-0363(19980815)28:2<357::AID-FLD750>3.0.CO;2-D (large density variation and consistent flux context; this implementation does not reproduce Rudman's refined-grid PLIC method).
5. Martin, J. C.; Moyce, W. J. (1952). *Part IV. An experimental study of the collapse of liquid columns on a rigid horizontal plane*. **Philosophical Transactions of the Royal Society A**, 244, 312–324. https://doi.org/10.1098/rsta.1952.0006 (experimental dam-break context, not a calibrated benchmark here).

The exact implementation is documented above and in the source; references establish scientific background, not a claim that their algorithms have been reproduced in full.

## Browser integration QA

All seven localizations (pt-BR, en-US, es-ES, fr-FR, de-DE, zh-Hans, ja-JP) prepared and executed a dam-break case to 0.02 s at four viewport widths (320, 375, 768, 1440 CSS pixels), with no horizontal document overflow and correct localized time and case labels. All three presets reached their requested target times in Chrome (dam break 0.4 s, bubble and stratified 1.2 s); the classic solver ran after switching modes. A/B dam-break captures on 48×24 and 96×48 used the same alpha color range [0,1] and time. Downloaded CSV and legacy VTK included a liquid_fraction field. Static and dynamic CFD translations passed the key and placeholder checks. These tests are browser smoke checks, not experimental validation or tests on every physical device.
