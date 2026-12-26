# Virtual settling laboratory: model and validation
The experiment integrates a quasi-steady drag ODE for one isolated rigid sphere released from rest in a quiescent, unbounded Newtonian fluid. Downward is positive. Stokes is offered only for terminal Re ≤ 0.1 (a conservative teaching cutoff); Schiller–Naumann only through Re = 1000; Brown–Lawler only through Re = 200,000 (pre-crisis). An out-of-range terminal solution is unavailable, not extrapolated. The transit does not include virtual mass, history, wall, turbulence or interparticle effects. The visual scales are illustrative; numbers follow the ODE.

The equilibrium equation is CD Re² = (4/3) Ar; the stable drag product is solved by bisection. Integration uses RK4 for q = |v|/|vt| in characteristic time theta = t/(|vt|/|a0|), where q' = 1 - F_D(q)/F_D(1); it integrates axial position using the same RK4 stages. At eight characteristic times all valid trajectories are within 0.04% of terminal speed; a linearized asymptotic continuation synchronizes model curves to the longest duration.

Sources:
- Stokes, G. G. (1851), *On the Effect of the Internal Friction of Fluids on the Motion of Pendulums*.
- Schiller, L.; Naumann, A. (1933), *Über die grundlegenden Berechnungen bei der Schwerkraftaufbereitung*. Equation and 1–1000 range reproduced in JFM: https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/new-paradigm-for-computing-hydrodynamic-forces-on-particles-in-eulerlagrange-pointparticle-simulations/C653BA1C01108A86F99CF0F921931B44
- Brown, P. P.; Lawler, D. F. (2003), *Sphere Drag and Settling Velocity Revisited*, https://doi.org/10.1061/(ASCE)0733-9372(2003)129:3(222). Exact correlation restated in https://doi.org/10.3390/pr10081579 and in *Freely rising light solid spheres*, https://www.sciencedirect.com/science/article/abs/pii/S030193220900010X.
- Cimbala, J. M., *Terminal Settling Speed of Spheres*, https://www.me.psu.edu/cimbala/me320/Lesson_Notes/Fluid_Mechanics_Lesson_14D.pdf.

Run `node tests/settling.test.cjs` from the public repository root. The automated checks include analytic Stokes transient/position, equilibrium, Reynolds limits and signed motion. This is numerical verification, not experimental validation.
