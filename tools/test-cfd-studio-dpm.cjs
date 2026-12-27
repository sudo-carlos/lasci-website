'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=fs.existsSync(path.join(__dirname,'../dist/cfd-studio-solver.js'))?'../dist/':'../',S=require(root+'cfd-studio-solver.js'),D=require(root+'cfd-studio-dpm.js'),O=require(root+'erosion-model.js'),A=require(root+'cfd-studio-analysis.js');
const c={nx:48,ny:24,lx:2,ly:1,rho:1,nu:.015,U:1,caseId:'obstacle',inlet:'uniform',obstacles:[{shape:'circle',x:.36,y:.5,w:.15,h:.3}]};
const p={enabled:true,mode:'dpm',diameter:.002,density:2600,gravity:true,rate:64,massFlow:.001,spread:.2,wall:'stick',en:.65,et:.9,erosion:{erodent:'silica',material:'steel'}};
let passed=0;function test(n,f){f();console.log('PASS '+n);passed++}
function run(m,end,batch=100){let s=m.snapshot(),steps=0;while(s.time<end-1e-12&&s.stable&&steps++<1e5)s=m.step(batch,end);assert(s.stable,s.reason);assert(Math.abs(s.time-end)<1e-10);return s}
function sumCols(a,stride,col){let n=0;for(let i=col;i<a.length;i+=stride)n+=a[i];return n}
const close=(a,b,r=1e-10)=>assert(Math.abs(a-b)<=r*Math.max(Math.abs(a),Math.abs(b),1e-20),a+' != '+b);
function check(s,config){
 const q=s.particleStats,d=s.dpm,f=d.faces,m=d.meta;
 assert.equal(q.issued,q.injected+q.rejected);assert.equal(q.injected,q.active+q.deposited+q.escaped+q.invalid);assert.equal(q.massError,0);assert.equal(q.issued,Math.floor(s.time*config.particle.rate+.5));assert(q.peakActive<=D.MAX_ACTIVE);assert(d.recent.length<=D.MAX_RECENT*d.eventStride);
 close(sumCols(f,d.faceStride,8),q.impacts);close(sumCols(f,d.faceStride,9),q.impactMass);close(sumCols(f,d.faceStride,10),q.impactEnergy);close(sumCols(f,d.faceStride,13),q.volume);close(sumCols(f,d.faceStride,14),q.extrapolated);close(q.angleMass.reduce((a,b)=>a+b,0),q.impactMass);
 if(q.impacts){assert(q.meanImpactAngle>=0&&q.meanImpactAngle<=90);assert(q.meanImpactSpeed>=0);}
 for(let i=0;i<m.length;i+=d.metaStride){assert(m[i+1]>=config.particle.diameter*(1-config.particle.spread)-1e-15&&m[i+1]<=config.particle.diameter*(1+config.particle.spread)+1e-15);assert(m[i+2]===q.parcelMass);assert(m[i+4]<=s.time+1e-12);assert(m[i]>0);}
 for(let i=0;i<s.particles.length;i+=5){const a=s.particles.slice(i,i+5);assert(Array.from(a).every(Number.isFinite));if(a[4]===0){const ix=Math.floor(a[0]/s.lx*s.nx),iy=Math.floor(a[1]/s.ly*s.ny);assert(ix>=0&&ix<s.nx&&iy>=0&&iy<s.ny);assert(!s.mask[iy*s.nx+ix]);}}
 for(let i=0;i<f.length;i+=d.faceStride){const id=f[i],cell=Math.floor(id/4),dir=id%4,ix=cell%s.nx,iy=Math.floor(cell/s.nx);assert(!s.mask[cell]);const jx=ix+(dir===0?-1:dir===1?1:0),jy=iy+(dir===2?-1:dir===3?1:0);assert(jy<0||jy>=s.ny||(jx>=0&&jx<s.nx&&s.mask[jy*s.nx+jx]));assert(f[i+7]>0);assert(f[i+8]>0);assert(f[i+13]>=0);}
 for(let i=0;i<d.recent.length;i+=d.eventStride){const a=d.recent.slice(i,i+d.eventStride);assert(a[0]<=s.time+1e-10&&a[7]>=0&&a[7]<=90&&a[6]>=0);assert(a[9]>=0&&a[10]>=0);}
}
test('configuration round trip and illegal context, spread, density and mass loading rejected',()=>{
 assert.deepEqual(A.validateConfig({...c,particle:p}),{...c,particle:p});
 assert.throws(()=>D.normalize({...p,spread:4}));assert.throws(()=>D.normalize({...p,density:3000}));assert.throws(()=>S.create({...c,U:.001,particle:p}));assert.throws(()=>S.create({...c,rho:.05,particle:{...p,massFlow:.01}}));
});
test('analytic restitution and tangential/normal angle limits',()=>{for(const [u,v,nx,ny] of [[3,4,1,0],[-3,4,-1,0],[4,3,0,1],[0,-4,0,-1]]){const a=D.impactLaw(u,v,nx,ny,.65,.9),vn=u*nx+v*ny;close(a.u*nx+a.v*ny,-.65*vn);close(Math.hypot(a.u,a.v)**2,.65**2*vn**2+.9**2*(u*u+v*v-vn*vn));assert(a.angle>=0&&a.angle<=90)}assert.equal(D.impactLaw(0,-1,0,-1,1,1).angle,90)});
test('Oka engineering function agrees with existing reference-range model; flags extrapolation',()=>{for(const erodent of Object.keys(O.ERODENTS))for(const material of Object.keys(O.MATERIALS))for(const alpha of [5,30,90]){
 const e=O.ERODENTS[erodent],m=O.MATERIALS[material],v=(e.vmin+e.vmax)/2,d=(e.dmin+e.dmax)/2;
 const a=D.okaVolume({erodent,material},d*1e-6,v,alpha),b=O.compute({erodent,h:m.h,rho:m.rho,v,d,alpha,flow:1,area:10,mode:'engineering'});assert(b.valid);close(a.specific,b.E,1e-12);assert(!a.extrapolated);assert(D.okaVolume({erodent,material},d*1e-6,1,alpha).extrapolated);
 }});
test('analytic first-hit localization and injection clock in constant carrier',()=>{
 const cfg={...c,particle:{...p,gravity:false,spread:0,rate:8}},mask=new Uint8Array(c.nx*c.ny);for(let j=0;j<c.ny;j++)mask[j*c.nx+12]=1;
 const sim=D.create({cfg,mask,profile:new Float64Array(c.ny).fill(1),carrier:()=>({u:1,v:0}),relax:S.particleRelax});
 for(let t=0;t<1-1e-12;t+=.05)sim.advance(.05,t);const s=sim.snapshot(1),q=s.particleStats;assert.equal(q.issued,8);assert.equal(q.deposited,4);const a=s.dpm.recent;for(let i=0;i<a.length;i+=D.EVENT_STRIDE){const id=a[i+1];assert(Math.abs(a[i]-(id-.5)/8-.5)<1e-7);close(a[i+3],.5);close(a[i+6],1);close(a[i+7],90)}
});
test('bounded storage and explicit overload accounting',()=>{const cfg={...c,U:.05,particle:{...p,gravity:false,rate:128,massFlow:.0001}},sim=D.create({cfg,mask:new Uint8Array(c.nx*c.ny),profile:new Float64Array(c.ny).fill(.05),carrier:()=>({u:.05,v:0}),relax:S.particleRelax});
 for(let n=0;n<100;n++)sim.advance(.1,n*.1);const q=sim.snapshot(10).particleStats;assert.equal(q.active,D.MAX_ACTIVE);assert.equal(q.issued,1280);assert.equal(q.rejected,256);assert.equal(q.massError,0);
});
test('one-way coupling: full carrier arrays bitwise identical over 300 steps',()=>{const a=S.create({...c,particle:p}).step(300),b=S.create(c).step(300);for(const k of ['u','v','p','omega','mask'])assert.deepEqual(a[k],b[k]);assert.equal(a.time,b.time);});
test('batch cadence independent and proportional to injected mass',()=>{const config={...c,particle:p},a=run(S.create(config),4,17),b=run(S.create(config),4,24),q={...p,massFlow:.002},z=run(S.create({...c,particle:q}),4,31);assert.deepEqual(a,b);assert.deepEqual(a.particles,z.particles);assert.equal(a.particleStats.impacts,z.particleStats.impacts);close(z.particleStats.impactMass,2*a.particleStats.impactMass);close(z.particleStats.volume,2*a.particleStats.volume);check(a,config);check(z,{...c,particle:q});});
const shapes={channel:[],obstacle:c.obstacles,step:[{shape:'rectangle',x:.18,y:.2,w:.36,h:.4}],free:[{shape:'triangle',x:.5,y:.5,w:.2,h:.4}]};
for(const [caseId,obstacles] of Object.entries(shapes))for(const wall of ['stick','bounce']){
 const config={...c,caseId,obstacles,particle:{...p,wall}};
 test(caseId+' '+wall+' DPM conservation through t=4',()=>{const s=run(S.create(config),4);check(s,config);assert(s.particleStats.impacts>0);assert.equal(s.particleStats.invalid,0);console.log(JSON.stringify({caseId,wall,n:s.particleStats.issued,impacts:s.particleStats.impacts,deposited:s.particleStats.deposited,rest:s.particleStats.settledByGuard,escaped:s.particleStats.escaped,volume:s.particleStats.volume,div:s.divRms}));});
}
if(!process.argv.includes('--quick'))for(const [nx,ny] of [[96,48],[160,80]]){const config={...c,nx,ny,particle:p};test(nx+'×'+ny+' full 4 s',()=>{const s=run(S.create(config),4);check(s,config);assert.equal(s.particleStats.invalid,0);assert(s.particleStats.impacts>0);console.log(JSON.stringify({nx,ny,impact:s.particleStats.impacts,volume:s.particleStats.volume,div:s.divRms}));});}
console.log(passed+' DPM tests passed');
