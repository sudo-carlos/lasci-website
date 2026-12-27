'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const local=fs.existsSync(path.join(__dirname,'cfd-studio-interface-solver.js')),S=require(local?'./cfd-studio-interface-solver.js':'../dist/cfd-studio-interface-solver.js');
const presets=['gravity','capillary','combined'];
const config=(preset,nx=48)=>({caseId:'waves',nx,ny:nx/2,lx:.04,ly:.02,vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:1.81e-5,gravity:preset==='capillary'?0:9.81,sigma:preset==='gravity'?0:.072,fill:.5,perturbation:.025,transport:'plic',wavePreset:preset}});
function independent(m,s){
 const f=s.interfaceStats.wave,{u,v,alpha,nx,ny,dx,dy,sidewallShearLeft,sidewallShearRight,wallShearBottom,wallShearTop}=m.faceSnapshot();
 for(const x of [sidewallShearLeft,sidewallShearRight,wallShearBottom,wallShearTop])assert(x.every(q=>q===0));
 let vol=0,amp=0,div=0;const k=2*Math.PI/s.lx;
 for(let j=0;j<ny;j++){
  assert.equal(u[j*(nx+1)],0);assert.equal(u[j*(nx+1)+nx],0);
  for(let i=0;i<nx;i++){const c=j*nx+i,z=j*(nx+1)+i,a=alpha[c];assert(a>=0&&a<=1);vol+=a*dx*dy;div+=((u[z+1]-u[z])/dx+(v[c+nx]-v[c])/dy)**2;
   amp+=a*dy*(Math.sin(k*(i+1)*dx)-Math.sin(k*i*dx))/(k*dx);
  }
 }
 for(let i=0;i<nx;i++){assert.equal(v[i],0);assert.equal(v[ny*nx+i],0)}
 assert(Math.abs(vol-.0004)<1e-11);assert(Math.abs(2*amp/nx-f.amplitudeM)<1e-12);assert(Math.abs(Math.sqrt(div/(nx*ny))-s.divRms)<1e-10);
 assert(s.stable,s.reason);assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);assert(s.divRms<1e-5);assert(Math.abs(f.volumeError)<1e-10);
 assert(s.interfaceStats.maxBoundExcess<1e-7);assert(f.hfCoverage===null||f.hfCoverage>.9);
}
function run(preset,nx,batch=24){
 const m=S.create(config(preset,nx)),init=m.snapshot();let s=init,w=s.interfaceStats.wave,maxVol=0,maxDiv=0,minHF=1;
 assert(Math.abs(w.initialAmplitudeM-.0005)<1e-6);assert.equal(w.measuredFrequencyHz,null);assert.equal(init.maxSpeed,0);
 independent(m,s);
 while(s.stable&&s.time<w.horizonS-1e-12){s=m.step(batch,w.horizonS);w=s.interfaceStats.wave;independent(m,s);maxVol=Math.max(maxVol,Math.abs(w.volumeError));maxDiv=Math.max(maxDiv,s.divRms);if(w.hfCoverage!==null)minHF=Math.min(minHF,w.hfCoverage)}
 assert.equal(s.time,w.horizonS);assert.equal(m.step(24).time,s.time);
 assert(w.firstNegativePeak.amplitudeM<0&&w.firstPositivePeak.amplitudeM>0);assert(w.measuredFrequencyHz>0);assert(w.effectiveDamping>=0);
 const error=Math.abs(w.measuredFrequencyHz/w.referenceFrequencyHz-1);
 assert(error<.02);assert(Math.abs(w.zeroCrossingPeriodS-w.measuredPeriodS)/w.referencePeriodS<.01);
 console.log(preset,nx,JSON.stringify({w,error,maxVol,maxDiv,minHF,steps:s.step}));return {error,s,w};
}
for(const p of presets){const c=config(p);for(const [key,val] of [['rhoL',1000],['fill',.4],['perturbation',.05],['sigma',.01],['transport','algebraic']])assert.throws(()=>S.create({...c,vof:{...c.vof,[key]:val}}));assert.throws(()=>S.create({...c,lx:.05}));assert.throws(()=>S.create({...c,nx:32,ny:16}));}
console.log('PASS fixed physical configuration and verified grids');
for(const p of presets){
 const coarse=run(p,48),repeat=run(p,48,17);assert.deepEqual(coarse.w,repeat.w);assert.deepEqual(coarse.s.liquid,repeat.s.liquid);console.log('PASS cadence independence',p);
 if(process.argv.includes('--full')){const medium=run(p,96),fine=run(p,160);assert(medium.error<coarse.error);assert(fine.error<medium.error);console.log('PASS frequency refinement',p)}
}
if(process.argv.includes('--baseline')){
 const baseline=local?require('./baseline-interface-solver.js'):(()=>{const Module=require('module'),{execFileSync}=require('child_process'),f=path.resolve(__dirname,'../dist/cfd-studio-interface-solver.js'),m=new Module(f,module);m.filename=f;m.paths=module.paths;m._compile(execFileSync('git',['show','a149a90:dist/cfd-studio-interface-solver.js'],{encoding:'utf8'}),f);return m.exports})();
 for(const id of ['dam-break','bubble','stratified','droplet','hysing1'])for(const transport of id==='hysing1'?['plic']:['algebraic','plic']){
  const cfg={caseId:id,nx:id==='hysing1'?48:id==='bubble'?24:48,ny:id==='hysing1'?96:id==='bubble'||id==='droplet'?48:24,vof:{transport,...(id==='droplet'?{deformation:.05}:{}),...(id==='stratified'?{perturbation:.02}:{})}};
  const a=baseline.create(cfg),b=S.create(cfg);assert.deepEqual(a.config,b.config);assert.deepEqual(a.step(24),b.step(24));console.log('PASS previous bitwise result',id,transport)
 }
}
console.log('STANDING WAVE VERIFICATION PASSED');
