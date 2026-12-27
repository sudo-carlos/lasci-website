'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/cfd-studio-plic.js'))?'../dist/':'../';
const P=require(root+'cfd-studio-plic.js'),S=require(root+'cfd-studio-interface-solver.js'),A=require(root+'cfd-studio-analysis.js');
let passes=0;function test(name,fn){fn();console.log('PASS',name);passes++}
// Independent Sutherland-Hodgman line clipping and shoelace polygon area.
function polyArea(a,b,c,x=0,y=0,w=1,h=1){
 const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],z=[];let prev=p.at(-1),dp=a*prev[0]+b*prev[1]-c;
 for(const cur of p){const dc=a*cur[0]+b*cur[1]-c;if((dp<=0)!==(dc<=0)){let t=dp/(dp-dc);z.push([prev[0]+t*(cur[0]-prev[0]),prev[1]+t*(cur[1]-prev[1])]);}if(dc<=0)z.push(cur);prev=cur;dp=dc}
 let area=0;for(let i=0;i<z.length;i++){let q=z[(i+1)%z.length];area+=z[i][0]*q[1]-z[i][1]*q[0]}return Math.abs(area)*.5;
}
test('arbitrary orientation, inverse area and independent swept-strip geometry',()=>{
 let e=0,es=0;for(let i=0;i<10000;i++){
  let t=i*2.399963229728653,a=Math.cos(t),b=Math.sin(t),f=(i*.618033988749895)%1,c=P.intercept(a,b,f),w=(i*.123456789)%1;
  e=Math.max(e,Math.abs(polyArea(a,b,c)-f),Math.abs(P.area(a,b,c)-f));
  for(const [x,y,ww,hh] of [[1-w,0,w,1],[0,0,w,1],[0,1-w,1,w],[0,0,1,w]])es=Math.max(es,Math.abs(P.area(a,b,c,x,y,ww,hh)-polyArea(a,b,c,x,y,ww,hh)));
 }assert(e<2e-14);assert(es<2e-14);console.log({maxReconstructionError:e,maxStripError:es});
 for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0],[1,1e-15]])for(let f of [0,.1,.7,1])assert(Math.abs(P.area(a,b,P.intercept(a,b,f))-f)<1e-12);
});
function circle(n,cx=.5,cy=.75,r=.15){
 const a=new Float64Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){let f=0;for(let k=0;k<64;k++){let x=(i+(k+.5)/64)/n,d=r*r-(x-cx)**2;if(d>0){let b=Math.sqrt(d);f+=Math.max(0,Math.min((j+1)/n,cy+b)-Math.max(j/n,cy-b))*n/64}}a[j*n+i]=Math.min(1,f)}return a;
}
function reversal(n,geo){
 const init=circle(n),volume=init.reduce((a,b)=>a+b,0),steps=Math.ceil(2/(.15/n)),h=1/n,dt=2/steps;
 let a=init.slice(),b=a.slice(),fx=new Float64Array((n+1)*n),fy=new Float64Array(n*(n+1)),u=fx.slice(),v=fy.slice(),uu=u.slice(),vv=v.slice(),maxEx=0,volErr=0,accept=0,div=0;
 const psi=(i,j)=>Math.sin(Math.PI*i/n)**2*Math.sin(Math.PI*j/n)**2/Math.PI;
 for(let j=0;j<n;j++)for(let i=1;i<n;i++)u[j*(n+1)+i]=(psi(i,j+1)-psi(i,j))/h;
 for(let j=1;j<n;j++)for(let i=0;i<n;i++)v[j*n+i]=-(psi(i+1,j)-psi(i,j))/h;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const c=j*n+i,k=j*(n+1)+i;div=Math.max(div,Math.abs((u[k+1]-u[k]+v[c+n]-v[c])/h))}
 assert(div<1e-10);
 const tr=P.createTransport(n,n,h,h);let t=performance.now();
 for(let k=0;k<steps;k++){
  const scale=Math.cos(Math.PI*(k+.5)*dt/2);
  for(let i=0;i<u.length;i++)uu[i]=u[i]*scale;for(let i=0;i<v.length;i++)vv[i]=v[i]*scale;
  accept+=tr.update(a,uu,vv,dt,b,fx,fy,geo);
  let sum=0;for(let q=0;q<b.length;q++){maxEx=Math.max(maxEx,-b[q],b[q]-1);sum+=b[q];b[q]=Math.max(0,Math.min(1,b[q]));}volErr=Math.max(volErr,Math.abs(sum-volume)/volume);[a,b]=[b,a];
 }
 let e=0,mixed=0;for(let q=0;q<a.length;q++){e+=Math.abs(a[q]-init[q]);if(a[q]>.001&&a[q]<.999)mixed++}
 return {n,geo,l1:e/volume,volErr,maxEx,mixed,accept:accept/steps,ms:performance.now()-t,div};
}
test('prescribed vortex reversal, conservation, bounds and refinement',()=>{
 let ea=Infinity,ep=Infinity;for(const n of [32,64,96]){const a=reversal(n,false),p=reversal(n,true);console.log(a,p);assert(p.l1<a.l1/4);assert(a.l1<ea&&p.l1<ep);assert(p.mixed<a.mixed/4);for(const x of [a,p]){assert(x.volErr<1e-12);assert(x.maxEx<1e-12)}ea=a.l1;ep=p.l1;}
});
const water={rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:9.81,sigma:0,fill:.5,perturbation:0};
function config(caseId,n,extra={}){let b=caseId==='bubble',d=caseId==='droplet';return {caseId,nx:b?n/2:n,ny:b?n:d?n:n/2,lx:d?.04:b?1:2,ly:d?.04:b?2:1,obstacles:[],vof:{...water,fill:b?.25:caseId==='dam-break'?.6:.5,...(d?{gravity:0,sigma:.072,deformation:0}:{}),transport:'plic',...extra}}}
function run(cfg,t){const m=S.create(cfg);let s=m.snapshot();while(s.stable&&s.time<t-1e-12){s=m.step(24,t);let f=s.interfaceStats;assert(s.stable,s.reason);assert(Math.abs(f.volumeError)<1e-10);assert(f.alphaMin>=0&&f.alphaMax<=1);assert(f.maxBoundExcess<1e-7);assert(s.cfl<=.4+1e-12);assert(s.divRms<1e-5);assert(f.geometricAcceptance>=0&&f.geometricAcceptance<=1)}
 assert(Math.abs(s.time-t)<1e-12);return s;
}
test('coupled dam break, rising gas pocket and perturbed stratified water–air at two grids',()=>{
 for(const n of [48,96])for(const id of ['dam-break','bubble','stratified']){let s=run(config(id,n,id==='stratified'?{perturbation:.025}:{}),1.2),f=s.interfaceStats; if(id==='dam-break')assert(f.frontX>1);if(id==='bubble')assert(f.gasCentroidY>.6);console.log(id,n,{steps:s.step,div:s.divRms,areaError:f.volumeError,interfaceCells:f.interfaceCells,front:f.frontX,centroid:f.gasCentroidY});}
});
test('capillary equilibrium and early relaxation with PLIC',()=>{
 for(const n of [48,96]){
  const a=run(config('droplet',n),.01),b=run(config('droplet',n,{deformation:.2}),.05);
  assert(Math.abs(a.interfaceStats.laplaceError)<.01);assert(a.maxSpeed<2e-4);assert(b.interfaceStats.shapeRatio<1.25&&b.interfaceStats.shapeRatio>1);assert(b.interfaceStats.hfCoverage>.95);console.log(n,{pressure:a.interfaceStats.pressureJump,spurious:a.maxSpeed,shape:b.interfaceStats.shapeRatio,heightCoverage:b.interfaceStats.hfCoverage});
 }
});
test('transport configuration import/export and invalid method',()=>{let cfg=config('droplet',48,{deformation:.2,sigma:.04});assert.equal(A.validateConfig(JSON.parse(JSON.stringify(cfg))).vof.transport,'plic');cfg.vof.transport='bad';assert.throws(()=>A.validateConfig(cfg));assert.throws(()=>S.create(cfg));delete cfg.vof.transport;assert.equal(A.validateConfig(cfg).vof.transport,undefined)});
if(process.argv.includes('--baseline'))test('bitwise prior V4.1 algebraic VOF and classic solver source regression',()=>{
 const baseline=require('./reference/cfd-studio-interface-solver-v41.js');
 for(const id of ['dam-break','bubble','stratified','droplet']){const cfg=config(id,48);delete cfg.vof.transport;const a=baseline.create(cfg).step(24),b=S.create(cfg).step(24);assert.deepEqual(a,b);console.log('bitwise identical',id)}
 const prior=fs.readFileSync(path.join(__dirname,'reference/cfd-studio-solver-v41.js'));assert.deepEqual(prior,fs.readFileSync(path.join(__dirname,root,'cfd-studio-solver.js')));
});
console.log(passes+' PLIC verification groups passed');
