/* Wind-tunnel numerical verification. Run quick by default; --full recomputes
 * the six cylinder references and four exploratory shape cases. */
'use strict';
const assert=require('node:assert/strict'),S=require('../dist/cfd-studio-solver.js'),W=require('../dist/cfd-studio-wind.js'),A=require('../dist/cfd-studio-analysis.js');
const full=process.argv.includes('--full'),runOne=process.argv.find(x=>x.startsWith('--case='));
function run(shape,re,index,end){const cfg=W.config(index,shape,re),s=S.create(cfg);let a=s.snapshot(),maxDiv=0,maxMass=0,start=Date.now();
 while(a.time<end-1e-10&&a.stable){a=s.step(96,end);maxDiv=Math.max(maxDiv,a.divRms);maxMass=Math.max(maxMass,Math.abs(a.massImbalance));}
 assert.equal(a.stable,true,shape+' '+re+' '+index+' '+a.reason);assert.ok(Math.abs(a.time-end)<1e-8);assert.ok(maxDiv<1e-5&&maxMass<1e-6,JSON.stringify({maxDiv,maxMass}));assert.ok(a.wind.history.length>=2);
 assert.ok(a.wind.history.every(row=>Object.values(row).every(Number.isFinite)));assert.ok(a.wind.history.slice(1).every((row,i)=>row.t>a.wind.history[i].t));
 const m=W.statistics(a.wind.history,re);assert.ok(Number.isFinite(m.cdMean)&&Number.isFinite(m.clMean));
 const result={shape,re,index,grid:[a.nx,a.ny],time:a.time,step:a.step,seconds:(Date.now()-start)/1000,maxDiv,maxMass,metrics:m,wall:[a.wind.cdWall,a.wind.clWall]};console.log(JSON.stringify(result));return result;
}
if(!runOne){
 for(const sh of W.shapes)for(const re of [20,100])for(let i=0;i<3;i++)assert.deepEqual(A.validateConfig({version:1,config:W.config(i,sh,re)}),W.config(i,sh,re));
 assert.throws(()=>A.validateConfig({...W.config(0,'circle',20),nx:999}));assert.throws(()=>S.create({...W.config(0,'circle',20),wind:{shape:'invalid'}}));
 // A known synthetic signal tests peak interpolation and rejects steady data.
 const h=Array.from({length:350},(_,i)=>({t:i*.02,cd:3.2+.03*Math.cos(2*Math.PI*6*i*.02),cl:Math.sin(2*Math.PI*3*i*.02)}));assert.ok(Math.abs(W.statistics(h,100).st-.3)<.001);assert.equal(W.statistics(h.map(x=>({...x,cl:.01})),100).st,null);
 const a=S.create(W.config(0,'circle',20)),b=S.create(W.config(0,'circle',20));let s=a.step(80,.3),t=b.snapshot();while(t.time<.3-1e-10)t=b.step(1,.3);assert.deepEqual(s.wind,t.wind);assert.deepEqual(s.u,t.u);
 // Resume after a deliberately short terminal step: variable-step fallback.
 a.step(1,.30001);const resumed=a.step(10,.4);assert.ok(resumed.stable&&resumed.time>.30001);
 for(const sh of W.shapes)for(const re of [20,100])for(let i=0;i<3;i++)run(sh,re,i,.10);
 if(full){for(const re of [20,100])for(let i=0;i<3;i++)run('circle',re,i,W.horizon(re));for(const sh of ['rectangle','triangle'])for(const re of [20,100])run(sh,re,0,W.horizon(re));}
 console.log('PASS wind configurations, peak analysis, cadence, restart and '+(full?'full':'quick')+' numerical verification');
}else{const [shape,re,index,end]=runOne.slice(7).split(',');run(shape,+re,+index,+end);}
