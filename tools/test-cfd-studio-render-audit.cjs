'use strict';
// Renderer checks without DOM/GPU; actual browser layout is tested separately.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const render=require(fs.existsSync(path.join(__dirname,'../dist/cfd-studio-render.js'))?'../dist/cfd-studio-render.js':'../cfd-studio-render.js');
const baseline=process.argv[2]&&require(path.resolve(process.argv[2]));
function canvas(w=640,h=320){
 const c={width:w,height:h,clientWidth:w,clientHeight:h,uploads:0,lastPixels:null,getBoundingClientRect(){return{width:this.clientWidth,height:this.clientHeight}}};
 const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(p){c.uploads++;c.lastPixels=p.data.slice()}},{get(o,k){return k in o?o[k]:()=>{}}});
 c.getContext=()=>ctx;c.ownerDocument={createElement:()=>canvas(1,1)};return c;
}
function snapshot(n=160,m=80,t=0){
 const s={nx:n,ny:m,lx:2,ly:1,time:t,u:new Float32Array(n*m),v:new Float32Array(n*m),p:new Float32Array(n*m),omega:new Float32Array(n*m),mask:new Uint8Array(n*m),liquid:new Float32Array(n*m)};
 for(let i=0;i<n*m;i++){s.u[i]=Math.sin(i*.21+t);s.v[i]=Math.cos(i*.13+t);s.p[i]=i*.03-8;s.omega[i]=Math.sin(i*.6);s.mask[i]=i%29===0?1:0;s.liquid[i]=(1+Math.sin(i*.004))/2;}
 return s;
}
const c=canvas(),r=new render.Renderer(c),s=snapshot(),t=snapshot(160,80,1),opts={field:'speed',vectors:false,streamlines:false,interfaceLine:false};
let stats=r.draw(s,opts),pix=r.scratch.lastPixels.slice();assert.equal(r.scratch.uploads,1);
assert.deepEqual(r.draw(s,{...opts,probe:{x:.3,y:.4}}),stats);assert.equal(r.scratch.uploads,1);assert.deepEqual(r.scratch.lastPixels,pix);
c.clientWidth=390;c.clientHeight=195;r.draw(s,opts);assert.equal(r.scratch.uploads,1);
r.draw(s,{...opts,range:{min:0,max:2}});assert.equal(r.scratch.uploads,2);assert.notDeepEqual(r.scratch.lastPixels,pix);
r.draw(t,opts);assert.equal(r.scratch.uploads,3);r.draw(t,{...opts,field:'liquid'});assert.equal(r.scratch.uploads,4);r.clear();r.draw(t,opts);assert.equal(r.scratch.uploads,5);
const fields=['speed','u','v','pressure','vorticity','liquid','mesh'];if(baseline){const old=new baseline.Renderer(canvas());for(const snap of [s,t,snapshot(48,48)])for(const field of fields){const options={...opts,field};assert.deepEqual(r.draw(snap,options),old.draw(snap,options));assert.deepEqual(r.scratch.lastPixels,old.scratch.lastPixels);}
 const measure=(api)=>{const rr=new api.Renderer(canvas());for(let k=0;k<10;k++)rr.draw(s,opts);const start=performance.now();for(let k=0;k<300;k++)rr.draw(s,opts);return {ms:performance.now()-start,uploads:rr.scratch.uploads}};const b=measure(baseline),a=measure(render);console.log('Repeated same snapshot (no overlays): baseline vs audited',b,a);assert.ok(a.uploads<b.uploads);
}
console.log('PASS same-snapshot reuse, resize, field/range and data invalidation, clear; no graphical pixel changes'+(baseline?' versus pre-audit baseline':''));
