# Vortex shedding and wakes: numerical data reproduction

The site uses a precomputed dataset; changing shapes or Reynolds numbers selects independent simulations. C++17, D2Q9 TRT, 16D × 8D domain, obstacle centroid at (4D, 4D), uniform inlet U=0.08 in lattice units, prescribed pressure outlet, specular free-slip upper/lower walls and halfway bounce-back at the staircase obstacle. A smooth sponge occupies the final 2D, outside the displayed domain. A small initial transverse perturbation seeds instability. This is an educational study, not grid-converged CFD or an experimental benchmark.

From this directory:
```sh
g++ -O3 -std=c++17 -DNDEBUG wake.cpp -o wake
mkdir -p cases
for shape in circle square diamond tri-tip tri-base; do
  for re in 20 60 100 150; do
    ./wake "$shape" "$re" 24 "cases/$shape-$re" 19500
  done
done
./wake circle 100 32 refine-circle-100 26000
python -m pip install numpy pillow
python pack_wake.py --input cases --output ../..
node validate-wake.cjs ../..
```

The reference width D is the frontal width, held fixed for every shape. Viscosity is UD/Re. Snapshot cadence is 0.5 dimensionless time units (131 frames); transverse probe cadence is 0.1 (651 points). Crop x/D = −2 to 10, y/D = −3 to 3; rendering is downsampled 144 × 72 with clipped field ranges and six-bit scalar quantization, stored in lossless WebP. No Reynolds or geometry interpolation. The display interpolates only consecutive time samples. Drag is calculated by momentum exchange. Mean drag and probe standard deviation use t*=35–65. Strouhal is inverse median period from rising mean crossings, requiring at least three periods, RMS > 0.02 and coefficient of variation < 0.2.

All five Re=20 cases have no resolved coherent periodicity. All other 15 cases met the stated periodicity criterion. The maximum observed final-window local Mach number is below 0.25. A separate cylinder Re=100 check at D=32 yielded St ≈ 0.1835 versus 0.1838 at D=24 and mean drag differing by ≈0.94%. This single check does not establish grid independence; blockage is 12.5%, so unconfined-cylinder data are not direct benchmarks.

References:
- Provansal, Mathis & Boyer (1987). Bénard-von Kármán instability: transient and forced regimes. DOI: 10.1017/S0022112087002222.
- Zou & He (1997). On pressure and velocity boundary conditions for the lattice Boltzmann BGK model. DOI: 10.1063/1.869307.
- Ginzburg, Verhaeghe & d'Humières (2008). Two-Relaxation-Time Lattice Boltzmann Scheme: About Parametrization, Velocity, Pressure and Mixed Boundary Conditions. DOI: 10.4208/cicp.2008.v3.p427.
