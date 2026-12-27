'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/cfd-studio-interface-solver.js'))?'../dist/':'../';
const S=require(root+'cfd-studio-interface-solver.js'),A=require(root+'cfd-studio-analysis.js');
const water={rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:0,sigma:.072,fill:.5,perturbation:0,deformation:0};
const config=(n,opts={})=>({caseId:'droplet',nx:n,ny:n,lx:.04,ly:.04,obstacles:[],vof:{...water,...opts}});
function stateCheck(s){
 assert(s.stable,s.reason);const d=s.interfaceStats;
 assert(Math.abs(d.volumeError)<1e-10);assert(d.alphaMin>=0&&d.alphaMax<=1);
 assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);assert(s.divRms<1e-5);
 if(d.capillaryDt!==null)assert(s.dt<=d.capillaryDt+1e-12);
 for(const a of [s.u,s.v,s.p,s.omega,s.liquid])assert(a.every(Number.isFinite));
}
function run(m,t){let s=m.snapshot();for(let i=0;i<1000&&s.time<t-1e-12;i++){s=m.step(24,t);stateCheck(s)}assert(Math.abs(s.time-t)<1e-12);return s}
const results=[];
for(const n of [32,48,96]){
 const m=S.create(config(n)),initial=m.snapshot();assert(Math.abs(initial.interfaceStats.liquidVolume-Math.PI*.01**2)<1e-13);
 const s=run(m,.01),f=s.interfaceStats;
 assert(Math.abs(f.laplaceReference-7.2)<1e-10);assert(Math.abs(f.laplaceError)<.01);assert(f.hfCoverage>.95);assert(f.spuriousVelocity<2e-4);
 results.push([n,f.pressureJump,f.laplaceError,f.spuriousVelocity,s.divRms,f.volumeError]);
 console.log('static',results.at(-1));
}
for(let i=1;i<results.length;i++){assert(Math.abs(results[i][2])<Math.abs(results[i-1][2]));assert(results[i][3]<results[i-1][3])}
const m=S.create(config(48)),steady=run(m,.2);assert(Math.abs(steady.interfaceStats.laplaceError)<.01);assert(steady.maxSpeed<1e-4);assert.equal(m.step(20).time,.2);
console.log('long static',steady.interfaceStats.pressureJump,steady.maxSpeed,steady.interfaceStats.volumeError);
for(const n of [48,96]){
 const m=S.create(config(n,{deformation:.2})),s0=m.snapshot(),s=run(m,.05),f=s.interfaceStats;
 assert(f.shapeRatio<s0.interfaceStats.shapeRatio-.1);assert(f.shapeRatio>1);assert(f.hfCoverage>=.5);assert.equal(f.laplaceError,null);assert.equal(f.spuriousVelocity,null);assert.equal(m.step(20).time,.05);
 const z=S.create(config(n,{deformation:.2,sigma:0})),a=z.snapshot(),b=run(z,.05);assert.deepEqual(a.liquid,b.liquid);assert.equal(b.maxSpeed,0);assert.equal(b.interfaceStats.pressureJump,0);assert.equal(a.interfaceStats.shapeRatio,b.interfaceStats.shapeRatio);
 console.log('deformed',n,s0.interfaceStats.shapeRatio,f.shapeRatio,f.hfCoverage,s.maxSpeed,'zero sigma stationary');
}
const opts=config(48,{deformation:.2,sigma:.04});const validated=A.validateConfig(JSON.parse(JSON.stringify(S.create(opts).config)));assert.equal(validated.vof.sigma,.04);assert.equal(validated.vof.deformation,.2);assert.deepEqual(S.create(validated).config,S.create(opts).config);
for(const vof of [{gravity:9.81},{sigma:.201},{deformation:.31},{fill:.34}])assert.throws(()=>S.create(config(48,vof)));
if(process.argv.includes('--baseline')){
 const base=require('./reference/cfd-studio-interface-solver-v4.js');
 for(const caseId of ['dam-break','bubble','stratified']){
  const conf={caseId,nx:caseId==='bubble'?24:48,ny:caseId==='bubble'?48:24,lx:caseId==='bubble'?1:2,ly:caseId==='bubble'?2:1,vof:{...water,sigma:0,gravity:9.81,fill:caseId==='bubble'?.25:.6,perturbation:caseId==='stratified'?.025:0}};
  const a=base.create(conf).step(24),b=S.create(conf).step(24);
  for(const name of ['u','v','p','omega','liquid','mask'])assert.deepEqual(a[name],b[name]);
  for(const name of ['time','step','dt','divRms','divMax','pressureResidual','pressureIterations','maxSpeed','interfaceStats'])assert.deepEqual(a[name],b[name]);
  console.log('σ=0 baseline bitwise regression:',caseId);
 }
}
console.log('CAPILLARY VERIFICATION PASSED');
