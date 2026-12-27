'use strict';
/* Independent numerical/API verification; no browser or network required.
 * Run: node tools/test-cfd-studio-interface.cjs [--full]
 * --full additionally tests fine-grid water front before wall impact.
 */
const assert=require('node:assert/strict'),S=require('../dist/cfd-studio-interface-solver.js');
let count=0;
function test(name,fn){fn();console.log('PASS '+name);count++}
const waterAir={rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:9.81,sigma:0};
const config=(caseId,nx,ny,extra={})=>({caseId,nx,ny,lx:caseId==='bubble'?1:2,ly:caseId==='bubble'?2:1,obstacles:[],vof:{...waterAir,fill:caseId==='dam-break'?.6:caseId==='bubble'?.25:.5,...extra}});
function finite(a){assert(ArrayBuffer.isView(a));assert(a.every(Number.isFinite))}
function independent(s,m){
 const {u,v,alpha,density,nx,ny,dx,dy}=m.faceSnapshot();let div2=0,maxdiv=0,vol=0;
 for(let j=0;j<ny;j++){assert.equal(u[j*(nx+1)],0);assert.equal(u[j*(nx+1)+nx],0)}
 for(let i=0;i<nx;i++){assert.equal(v[i],0);assert.equal(v[ny*nx+i],0)}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const c=j*nx+i,k=j*(nx+1)+i,d=(u[k+1]-u[k])/dx+(v[c+nx]-v[c])/dy;
  assert(alpha[c]>=0&&alpha[c]<=1);assert(Math.abs(density[c]-(m.config.vof.rhoG+(m.config.vof.rhoL-m.config.vof.rhoG)*alpha[c]))<1e-10);
  maxdiv=Math.max(maxdiv,Math.abs(d));div2+=d*d;vol+=alpha[c]*dx*dy;
 }
 assert(Math.abs(maxdiv-s.divMax)<1e-10);assert(Math.abs(Math.sqrt(div2/(nx*ny))-s.divRms)<1e-10);assert(Math.abs(vol-s.interfaceStats.liquidVolume)<1e-11);
 assert.equal(s.massImbalance,0);assert.equal(s.inletFlux,0);assert.equal(s.outletFlux,0);
}
function check(s,m){
 assert(s.stable,s.reason);assert.equal(s.nx,m.config.nx);assert.equal(s.ny,m.config.ny);
 for(const k of ['u','v','p','omega','liquid','mask']){finite(s[k]);assert.equal(s[k].length,s.nx*s.ny)}
 assert(s.mask.every(x=>x===0));assert(s.liquid.every(x=>x>=0&&x<=1));
 const z=s.interfaceStats;
 assert(Math.abs(z.volumeError)<2e-12);assert(z.alphaMin>=0&&z.alphaMax<=1);assert(z.maxRawVolumeError<1e-11);assert(z.maxBoundExcess<1e-7);assert(z.roundoffRepairRelative<2e-7);
 assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);
 const scale=m.config.U/Math.min(s.lx,s.ly);assert(s.divRms<2e-6*scale);assert(s.divMax<2e-5*scale);
 independent(s,m);
}
function run(m,t){let s=m.snapshot(),maxDiv=0,maxCFL=0,maxRms=0;while(s.time<t-1e-12&&s.stable){s=m.step(20,t);check(s,m);maxDiv=Math.max(maxDiv,s.divMax);maxCFL=Math.max(maxCFL,s.cfl);maxRms=Math.max(maxRms,s.divRms)}assert(Math.abs(s.time-t)<1e-10);return {...s,maxDivSample:maxDiv,maxCFLSample:maxCFL,maxRmsSample:maxRms}}
function delta(a,b){let x=0;for(let i=0;i<a.length;i++)x=Math.max(x,Math.abs(a[i]-b[i]));return x}
test('invalid geometry, unsupported surface tension and density bounds',()=>{
 const c=config('dam-break',48,24);
 for(const bad of [{...c,caseId:'pipe'},{...c,obstacles:[{shape:'circle'}]},{...c,nx:200},{...c,ny:7},{...c,vof:{...c.vof,sigma:.072}},{...c,vof:{...c.vof,rhoG:.2}},{...c,vof:{...c.vof,rhoL:1}},{...c,vof:{...c.vof,muG:0}},{...c,vof:{...c.vof,fill:2}}])assert.throws(()=>S.create(bad));
 assert.throws(()=>S.create({...c,vof:{...c.vof,perturbation:.03}}));
});
test('deterministic replay, snapshot isolation and exact requested time',()=>{
 const c=config('dam-break',24,12),m=S.create(c),b=S.create(c),s=m.step(10,.01),t=b.step(10,.01);assert.equal(s.time,.01);
 for(const k of ['u','v','p','omega','liquid','mask'])assert.deepEqual(s[k],t[k]);
 s.u[0]=100;s.liquid[0]=-1;s.mask[0]=1;assert.notEqual(m.snapshot().u[0],100);assert.notEqual(m.snapshot().liquid[0],-1);assert.equal(m.snapshot().mask[0],0)
});
test('gravity-free quiescent two-phase field remains unchanged exactly',()=>{
 const m=S.create(config('bubble',24,48,{gravity:0})),a=m.snapshot(),s=run(m,1);
 assert.equal(s.maxSpeed,0);assert.equal(s.divMax,0);assert.deepEqual(s.liquid,a.liquid);assert(s.p.every(x=>x===0));
});
test('equal-density gas pocket under gravity has no buoyant motion',()=>{
 const m=S.create(config('bubble',24,48,{rhoL:1.204,rhoG:1.204})),a=m.snapshot(),s=run(m,1);
 assert(s.maxSpeed<1e-7);assert(delta(s.liquid,a.liquid)<1e-6);assert(Math.abs(s.interfaceStats.gasCentroidY-a.interfaceStats.gasCentroidY)<1e-6);
});
test('water/air hydrostatic pressure and rest, 96×48',()=>{
 const c=config('stratified',96,48),m=S.create(c),a=m.snapshot(),s=run(m,1.2),ref=[];
 for(let j=0;j<c.ny;j++){const y=(j+.5)/c.ny;ref.push(waterAir.gravity*(waterAir.rhoL*Math.max(.5-y,0)+waterAir.rhoG*(1-Math.max(y,.5))))}
 const mean=ref.reduce((x,y)=>x+y,0)/ref.length;let err=0,pmean=0;
 for(let j=0;j<c.ny;j++)for(let i=0;i<c.nx;i++){const p=s.p[j*c.nx+i];err=Math.max(err,Math.abs(p-ref[j]+mean));pmean+=p/(c.nx*c.ny)}
 assert(err<.001);assert(Math.abs(pmean)<.001);assert(s.maxSpeed<1e-6);assert(delta(s.liquid,a.liquid)<1e-7);
 console.log(JSON.stringify({pressureErrorPa:err,pressureMeanPa:pmean,maxSpeed:s.maxSpeed,alphaDifference:delta(s.liquid,a.liquid),divMax:s.maxDivSample,divRms:s.divRms}));
});
test('non-grid-aligned stratified interface remains stationary',()=>{
 const m=S.create(config('stratified',48,24,{fill:.53})),a=m.snapshot(),s=run(m,1);
 assert(s.maxSpeed<1e-6);assert(delta(s.liquid,a.liquid)<1e-7);
});
test('perturbed interface evolves while preserving bounds and closed volume',()=>{
 const m=S.create(config('stratified',96,48,{perturbation:.05})),a=m.snapshot(),s=run(m,1.2);assert(s.maxSpeed>1e-3);assert(delta(a.liquid,s.liquid)>.01);
});
const fronts=[];
for(const nx of [48,96,...(process.argv.includes('--full')?[160]:[])]){
 test('water-air dam-break front and conservation '+nx+'×'+nx/2,()=>{
  const m=S.create(config('dam-break',nx,nx/2)),a=m.snapshot(),history=[];let s=a,prev=a.interfaceStats.frontX,maxDiv=0;
  for(const t of [.1,.2,.3,.4]){s=run(m,t);const f=s.interfaceStats.frontX;assert(f>prev);history.push(f);prev=f;maxDiv=Math.max(maxDiv,s.maxDivSample)}
  assert(history[3]>1.5&&history[3]<1.9);assert(s.interfaceStats.liquidCentroidX>a.interfaceStats.liquidCentroidX+.2);
  fronts.push(history);
  // Fast and medium complete the impacts and reflected-wave interval as well.
  if(nx!==160){s=run(m,1.2);assert(s.interfaceStats.frontX===2);maxDiv=Math.max(maxDiv,s.maxDivSample)}
  console.log(JSON.stringify({nx,history,finalTime:s.time,steps:s.step,maxDiv,divRms:s.divRms,volumeError:s.interfaceStats.volumeError,rawVolumeError:s.interfaceStats.maxRawVolumeError,repairRelative:s.interfaceStats.roundoffRepairRelative,alphaBounds:[s.interfaceStats.alphaMin,s.interfaceStats.alphaMax]}));
 });
}
test('dam-front grid sensitivity before wall impact is bounded',()=>{
 assert(fronts.length>=2);for(let j=0;j<fronts[0].length;j++)assert(Math.abs(fronts[0][j]-fronts[1][j])<.08);
 if(fronts[2])for(let j=0;j<fronts[0].length;j++)assert(Math.abs(fronts[2][j]-fronts[1][j])<Math.abs(fronts[0][j]-fronts[1][j]));
});
for(const nx of [24,48])test('water-air buoyant pocket rises '+nx+'×'+2*nx,()=>{
 const m=S.create(config('bubble',nx,2*nx)),a=m.snapshot(),s=run(m,1.2),z=s.interfaceStats;
 assert(z.gasCentroidY>a.interfaceStats.gasCentroidY+.4);assert(Math.abs(z.gasCentroidX-.5)<.001);assert(Math.abs(z.gasVolume-a.interfaceStats.gasVolume)<1e-10);
 console.log(JSON.stringify({nx,initialGasY:a.interfaceStats.gasCentroidY,finalGasY:z.gasCentroidY,gasX:z.gasCentroidX,volumeError:z.volumeError,rawVolumeError:z.maxRawVolumeError,repairRelative:z.roundoffRepairRelative,divRms:s.divRms,maxDiv:s.maxDivSample,steps:s.step,mixedCells:z.interfaceCells}));
});
test('maximum 1000 density ratio and tall fine-mesh configuration',()=>{
 const m=S.create(config('bubble',80,160,{rhoL:1000,rhoG:1})),s=m.step(4);check(s,m);assert.equal(s.interfaceStats.densityRatio,1000);
});
console.log(count+' interface tests passed');
