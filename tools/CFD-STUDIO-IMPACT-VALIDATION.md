# Drop–pool impact: two explicitly separated planar numerical studies

## Conditions and physical scope

The existing variable-density MAC projection + conservative hybrid PLIC–FCT and balanced-force CSF integrates both phases, gravity and surface tension. A 36 × 24 mm planar tank (unit depth, **not** an axisymmetric spherical-droplet model) contains water-like liquid with density 998.2 kg/m³ and viscosity 0.001002 Pa·s, air-like gas with density 1.204 kg/m³ and viscosity 0.0000181 Pa·s, gravity 9.81 m/s², and surface tension 0.072 N/m. All four walls are impermeable/free-slip; the pool level begins at H=9 mm. Resolutions are 72×48, 96×64, 144×96 (0.50, 0.375, 0.25 mm cells); R=3 mm is the equivalent planar drop radius. The two fixed nominal impulse scales are U₀=0.3 or 0.5 m/s, corresponding to diameter-based nominal We = 7.4865 or 20.7958333. Only these combinations are enabled. Neither case is an experimental reproduction. In particular, the model does not resolve the thin film of gas between the approaching bodies, its drainage, rupture or physical coalescence, and does not contain a subgrid film model. The user selects either independent stage; there is no automatic continuation, state transfer, or fabricated merger.

### Approach

A circular liquid drop of radius R and center (L/2,18 mm) is initialized by exact circle-cell area integration above the flat pool. Its nominal gap initially equals 6 mm. A compact discrete streamfunction ψ=U₀(x−L/2)B(r) gives u=∂ψ/∂y, v=−∂ψ/∂x, using the exact staggered discrete curl. B=1 for r≤3.15 mm, B=0 for r≥6 mm and a smooth quintic taper between those radii. The drop therefore starts with near-uniform downward mean speed (the coarsest finite-volume mean differs by less than 0.1% from U₀), whilst the carrier has recirculation/return flow in the surrounding taper; the tank is not in a uniformly quiescent gas state. No forcing follows initialization. Gravity, capillary and viscous effects evolve the flow.

The gap is the minimum positive **columnwise vertical gap** between the first liquid-to-gas and next gas-to-liquid α=0.5 crossings, linearly interpolated between cell centers. This is not a molecular film thickness. Each step checks that a horizontally dry row separates both bodies; every liquid fraction above the row is integrated for the upper drop area, centroid and mean vertical velocity. The run stops on the first gap ≤3dy, or the loss of dry-row separation, with a normal, non-error contact-resolution guard. Further stepping cannot progress. An outer safety horizon of 0.03 s is not reached in the verified cases. The guard is intentionally grid dependent and is **not** the physical time of impact. A fine grid does not imply air-film validation.

### After contact (idealized)

The starting liquid is already connected, with no separate droplet. The free surface is prescribed as

    h(x) = H + A [1 − ((x−L/2)/w)^2]^3, |x−L/2| < w,
    h(x) = H otherwise,
    w = 6 mm, A = π R² / [(32/35)w] = 5.154175 mm.

The smooth finite mound contains exactly the area πR² that an equivalent circular planar drop would add. (The analytic polynomial integral over x is split at cell-boundary and interface-height crossings, no point sampling.) This is a chosen post-contact initial geometry, not the computed result of coalescence. A compact streamfunction ψ=U₀(x−L/2)(1−r²)³ for elliptical r²=[(x−L/2)/9 mm]²+[(y−(H+1 mm))/8 mm]²<1, zero outside, prescribes a downward central flow and compensating return flow, exactly divergence-free on MAC faces. The momentum and energy fields are initial inputs; not matched across the two stages. No subsequent forcing occurs. U₀ labels the imposed impulse scale, not the actual velocity of a previously simulated drop. The nominal Weber number in this stage should be interpreted accordingly.

The measured cavity depth = max(0,H−h_c), where h_c is the mean of the central two **liquid-column thicknesses**. All verified runs retain single-valued threshold interfaces at sampled times, so this measure describes the central depression; if there were overhangs it would be a liquid-volume proxy, not the deepest geometric interface point. Running maximum and its time are measured at physical solver steps. The rise of the surrounding liquid and later cavity recoil are solved dynamics. Limit 0.05 s; no entrained bubbles, jet breakup, splash threshold or spray prediction is asserted.

## Verification

Run `node tools/test-cfd-studio-impact.cjs --full`. Isolated verification also uses `--baseline` and the copied pre-impact RT solver to compare previous cases bitwise. Each of the 12 fixed combinations passed, with independent normal velocity and shear checks, liquid fraction bounds, area conservation, reconstructed divergence, reflection symmetry, pressure range, HF coverage and no opposite wall contact. Approach also verified two distinct threshold-liquid components by 4-connected flood fill and independently reconstructed the gap, separately conserved drop area, positive film, and no further advancement after the guard. Post-contact verifies independent column thickness, no overhang at the sampled checks, and decay from the maximum cavity depth before the time horizon. Impulse initialization yields near-machine-zero divergence. Coarse runs with worker batch sizes 31 vs 48 produced bitwise identical snapshots. All 16 prior configurations in the starting RT solver passed bitwise; assembly with any subsequent KH changes needs a fresh regression test before deployment.

### Approach guard results

| U₀ (m/s) | Mesh | Stop t (s) | Positive gap (mm) | gap/dy |
|---:|---:|---:|---:|---:|
|0.3|72×48|0.01256870|1.498211|2.9964|
|0.3|96×64|0.01350903|1.105726|2.9486|
|0.3|144×96|0.01431414|0.741477|2.9659|
|0.5|72×48|0.00849065|1.467411|2.9348|
|0.5|96×64|0.00906969|1.110022|2.9601|
|0.5|144×96|0.00966881|0.745330|2.9813|

These are resolution-limited stop times, not physical contact times. The separate droplet area error is ≤8.11×10⁻¹² relative in all six approach tests. At the common time of 0.006 s the gap and velocity can be compared across grids independently of the guard.

### Independent post-contact numerical results, horizon 0.05 s

| U₀ (m/s) | Mesh | Max depth (mm) | Time of max (s) |
|---:|---:|---:|---:|
|0.3|72×48|2.663281|0.02814519|
|0.3|96×64|2.567850|0.02699705|
|0.3|144×96|2.551117|0.02822125|
|0.5|72×48|4.529976|0.03011580|
|0.5|96×64|4.558673|0.02964228|
|0.5|144×96|4.531930|0.02928954|

Medium–fine maximum-depth differences are 0.66% and 0.59% (relative to fine); fine–coarse differences are 4.40% and 0.043%. This is an internal three-grid sensitivity check, **not** external validation or a proof of asymptotic convergence. Higher nominal impulse gives a deeper computed cavity for these initial conditions only. Across all 12 formal cases, total phase-volume error ≤2.43×10⁻¹⁵, divergence RMS ≤1.30×10⁻⁷ s⁻¹, phase-reflection residual ≤1.65×10⁻¹⁰, pressure range ≤198 Pa, curvature HF coverage ≥0.9016, exact wall normal velocity and zero shear. No opposing-wall phase contact was detected.

## Primary physical references and distinctions

- Hendrix, M. H. W.; Bouwhuis, W.; van der Meer, D.; Lohse, D.; Snoeijer, J. H. (2016), *Universal mechanism for air entrainment during liquid impact*, JFM 789, 708–725, DOI [10.1017/jfm.2015.757](https://doi.org/10.1017/jfm.2015.757): resolves air lubrication by coupling viscous gas-film theory with liquid potential flow. The present uniform sub-millimetre grid is not adequate for that physical film.
- Cimpeanu, R.; Moore, M. R. (2018), *Early-time jet formation in liquid–liquid impact problems: theory and simulations*, JFM 856, 764–796, DOI [10.1017/jfm.2018.704](https://doi.org/10.1017/jfm.2018.704): planar early impact theory and locally refined DNS; the idealized post-contact mound/impulse here does not reproduce their initial conditions or predicted ejecta.
- Coppola, G.; Rocco, G.; de Luca, L. (2011), *Insights on the impact of a plane drop on a thin liquid film*, Phys. Fluids 23, 022105, DOI [10.1063/1.3555196](https://doi.org/10.1063/1.3555196): planar VOF investigation, different thin-film geometry.
- Xu, Z.; Wang, T.; Che, Z. (2022), *Cavity deformation and bubble entrapment during the impact of droplets on a liquid pool*, Phys. Rev. E 106, 055108, DOI [10.1103/PhysRevE.106.055108](https://doi.org/10.1103/PhysRevE.106.055108): physical cavity and entrainment observations; their geometry and physics should not be conflated with the planar numerical stages here.

At the common pre-contact time t=0.006 s, the independently measured gaps (72,96,144 grids) are 4.024934, 4.067207, 4.017769 mm for U₀=0.3 m/s, and 2.894236, 2.863961, 2.816180 mm for U₀=0.5 m/s. Drop mean vertical velocities are respectively −0.358209, −0.358348, −0.358512 m/s and −0.557581, −0.557908, −0.558115 m/s. Center heights agree within 3.3 µm for both speeds at this common time. These comparisons avoid treating resolution-dependent guard times as physical collision data.
