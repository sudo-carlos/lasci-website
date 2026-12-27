# CFD Studio — Kelvin–Helmholtz demonstration: numerical evidence

**Scope:** a new, isolated periodic two-fluid solver derived from the 5.4.1 conservative MAC/VOF methods (base commit 56576df686e6de903892485c71a457975e35ec9d). The closed-tank solver, its PLIC implementation and Rayleigh–Taylor development are not modified by this module. This demonstrates a computed finite-thickness shear instability; it is not a benchmark-qualified simulation of a discontinuous inviscid vortex sheet, laboratory experiment, breakup/coalescence, or turbulent mixing.

Solver SHA-256: `6e3c7d82ab9dacd88a88c663ed523ff4e7e9771c3756fac610194337e24c56b3`; periodic PLIC SHA-256: `4f453e31b543418345b678407d9125b4a7a4651bb73ab029efc6ce150047e42d`.

## Fixed physical configuration
- Horizontal periodic interval Lx = 1 m, total height H = 0.5 m, two initially equal-depth layers. Top and bottom are impermeable and free-slip, with zero tangential viscous traction. There is no inlet or outlet and no artificial re-injection of phases.
- Idealized immiscible, incompressible Newtonian fluids: lower density 1000 kg/m³, upper density 500 kg/m³; dynamic viscosities 0.1 and 0.05 Pa·s, respectively (both kinematic viscosity 10⁻⁴ m²/s). These are **not** water and air at ambient conditions.
- Initial horizontal base velocity Ux(y) = −(ΔU/2) tanh((y−H/2)/δ), ΔU=1 m/s and tanh scale δ=0.06 m. The far-layer speeds approach ±0.5 m/s. The vorticity thickness of this profile would be 2δ; δ is not a literal total mixing-layer thickness. Reynolds number based on ΔU and δ is 600. The initially smooth shear profile is allowed to evolve freely, including viscosity; it is not externally maintained.
- Initial interface η(x)=0.005 cos(2πx/Lx) m relative to y=H/2, amplitude 1% of H. Geometric clipping of the exact sinusoid supplies the initial cell volumes, without inventing mixed-phase mass.
- A small deterministic divergence-free velocity perturbation is obtained by the MAC discrete curl of ψ(x,y)=−(w0/k) sin(kx) exp(−[(y−H/2)/(2δ)]²) cos⁴(π(y−H/2)/H), where k=2π/Lx and w0=0.012 m/s. The streamfunction is zero at both horizontal walls; the vertical seed is initially in phase with the interface elevation. This seed triggers the mode; growth is computed by the equations, not imposed.
- Two preset cases differ **only** by gravity: `shear`, g=0, exhibits growing disturbance; `gravity`, g=9.81 m/s² downward, exhibits bounded oscillation over the documented interval. Surface tension σ=0 in both. The latter is a gravity-stabilized *example at the tested wavelength and finite time*, not proof of linear stability for every possible mode.
- Grid sizes 48×24, 96×48 and 160×80; square cells. Horizon 2.5 s. Early mode-growth interval [0.3,0.9] s, late overturning visualization after about 1.5 s.

## API / implementation
New worker imports in order: `cfd-studio-kh-plic.js` and `cfd-studio-kh-solver.js`. The latter exports `CFDStudioKHSolver.create(config)`, exposes `step(count=1, endTime=Infinity)`, `snapshot()`, `faceSnapshot()`, with compatible field names and standard diagnostics. Case id `kelvin-helmholtz`, inlet `periodic`; config `vof.khPreset` is `shear` or `gravity`. Physical fields, if supplied, are validated against the fixed values above. Exported `vof.perturbation`=.01, `vof.shearVelocityJump`=1, `vof.shearThicknessM`=.06, `vof.seedVelocity`=.012, `vof.transport`=`plic`.

The MAC staggered momentum update uses donor-cell conservative advection and centered Newtonian stress, with a conservative PLIC/FCT volume flux and phase-consistent accepted density flux. At the periodic seam one unique face receives one flux, and its duplicate face has identical value; the left and right control volumes receive opposite flux contributions. PLIC normals use wrapped neighboring cell values. The pressure projection contains wrapped east/west neighbors and matched staggered face corrections. Its MIC(0) preconditioner omits seam off-diagonals only in the approximate factorization; the full pressure operator contains the exact seam coefficients. Pressure is zero-mean gauge. Top/bottom velocities satisfy exact impermeability, and tangential stresses at the horizontal walls are exactly zero. No contact-angle or interfacial-tension model is enabled. Output `snapshot.interfaceStats.kh` includes Fourier mode amplitude, normalized amplitude and peak, fit rate/R²/sample count or null, seam residual, volume/momentum errors, and overturn-column count.

## Mode diagnostics
Let C_i = Δy ∑_j α_i,j be liquid column height (liquid volume per horizontal extent). The fundamental coefficients are a=2/Lx ∫ C(x)cos(kx)dx, b=2/Lx ∫ C(x)sin(kx)dx, computed using exact trigonometric cell integrals of the cellwise constant column height. Plot A_1=√(a²+b²), normalized by its initial **computed** value; this is phase-independent and valid even if the wave moves through the periodic seam. When the interface overturns, A_1 is a mode of column-integrated liquid fraction and is not equivalent to a single-valued geometrical wave amplitude. Fit ln(A_1) over [0.3,0.9] s using 61 equally spaced 0.01 s samples (linearly interpolating adjacent physical solver steps, not screen frames). The fit is a **computed early transient growth estimate**; it need not be a true eigenvalue. The bounded-gravity case deliberately does not report an exponential growth fit.

Overturning is diagnosed by columns having more than one α=0.5 crossing, i.e. multiple sign transitions between adjacent vertical cell-center fractions. This is a numerical indicator of non-single-valued interface topology, not a grid-independent measure of vortex size, entrainment, or film breakup.

## Independent numerical regression
Run from the site checkout:

```bash
node tools/test-cfd-studio-kh.cjs
node tools/test-cfd-studio-kh.cjs --quick
```

All tests passed on the installed module hashes. A separately prescribed periodic stripe transport test translates an aligned liquid stripe exactly one cell in two CFL=0.5 steps and returns exactly to its original cell fractions after a full periodic traversal. It checks equal seam liquid flux and exact phase mass. Invalid configurations are rejected; ten steps in one batch and two batches of five produce bitwise-identical output arrays. For each six-case simulation, the harness advances to physical samples every 0.05 s, so timesteps may be clipped at those sample times; the browser uses adaptive steps and its displayed numbers may differ slightly. It recomputes every staggered divergence and checks closed normal and shear faces directly, without calling the solver diagnostic routine.

| Grid | shear log-fit rate (s⁻¹) | R² | A/A₀ at t=1.5 s | A/A₀ at t=2.5 s | Overturn columns t=2.0/2.5 s | Gravity case max A/A₀ | Gravity final A/A₀ |
|---|---:|---:|---:|---:|---:|---:|---:|
| 48×24 | 1.180105 | .999051 | 6.255286 | 9.556790 | 3 / 10 | 1.293357 | 1.113640 |
| 96×48 | 1.276903 | .999367 | 7.276363 | 13.166413 | 6 / 22 | 1.316717 | 1.130959 |
| 160×80 | 1.302989 | .999480 | 7.658284 | 14.888108 | 10 / 36 | 1.322089 | 1.134278 |

Medium/fine relative difference (normalized to fine): 2.00% early fit rate; 4.99% amplitude at 1.5 s; 11.56% amplitude at 2.5 s. The latter shows noticeable **late nonlinear mesh sensitivity**; show overturning qualitatively and do not claim convergence of the late topology. The gravity case has zero overturn columns at all three meshes through 2.5 s, and medium/fine peak amplitude differs by 0.41%. Prior to 1.5 s the shear interface remains single-crossing in every column of every grid. All six cases reach 2.5 s without solver instability or material VOF bound violation.

Across the six runs: maximum sampled absolute discrete divergence <1.70×10⁻⁷ s⁻¹, maximum relative liquid-volume change <3.0×10⁻¹⁵, maximum relative horizontal momentum error <5.0×10⁻¹⁵ (normalized by ρ_lower ΔU Lx H), maximum cumulative reported roundoff repair <9.83×10⁻⁹ of liquid volume. The periodic seam velocity and liquid flux duplicates match exactly, top/bottom normal velocities and tangential shear are exactly zero, and all field arrays are finite. These are numerical conservation and implementation checks, not proof of physical accuracy. Upwind convection can materially damp growth at coarse resolution; this motivates the medium default and grid comparison.

## Scientific sources and interpretation
- P. G. Drazin (1958), *The stability of a shear layer in an unbounded heterogeneous inviscid fluid*, J. Fluid Mech. 4, 214–224. [Original paper DOI](https://doi.org/10.1017/S0022112058000409). Establishes the effect of finite shear and stable density stratification in an idealized inviscid model.
- P. Hazel (1972), *Numerical studies of the stability of inviscid stratified shear flows*, J. Fluid Mech. 51, 39–61. [Original paper DOI](https://doi.org/10.1017/S0022112072001065). Demonstrates the dependence of spectral instability on velocity and density profiles; not the same initial-value problem as this immiscible viscous VOF calculation.
- O. Pouliquen, P. Huerre, J.-M. Chomaz (1995), *Propagative Sine-Gordon solitons in the spatially forced Kelvin-Helmholtz instability*, Physica D 80, 333–355. [Institutional author copy, section 2](https://yakari.polytechnique.fr/Django-pub/documents/pouliquen1995rp-2pp.pdf). Includes the finite-depth classical vortex-sheet dispersion relation and discusses the effect of diffusive shear layers; no external figure is copied.

For conceptual contrast only, two **inviscid constant-velocity layers with a discontinuous interfacial tangential velocity** and rigid slip walls yield

```text
B_L = ρ_L coth(k h_L), B_G = ρ_G coth(k h_G)
ω̄ = k(B_L U_L + B_G U_G)/(B_L+B_G)
(ω−ω̄)² = [(ρ_L−ρ_G) g k + σ k³]/(B_L+B_G)
           − B_L B_G k²(U_L−U_G)²/(B_L+B_G)²
```

Positive restoring buoyancy opposes the velocity discontinuity term; a negative right-hand side implies a growing normal mode in that ideal problem. **The Studio instead uses a continuous tanh profile, finite viscosity, a finite initial perturbation and finite-cell VOF**. The vortex-sheet formula neither predicts the measured CFD growth rate nor verifies it, and should not be plotted as a matching analytical curve. Establishing quantitative physical validation would require a reference solution for the same immiscible profile, viscosity, layer depths and initialization, with spatial and temporal convergence and suitable boundary conditions. The six tested cases support an educational demonstration of growth and gravity suppression over the specified interval; they do not establish general stability, turbulence physics, or an industrial design model.
