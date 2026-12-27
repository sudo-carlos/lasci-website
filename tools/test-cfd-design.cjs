'use strict';
const assert=require('node:assert/strict'),D=require('../dist/cfd-design-core.js'),S=require('../dist/cfd-studio-solver.js'),A=require('../dist/cfd-studio-analysis.js');
const plan=D.plan({selected:['circle','rectangle','triangle'],heights:[.2,.3,.4],nx:48,U:1,diameter:.004,end:6});
assert.equal(plan.length,10);assert.equal(new Set(plan.map(s=>s.id)).size,10);
assert.throws(()=>D.plan({selected:['invalid'],heights:[.2],nx:48,U:1,diameter:.004,end:6}));
const rows=[];for(const d of plan){assert.deepEqual(A.validateConfig(d.config),d.config);const s=S.create(d.config);let a=s.snapshot();const p=[];
for(const t of D.timesFor(d.end)){while(a.stable&&a.time<t-1e-10)a=s.step(24,t);p.push(D.pressure(a))}
const r=D.collect(a,d,p);assert(r.valid,JSON.stringify(r));assert(Math.abs(r.capture+r.wall+r.escaped+r.active-100)<1e-8);assert(r.capture>=0&&r.capture<=100);assert(Number.isFinite(r.pressure));rows.push(r);console.log(d.id,r.pressure.toFixed(5),r.capture.toFixed(2),r.active.toFixed(2),r.steps)}
assert.equal(rows[0].capture,0);assert(rows.slice(1).some(x=>x.capture>0));const front=D.frontier(rows);assert(front.length>0);
assert.deepEqual(D.frontier([{id:1,valid:true,pressure:1,capture:1},{id:2,valid:true,pressure:2,capture:2},{id:3,valid:true,pressure:3,capture:1},{id:4,valid:false,pressure:0,capture:4}]),[1,2]);console.log('PASS',front);
