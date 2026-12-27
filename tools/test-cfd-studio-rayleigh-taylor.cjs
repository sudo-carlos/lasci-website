'use strict';
const assert=require('node:assert/strict'),path=require('path'),fs=require('fs');
const local=fs.existsSync(path.join(__dirname,'cfd-studio-interface-solver.js')),S=require(local?'./cfd-studio-interface-solver.js':'../dist/cfd-studio-interface-solver.js');
const cfg=(rtPreset,nx=48,perturbation=.01)=>({caseId:'rayleigh-taylor',nx,ny:nx,lx:.012,ly:.012,vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:1.81e-5,gravity:9.81,sigma:rtPreset==='unstable'?0:.072,fill:.5,perturbation,transport:'plic',rtPreset}});
function inspect(m,s) {
 const {u,v,alpha,nx,ny,dx,dy,sidewallShearLeft,sidewallShearRight,wallShearBottom,wallShearTop}=m.faceSnapshot(),q=s.interfaceStats.rayleighTaylor;
 let vol=0,amp=0,div=0,mir=0,wall=0,overhang=0;
 const k=2*Math.PI/s.lx;
 for(const x of [sidewallShearLeft,sidewallShearRight,wallShearBottom,wallShearTop])assert(x.every(q=>q===0));
 for(let j=0;j<ny;j++){assert.equal(u[j*(nx+1)],0);assert.equal(u[j*(nx+1)+nx],0)}
 for(let i=0;i<nx;i++){let jumps=0,last=0;assert.equal(v[i],0);assert.equal(v[ny*nx+i],0);
  for(let j=0;j<ny;j++){const c=j*nx+i,z=j*(nx+1)+i,a=alpha[c];assert(a>=0&&a<=1);vol+=a*dx*dy;div+=((u[z+1]-u[z])/dx+(v[c+nx]-v[c])/dy)**2;mir+=Math.abs(a-alpha[j*nx+nx-i-1]);amp+=(1-a)*dy*(Math.sin(k*(i+1)*dx)-Math.sin(k*i*dx))/(k*dx);
   const sign=a>=.5?1:0;if(sign!==last)jumps++;last=sign;
   if((j===0||j===ny-1)&&(j===0?a:1-a)>.5)wall++;
  }if(jumps>1)overhang++;
 }
 assert(Math.abs(vol-.5*s.lx*s.ly)<1e-12);assert(Math.abs(2*amp/nx-q.amplitudeM)<1e-12);assert(Math.abs(Math.sqrt(div/(nx*ny))-s.divRms)<1e-10);
 assert(s.stable,s.reason);assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);assert(s.divRms<1e-5);assert(Math.abs(q.volumeError)<1e-10);
 assert(s.interfaceStats.maxBoundExcess<1e-7);assert(q.hfCoverage===null||q.hfCoverage>.9);assert(mir/(nx*ny)<1e-5);assert.equal(wall,0);
 return {symmetry:mir/(nx*ny),overhang};
}
function run(preset,nx,perturbation,batch=48){
 const m=S.create(cfg(preset,nx,perturbation)),init=m.snapshot();let s=init,q=s.interfaceStats.rayleighTaylor,vol=0,div=0,symmetry=0,minHF=1,overhang=0;
 assert(Math.abs(q.initialAmplitudeM/(perturbation*.012)-1)<.002);assert.equal(init.maxSpeed,0);assert.equal(q.measuredGrowthRate,null);inspect(m,s);
 const t=.025;
 function advance(t){while(s.stable&&s.time<t-1e-12){s=m.step(batch,t);q=s.interfaceStats.rayleighTaylor;const z=inspect(m,s);vol=Math.max(vol,Math.abs(q.volumeError));div=Math.max(div,s.divRms);symmetry=Math.max(symmetry,z.symmetry);overhang=z.overhang;if(q.hfCoverage!==null)minHF=Math.min(minHF,q.hfCoverage)}}
 advance(t);const early=q;
 if(preset==='unstable'){assert(Math.abs(early.measuredGrowthRate/early.referenceGrowthRate-1)<.05);assert(Math.abs(early.amplitudeM/early.referenceAmplitudeM-1)<.08);}
 advance(q.horizonS);assert.equal(s.time,q.horizonS);assert.equal(m.step(batch).time,s.time);
 let error;
 if(preset==='unstable'){assert(q.amplification>10);assert.equal(q.referenceAmplitudeM,null);assert.equal(q.measuredGrowthRate,early.measuredGrowthRate);assert(q.measuredGrowthTimeS<=.025);error=Math.abs(q.measuredGrowthRate/q.referenceGrowthRate-1)}
 else {assert(q.measuredFrequencyHz>0);error=Math.abs(q.measuredFrequencyHz/q.referenceFrequencyHz-1);assert(error<.04);assert(Math.abs(q.amplification)<1.1)}
 console.log(JSON.stringify({preset,nx,perturbation,early,final:q,error,vol,div,symmetry,minHF,overhang,steps:s.step}));return {s,error};
}
if(process.argv.includes('--baseline')){
 const baseline=local?require('./baseline-interface-solver.js'):(()=>{const Module=require('module'),{execFileSync}=require('child_process'),f=path.resolve(__dirname,'../dist/cfd-studio-interface-solver.js'),m=new Module(f,module);m.filename=f;m.paths=module.paths;m._compile(execFileSync('git',['show','56576df:dist/cfd-studio-interface-solver.js'],{encoding:'utf8'}),f);return m.exports})();
 for(const id of ['dam-break','bubble','stratified','droplet','hysing1','waves','interaction'])for(const vof of id==='waves'?['gravity','capillary','combined'].map(wavePreset=>({wavePreset})):id==='interaction'?['drops','bubbles'].map(interactionPreset=>({interactionPreset})):id==='hysing1'?[{}]:[{transport:'algebraic'},{transport:'plic'}]){const a=baseline.create({caseId:id,vof}),b=S.create({caseId:id,vof});assert.deepEqual(a.config,b.config);assert.deepEqual(a.step(24),b.step(24));console.log('PASS prior bitwise case',id,vof)}
}
for(const p of ['unstable','stabilized']){const c=cfg(p);for(const [key,val] of [['rhoL',1000],['fill',.4],['perturbation',.02],['sigma',.01],['transport','algebraic']])assert.throws(()=>S.create({...c,vof:{...c.vof,[key]:val}}));assert.throws(()=>S.create({...c,lx:.05}));assert.throws(()=>S.create({...c,nx:32,ny:32}));}
const caseArg=process.argv.find(a=>a.startsWith('--case='));
if(caseArg){const [p,n,a]=caseArg.slice(7).split(',');run(p,+n,+a)}
else for(const p of ['unstable','stabilized']){const a=run(p,48,.01),b=run(p,48,.01,31);assert.deepEqual(a.s,b.s);console.log('PASS cadence',p);if(process.argv.includes('--full'))for(const d of [.005,.01])for(const n of [48,96,128])if(d!==.01||n!==48)run(p,n,d)}
console.log('RAYLEIGH–TAYLOR VERIFICATION PASSED');
