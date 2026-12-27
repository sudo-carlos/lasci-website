'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),local=fs.existsSync(path.join(__dirname,'cfd-studio-interface-solver.js'));
const S=require(local?'./cfd-studio-interface-solver.js':'../dist/cfd-studio-interface-solver.js');
const cfg=(stage,nx=72,speed=.5)=>({caseId:'impact',nx,ny:2*nx/3,lx:.036,ly:.024,vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:9.81,sigma:.072,fill:.375,perturbation:0,transport:'plic',impactStage:stage,impactSpeed:speed}});
const A0=.036*.009+Math.PI*.003**2;
function inspect(m,s,stage){
 const f=m.faceSnapshot(),q=s.interfaceStats.impact,{nx,ny,dx,dy,alpha,u,v}=f;let vol=0,div=0,sym=0,center=0,pmin=Infinity,pmax=-Infinity,overhang=0,gap=Infinity;
 for(const x of [f.sidewallShearLeft,f.sidewallShearRight,f.wallShearBottom,f.wallShearTop])assert(x.every(a=>a===0));
 for(let j=0;j<ny;j++){assert.equal(u[j*(nx+1)],0);assert.equal(u[j*(nx+1)+nx],0)}
 for(let i=0;i<nx;i++){assert(v[i]===0);assert(v[ny*nx+i]===0);let jumps=0,last=1,jPool=-1,jDrop=-1;
  for(let j=0;j<ny;j++){const c=j*nx+i,z=j*(nx+1)+i,a=alpha[c];assert(a>=0&&a<=1);vol+=a*dx*dy;div+=((u[z+1]-u[z])/dx+(v[c+nx]-v[c])/dy)**2;sym+=Math.abs(a-alpha[j*nx+nx-i-1]);pmin=Math.min(pmin,s.p[c]);pmax=Math.max(pmax,s.p[c]);
   if(i===nx/2||i===nx/2-1)center+=.5*a*dy;
   const sign=a>=.5?1:0;if(sign!==last){jumps++;if(jumps===1)jPool=j;else if(jumps===2)jDrop=j;last=sign}
   if(j===0)assert(a>.5);if(j===ny-1)assert(a<.5);
  }if(jumps>1)overhang++;
  if(jPool>0&&jDrop>jPool){const a=alpha[(jPool-1)*nx+i],b=alpha[jPool*nx+i],c=alpha[(jDrop-1)*nx+i],d=alpha[jDrop*nx+i];gap=Math.min(gap,(jDrop-jPool+(.5-c)/(d-c)-(a-.5)/(a-b))*dy)}
 }
 assert(Math.abs(vol-A0)<1e-12);assert(Math.abs(Math.sqrt(div/(nx*ny))-s.divRms)<1e-10);assert(Math.abs(sym/(nx*ny)-q.symmetryError)<1e-12);
 assert(Math.abs((pmax-pmin)-q.pressureRange)<1e-3);assert(q.pressureRange<1e4);assert(s.stable,s.reason);assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);assert(s.divRms<1e-5);assert(Math.abs(q.volumeError)<1e-10);assert(q.hfCoverage>.85);assert(q.symmetryError<1e-5);assert.equal(q.wallContactCells,0);assert(s.interfaceStats.maxBoundExcess<1e-7);
 assert.equal(q.overhangColumns,overhang);
 if(stage==='approach'){
  assert(Math.abs(q.gapM-gap)<1e-12);assert(q.gapCells>2.8);
  // Independent flood-fill of thresholded alpha; exactly pool and drop.
  let count=0;const seen=new Uint8Array(nx*ny),queue=new Int32Array(nx*ny);
  for(let z=0;z<alpha.length;z++)if(alpha[z]>=.5&&!seen[z]){count++;let top=0,tail=1;seen[z]=1;queue[0]=z;while(top<tail){const c=queue[top++],i=c%nx,j=c/nx|0;for(const a of [i?c-1:-1,i+1<nx?c+1:-1,j?c-nx:-1,j+1<ny?c+nx:-1])if(a>=0&&!seen[a]&&alpha[a]>=.5){seen[a]=1;queue[tail++]=a}}}
  assert.equal(count,2);assert(Math.abs(q.dropVolumeError)<1e-8);
 }else{
  assert.equal(overhang,0);assert(Math.abs(center-q.centerHeightM)<1e-12);assert(Math.abs(Math.max(0,.009-center)-q.centerCavityDepthM)<1e-12);
 }
}
function run(stage,nx,speed,batch=48){
 const m=S.create(cfg(stage,nx,speed)),initial=m.snapshot().interfaceStats.impact;let s=m.snapshot(),q=initial,vol=0,div=0,sy=0,hf=1,dropError=0,pres=0;
 inspect(m,s,stage);
 if(stage==='approach'){assert(Math.abs(q.initialGapM-.006)<2e-5);assert(Math.abs(q.dropCentroidYM-.018)<1e-8);assert(Math.abs(q.dropMeanVelocityY+speed)<1e-3*speed)}
 else assert(q.centerHeightM>.014);
 function advance(t){while(s.stable&&!q.contactGuard&&s.time<t-1e-12){s=m.step(batch,t);q=s.interfaceStats.impact;inspect(m,s,stage);vol=Math.max(vol,Math.abs(q.volumeError));div=Math.max(div,s.divRms);sy=Math.max(sy,q.symmetryError);hf=Math.min(hf,q.hfCoverage);pres=Math.max(pres,q.pressureRange);if(stage==='approach')dropError=Math.max(dropError,Math.abs(q.dropVolumeError));}}
 advance(stage==='approach'?.006:.02);const common=q;
 advance(stage==='approach'?.03:.05);assert.equal(s.time,q.horizonS);assert.deepEqual(m.step(48),s);
 if(stage==='approach'){assert(q.contactGuard);assert(q.gapM>0&&q.gapM<=q.resolutionLimitM);assert(common.gapM<.8*initial.gapM)}
 else{assert(!q.contactGuard);assert(q.maximumCavityDepthM>(speed===.3?.002:.004));assert(q.maximumCavityDepthTimeS>.01&&q.maximumCavityDepthTimeS<.04);assert(q.centerCavityDepthM<q.maximumCavityDepthM);}
 console.log(JSON.stringify({stage,nx,speed,initial,common,final:q,vol,div,sy,hf,dropError,pres,steps:s.step}));return s;
}
const arg=process.argv.find(a=>a.startsWith('--case='));
for(const stage of ['approach','post-contact']){const c=cfg(stage);for(const [key,val] of [['rhoL',1000],['fill',.4],['impactSpeed',.7],['sigma',.01],['transport','algebraic'],['impactStage','bounce']])assert.throws(()=>S.create({...c,vof:{...c.vof,[key]:val}}));assert.throws(()=>S.create({...c,lx:.05}));}
if(arg){const [stage,nx,speed]=arg.slice(7).split(',');run(stage,+nx,+speed)}
else for(const stage of ['approach','post-contact']){const s=run(stage,72,.5),t=run(stage,72,.5,31);assert.deepEqual(s,t);console.log('PASS cadence independence',stage);if(process.argv.includes('--full'))for(const speed of [.3,.5])for(const nx of [72,96,144])if(speed!==.5||nx!==72)run(stage,nx,speed)}
if(process.argv.includes('--baseline')&&local){const B=require('./baseline-interface-solver.js');for(const id of ['dam-break','bubble','stratified','droplet','hysing1','waves','interaction','rayleigh-taylor'])for(const vof of id==='rayleigh-taylor'?['unstable','stabilized'].map(rtPreset=>({rtPreset})):id==='waves'?['gravity','capillary','combined'].map(wavePreset=>({wavePreset})):id==='interaction'?['drops','bubbles'].map(interactionPreset=>({interactionPreset})):id==='hysing1'?[{}]:[{transport:'algebraic'},{transport:'plic'}]){const a=B.create({caseId:id,vof}),b=S.create({caseId:id,vof});assert.deepEqual(a.config,b.config);assert.deepEqual(a.step(24),b.step(24));console.log('PASS prior bitwise case',id,vof)}}
console.log('IMPACT VERIFICATION PASSED');
