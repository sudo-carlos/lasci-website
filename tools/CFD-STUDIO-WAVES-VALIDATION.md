# CFD Studio — standing gravity, capillary and combined waves

## Exact benchmark

New case `waves`, hybrid PLIC–FCT, planar closed 0.04 m × 0.02 m tank, two fluid layers initially of equal mean depth 0.01 m each. Liquid water (ρL=998.2 kg/m³, μL=0.001002 Pa·s), air (ρG=1.204 kg/m³, μG=0.0000181 Pa·s). The fluid starts at rest with a single standing mode, interface y=hL+a cos(kx), a=.0005 m, k=2π/L=157.0796327 m⁻¹, λ=L=.04 m. This corresponds to the second cosine mode of the horizontal rectangular basin (n=2, k=nπ/L), not a propagating travelling wave. Initial steepness ka≈0.0785 and a/hL=.05, small but finite, so comparison against linear theory is approximate.

Three fixed pedagogical presets isolate the restoring forces without treating them as arbitrary validated runs:

| Mode | g (m/s²) | σ (N/m) | reference f (Hz) | reference T (s) | maximum computed time (s) |
|---|---:|---:|---:|---:|---:|
| Gravity | 9.81 | 0 | 5.976012240 | .167335668 | .192436018 |
| Capillary | 0 | .072 | 2.546926382 | .392630116 | .451524633 |
| Combined | 9.81 | .072 | 6.496118555 | .153938077 | .177028789 |

The zero-gravity capillary and zero-surface-tension gravity cases are deliberately idealized separations of the mechanisms. The combined case has about 84.63% of its linear ω² from gravity, 15.37% from capillarity; the wavelength 4 cm would not ordinarily be a pure capillary wave on Earth. No arbitrary physical parameters or additional wave numbers are allowed. Horizon is 1.15 times the inviscid reference period, sufficient to complete a measured cycle without extrapolation to long nonlinear/wetting behavior.

All four boundaries are impermeable and free slip (zero normal velocity and tangential viscous stress). The lateral boundaries are equivalent symmetry planes of the standing pattern; ∂η/∂x=0 there, and the height-function stencil uses an even mirror extension at the lateral symmetry plane. There is no moving-contact-line model, pinning/friction or dynamic contact angle. Both the top and bottom are rigid, not a second moving free surface. The actual cell fraction is initialized by analytical integration of the sine/cosine cut clipped to each cell; phase volume is conserved. The existing variable-density MAC projection, PLIC–FCT fluxes, viscous stress, balanced-force CSF, time-step and pressure/curvature guards are retained. Only the dedicated wave case changes the wall shear conditions.

## Independent linear finite-depth derivation

Set z=0 at the undisturbed interface, with rigid lids at z=−hL and z=hG. Let η=A(t)cos(kx). In linear incompressible irrotational flow the potentials solving Laplace's equation and zero normal wall velocities, with matched interface normal velocity, are

φL = Ȧ cos(kx) cosh[k(z+hL)]/[k sinh(khL)],

φG = −Ȧ cos(kx) cosh[k(hG−z)]/[k sinh(khG)].

At the interface, φL=Ȧ coth(khL) cos(kx)/k and φG=−Ȧ coth(khG) cos(kx)/k. Linear dynamic pressure from Bernoulli, including hydrostatic displacement, gives

−[ρL coth(khL)+ρG coth(khG)] Ä/k − (ρL−ρG)gA = σk²A.

Therefore Ä+ω²A=0, where

**ω² = [(ρL−ρG)g k+σk³]/[ρL coth(khL)+ρG coth(khG)], f=ω/(2π), T=2π/ω.**

For initial zero normal velocity the ideal linear motion is A(t)=a cos(ωt). Because the horizontal eigenfunction is cos(nπx/L), the same linear dispersion applies to a standing mode as to either individual travelling component. It includes the finite depths of **both** fluids and not an infinite-depth or a spherical-interface approximation. In the limit ρG→0 it reduces to the familiar finite-depth gravity-capillary surface-wave formula. Removing gravity or surface tension removes only its contribution; combined frequencies add in **ω²**, not f.

This matches Eq. (1) in Fauconnier et al. (2025), *Fast capillary waves on an underwater superhydrophobic surface*, Nature Communications 16, 1568, DOI [10.1038/s41467-025-55907-w](https://doi.org/10.1038/s41467-025-55907-w). The equation describes conventional finite-depth waves; **their microstructured plastron experiment is not simulated here**. The governing two-fluid ideal equations with interfacial tension/rigid-lid treatment are discussed in Haut & Ablowitz (2009), *A reformulation and applications of interfacial fluids with a free surface*, JFM 631, 375–396, DOI [10.1017/S0022112009006818](https://doi.org/10.1017/S0022112009006818). Standing gravity waves in a rectangular two-layer container were explored by Thorpe (1968), JFM 32, 489–528, DOI [10.1017/S002211206800087X](https://doi.org/10.1017/S002211206800087X), and finite-amplitude standing capillary–gravity surface waves by Concus (1962), JFM 14, 568–576, DOI [10.1017/S0022112062001457](https://doi.org/10.1017/S0022112062001457). These last references establish context; the exact linear reference is independently derived above.

## Numerical measurement

At every actual solver step, the signed Fourier amplitude is determined by integrating the liquid column heights over the tank, even for subcell displacement:

A_num = (2/L) ∫₀ᴸ [∫₀ᴴ α(x,y)dy] cos(kx) dx.

The constant level contributes zero by orthogonality; cell-average cosine is integrated analytically over each cell. The initial numerical amplitude approaches .0005 m from below under refinement due to cell averaging. A is positive for the initial pattern, negative when crests and troughs invert. The first subsequent positive extremum after two zero crossings determines the measured period; a quadratic interpolation over physical timesteps accommodates unequal step lengths. Independently, twice the spacing of successive sign changes provides a period check. Measurements are independent of worker snapshot cadence at identical physical steps; they are not a screen-space animation. Effective decay = log(A_initial/A_first-positive)/T is measured total amplitude loss, including physical viscosity and numerical dissipation. This is not a validated viscous damping coefficient. Finite amplitude and viscosity can shift the period slightly relative to the inviscid linear reference.

The analytic cos curve, if displayed, must be identified as the linear inviscid reference. All visual CFD velocity/phase fields, amplitudes and measured extrema arise from the numerical Navier–Stokes solution, not the analytical solution imposed as a trajectory.

## Numerical results

Full 3×3 mesh/preset gate results from the dedicated numerical solver are in the table below. Each simulation advances to the fixed horizon, with actual physical timestep adaptation. The formal script checks independent continuity, phase area, modal Fourier amplitude, normal wall faces and free-slip shear arrays, alpha bounds, CFL/diffusion limits, period/zero-crossing consistency and all previous VOF mode results bitwise; run from checkout `node tools/test-cfd-studio-waves.cjs --baseline` for coarse and cadence/baseline verification, `--full` to repeat all nine full horizon runs (fine capillary can take minutes).

| Preset | Grid | Measured f (Hz) | Relative frequency error | Decay indicator (s⁻¹) | Physical steps |
|---|---|---:|---:|---:|---:|
| gravity | 48×24 | 5.921708990 | 0.9087% | 0.09648 | 106 |
| gravity | 96×48 | 5.956179407 | 0.3319% | 0.10444 | 225 |
| gravity | 160×80 | 5.962497798 | 0.2261% | 0.09779 | 522 |
| capillary | 48×24 | 2.516009954 | 1.2139% | 0.08054 | 1598 |
| capillary | 96×48 | 2.535554035 | 0.4465% | 0.06664 | 4518 |
| capillary | 160×80 | 2.539312917 | 0.2989% | 0.06061 | 9722 |
| combined | 48×24 | 6.446487824 | 0.7640% | 0.16749 | 627 |
| combined | 96×48 | 6.478395105 | 0.2728% | 0.12751 | 1772 |
| combined | 160×80 | 6.483149149 | 0.1996% | 0.11775 | 3812 |

All nine reached the horizon, remained stable and conservative with bounded phase fractions. Maximum relative frequency error 1.214%, decreasing with mesh refinement for every preset. Maximum sampled volume error 2.37e−15; maximum sampled RMS divergence 6.10e−8 s⁻¹; capillary and combined height-function coverage 100% at every sampled worker batch. Gravity has no curvature term. Measured damping varies with mesh/time stepping and remains an exploratory amplitude-loss indicator.

Halving every adaptive timestep limit in an in-memory copy, 48×24, gave f=5.931753462, 2.516527446, 6.449163898 Hz (gravity/capillary/combined), changes of 0.170%, 0.021%, 0.042% respectively versus production. No production timestep or tolerance changed. At 48×24, independent modal amplitude and continuity recomputation, exact zero normal wall velocities and shear stresses, and 24-vs-17-step batch cadence invariance all passed for the three presets. As a shape check on 48×24, the maximum RMS column-height residual from the measured single Fourier cosine mode divided by the nominal initial amplitude was 5.92% (gravity), 1.42% (capillary), and 5.97% (combined) at the sampled batch times. This is consistent with a predominantly single-mode oscillation while retaining finite-amplitude/numerical higher harmonics. Nine prior VOF combinations (all old cases, both applicable transports) produced bitwise-identical configs and snapshots in a direct comparison against the approved 5.2.1 solver. No old experiment was loosened.

**Limitations**: this is verification against a small-amplitude linear inviscid reference, not a wave-tank laboratory validation or an exact damped eigenmode of the viscous two-fluid problem. Only these fixed fluid properties, amplitude, spatial mode, boundaries, grids and short horizons were verified. The fine capillary calculation costs more than the coarse one because capillary stability demands small physical timesteps; UI should default to 48×24. No wave breaking, wetting/contact-angle dynamics, phase change, 3D wave propagation, or arbitrary forcing is enabled.
