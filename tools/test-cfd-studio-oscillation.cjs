'use strict';
const assert=require('node:assert/strict'),S=require('../dist/cfd-studio-interface-solver.js');
const water={rhoL:998.2,rhoG:1.204,muL:.001002,muG:1.81e-5,gravity:0,sigma:.072,fill:.5,deformation:.05,transport:'plic'};
const cfg=(n=48,extra={})=>({caseId:'droplet',nx:n,ny:n,lx:.04,ly:.04,vof:{...water,...extra}});
const ref=2*Math.PI/Math.sqrt(6*.072/((998.2+1.204)*.01**3));
function run(n,batch=48){
 const m=S.create(cfg(n));assert(S.oscillationBenchmark(m.config));assert.equal(S.oscillationHorizon(m.config),.35);
 let s=m.snapshot(),minHF=1,maxVolume=0,maxDiv=0,maxEx=0;assert.equal(s.interfaceStats.oscillation.measuredPeriodS,null);
 while(s.stable&&s.time<.35-1e-12){
  s=m.step(batch);const d=s.interfaceStats;minHF=Math.min(minHF,d.hfCoverage);maxVolume=Math.max(maxVolume,Math.abs(d.volumeError));maxDiv=Math.max(maxDiv,s.divRms);maxEx=Math.max(maxEx,d.maxBoundExcess);
  assert(d.alphaMin>=0&&d.alphaMax<=1);assert(s.cfl<=.4+1e-12);assert(s.dt<=d.capillaryDt+1e-12);
 }
 assert(s.stable,s.reason);assert.equal(s.time,.35);assert.equal(m.step(24).time,.35);
 const f=s.interfaceStats.oscillation;assert(f.benchmarkEligible);assert.equal(f.referencePeriodS,ref);assert.equal(f.horizonS,.35);
 assert(f.firstNegativePeak.quadrupole<0&&f.firstPositivePeak.quadrupole>0);
 assert(f.firstNegativePeak.timeS<f.firstPositivePeak.timeS);
 assert(Math.abs(f.measuredPeriodS-ref)/ref<.03);assert(Math.abs(f.zeroCrossingPeriodS-f.measuredPeriodS)/ref<.01);assert(f.effectiveDamping>0&&f.effectiveDamping<.2);
 assert(minHF>.95);assert(maxVolume<1e-10);assert(maxDiv<1e-6);assert(maxEx<1e-7);
 console.log(n,batch,JSON.stringify({oscillation:f,minHF,maxVolume,maxDiv,maxEx,steps:s.step}));
 return {s,f};
}
const a=run(48,48),b=run(48,17);
assert.deepEqual(a.f,b.f);assert.deepEqual(a.s.liquid,b.s.liquid);console.log('PASS diagnostics invariant to snapshot batch cadence');
for(const v of [{transport:'algebraic'},{sigma:.071},{fill:.49},{rhoL:998.3},{rhoG:1.3},{muL:.002},{muG:.000019},{deformation:.02},{deformation:.06}]){
 const m=S.create(cfg(48,v));assert(!S.oscillationBenchmark(m.config));assert.equal(S.oscillationHorizon(m.config),.05);let s=m.step(10000);assert(s.time<=.05+1e-12);
}
const rest=S.create(cfg(48,{deformation:0}));assert.equal(S.oscillationHorizon(rest.config),.2);assert(!rest.snapshot().interfaceStats.oscillation);
assert.equal(S.oscillationHorizon(S.create({caseId:'dam-break'}).config),Infinity);
console.log('PASS strict case and horizon gate');
if(process.argv.includes('--full')){
 const c=run(96),d=run(128);assert(Math.abs(c.f.measuredPeriodS-ref)<Math.abs(a.f.measuredPeriodS-ref));assert(Math.abs(d.f.measuredPeriodS-ref)<Math.abs(c.f.measuredPeriodS-ref));console.log('PASS oscillation spatial convergence');
}
console.log('CAPILLARY OSCILLATION VERIFICATION PASSED');
