'use strict';
/* Independent KH prototype regression. No browser or network needed. */
const assert=require('node:assert/strict');
const Solver=require('../dist/cfd-studio-kh-solver.js'),PLIC=require('../dist/cfd-studio-kh-plic.js');
const {performance}=require('node:perf_hooks');
function periodicTransport(){
 const nx=16,ny=8,dx=1/nx,dy=.5/ny,dt=.5*dx;
 let a=new Float64Array(nx*ny),b=new Float64Array(nx*ny);for(let j=0;j<ny;j++)for(const i of [14,15,0,1])a[j*nx+i]=1;
 const initial=a.slice(),U=new Float64Array((nx+1)*ny).fill(1),V=new Float64Array(nx*(ny+1)),fx=new Float64Array(U.length),fy=new Float64Array(V.length),P=PLIC.createTransport(nx,ny,dx,dy);
 for(let m=0;m<2*nx;m++){
  P.update(a,U,V,dt,b,fx,fy,true);[a,b]=[b,a];
  assert.ok(a.every(x=>x>=0&&x<=1));assert.equal(a.reduce((s,x)=>s+x,0),32);
  for(let j=0;j<ny;j++)assert.equal(fx[j*(nx+1)],fx[j*(nx+1)+nx],'periodic liquid seam flux');
  if(m===1)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)assert.equal(a[j*nx+i],initial[j*nx+(i+nx-1)%nx],'exact one-cell translation');
 }
 assert.deepEqual(a,initial,'exact periodic round trip of aligned stripe');
}
function faceCheck(sim,s){
 const f=sim.faceSnapshot(),{nx,ny,dx,dy}=f;let dmax=0,dss=0;
 for(let j=0;j<ny;j++){
  assert.equal(f.u[j*(nx+1)],f.u[j*(nx+1)+nx],'periodic seam velocity');
  assert.equal(f.liquidFluxX[j*(nx+1)],f.liquidFluxX[j*(nx+1)+nx],'periodic seam liquid flux');
 }
 for(let i=0;i<nx;i++){
  assert.equal(f.v[i],0,'lower no penetration');assert.equal(f.v[ny*nx+i],0,'upper no penetration');assert.equal(f.liquidFluxY[i],0);assert.equal(f.liquidFluxY[ny*nx+i],0);
 }
 assert.ok(f.shearBottom.every(x=>x===0));assert.ok(f.shearTop.every(x=>x===0));
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,k=j*(nx+1)+i,d=(f.u[k+1]-f.u[k])/dx+(f.v[c+nx]-f.v[c])/dy;dmax=Math.max(dmax,Math.abs(d));dss+=d*d;}
 assert.ok(Math.abs(dmax-s.divMax)<1e-12);assert.ok(Math.abs(Math.sqrt(dss/(nx*ny))-s.divRms)<1e-12);
 assert.ok(dmax<1e-6,'actual max divergence');assert.equal(s.interfaceStats.kh.seamError,0);
}
periodicTransport();console.log('PASS: exact periodic PLIC stripe translation and round trip');
for(const bad of [{nx:49},{nx:48,ny:25},{lx:2},{inlet:'uniform'},{vof:{khPreset:'invalid'}},{vof:{rhoL:1200}},{vof:{sigma:.072}},{obstacles:[{}]},{U:2}])assert.throws(()=>Solver.create(bad));
const m1=Solver.create({nx:48,vof:{khPreset:'shear'}}),m2=Solver.create({nx:48,vof:{khPreset:'shear'}});
m1.step(10);m2.step(5);m2.step(5);const x=m1.snapshot(),y=m2.snapshot();for(const k of ['u','v','p','omega','liquid'])assert.deepEqual(x[k],y[k]);assert.equal(x.time,y.time);assert.throws(()=>m1.step(-1));
console.log('PASS: configuration guards, deterministic batch equivalence');
const grids=process.argv.includes('--quick')?[48]:[48,96,160],out=[];
for(const nx of grids)for(const preset of ['shear','gravity']){
 const sim=Solver.create({nx,ny:nx/2,vof:{khPreset:preset}}),start=performance.now();let s=sim.snapshot(),maxDiv=s.divMax,maxCFL=0,maxVol=0,maxMomentum=0,maxRepair=0,maxBound=0,maxGravityAmplitude=0;
 faceCheck(sim,s);assert.ok(s.divMax<1e-12,'discrete-curl initial velocity has negligible divergence');assert.ok(Math.abs(s.interfaceStats.kh.initialAmplitudeM-.005)<1e-5);
 const samples=[];
 // Integrate to controlled physical sample times. Exact count depends on
 // adaptive dt and the endpoint truncation; no field data is mocked.
 for(let j=1;j<=50;j++){
  s=sim.step(1000,j*.05);const st=s.interfaceStats,kh=st.kh;
  assert.ok(s.stable,s.reason);assert.ok(Math.abs(s.time-j*.05)<1e-10);
  for(const key of ['liquid','u','v','p','omega'])assert.ok(s[key].every(Number.isFinite),key+' finite');
  assert.ok(st.alphaMin>=0&&st.alphaMax<=1);assert.ok(Math.abs(st.volumeError)<1e-9);assert.ok(s.cfl<=.40001);assert.ok(s.diffusionNumber<=.18001);
  assert.ok(kh.relativeHorizontalMomentumError<1e-10,'horizontal momentum');faceCheck(sim,s);
  maxDiv=Math.max(maxDiv,s.divMax);maxCFL=Math.max(maxCFL,s.cfl);maxVol=Math.max(maxVol,Math.abs(st.volumeError));maxMomentum=Math.max(maxMomentum,kh.relativeHorizontalMomentumError);maxRepair=Math.max(maxRepair,st.roundoffRepairRelative);maxBound=Math.max(maxBound,st.maxBoundExcess);maxGravityAmplitude=Math.max(maxGravityAmplitude,kh.maximumNormalizedAmplitude);
  samples.push({time:s.time,normalizedAmplitude:kh.normalizedAmplitude,overturnColumns:kh.overturnColumns,maxCrossings:kh.maxCrossings});
 }
 const kh=s.interfaceStats.kh;
 assert.ok(maxRepair<1e-7);assert.ok(maxBound<1e-7);
 if(preset==='shear'){
  assert.ok(kh.normalizedAmplitude>5,'unstable shear mode grows');assert.ok(kh.fit?.rate>1&&kh.fit?.r2>.99,'near-exponential early interval');
  assert.equal(kh.fit.samples,61);assert.ok(kh.overturnColumns>0,'computed late interface overturning');
  assert.equal(samples[29].overturnColumns,0,'at 1.5 s, first mode still single-valued in x');
 }else{assert.ok(maxGravityAmplitude<1.5,'stable gravity control remains bounded');assert.equal(kh.overturnColumns,0);assert.equal(kh.fit,null);}
 const result={nx,ny:nx/2,preset,time:s.time,steps:s.step,amplitudeAt1_5:samples[29].normalizedAmplitude,amplitudeAt2:samples[39].normalizedAmplitude,overturnAt2:samples[39].overturnColumns,amplitudeAt2_5:kh.normalizedAmplitude,maximumNormalizedAmplitude:kh.maximumNormalizedAmplitude,overturnAt2_5:kh.overturnColumns,fit:kh.fit,maxDiv,maxCFL,maxVol,maxMomentum,maxRepair,maxBound,wallSeconds:(performance.now()-start)/1000};
 out.push(result);console.log('PASS',JSON.stringify(result));
}
if(grids.length===3){
 const sh=out.filter(x=>x.preset==='shear'),gr=out.filter(x=>x.preset==='gravity'),[a,b,c]=sh;
 const diff=(x,y)=>Math.abs(x-y)/Math.abs(y);
 assert.ok(diff(b.fit.rate,c.fit.rate)<.035,'medium/fine early growth-rate consistency');
 assert.ok(diff(b.amplitudeAt1_5,c.amplitudeAt1_5)<.075,'medium/fine amplitude consistency at 1.5');
 assert.ok(diff(b.fit.rate,c.fit.rate)<diff(a.fit.rate,c.fit.rate),'growth trend reduces under refinement');
 assert.ok(diff(gr[1].maximumNormalizedAmplitude,gr[2].maximumNormalizedAmplitude)<.015,'stable control medium/fine maximum consistency');
 console.log('PASS: early growth and gravity-control grid consistency',JSON.stringify({mediumFineFit:diff(b.fit.rate,c.fit.rate),mediumFineAmplitude1_5:diff(b.amplitudeAt1_5,c.amplitudeAt1_5),mediumFineAmplitude2_5:diff(b.amplitudeAt2_5,c.amplitudeAt2_5)}));
}
console.log('SUMMARY',JSON.stringify(out));
