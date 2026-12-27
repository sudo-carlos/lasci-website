# CFD Studio 5.0, stage 1: hybrid geometric PLIC–FCT

## Method and scope

The new opt-in transport method preserves the V4.1 algebraic FCT mode as the default. It adds genuine piecewise-linear interface construction (PLIC) to per-cell, per-face geometrical flux calculation, combined with the existing unsplit bound-preserving FCT limiter:

1. In each mixed cell, a weighted Youngs gradient approximates the normal of the interface. Coordinates are normalized to the cell rectangle. The liquid is the half-plane n·x ≤ c.
2. For given normal n and cell fraction α, the position c is computed analytically by inverting the exact area of a square cut by a straight line. The area is evaluated by the piecewise cumulative distribution of the sum of two independent uniform coordinates, with signs handled by reflecting the coordinates. No iterative clipping or root solver is required.
3. For each normal face velocity, the donor-cell strip of width |u_f|Δt/Δx or |v_f|Δt/Δy is intersected with the reconstructed liquid half-plane. The resulting area is the geometrical candidate phase flux.
4. Simultaneous strips in multiple directions may overlap, so the candidate is not blindly applied: the donor-cell base and shared multidirectional FCT correction limit fluxes using receiving and donating capacity. The accepted shared face flux is conservative and bounded under the existing CFL condition. The code records the fraction of the absolute candidate correction accepted, not a percentage of liquid volume. The same accepted phase flux is used for mixture mass flux and dual-volume momentum convection, with the existing explicitly reported roundoff repair.
5. Existing variable-density pressure projection, gravity, viscous stress, surface force and adaptive timestep are unchanged.

This is a **hybrid PLIC–FCT** method, not a claim of fully geometrical multidimensional unsplit VOF, a Weymouth–Yue directional split, a geometrical PLIC boundary condition, or exact normal reconstruction for arbitrary cell patterns. The Youngs normal estimates direction; analytical inversion exactly preserves volume for the chosen direction. The interface contour in the renderer remains the numerical α field, rather than separately redrawing the reconstructed line in every cell.

Existing capillary restrictions remain: zero gravity for the isolated droplet; deformed droplet reaches at most 0.05 s and circular reaches 0.2 s. There is no new contact-angle model, capillary wave module or surface-tension-driven rising bubble in this first stage. No experimental validation is claimed. The two methods are selectable and their results can be captured and compared A/B, including mixed-cell count, accepted geometric correction, and conservation. Configuration JSON/share preserves the method; old configs without a method remain algebraic.

## Reproducible tests

Run `node tools/test-cfd-studio-plic.cjs --baseline` from checkout. The baseline switch uses preserved exact V4.1 solver source (2ac908fb) under tools/reference; no Git history is required. The existing interface, capillary, analysis and classical solver tests remain valid.

### Independent geometric reconstruction
The analytical inverse area and strip intersection are checked against an independent polygon clipper (Sutherland–Hodgman) and shoelace area on 10,000 deterministic arbitrary orientations/fractions, including nearly axis-aligned normals. Maximum area reconstruction error **3.33e−16**, maximum swept-strip area discrepancy **4.44e−16** (normalized cell area). This verifies geometric arithmetic, not the accuracy of Youngs normals for arbitrary interfaces.

### Prescribed vortex reversal: isolated advection
The unit square initially contains a circle of radius 0.15 centered at (0.5,0.75). Cell area fractions evaluated with 64-point vertical-strip quadrature. A prescribed MAC velocity is the discrete curl of ψ=sin²(πx)sin²(πy)/π, multiplied by cos(πt/2), t∈[0,2]. No-flux boundary and discrete velocity divergence ≤5.33e−15 s⁻¹. Forward flow deforms the circle, reversed flow returns to the initial configuration analytically. Both methods use identical donor-cell and FCT limiter, grid, time steps (about 0.15/N), initial fractions and velocity; only high-order candidate flux differs.

Error metric: relative L1 = sum|α_final−α_initial|/sum α_initial. Mixed cells: 0.001<α<0.999 at final time.

| Mesh | Algebraic error | PLIC–FCT error | Algebraic mixed cells | PLIC–FCT mixed cells | PLIC correction acceptance |
|---|---:|---:|---:|---:|---:|
| 32² | 36.381% | 5.908% | 282 | 36 | 99.809% |
| 64² | 24.791% | 2.205% | 816 | 75 | 99.868% |
| 96² | 19.490% | 1.376% | 1507 | 108 | 99.872% |

Relative phase volume error ≤1.14e−14; bounds errors ≤2.22e−16. PLIC–FCT decreases final L1 relative to algebraic FCT by 83.8%, 91.1% and 92.9%, respectively. Both errors decrease with refinement; no universal order claim. Pure advection costs about 1.6–2.8 times more per prescribed step on this Node runtime, which is expected for geometry; coupled solver time also includes pressure solution. These are machine-dependent timings, not browser performance guarantees.

### Coupled water–air smoke/verification gates
Density ratio 829.07, standard water–air viscosities. Dam break, rising gas pocket and perturbed stratified surface (σ=0) on 48×24 / 96×48 landscape grids, and 24×48 / 48×96 bubble grids, to 1.2 s. All remain finite, stable, bounded and conservative; max final |relative volume error| <2e−15; maximum final divergence RMS ~1.28e−8. Dam front reaches wall by 1.2 s on these PLIC grids; gas centroid rises from 0.5 m to 1.3653/1.3599 m. These dynamics differ from the diffuse algebraic result and are not independently validated against experiments.

Circular capillary droplet (R=0.01 m, water–air, σ=0.072 N/m, g=0), analytic Δp=7.2 Pa; at 48², t=.01s, pressure jump 7.223056 Pa, max speed 4.20773e−5 m/s, height coverage 100%. On 96² the pressure jump is 7.205394 Pa, maximum speed 9.07093e−6 m/s (error 0.0749%). Deformed drop d=.2 at .05s, aspect 1.22244 (48²) and 1.21688 (96²), 100% height-function coverage, compared with algebraic FCT aspect 1.21535/1.21366 and 69.62/65.90% coverage, respectively.

**Exploratory only, not enabled for users:** An in-memory build with extended deformed-drop horizon to .25s retained 100% height-function coverage, stable solution, plausible oscillation and aspect histories on both grid sizes (48²: 1.2224, .8700, .7130, .7927, 1.0886; 96²: 1.2169, .8579, .7056, .7983, 1.1169 at .05, .10, .15, .20, .25s). This is promising but not a frequency/decay-rate validation. A later dedicated gate should compare small-amplitude capillary eigenfrequency and damping with planar analytic reference, refine timestep and mesh, and consider confinement. The production API and UI retain V4.1 horizon.

## References and attribution
- Rider, W. J.; Kothe, D. B. (1998). *Reconstructing volume tracking.* JCP 141, 112–152. DOI 10.1006/jcph.1998.5906.
- Weymouth, G. D.; Yue, D. K. P. (2010). *Conservative volume-of-fluid method for free-surface simulations on Cartesian-grids.* JCP 229, 2853–2865. DOI 10.1016/j.jcp.2009.12.018.
- Popinet, S. (2009). *An accurate adaptive solver for surface-tension-driven interfacial flows.* JCP 228, 5838–5866. DOI 10.1016/j.jcp.2009.04.042.
- Pilliod, J. E.; Puckett, E. G. (2004). *Second-order accurate volume-of-fluid algorithms for tracking material interfaces.* JCP 199, 465–502. DOI 10.1016/j.jcp.2003.12.023.

References motivate the geometrical reconstruction and transport approach; the implementation is an original hybrid method, not a reproduction of those authors' algorithms. The reported computations are generated by this implementation and never presented as laboratory measurements.

## Browser integration

- Seven languages at 320, 375, 768 and 1440 CSS-pixel iframe widths: 28 combinations, successful coupled PLIC execution, no horizontal document overflow.
- At t=0.4 s on the 48×24 dam break, same case and grid, the algebraic and PLIC–FCT captures reported 181 and 49 mixed cells respectively, both liquid areas 0.36 m²; shared color scale α=0–1. Front positions 1.62281 and 1.63974 m; these are computed sensitivities, not experimental validation.
- The PLIC deformed drop (d=20%, sigma=0.072 N/m) reached t=0.05 s, shape ratio 1.2224, height-function coverage 100%.
- Browser export JSON preserved transport and the geometric correction statistic; a shared link reopened in the same case with PLIC selected.
