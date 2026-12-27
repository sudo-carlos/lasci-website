# CFD Studio 4.1: isolated capillary droplet

## Scope and formulation
This is a planar, incompressible, two-phase closed square tank (4 cm side in the interface) with an isolated liquid droplet and zero gravity. The initial circle or area-preserving ellipse uses cell-integrated liquid volume, with semiaxes R(1+d) and R/(1+d), for initial deformation d. The user can select diameter 35–65% of tank side, deformation 0–30%, surface tension 0–0.2 N/m, and fluid properties within existing VOF limits. The solver requires the smaller semiaxis to span at least six cells, and clearance to the walls. UI grids: 48², 96², 128².

The V4 conservative, bounded algebraic FCT-VOF transport and phase-consistent MAC momentum are unchanged. The drop adds a balanced-force discretization of continuum surface force: σ κ ∇α using the same face density coefficient and discrete gradient as pressure correction. Curvature is calculated from local directional height sums (7 or 9 cell stencil; near-pure endpoints and monotonicity required); filtered-normal divergence is the fallback, with local curvature extension preferring height-function samples. This is not PLIC, an adaptive method, or an exact reproduction of any cited method. Capillary time-step bound is 0.25 sqrt[(ρL+ρG) h³/(2πσ)], in addition to previous CFL/diffusive bounds. σ=0 skips all added curvature/force calculations.

The verification reference for a circular **planar 2D** droplet is Δp = σ/R, not 2σ/R (3D sphere). The reported pressure jump is the difference between pressure means in cells with α>0.99 and α<0.01. Laplace error is shown only for the initially circular droplet; the maximum speed is reported as a spurious-current indicator only for that equilibrium case. Shape ratio is sqrt(Mxx/Myy) of the liquid area moments about the tank center. There is no wetting model, no contact line, no validated breakup/coalescence. Other VOF cases retain σ=0.

## Verification and limitations
Run `node tools/test-cfd-studio-capillary.cjs --baseline` from checkout. Baseline comparison loads the preserved V4 reference source included under tools/reference (exactly c50f8b2). The tests compare analytic circular pressure, area, α bounds, timestep limits, divergence, mesh refinement, exploratory deformation against σ=0, config round-trip and invalid parameter rejection. All quantities are SI.

**Water–air equilibrium:** ρL=998.2 kg/m³, ρG=1.204 kg/m³, μL=0.001002 Pa·s, μG=1.81e-5 Pa·s, R=0.01 m, σ=0.072 N/m, g=0; reference 7.2 Pa.

| Grid | t (s) | Δp (Pa) | Relative error | Max. speed (m/s) |
|---|---:|---:|---:|---:|
| 32² | 0.01 | 7.255137 | 0.766% | 1.1355e-4 |
| 48² | 0.01 | 7.222685 | 0.315% | 4.1501e-5 |
| 96² | 0.01 | 7.20535 | 0.074% | 8.45e-6 |
| 48² | 0.2 | 7.22253 | 0.313% | 1.65e-5 |
| 96² | 0.2 | 7.205307 | 0.074% | 7.08e-6 |
| 128² | 0.2 | 7.203426 | 0.048% | 3.30e-5 |

Liquid area conserved to floating-point roundoff (approximately 1e-15 relative); height-function coverage 100% in the circular tests; curvature error and spurious velocities decrease with refinement at t=0.01 s. This is a verification of the equilibrium calculation for the stated case, not proof of exact discrete balance for arbitrary shapes.

**Exploratory early shape relaxation:** same fluids, initial d=0.2, shape ratio about 1.4394. At t=0.05 s, 48² ratio 1.2153, max speed 0.03545 m/s and height-function coverage 69.62%; 96² ratio 1.2137, max speed 0.03921 m/s and coverage 65.90%. σ=0 is stationary, so the shape change is produced by the applied capillary force, not by an animation. This is not a quantitative validation of oscillation frequency, decay rate, or dynamic interfacial accuracy. Extended exploratory runs beyond 0.05 s showed diffuse-interface degradation, unreliable curvature, nonphysical pressure and speed artifacts: for 96², d=0.2, at 0.10 s coverage fell to 12%, and by 0.20 s to zero. Consequently the released interface and solver cap deformed-droplet simulations at 0.05 s and circular equilibrium at 0.2 s; if height-function coverage falls below 50%, the solver marks the state unstable and the UI shows a localized mesh-resolution warning. Users can compare tensions at identical grids and conditions. This scope does not imply general capillary transient validation.

## References
- Brackbill, J. U.; Kothe, D. B.; Zemach, C. (1992). *A continuum method for modeling surface tension.* Journal of Computational Physics 100, 335–354. DOI 10.1016/0021-9991(92)90240-Y.
- François, M. M. et al. (2006). *A balanced-force algorithm for continuous and sharp interfacial surface tension models within a volume tracking framework.* Journal of Computational Physics 213, 141–173. DOI 10.1016/j.jcp.2005.08.004.
- Popinet, S. (2009). *An accurate adaptive solver for surface-tension-driven interfacial flows.* Journal of Computational Physics 228, 5838–5866. DOI 10.1016/j.jcp.2009.04.042.

The references motivate CSF, balanced-force discretization and height-function curvature. Numerical outputs here are generated from this implementation, not reported experimental or published simulation data.

## Additional integration QA

- All seven languages at 320, 375, 768 and 1440 CSS-pixel iframe widths successfully prepared and executed the capillary drop with no horizontal document overflow (28 combinations).
- In the browser, the 48² circular case returned Δp=7.22268 Pa at t=0.01 s. At d=20%, t=0.05 s, the A/B comparison showed shape ratio 1.4394 at σ=0 versus 1.2154 at σ=0.072 N/m. Captures retain the same scale and now display tension, deformation and computed shape ratio. The JSON solution and setup file included σ and deformation, and the generated link reopened with both inputs restored.
- The 128² circular case reached 0.2 s (100% height-function coverage); the 128² d=10% case reached 0.05 s with shape ratio 1.20995→1.10331. The 128² d=30% case reached the guard at 0.04115 s, as intended, with coverage 49.44%; the UI refuses further execution of an under-resolved state. Fine meshes are substantially slower and smaller timestep constraints apply.
