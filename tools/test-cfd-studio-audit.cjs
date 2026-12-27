'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),S=require('../dist/cfd-studio-solver.js'),V=require('../dist/cfd-studio-interface-solver.js'),P=require('../dist/cfd-studio-plic.js');
let passes=0;function test(n,fn){fn();passes++;console.log('PASS '+n)}
function finite(s){for(let k of ['u','v','p','omega','liquid','temperature','particles'])if(s[k])assert(s[k].every(Number.isFinite),k);assert(s.stable,s.reason);assert(s.cfl>=0);assert(s.divRms<1e-5)}
test('exact pure donor geometric fluxes and zero artificial limiter correction',()=>{
 const nx=12,ny=8,a=new Float64Array(nx*ny).fill(1),out=a.slice(),u=new Float64Array((nx+1)*ny),v=new Float64Array(nx*(ny+1)),fx=u.slice(),fy=v.slice();
 const psi=(i,j)=>Math.sin(Math.PI*i/nx)**2*Math.sin(Math.PI*j/ny)**2;
 for(let j=0;j<ny;j++)for(let i=1;i<nx;i++)u[j*(nx+1)+i]=psi(i,j+1)-psi(i,j);
 for(let j=1;j<ny;j++)for(let i=0;i<nx;i++)v[j*nx+i]=-(psi(i+1,j)-psi(i,j));
 const tr=P.createTransport(nx,ny,1,1);assert.equal(tr.update(a,u,v,.13,out,fx,fy),1);assert.deepEqual(fx,u);assert.deepEqual(fy,v);
 assert(out.every(x=>Math.abs(x-1)<1e-15));
 a.fill(0);assert.equal(tr.update(a,u,v,.13,out,fx,fy),1);assert(fx.every(x=>x===0));assert(fy.every(x=>x===0));assert(out.every(x=>x===0));
});
test('worker failed init cannot expose prior simulation through new revision; stale request ignored',()=>{
 const events=[],dist=path.resolve(__dirname,'../dist'),ctx=vm.createContext({console,self:{postMessage(m,transfers){events.push({m,transfers})}}});
 ctx.importScripts=(...args)=>{for(const arg of args)vm.runInContext(fs.readFileSync(path.join(dist,arg.split('?')[0]),'utf8'),ctx,{filename:arg})};
 vm.runInContext(fs.readFileSync(path.join(dist,'cfd-studio-worker.js'),'utf8'),ctx);
 const post=data=>ctx.self.onmessage({data});
 post({type:'init',revision:1,config:{caseId:'channel',nx:24,ny:12}});
 assert.equal(events.at(-1).m.type,'ready');assert.equal(events.at(-1).m.revision,1);assert.equal(events.at(-1).transfers.length,5);
 post({type:'step',revision:9,count:1});assert.equal(events.length,1);
 post({type:'step',revision:1,count:1});assert.equal(events.at(-1).m.snapshot.step,1);
 post({type:'init',revision:2,config:{caseId:'invalid'}});assert.equal(events.at(-1).m.type,'error');
 const len=events.length;post({type:'step',revision:2,count:1});assert.equal(events.length,len);
 post({type:'init',revision:3,config:{caseId:'dam-break',nx:48,ny:24,vof:{transport:'plic'}}});assert.equal(events.at(-1).m.type,'ready');assert.equal(events.at(-1).transfers.length,6);
 post({type:'step',revision:3,count:2,endTime:.01});assert.equal(events.at(-1).m.snapshot.time,.01);assert.equal(events.at(-1).m.snapshot.stable,true);
});
test('all classic fine-grid presets at maximum UI Reynolds (60 steps)',()=>{
 for(const id of ['channel','cavity','obstacle','step','free']){
  const m=S.create({caseId:id,nx:id==='cavity'?128:160,ny:id==='cavity'?128:80,U:1,nu:.005,rho:1}),s=m.step(60);finite(s);assert(s.step===60);assert(s.cfl<=.65+1e-12);assert(Math.abs(s.massImbalance)<1e-6);console.log(id,s.time,s.divRms,s.massImbalance);
 }
});
test('fine VOF high-density-ratio, high-gravity and extreme fill/perturbation (60 steps)',()=>{
 for(const transport of ['algebraic','plic'])for(const id of ['dam-break','bubble','stratified']){
  const b=id==='bubble',m=V.create({caseId:id,nx:b?80:160,ny:b?160:80,lx:b?1:2,ly:b?2:1,vof:{transport,rhoL:1000,rhoG:1,fill:b?.08:.1,gravity:20,perturbation:id==='stratified'?.095:0}}),s=m.step(60);finite(s);const f=s.interfaceStats;assert(s.step===60);assert(Math.abs(f.volumeError)<1e-10);assert(f.alphaMin>=0&&f.alphaMax<=1);assert(s.cfl<=.4+1e-12);console.log(id,transport,s.time,s.divRms,f.volumeError);
 }
});
test('capillary diameter, deformation and sigma extremes, both transports (60 steps or horizon)',()=>{
 for(const transport of ['algebraic','plic'])for(const [fill,deformation,sigma] of [[.35,.3,.2],[.65,.3,.2],[.35,0,.2],[.65,0,0]]){
  const m=V.create({caseId:'droplet',nx:48,ny:48,vof:{transport,fill,deformation,sigma}}),s=m.step(60);finite(s);const f=s.interfaceStats;assert(Math.abs(f.volumeError)<1e-10);assert(f.alphaMin>=0&&f.alphaMax<=1);assert(s.cfl<=.4+1e-12);assert(s.dt<=f.capillaryDt+1e-12||!sigma);if(!sigma)assert.equal(s.maxSpeed,0);console.log(transport,fill,deformation,sigma,s.time,f.hfCoverage,f.volumeError);
 }
});
test('unsupported geometries fail rather than producing false results',()=>{
 assert.throws(()=>S.create({caseId:'free',nx:48,ny:24,obstacles:[{shape:'rectangle',x:.5,y:.5,w:.1,h:1}]}),/disconnected/);
 assert.throws(()=>V.create({caseId:'droplet',nx:16,ny:16,vof:{fill:.35,deformation:.3}}),/resolved/);
 assert.throws(()=>V.create({caseId:'stratified',vof:{sigma:.072}}),/surface tension/);
});
console.log(passes+' additional audit test groups passed');
