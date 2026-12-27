# Rayleigh–Taylor mode verification (CFD Studio 5.5)

## Scope and reproducible conditions

The existing conservative, variable-density MAC finite-volume projection and hybrid PLIC–FCT transport integrate both phases; there is no prescribed interface animation. A new fixed study, `caseId:"rayleigh-taylor"`, uses a square 12 mm × 12 mm closed tank. The **heavy liquid is above** the light gas, with equal mean depth 6 mm. Phase properties are the water/air values already used in the laboratory: densities 998.2 and 1.204 kg/m³, dynamic viscosities 0.001002 and 0.0000181 Pa·s, downward gravity 9.81 m/s². The zero-surface-tension option is an idealization, not ordinary water-air. The initial velocity is exactly zero; the interface is y=H/2+A₀ cos(2πx/L), with A₀/H=0.005 or 0.01 (60 or 120 µm). Exact cosine-cell area integrals initialize the upper phase as the complement of the lower-layer fraction. All four walls have impermeable free-slip/symmetry conditions (zero normal face velocity and zero shear), not a physical no-slip/contact-angle model. Reflective sidewalls preserve the HF stencil as for the standing-wave case.

The two discrete surface-tension presets are `vof.rtPreset="unstable"`, σ=0, and `"stabilized"`, σ=0.072 N/m. **Only the selected symmetric n=2 mode is stabilized**; a nonsymmetric n=1 mode is unstable in this tank, and the experiment does not establish stability of arbitrary perturbations. The initial condition and equations are reflection-symmetric about x=L/2; the numerical symmetry residual is measured. Meshes: 48², 96² and 128². Intermediate material parameters, different geometry, algebraic transport and arbitrary initial amplitudes are rejected.

## Independent linear inviscid reference

For two incompressible, irrotational, inviscid layers, solve the Laplace equation for potentials of horizontal form cos(kx) and vertical forms cosh(k(y−wall)). Impermeability at the top/bottom fixes the vertical derivative to zero there. The linearized kinematic interface condition relates each potential to the signed interface velocity. Matching the pressure jump from linear Bernoulli plus curvature at the undisturbed interface gives

    (rhoL coth(k hL) + rhoG coth(k hG)) A'' = ((rhoL-rhoG) g k - sigma k³) A .

The opposite sign of the capillary and gravity terms follows from restoring surface tension and destabilizing inverted gravitational stratification. With k=2π/L, the selected critical surface tension is Δρ g/k² = 0.0356750983 N/m and the Atwood number is 0.997590564. For zero initial velocity the inviscid unstable solution is A(t)=A₀ cosh(γt), **not** A₀ exp(γt); γ=71.4494615 s⁻¹. The stable reference is A=A₀ cos(ωt), f=11.47463094 Hz (T=0.08714877238 s).

The reference is the independently derived inviscid finite-depth result, not the exact viscous dispersion relation of Mikaelian. The simulated fluid is viscous, the reference is small-amplitude, and the pressure/curvature/transport discretization contributes errors. A quantitative source for finite-thickness, viscous-fluid RT instability with surface tension is K. O. Mikaelian (1996), *Rayleigh-Taylor instability in finite-thickness fluids with viscosity and surface tension*, Physical Review E 54, 3676–3680, [DOI:10.1103/PhysRevE.54.3676](https://doi.org/10.1103/PhysRevE.54.3676). For the numerical background see Popinet (2009), *An accurate adaptive solver for surface-tension-driven interfacial flows*, JCP, [DOI:10.1016/j.jcp.2009.04.042](https://doi.org/10.1016/j.jcp.2009.04.042); our solver uses hybrid PLIC–FCT, not his exact algorithm.

## Measured amplitude (not a renderer-dependent quantity)

At every accepted physical step, the fundamental amplitude is obtained by integrating the lower gas-column fraction against the exact cell-averaged cos(kx) and multiplying by 2dy/nx. It is the signed first-harmonic coefficient of gas-column height, equal to the interface elevation mode while the interface is single-valued, and still well-defined after overhangs. The inviscid reference is seeded with the measured discrete initial amplitude to avoid attributing finite cell averaging to temporal growth error. For the unstable case, the effective linear growth estimate acosh(A/A₀)/t is evaluated only from 0.005 to 0.025 s and when k|A|≤0.2; the last estimate and measurement time are preserved. The linear reference curve ends at 0.025 s. The phase field may continue to 0.06 s for **qualitative** large deformation, not linear-growth validation. The stable case measures the first positive peak following the negative peak from unequal physical time steps and ends at 1.15T=0.1002210882 s. No damping validation or physical free-surface contact is claimed.

## Verification gate

`node tools/test-cfd-studio-rayleigh-taylor.cjs --full --baseline` (from checkout). Each case can also be reproduced separately using e.g. `--case=unstable,96,.01`. Independent assertions check exact zero normal boundary face velocities and shear, independently recomputed discrete divergence, exact upper phase area (half tank), 0≤α≤1, independent Fourier coefficient, symmetry, no phase reaching the opposite horizontal wall, CFL and diffusion limits, phase conservation, curvature coverage where applicable, error to inviscid reference, freezing the early estimator, and horizon/no further evolution. The baseline compares complete configuration and snapshot after 24 steps bitwise with 5.4.1 HEAD 56576df, including all 14 prior multiphase configurations (9 original +3 waves +2 pairs).

The 1% unstable exploratory results at 0.06 s showed fundamental amplitudes 2.667, 2.622, 2.564 mm on 48², 96², 128² respectively, with multiple half-fraction crossings in 0, 10, 22 columns. Thus the rollup geometry is mesh dependent, not converged; the finer meshes visualize overhangs better. At 0.07 s the 48² and 96² exploratory runs touched the opposing horizontal walls; hence 0.06 s is the deliberate stop before wall contact. No unstable mixing-layer growth law, breakup, mixing efficiency, turbulent DNS validation or experimental validation is asserted.

| Initial perturbation | Mesh | Unstable growth γ (s⁻¹) | Error | End amplitude (mm) | Stable frequency (Hz) | Error |
|---|---:|---:|---:|---:|---:|---:|
| 0.5% | 48² | 70.041759 | 1.970% | 1.423776 | 11.323406 | 1.318% |
| 0.5% | 96² | 70.849820 | 0.839% | 1.409521 | 11.425091 | 0.432% |
| 0.5% | 128² | 70.974431 | 0.665% | 1.431247 | 11.440707 | 0.296% |
| 1% | 48² | 69.937491 | 2.116% | 2.666801 | 11.296098 | 1.556% |
| 1% | 96² | 70.753654 | 0.974% | 2.621816 | 11.409513 | 0.568% |
| 1% | 128² | 70.839737 | 0.853% | 2.564380 | 11.428591 | 0.401% |

All twelve formal cases passed with exit status 0. Relative liquid volume error ≤4.45×10⁻¹⁶, divergence RMS ≤1.62×10⁻⁷ s⁻¹, reflected phase symmetry residual ≤1.58×10⁻⁹, exact normal wall velocity and zero shear. The six stable cases maintained 100% HF coverage, no wall contact and physically oscillating mode; fine-grid time steps were 9397 (48²: 2159, 96²: 6104), reflecting the resolved capillary timestep limitation. Stable frequency and early growth errors decrease over the three grids for both perturbation amplitudes. The 0.5% unstable runs had multiple crossings in 4, 12, 16 columns on 48², 96², 128² respectively, indicating mesh-sensitive overhang geometry. Worker batch cadence 31 versus 48 produced bitwise identical coarse snapshots for both 1% presets; all 14 earlier cases also passed the bitwise comparison against baseline.
