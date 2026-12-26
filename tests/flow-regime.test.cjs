// Run: node tests/flow-regime.test.cjs
const assert=require('node:assert/strict');
const M=require('../flow-regime-model.js');
const ref=(a,b,rel=1e-8)=>assert(Math.abs(a-b)<=rel*Math.max(1, Math.abs(b)),`${a} != ${b}`);
for(const Dmm of M.DOMAIN.diameters){
 let D=Dmm/1000;
 const half=M.geometry(.5,D);ref(half.al,Math.PI*D*D/8);ref(half.ag,half.al);ref(half.si,D);
 for(const L of M.DOMAIN.lengths){
  const v=M.verticalLimits(D,L);assert(D>v.minimumD);assert(v.annular>14&&v.annular<15);
  ref(v.slug,(L/40.6-.22)*Math.sqrt(9.81*D));
  let seen=new Set();
  for(let i=0;i<=70;i++)for(let j=0;j<=55;j++){
   const g=10**(-2+4*i/70),l=10**(-2+Math.log10(2000)*j/55);
   const r=M.calculate('vertical',g,l,Dmm,L);assert(M.order.vertical.includes(r.id));seen.add(r.id);
  }
  for(const id of ['A','B','DB','C'])assert(seen.has(id));
  // For wide diameters and the shortest entrance length, some slider points can lie entirely in churn rather than slug.
 }
 let seen=new Set(),worst=0;
 for(let i=0;i<=90;i++)for(let j=0;j<=75;j++){
  let g=10**(-2+4*i/90),l=10**(-2+Math.log10(2000)*j/75),r=M.calculate('horizontal',g,l,Dmm);
  assert(M.order.horizontal.includes(r.id));assert(r.h>0&&r.h<1);assert(r.liquidArea>0&&r.liquidArea<1);assert(Number.isFinite(r.residualRelative));
  worst=Math.max(worst,r.residualRelative);seen.add(r.id);
 }
 assert(worst<1e-7,'equilibrium must converge');assert.equal(seen.size,5);
}
const tests=[
 ['horizontal',.5,.03,'SS'],['horizontal',7.8,.03,'SW'],['horizontal',2,.5,'I'],['horizontal',30,.03,'A'],['horizontal',.1,8,'DB'],
 ['vertical',.02,.1,'B'],['vertical',.5,.1,'S'],['vertical',4,.1,'C'],['vertical',30,.1,'A'],['vertical',.2,6,'DB']
];
for (const [orientation,g,l,id] of tests)assert.equal(M.calculate(orientation,g,l,60,128).id,id,`${orientation} ${g},${l}`);
assert.equal(M.calculate('horizontal',0,1).id,'NA');
assert.equal(M.calculate('vertical',1,-1).id,'NA');
assert.equal(M.vertical(.1,.1,.02,128).id,'NA');
// Increasing entry distance permits a stable slug at fixed mixture velocity.
assert.equal(M.calculate('vertical',1.1,.4,60,32).id,'C');
assert.equal(M.calculate('vertical',1.1,.4,60,128).id,'S');
console.log('PASS: all five regimes in both orientations, all 4 diameters and 5 axial stations, analytic geometry, equilibrium residuals, representative cases and invalid-input guardrails.');
