const assert=require('node:assert/strict'),M=require('../erosion-model.js');
const close=(a,b,t=1e-9)=>assert(Math.abs(a-b)<=t*Math.max(1e-25,Math.abs(b)),a+' vs '+b);
const base={v:104,alpha:90,d:326,h:1.34,rho:7700,flow:1,area:10,erodent:'silica',mode:'hardness',a:null,b:null};
const r=M.compute(base);assert(r.valid);close(r.E90,65*1.34**(-.12));close(r.E,r.E90);close(r.g,1);
close(r.massRatio,r.E*7700e-9);close(r.lossVolume,r.E);close(r.lossMass,r.E*7.7);close(r.depth,r.E/1000);close(r.tangentComponent,0);
const full=M.compute({...base,mode:'relax',a:.2,b:.5});assert(full.valid);close(full.E90,65*(.2*1.34)**(-.12*.5));
assert(!M.compute({...base,mode:'relax',a:null,b:null}).valid);
assert(!M.compute({...base,mode:'relax',a:1,b:1}).valid);
assert(M.compute({...base,v:20}).extrapolation.speed);
assert(M.compute({...base,erodent:'glass',d:326}).extrapolation.size);
let ct=0;
for(const erodent of Object.keys(M.ERODENTS))for(const m of Object.values(M.MATERIALS))for(const v of [10,50,104,150,170])for(const d of [49,200,326,428])for(const alpha of [0,5,15,30,45,60,75,90]){
 const p={...base,erodent,h:m.h,rho:m.rho,v,d,alpha};const r=M.compute(p);
 assert(r.valid&&r.E>=0&&Number.isFinite(r.E));assert(r.peak>=0&&r.peak<=90);assert(r.peakE+1e-9>=r.E);
 if(alpha===0)close(r.E,0);if(alpha===90)close(r.E,r.E90);
 close(r.depth,r.E*p.flow/(100*p.area));close(r.massRatio,r.E*p.rho*1e-9);
 const a=M.compute({...p,alpha:r.peak});close(a.E,r.peakE,1e-8);
 ct++;
}
for(const id of Object.keys(M.ERODENTS)){
 const e=M.ERODENTS[id],p={...base,erodent:id,v:60,d:100},a=M.compute(p),b=M.compute({...p,v:120,d:200});close(b.E/a.E,2**a.k2*2**e.k3);
}
console.log('PASS:',ct,'combinations, angular endpoints and maximum, load relaxation, dimensional conversions and scaling, extrapolation flags.');
