'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const local=fs.existsSync(path.join(__dirname,'cfd-studio-interface-solver.js')),S=require(local?'./cfd-studio-interface-solver.js':'../dist/cfd-studio-interface-solver.js'),R=.005,A0=2*Math.PI*R*R,U=.08;
const cfg=(preset,nx=96)=>({caseId:'interaction',nx,ny:nx/2,lx:.048,ly:.024,vof:{rhoL:1000,rhoG:100,muL:.005,muG:.0005,gravity:0,sigma:.072,fill:5/12,perturbation:0,transport:'plic',interactionPreset:preset,impulseSpeed:U}});
const countComponents=(f,nx,ny)=>{
 const seen=new Uint8Array(f.length),queue=new Int32Array(f.length);let count=0;
 for(let c=0;c<f.length;c++){if(f[c]<.5||seen[c])continue;count++;let a=0,b=1;queue[0]=c;seen[c]=1;while(a<b){const k=queue[a++],i=k%nx,j=k/nx|0;
  for(const v of [i>0?k-1:-1,i<nx-1?k+1:-1,j>0?k-nx:-1,j<ny-1?k+nx:-1])if(v>=0&&!seen[v]&&f[v]>=.5){seen[v]=1;queue[b++]=v;}
 }}return count;
};
function inspect(m,s,preset){
 const z=s.interfaceStats.interaction,{u,v,alpha,density,nx,ny,dx,dy}=m.faceSnapshot(),f=alpha.map(a=>preset==='drops'?a:1-a);
 let aL=0,aR=0,xL=0,xR=0,uL=0,uR=0,px=0,py=0,div=0,symX=0,symY=0;
 for(let j=0;j<ny;j++){
  assert(u[j*(nx+1)]===0);assert(u[j*(nx+1)+nx]===0);
  for(let i=0;i<nx;i++){const c=j*nx+i,k=j*(nx+1)+i,x=(i+.5)*dx,a=f[c],uc=.5*(u[k]+u[k+1]),vc=.5*(v[c]+v[c+nx]);assert(alpha[c]>=0&&alpha[c]<=1);assert(Math.abs(density[c]-(100+900*alpha[c]))<1e-10);
   if(i<nx/2){aL+=a;xL+=a*x;uL+=a*uc}else{aR+=a;xR+=a*x;uR+=a*uc}
   px+=density[c]*uc;py+=density[c]*vc;div+=((u[k+1]-u[k])/dx+(v[c+nx]-v[c])/dy)**2;
   symX+=Math.abs(a-f[j*nx+nx-1-i]);symY+=Math.abs(a-f[(ny-1-j)*nx+i]);
  }
 }
 for(let i=0;i<nx;i++){assert(v[i]===0);assert(v[ny*nx+i]===0)}
 assert.equal(countComponents(f,nx,ny),2,'two separate threshold components');
 assert(Math.abs(z.phaseAreaM2-(aL+aR)*dx*dy)<1e-12);assert(Math.abs(z.leftArea-aL*dx*dy)<1e-12);assert(Math.abs(z.rightArea-aR*dx*dy)<1e-12);
 assert(Math.abs(z.leftCentroidX-xL/aL)<1e-12);assert(Math.abs(z.rightCentroidX-xR/aR)<1e-12);
 assert(Math.abs(z.leftMeanVelocity-uL/aL)<1e-12);assert(Math.abs(z.rightMeanVelocity-uR/aR)<1e-12);
 assert(Math.abs(z.momentumX-px*dx*dy)<1e-12);assert(Math.abs(z.momentumY-py*dx*dy)<1e-12);
 assert(Math.abs(z.symmetryError-Math.max(symX,symY)/(2*(aL+aR)))<1e-12);
 assert(Math.abs(s.divRms-Math.sqrt(div/(nx*ny)))<1e-10);
 assert(s.stable,s.reason);assert(z.gapM>0);assert(z.gapCells>2.8);assert(z.hfCoverage>=.7);
 assert(Math.abs(z.volumeError)<1e-10);assert(z.symmetryError<1e-4);assert(z.momentumResidual<1e-4);assert(s.divRms<1e-5);assert(s.cfl<=.4+1e-12);assert(s.diffusionNumber<=.18+1e-12);assert(s.interfaceStats.maxBoundExcess<1e-7);
}
function run(preset,nx,batch=16){
 const m=S.create(cfg(preset,nx)),initial=m.snapshot(),z0=initial.interfaceStats.interaction;
 assert(Math.abs(z0.phaseAreaM2-A0)<1e-12);assert(Math.abs(z0.leftMeanVelocity-U)<1e-6);assert(Math.abs(z0.rightMeanVelocity+U)<1e-6);assert(initial.divRms<1e-10);assert(z0.momentumResidual<1e-12);assert.equal(z0.plannedHorizonS,preset==='drops'?.06:.12);
 let s=initial,maxVol=0,maxSym=0,maxMom=0,maxDiv=0,minHF=1;
 function advance(target){while(s.stable&&!s.interfaceStats.interaction.contactGuard&&s.time<target-1e-12){s=m.step(batch,target);inspect(m,s,preset);const z=s.interfaceStats.interaction;maxVol=Math.max(maxVol,Math.abs(z.volumeError));maxSym=Math.max(maxSym,z.symmetryError);maxMom=Math.max(maxMom,z.momentumResidual);maxDiv=Math.max(maxDiv,s.divRms);minHF=Math.min(minHF,z.hfCoverage);}}
 const t=preset==='drops'?.025:.06;advance(t);assert(Math.abs(s.time-t)<1e-12);const common=s.interfaceStats.interaction;assert(common.gapM<.75*z0.initialGapM);
 advance(z0.plannedHorizonS);const end=s.interfaceStats.interaction;assert(s.stable&&!s.reason);assert(end.contactGuard);assert(end.gapM<=end.resolutionLimitM);assert(end.gapM>0);assert.equal(end.horizonS,s.time);assert.equal(m.step(200).time,s.time);assert.deepEqual(m.snapshot(),s);
 console.log(preset,nx,batch,JSON.stringify({common,end,steps:s.step,maxVol,maxSym,maxMom,maxDiv,minHF}));return {common,end,s};
}
for(const p of ['drops','bubbles']){
 const c=cfg(p);for(const [key,val] of [['rhoL',999],['rhoG',1],['muL',.01],['muG',.001],['gravity',9.81],['sigma',.04],['fill',.4],['impulseSpeed',.1],['transport','algebraic']])assert.throws(()=>S.create({...c,vof:{...c.vof,[key]:val}}));
 assert.throws(()=>S.create({...c,nx:48,ny:24}));assert.throws(()=>S.create({...c,lx:.04}));
 const a=run(p,96,16),b=run(p,96,23);assert.deepEqual(a.s,b.s);console.log('PASS guard and diagnostics unaffected by worker batch cadence',p);
 if(process.argv.includes('--full')){const f=run(p,160,16);assert(Math.abs(a.common.gapM-f.common.gapM)<.0006);assert(Math.abs(a.common.centroidSeparationM-f.common.centroidSeparationM)<.0005);console.log('PASS common-time two-grid comparison',p);}
}
if(process.argv.includes('--baseline')){
 const baseline=local?require('./baseline-interface-solver.js'):(()=>{const Module=require('module'),{execFileSync}=require('child_process'),f=path.resolve(__dirname,'../dist/cfd-studio-interface-solver.js'),m=new Module(f,module);m.filename=f;m.paths=module.paths;m._compile(execFileSync('git',['show','4acea76:dist/cfd-studio-interface-solver.js'],{encoding:'utf8'}),f);return m.exports})();
 const previous=[];
 for(const id of ['dam-break','bubble','stratified','droplet','hysing1'])for(const transport of id==='hysing1'?['plic']:['algebraic','plic'])previous.push({caseId:id,nx:id==='hysing1'?48:id==='bubble'?24:48,ny:id==='hysing1'?96:id==='bubble'||id==='droplet'?48:24,vof:{transport,...(id==='droplet'?{deformation:.05}:{}),...(id==='stratified'?{perturbation:.02}:{})}});
 for(const wavePreset of ['gravity','capillary','combined'])previous.push({caseId:'waves',nx:48,ny:24,vof:{wavePreset}});
 for(const c of previous){const a=baseline.create(c),b=S.create(c);assert.deepEqual(a.config,b.config);assert.deepEqual(a.step(24),b.step(24));console.log('PASS prior bitwise case',c.caseId,c.vof.transport||c.vof.wavePreset)}
}
console.log('PRECONTACT PAIR INTERACTION VERIFICATION PASSED');
