'use strict';
/* Repeatable comparison with the v3 Jacobi-PCG baseline. Run from any cwd:
 * node tools/test-cfd-studio-preconditioner.cjs [baseline git ref] [repetitions]
 * Timings include snapshots every four physical steps (worker-like batches),
 * but not browser rendering. This does not assert wall-clock speed because
 * concurrent workloads and host/JIT variance change individual timings.
 */
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),Module=require('node:module');
const repo=path.resolve(__dirname,'..'),baselineRef=process.argv[2]||path.join(__dirname,'reference/cfd-studio-solver-v3.js'),reps=Number(process.argv[3]||3);
assert(Number.isInteger(reps)&&reps>=1&&reps<=10);
const source=fs.existsSync(baselineRef)?fs.readFileSync(baselineRef,'utf8'):(()=>{for(const f of ['dist/cfd-studio-solver.js','cfd-studio-solver.js']){try{return execFileSync('git',['show',baselineRef+':'+f],{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','ignore']})}catch{}}throw Error('Baseline solver not found');})();
const original=new Module('cfd-studio-jacobi-baseline',module);original.filename=path.join(repo,'dist','cfd-studio-jacobi-baseline.js');original._compile(source,original.filename);
const Base=original.exports,Opt=require(fs.existsSync(path.join(repo,'dist/cfd-studio-solver.js'))?'../dist/cfd-studio-solver.js':'../cfd-studio-solver.js');
const base={nx:96,ny:48,lx:2,ly:1,rho:1,nu:.005,U:.5,caseId:'channel',inlet:'parabolic',obstacles:[]};
const alpha=.006/.71,cold=293,hot=313,beta=10000*.006*alpha/(9.81*(hot-cold));
const cases={
 channel:base,
 cavity:{...base,nx:64,ny:64,lx:1,caseId:'cavity',inlet:'uniform'},
 natural:{...base,nx:48,ny:48,lx:1,caseId:'cavity',inlet:'uniform',nu:.006,U:Math.sqrt(9.81*beta*(hot-cold)),thermal:{mode:'natural',alpha,cold,hot,beta}},
 particles:{...base,caseId:'obstacle',inlet:'uniform',obstacles:[{shape:'circle',x:.36,y:.5,w:.15,h:.3}],thermal:{mode:'forced',alpha:.01,cold,hot,beta:0},particle:{enabled:true,diameter:.001,density:2500,gravity:true,count:64}},
 free:{...base,caseId:'free',inlet:'uniform',obstacles:[{shape:'triangle',x:.35,y:.5,w:.12,h:.3},{shape:'rectangle',x:.7,y:.25,w:.1,h:.2}]}
};
const WARM=16,STEPS=96,BATCH=4;
function run(S,c){
 const m=S.create(c);m.step(WARM);let s,niter=0,maxDiv=0,maxMass=0;const t=performance.now();
 for(let i=0;i<STEPS;i+=BATCH){s=m.step(BATCH);assert(s.stable,s.reason);niter+=s.pressureIterations;maxDiv=Math.max(maxDiv,s.divMax);maxMass=Math.max(maxMass,Math.abs(s.massImbalance))}
 return {s,ms:(performance.now()-t)/STEPS,iter:niter*BATCH/STEPS,maxDiv,maxMass};
}
function compare(a,b,c){
 assert.equal(a.step,b.step);assert(Math.abs(a.time-b.time)<1e-7*Math.max(1,a.time));assert.deepEqual(a.mask,b.mask);
 const result={timeDelta:Math.abs(a.time-b.time)};
 for(const k of ['u','v','p','omega','temperature','particles']){
  if(!a[k]&&!b[k])continue;
  assert.equal(a[k].length,b[k].length,k);let max=0,rms=0,scale=0;
  for(let i=0;i<a[k].length;i++){
   const d=a[k][i]-b[k][i];if(k==='particles'&&i%5===4)assert.equal(d,0,'particle status');
   max=Math.max(max,Math.abs(d));rms+=d*d;scale=Math.max(scale,Math.abs(a[k][i]));
  }
  assert(Number.isFinite(max));assert(max<1e-5*Math.max(1,scale),k+' field difference beyond regression threshold');result[k]={max,rms:Math.sqrt(rms/a[k].length),referenceMax:scale};
 }
 if(a.thermal){assert(Math.abs(a.thermal.nuHot-b.thermal.nuHot)<1e-5);result.nuHotDelta=Math.abs(a.thermal.nuHot-b.thermal.nuHot)}
 if(a.particleStats){for(const k of ['active','escaped','deposited','invalid'])assert.equal(a.particleStats[k],b.particleStats[k],k);result.particleStates=Object.fromEntries(['active','escaped','deposited','invalid'].map(k=>[k,a.particleStats[k]]))}
 assert(b.divMax<1e-5*c.U/Math.min(c.lx,c.ly));assert(Math.abs(b.massImbalance)<1e-6);
 return result;
}
function median(x){x=[...x].sort((a,b)=>a-b);return x.length%2?x[x.length>>1]:(x[x.length/2-1]+x[x.length/2])*.5;}
console.log(JSON.stringify({baselineRef,reps,warmSteps:WARM,timedSteps:STEPS,batch:BATCH,node:process.version}));
for(const [name,c] of Object.entries(cases)){
 const bs=[],os=[];let diff;
 for(let r=0;r<reps;r++){
  const order=r%2?[[Opt,os],[Base,bs]]:[[Base,bs],[Opt,os]];
  for(const [S,a] of order)a.push(run(S,c));
  diff=compare(bs[r].s,os[r].s,c);
 }
 const before=median(bs.map(x=>x.ms)),after=median(os.map(x=>x.ms));
 console.log(JSON.stringify({case:name,grid:[c.nx,c.ny],beforeMs:before,afterMs:after,speedup:before/after,beforeIterations:median(bs.map(x=>x.iter)),afterIterations:median(os.map(x=>x.iter)),beforeMaxDiv:Math.max(...bs.map(x=>x.maxDiv)),afterMaxDiv:Math.max(...os.map(x=>x.maxDiv)),beforeMaxMass:Math.max(...bs.map(x=>x.maxMass)),afterMaxMass:Math.max(...os.map(x=>x.maxMass)),difference:diff}));
}
console.log('PASS five baseline/optimized regression and timing comparisons');
