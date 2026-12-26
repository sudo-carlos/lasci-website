# Internal flow and head loss – experiment 05

Run from the repository root: `node tests/pipe/validate-pipe.cjs`.

The independent quadrature checks the mean of each analytic laminar velocity profile
and the illustrative turbulent profile. Parameter sweeps cover 6,480 distinct
conditions for section, hydraulic diameter, aspect/radius ratios, Reynolds number
and roughness. Tests check geometry 4A/P, scale invariance, mass conservation for
comparisons, Darcy–Weisbach pressure/head/power identities, friction factors and
Colebrook equation residual. Reference values: Po=64 for circular, 56.9083 for
square, 53.3333 for equilateral triangle. All tests use SI and Darcy friction.

Laminar: fully developed incompressible Newtonian solution, no slip. Circle,
annulus and equilateral triangle use closed-form solutions. A convergent Fourier
series solves rectangular/square flow. For turbulent flow Colebrook with hydraulic
diameter is an engineering approximation for noncircular sections. The displayed
normalized power-law field is illustrative only and deliberately not presented
as turbulent CFD or a local prediction. In transition, an interval between
extrapolated laminar and turbulent factors is shown without claiming a physical
bound or confidence interval. No unique velocity field in transition.

Minor losses: user-supplied sum K is included in pressure/head and power; the
diagram lumps the loss illustratively at the outlet. Comparisons keep Q, L,
fluid and absolute roughness fixed with equal area or equal hydraulic diameter.

References (publisher or primary material):
- Shah & London (1978), *Laminar Flow Forced Convection in Ducts*, DOI 10.1016/C2013-0-06152-X.
- Colebrook (1939), *Turbulent flow in pipes, with particular reference to the transition region between the smooth and rough pipe laws*.
- Moody (1944), *Friction Factors for Pipe Flow*, DOI 10.1115/1.4018140.
- Pirozzoli (2018), *On turbulent friction in straight ducts with complex cross-section: the wall law and the hydraulic diameter*, JFM 846, R1.
- ASHRAE (2025), *Handbook – Fundamentals*, Ch. 21, Duct Design.
