'use strict';
/*
Independent deterministic regression/verification tests for LaSCI CFD Studio v1.
Run: node tools/test-cfd-studio.cjs [--quick]
No network; references in CFD-STUDIO-VALIDATION.md.
*/
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Solver=require(fs.existsSync(path.join(__dirname,'../dist/cfd-studio-solver.js'))?'../dist/cfd-studio-solver.js':'../cfd-studio-solver.js');
const {performance}=require('node:perf_hooks');
const quick=process.argv.includes('--quick');
const results=[];
const base={nx:36,ny:12,lx:3,ly:1,rho:1,nu:.05,U:.4,caseId:'channel',inlet:'parabolic',obstacles:[]};
const get=(s,k)=>s.diagnostics?.[k]??s[k];
const time=s=>get(s,'time');
const cfg=(overrides)=>({...base,...overrides});
const round=v=>typeof v==='number'&&Number.isFinite(v)?Number(v.toPrecision(7)):v;
const finite=(s,c)=>{
 assert.ok(s,'snapshot exists');
 const n=c.nx*c.ny;
 for(const k of ['u','v','p','omega','mask']){
  assert.ok(ArrayBuffer.isView(s[k]),k+' is a typed array');
  assert.equal(s[k].length,n,k+' length');
  for(let i=0;i<n;i++)assert.ok(Number.isFinite(s[k][i]),k+' finite at '+i);
 }
 assert.ok(Number.isFinite(time(s)),'finite time');
 assert.ok(get(s,'stable')!==false,'solver reports unstable');
};
function sample(s,c,field,x,y,boundary){
 const a=s[field],dx=c.lx/c.nx,dy=c.ly/c.ny;
 const fi=x/dx-.5,fj=y/dy-.5;
 const ii=Math.floor(fi),jj=Math.floor(fj),fx=fi-ii,fy=fj-jj;
 function val(i,j){
  if(i<0||i>=c.nx||j<0||j>=c.ny){
   // Linear odd reflection through prescribed wall values creates a ghost-cell
   // interpolant. This estimate is from the returned cell-center field, not
   // direct face-velocity boundary enforcement.
   const ci=Math.min(c.nx-1,Math.max(0,i)),cj=Math.min(c.ny-1,Math.max(0,j));
   return boundary?2*boundary(i,j)-a[cj*c.nx+ci]:a[cj*c.nx+ci];
  }
  return a[j*c.nx+i];
 }
 return (1-fy)*((1-fx)*val(ii,jj)+fx*val(ii+1,jj))+fy*((1-fx)*val(ii,jj+1)+fx*val(ii+1,jj+1));
}
function diff(a,b){
 let sum=0,max=0,n=0;
 for(const k of ['u','v'])for(let i=0;i<a[k].length;i++){if(a.mask[i]||b.mask[i])continue;const d=Math.abs(a[k][i]-b[k][i]);sum+=d*d;max=Math.max(max,d);n++;}
 return {rms:Math.sqrt(sum/Math.max(1,n)),max};
}
function diagnostics(s,c,maxMeasured={}){
 const divRms=get(s,'divRms'),divMax=get(s,'divMax'),dt=get(s,'dt'),cfl=get(s,'cfl');
 assert.ok(Number.isFinite(divRms)&&divRms>=0,'nonnegative finite RMS divergence');
 assert.ok(Number.isFinite(divMax)&&divMax>=0,'nonnegative finite max divergence');
 assert.ok(Number.isFinite(dt)&&dt>0,'positive finite timestep');
 assert.ok(Number.isFinite(cfl)&&cfl>=0&&cfl<=1.01,'finite CFL ≤1');
 const normalizedDiv=divRms*c.ly/Math.max(Math.abs(c.U),1e-8);
 return {time:round(time(s)),steps:get(s,'step'),dt:round(dt),cfl:round(cfl),divRms:round(divRms),divMax:round(divMax),
   normalizedDiv:round(normalizedDiv),massImbalance:round(get(s,'massImbalance')),inletFlux:round(get(s,'inletFlux')),outletFlux:round(get(s,'outletFlux')),pressureResidual:round(get(s,'pressureResidual')),pressureIterations:get(s,'pressureIterations'),maxSpeed:round(get(s,'maxSpeed')),stable:get(s,'stable'),...maxMeasured};
}
function integrate(c,opts={}){
 const m=Solver.create(c),start=performance.now(),target=opts.target??2,maxSteps=opts.maxSteps??20000,batch=opts.batch??25;
 let s=m.snapshot(),last=s,checkAt=time(s)+.5,minDt=Infinity,maxDt=0,maxDiv=0,maxCFL=0,lastChange=null,nsteps=0,steadyCount=0;
 finite(s,c);
 while(time(s)<target&&nsteps<maxSteps){
  const before=time(s);m.step(batch);nsteps+=batch;s=m.snapshot();finite(s,c);
  assert.ok(time(s)>before,'physical time increases');
  const dt=get(s,'dt'),div=get(s,'divRms'),cfl=get(s,'cfl');
  assert.ok(Number.isFinite(dt)&&dt>0,'timestep positive finite');
  assert.ok(Number.isFinite(div)&&div>=0,'divergence finite');
  assert.ok(Number.isFinite(cfl)&&cfl>=0&&cfl<=1.01,'CFL finite and ≤1');
  minDt=Math.min(minDt,dt);maxDt=Math.max(maxDt,dt);maxDiv=Math.max(maxDiv,div);maxCFL=Math.max(maxCFL,cfl);
  if(time(s)>=checkAt){
   let d=diff(last,s),elapsed=time(s)-time(last);
   lastChange={deltaRms:d.rms,deltaMax:d.max,duration:elapsed,rateRms:d.rms/elapsed,rateMax:d.max/elapsed};
   last=s;checkAt=time(s)+.5;
   const steady=lastChange.rateRms*c.ly/(c.U*c.U)<2e-4&&lastChange.rateMax*c.ly/(c.U*c.U)<2e-3;
   steadyCount=steady?steadyCount+1:0;
   if(opts.stopSteady&&time(s)>=opts.minTime&&steadyCount>=3)break;
  }
 }
 const ms=performance.now()-start;
 const d=diagnostics(s,c,{minSampledDt:round(minDt),maxSampledDt:round(maxDt),maxSampledDivRms:round(maxDiv),maxSampledCFL:round(maxCFL),stepsExecuted:nsteps,wallSeconds:round(ms/1000),lastChange,steadyCount});
 assert.ok(time(s)>=target||opts.stopSteady&&steadyCount>=3,'simulation reached intended physical time or steady criterion');
 assert.ok(d.normalizedDiv<1e-6,'final normalized continuity RMS must be <1e-6');
 assert.ok(d.divMax*Math.min(c.lx,c.ly)/c.U<1e-5,'final normalized continuity max <1e-5');
 return {m,s,d};
}
// Independent continuity from staggered arrays; no solver diagnostic routine used.
function faceAudit(m,s,c){
 const f=m.faceSnapshot(),nx=c.nx,ny=c.ny;
 assert.equal(f.u.length,(nx+1)*ny);assert.equal(f.v.length,nx*(ny+1));
 const ui=(i,j)=>j*(nx+1)+i,vi=(i,j)=>j*nx+i;
 let n=0,closedFaces=0,sum=0,max=0,qIn=0,qOut=0,inCount=0;
 for(let j=0;j<ny;j++)for(let i=0;i<=nx;i++){
  const k=ui(i,j);
  if(i===0){const expected=c.caseId==='cavity'||s.mask[j*nx]?0:2;assert.equal(f.uType[k],expected);}
  else if(i===nx){const expected=c.caseId==='cavity'||s.mask[j*nx+nx-1]?0:3;assert.equal(f.uType[k],expected);}
  else assert.equal(f.uType[k],s.mask[j*nx+i-1]||s.mask[j*nx+i]?0:1);
  if(!f.uType[k]){assert.equal(f.u[k],0,'solid/wall normal u');closedFaces++}
  if(i===0){qIn+=f.u[k]*f.dy;if(f.uType[k]===2)inCount++}
  if(i===nx)qOut+=f.u[k]*f.dy;
 }
 for(let j=0;j<=ny;j++)for(let i=0;i<nx;i++){
  const k=vi(i,j);
  const expected=j===0||j===ny||s.mask[(j-1)*nx+i]||s.mask[j*nx+i]?0:1;
  assert.equal(f.vType[k],expected);
  if(!expected){assert.equal(f.v[k],0,'solid/wall normal v');closedFaces++}
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  if(s.mask[j*nx+i])continue;n++;
  const e=(f.u[ui(i+1,j)]-f.u[ui(i,j)])/f.dx+(f.v[vi(i,j+1)]-f.v[vi(i,j)])/f.dy;
  sum+=e*e;max=Math.max(max,Math.abs(e));
 }
 const rms=Math.sqrt(sum/n);
 assert.ok(Math.abs(rms-get(s,'divRms'))<1e-12,'independent continuity RMS agrees');
 assert.ok(Math.abs(max-get(s,'divMax'))<1e-12,'independent continuity max agrees');
 assert.ok(Math.abs(qIn-get(s,'inletFlux'))<1e-12,'independent inlet flux agrees');
 assert.ok(Math.abs(qOut-get(s,'outletFlux'))<1e-12,'independent outlet flux agrees');
 assert.ok(Math.abs(qIn-inCount*f.dy*c.U)<1e-12,'prescribed mean U across discrete opening');
 return {closedFaces,fluidCells:n,independentDivergenceRms:round(rms),independentDivergenceMax:round(max),inletFlux:round(qIn),outletFlux:round(qOut)};
}
function run(name,body){
 try{const data=body();results.push({name,ok:true,...data});console.log('PASS',name,JSON.stringify(data));}
 catch(e){results.push({name,ok:false,error:e.message});console.error('FAIL',name,e.stack);}
}
const ghiaU=[
 [.9766,.84123],[.9688,.78871],[.9609,.73722],[.9531,.68717],[.8516,.23151],[.7344,.00332],[.6172,-.13641],[.5,-.20581],[.4531,-.21090],[.2813,-.15662],[.1719,-.10150],[.1016,-.06434],[.0703,-.04775],[.0625,-.04192],[.0547,-.03717]];
const ghiaV=[
 [.9688,-.05906],[.9609,-.07391],[.9531,-.08864],[.9453,-.10313],[.9063,-.16914],[.8594,-.22445],[.8047,-.24533],[.5,.05454],[.2344,.17527],[.2266,.17507],[.1563,.16077],[.0938,.12317],[.0781,.10890],[.0703,.10091],[.0625,.09233]];
function metric(rows){
 let sq=0,max=0;
 for(const r of rows){const d=r[1]-r[2];sq+=d*d;max=Math.max(max,Math.abs(d));}
 return {rms:round(Math.sqrt(sq/rows.length)),max:round(max),points:rows.map(r=>r.map(round))};
}
function openFlux(s,c){
 const I=get(s,'inletFlux'),O=get(s,'outletFlux');
 assert.ok(Number.isFinite(I)&&Number.isFinite(O),'finite inlet and outlet flux');
 if(Math.abs(I)>1e-10){
  const rel=Math.abs(O-I)/Math.abs(I);
  assert.ok(rel<1e-6,'in/out flux relative difference <1e-6; got '+rel);
  return round(rel);
 }
 return null;
}
function maskVelocity(s){
 let n=0,max=0;
 for(let k=0;k<s.mask.length;k++)if(s.mask[k]){n++;max=Math.max(max,Math.hypot(s.u[k],s.v[k]));}
 if(n)assert.equal(max,0,'solid cell centers expose zero velocity');
 return {solidCells:n,maxSolidSpeed:max};
}
run('deterministic replay + isolated snapshots',()=>{
 const c=cfg({nx:24,ny:12,lx:2});const a=Solver.create(c),b=Solver.create(c);
 a.step(10);b.step(3);b.step(7);const x=a.snapshot(),y=b.snapshot();finite(x,c);finite(y,c);
 for(const k of ['u','v','p','omega','mask'])assert.deepEqual(x[k],y[k],k+' reproducibility');
 assert.equal(time(x),time(y));
 const old=x.u.slice();a.step(1);assert.deepEqual(x.u,old,'snapshot does not mutate when advancing');
 return {cells:c.nx*c.ny,steps:10,trace:diagnostics(x,c)};
});
run('invalid and extreme configuration handling',()=>{
 const invalid=[{nx:0},{ny:-5},{lx:0},{ly:NaN},{rho:0},{nu:-.01},{U:Infinity},{nx:1000},{caseId:'bad'},{inlet:'bad'},{obstacles:[{shape:'rectangle',x:.5,y:.5,w:.2,h:1}]}];
 const rejected=[];
 for(const bad of invalid){let rejectedCase=false;try{Solver.create(cfg(bad));}catch(e){rejectedCase=true;rejected.push({bad:String(Object.keys(bad)[0])+'='+String(Object.values(bad)[0]),reason:String(e.message)});}
 assert.ok(rejectedCase,'rejects invalid '+JSON.stringify(bad));}
 return {rejected};
});
run('adaptive timestep response to viscosity and velocity',()=>{
 const c=cfg({nx:30,ny:15,lx:2});
 function first(o){const s=Solver.create({...c,...o});s.step(1);return diagnostics(s.snapshot(),{...c,...o});}
 const low=first({nu:.01,U:.2}),viscous=first({nu:.2,U:.2}),fast=first({nu:.01,U:2});
 assert.ok(viscous.dt<low.dt,'diffusive restriction reduces timestep');
 assert.ok(fast.dt<low.dt,'advective restriction reduces timestep');
 return {low,viscous,fast};
});
run('staggered wall, solid and boundary continuity checks',()=>{
 const open=cfg({nx:32,ny:20,lx:2,caseId:'free',inlet:'parabolic',
  obstacles:[{shape:'circle',x:.34,y:.3,w:.15,h:.3},{shape:'triangle',x:.65,y:.65,w:.24,h:.35},{shape:'rectangle',x:.18,y:.84,w:.2,h:.2}]});
 const closed=cfg({nx:24,ny:24,lx:1,caseId:'cavity',U:1,nu:.01});
 const step=cfg({nx:32,ny:24,lx:2,caseId:'step',inlet:'parabolic',obstacles:undefined});
 const initial=Solver.create(open);return {free:faceAudit(initial,initial.snapshot(),open), // initial geometry
  ...Object.fromEntries([open,closed,step].map(c=>{let m=Solver.create(c);m.step(30);let s=m.snapshot();finite(s,c);return[c.caseId+'Advanced',faceAudit(m,s,c)];}))};
});
run('physical scaling: density and velocity/viscosity',()=>{
 const c=cfg({nx:28,ny:14,lx:2,nu:.025,U:.4});
 const a=Solver.create(c),rho=Solver.create({...c,rho:7}),scaled=Solver.create({...c,U:2*c.U,nu:2*c.nu});
 for(const m of [a,rho,scaled])m.step(30);
 const x=a.snapshot(),y=rho.snapshot(),z=scaled.snapshot();
 let maxRhoU=0,maxScaleU=0,maxRhoP=0,maxScaleP=0;
 for(let k=0;k<x.u.length;k++){
  maxRhoU=Math.max(maxRhoU,Math.abs(x.u[k]-y.u[k]),Math.abs(x.v[k]-y.v[k]));
  maxScaleU=Math.max(maxScaleU,Math.abs(x.u[k]-z.u[k]/2),Math.abs(x.v[k]-z.v[k]/2));
  maxRhoP=Math.max(maxRhoP,Math.abs(x.p[k]-y.p[k]/7));
  maxScaleP=Math.max(maxScaleP,Math.abs(x.p[k]-z.p[k]/4));
 }
 assert.ok(maxRhoU<1e-6&&maxScaleU<1e-6,'velocity invariance under density/similarity scaling');
 assert.ok(maxRhoP<1e-5&&maxScaleP<1e-5,'pressure scales as rho U²');
 assert.ok(Math.abs(time(x)-2*time(z))<1e-10,'time scales inversely with speed at constant Re');
 return {maxRhoU,maxScaleU,maxRhoP,maxScaleP,timeOriginal:time(x),timeScaled:time(z)};
});
let channelMetrics=[];
for(const [nx,ny] of quick?[[36,12]]:[[36,12],[72,24]]){
 run('planar Poiseuille '+nx+'x'+ny,()=>{
  const c=cfg({nx,ny});const {s,d}=integrate(c,{target:quick?3:8,minTime:2,stopSteady:true,batch:20,maxSteps:25000});
  const dy=c.ly/c.ny,dx=c.lx/c.nx;
  const points=[];
  for(let j=0;j<c.ny;j++){const y=(j+.5)*dy,expected=6*c.U*y*(c.ly-y)/(c.ly*c.ly);
   points.push([y,sample(s,c,'u',2.1,y),expected]);}
  const err=metric(points);
  let maxV=0;for(let k=0;k<s.v.length;k++)maxV=Math.max(maxV,Math.abs(s.v[k]));
  const avgP=x=>Array.from({length:c.ny},(_,j)=>sample(s,c,'p',x,(j+.5)*dy)).reduce((a,b)=>a+b,0)/c.ny;
  const gradient=(avgP(.75)-avgP(2.25))/(2.25-.75),expectedGrad=12*c.rho*c.nu*c.U/(c.ly*c.ly);
  const relP=Math.abs(gradient-expectedGrad)/expectedGrad;
  const relU=err.rms/c.U,flux=openFlux(s,c);
  const metrics={grid:[nx,ny],...d,profileRms:err.rms,profileMax:err.max,relativeProfileRms:round(relU),pressureGradient:round(gradient),expectedPressureGradient:expectedGrad,relativePressureGradientError:round(relP),maxTransverseVelocity:round(maxV),relativeFluxMismatch:flux,profile:err.points};
  channelMetrics.push(metrics);
  assert.ok(relU<.02,'profile RMS error <2% of mean speed; got '+relU);
  assert.ok(relP<.03,'pressure gradient error <3%; got '+relP);
  if(!quick)assert.ok(d.steadyCount>=3,'channel reached quasi-steady criterion');
  return metrics;
 });
}
let cavityMetrics=[];
for(const n of quick?[24]:[24,40,56]){
 run('Ghia lid-driven cavity Re100 '+n+'x'+n,()=>{
  const c=cfg({nx:n,ny:n,lx:1,ly:1,nu:.01,U:1,caseId:'cavity',inlet:'uniform'});
  const {s,d}=integrate(c,{target:quick?15:35,minTime:8,stopSteady:true,batch:40,maxSteps:50000});
  const wallU=(i,j)=>j>=n?c.U:0,wallV=()=>0;
  const eu=metric(ghiaU.map(([y,ref])=>[y,sample(s,c,'u',.5,y,wallU),ref]));
  const ev=metric(ghiaV.map(([x,ref])=>[x,sample(s,c,'v',x,.5,wallV),ref]));
  let pMean=0;for(const p of s.p)pMean+=p/s.p.length;
  const metrics={grid:[n,n],...d,uRms:eu.rms,uMax:eu.max,vRms:ev.rms,vMax:ev.max,pMean:round(pMean),uProfile:eu.points,vProfile:ev.points};
  cavityMetrics.push(metrics);
  assert.ok(eu.rms<.035,'Ghia u RMS <3.5% U; got '+eu.rms);
  assert.ok(ev.rms<.025,'Ghia v RMS <2.5% U; got '+ev.rms);
  assert.ok(d.steadyCount>=3,'cavity reached quasi-steady criterion');
  assert.ok(Math.abs(pMean)<.05,'cavity pressure mean close to zero');
  return metrics;
 });
}
if(channelMetrics.length>1)run('channel refinement trend',()=>{
 const [a,b]=channelMetrics;
 assert.ok(b.profileRms<a.profileRms&&b.relativePressureGradientError<a.relativePressureGradientError,'channel profile and pressure gradient errors decrease under refinement');
 return {coarseProfileRms:a.profileRms,fineProfileRms:b.profileRms,coarsePressureError:a.relativePressureGradientError,finePressureError:b.relativePressureGradientError};
});
if(cavityMetrics.length>1)run('cavity refinement trend',()=>{
 const a=cavityMetrics[0],b=cavityMetrics.at(-1);
 assert.ok(b.uRms<a.uRms&&b.vRms<a.vRms,'both centerline RMS errors decrease under refinement');
 return {coarse:[a.uRms,a.vRms],fine:[b.uRms,b.vRms],grids:cavityMetrics.map(x=>x.grid)};
});
// These cases are smoke-tested for conservation and finiteness only; this is
// not a published benchmark match. Geometry/force resolution is not verified.
for(const caseId of ['obstacle','step','free']){
 run('unvalidated open case smoke '+caseId,()=>{
  const c=cfg({nx:48,ny:24,lx:2,ly:1,nu:.02,U:.5,caseId,inlet:'uniform',obstacles:undefined});
  const {m,s,d}=integrate(c,{target:quick?1:4,batch:20,maxSteps:12000});
  const mask=maskVelocity(s),flux=openFlux(s,c);
  if(caseId!=='free')assert.ok(mask.solidCells>0,'preset actually contains a solid');
  return {...d,...mask,relativeFluxMismatch:flux,faceAudit:faceAudit(m,s,c)};
 });
}
if(!quick)run('UI-scale grid stability and compute cost (10 steps)',()=>{
 const cases=[{caseId:'channel',nx:96,ny:48,lx:2},{caseId:'obstacle',nx:160,ny:80,lx:2,obstacles:undefined},{caseId:'cavity',nx:80,ny:80,lx:1}];
 return Object.fromEntries(cases.map(o=>{
  const c=cfg({...o,nu:.001,U:.1});const m=Solver.create(c),start=performance.now();m.step(10);const ms=performance.now()-start,s=m.snapshot();finite(s,c);
  const d=diagnostics(s,c);assert.ok(d.normalizedDiv<1e-6,'UI-grid continuity');return [o.caseId,{grid:[o.nx,o.ny],dt:d.dt,cfl:d.cfl,divRms:d.divRms,msPerStep:round(ms/10),fluxMismatch:openFlux(s,c),...faceAudit(m,s,c)}];
 }));
});
console.log('SUMMARY',JSON.stringify(results));
if(results.some(r=>!r.ok))process.exitCode=1;
