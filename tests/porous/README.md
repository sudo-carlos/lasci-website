# LaSCI virtual experiment 06 — Flow through porous media

Reproduce the numerical checks from the repository root:
```sh
node tests/porous/validate-porous.cjs
```

The packed-bed module applies Ergun's equation for fixed, saturated, monodisperse
spherical particles with incompressible Newtonian fluid. The viscous and inertial
contributions are `mu*U/K` and `rho*beta*U^2`, respectively, using superficial
velocity U. The inverse pressure-driven problem uses the numerically stable
positive root. Volume flow is Q = U*pi*D_c^2/4. A modified particle Reynolds
number above 500 is flagged as extrapolation, following Erdim et al. (2015).
Small D_c/d_p or L/d_p flags possible wall or finite-length effects; no
fluidization or geometric corrections are modeled. The grain schematic is not
a quantitative packing or pore-scale CFD.

The independent 2D solver uses a 72×36 cell-centered finite-volume grid on a
domain of aspect ratio 2:1. Inlet/outlet pressure are Dirichlet and top/bottom
normal flux is zero. Isotropic cellwise permeability multipliers range from
0.03 to 10; harmonic face transmissibility and two-point flux approximation
conserve flux locally. The symmetric positive definite system uses diagonally
preconditioned conjugate gradients. Relative pressure, permeability and velocity
are dimensionless internally; physical velocities are scaled by K0*dp/(mu*L).
The field is strictly Darcy only, not a Forchheimer or pore-scale computation.
The streamlines follow a face-consistent velocity reconstruction, with markers
for visualization rather than physical transit time.

Test results (2,592 cells): homogeneous K_eff/K0=1.00000000, equal-thickness
layers in series = 0.3396226415 (harmonic mean), in parallel = 1.59000000
(arithmetic mean). Channel = 1.89233525 and partially clogged = 0.60251065.
Residuals below 1e-9 and inlet/outlet imbalance below 1e-7. A 144×72 rasterized
grid gives 1.954509 and 0.620437 for the channel and clog respectively;
differences relative to refined grid 3.18% and 2.89%, not grid independence.
The reproducibility checks exercise 1,620 granular bed conditions, five
preset scenarios, 24 randomly generated high-contrast permeability fields, two
grid comparisons, face flux conservation and streamline endpoint connectivity.

References:
- Darcy (1856), Les fontaines publiques de la ville de Dijon.
- Forchheimer (1901), Wasserbewegung durch Boden.
- Ergun (1952), Fluid Flow Through Packed Columns, Chemical Engineering Progress 48(2), 89–94.
- Erdim, Akgiray & Demir (2015), A revisit of pressure drop-flow rate correlations for packed beds of spheres, Powder Technology, DOI 10.1016/j.powtec.2015.06.017.
- Terekhov, Mallison & Tchelepi (2017), Cell-centered nonlinear finite-volume methods for the heterogeneous, anisotropic diffusion problem, JCP, DOI 10.1016/j.jcp.2016.11.010.
