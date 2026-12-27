'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),S=require('../dist/cfd-studio-interface-solver.js');
const reference=fs.readFileSync(path.join(__dirname,'hysing1-reference-tp2d.csv'),'utf8').trim().split('\n').slice(1).map(x=>x.split(',').map(Number));
const base={caseId:'hysing1',nx:48,ny:96,lx:1,ly:2,vof:{rhoL:1000,rhoG:100,muL:10,muG:1,gravity:.98,sigma:24.5,fill:.5,perturbation:0,transport:'plic'}};
assert.equal(reference.length,121);assert.equal(reference[0][0],0);assert.equal(reference.at(-1)[0],3);
for(const [k,v] of [['rhoL',999],['rhoG',1],['muL',9],['muG',.1],['gravity',1],['sigma',1.96],['fill',.4],['transport','algebraic']])assert.throws(()=>S.create({...base,vof:{...base.vof,[k]:v}}));
assert.throws(()=>S.create({...base,nx:24,ny:48}));assert.throws(()=>S.create({...base,nx:40,ny:80}));assert.throws(()=>S.create({...base,lx:2}));
console.log('PASS Hysing exact fixed conditions and verified-grid restrictions');
function check(m,s){
 const f=s.interfaceStats.hysing,{u,v,alpha,nx,ny,dx,dy,sidewallShearLeft,sidewallShearRight}=m.faceSnapshot();
 assert(sidewallShearLeft.every(x=>x===0));assert(sidewallShearRight.every(x=>x===0));
 let g=0,gy=0,gv=0,div=0;
 for(let j=0;j<ny;j++){
  assert.equal(u[j*(nx+1)],0);assert.equal(u[j*(nx+1)+nx],0);
  for(let i=0;i<nx;i++){const c=j*nx+i,k=j*(nx+1)+i,a=1-alpha[c];g+=a;gy+=a*(j+.5)*dy;gv+=a*.5*(v[c]+v[c+nx]);div+=((u[k+1]-u[k])/dx+(v[c+nx]-v[c])/dy)**2;}
 }
 for(let i=0;i<nx;i++){assert.equal(v[i],0);assert.equal(v[ny*nx+i],0);}
 assert(Math.abs(gy/g-f.centroidY)<1e-12);assert(Math.abs(gv/g-f.meanRiseVelocity)<1e-12);
 assert(Math.abs(g*dx*dy-s.interfaceStats.gasVolume)<1e-12);assert(Math.abs(g*dx*dy/(Math.PI*.25**2)-1-f.gasVolumeError)<1e-12);
 assert(Math.abs(Math.sqrt(div/(nx*ny))-s.divRms)<1e-10);assert(f.perimeter>0&&f.circularity!==null);
 assert(Math.abs(f.circularity-2*Math.sqrt(Math.PI*g*dx*dy)/f.perimeter)<1e-12);
 assert(Math.abs(f.contourCircularity-2*Math.sqrt(Math.PI*f.contourArea)/f.perimeter)<1e-12);
 assert(Math.abs(f.contourAreaError-(f.contourArea/(g*dx*dy)-1))<1e-12);
 assert(s.stable,s.reason);assert(s.liquid.every(x=>x>=0&&x<=1));assert(s.cfl<=.4+1e-12);
 assert(Math.abs(f.gasVolumeError)<1e-10);assert(Math.abs(f.contourAreaError)<.02);assert(f.hfCoverage>=.9);
 assert(s.divRms<1e-6);assert(s.interfaceStats.maxBoundExcess<1e-7);
}
function run(n,batch=48){
 const m=S.create({...base,nx:n,ny:2*n});let s=m.snapshot(),errors=[0,0,0],norms=[0,0,0],maxErr=[0,0,0],maxGas=0,maxDiv=0,minHF=1,maxArea=0;
 assert(Math.abs(s.interfaceStats.gasVolume-Math.PI*.25**2)<1e-12);assert(Math.abs(s.interfaceStats.hysing.centroidY-.5)<1e-12);assert.equal(s.interfaceStats.hysing.meanRiseVelocity,0);
 for(const r of reference){
  while(s.stable&&s.time<r[0]-1e-12)s=m.step(batch,r[0]);
  check(m,s);const f=s.interfaceStats.hysing,values=[f.circularity,f.centroidY,f.meanRiseVelocity];
  for(let k=0;k<3;k++){const e=values[k]-r[k+2];errors[k]+=e*e;norms[k]+=r[k+2]**2;maxErr[k]=Math.max(maxErr[k],Math.abs(e));}
  maxGas=Math.max(maxGas,Math.abs(f.gasVolumeError));maxDiv=Math.max(maxDiv,s.divRms);minHF=Math.min(minHF,f.hfCoverage);maxArea=Math.max(maxArea,Math.abs(f.contourAreaError));
 }
 assert(Math.abs(s.time-3)<1e-12);assert.equal(m.step(24).time,s.time);
 const f=s.interfaceStats.hysing,relativeL2=errors.map((e,k)=>Math.sqrt(e/norms[k]));
 assert(relativeL2[0]<.015);assert(relativeL2[1]<.01);assert(relativeL2[2]<.03);
 assert(Math.abs(f.minCircularity-.9013)<.015);assert(Math.abs(f.minCircularityTime-1.9041)<.15);
 assert(Math.abs(f.maxRiseVelocity-.2417)<.005);assert(Math.abs(f.maxRiseVelocityTime-.9213)<.08);assert(Math.abs(f.finalCentroidY-1.0813)<.015);
 console.log(n,JSON.stringify({hysing:f,relativeL2,maxErr,maxGas,maxDiv,minHF,maxArea,steps:s.step}));
 return relativeL2;
}
const a=run(48);
if(process.argv.includes('--full')){const b=run(80);for(let i=0;i<3;i++)assert(b[i]<a[i]);console.log('PASS all time-series errors decrease with refinement');}
console.log('HYSING CASE 1 VERIFICATION PASSED');
