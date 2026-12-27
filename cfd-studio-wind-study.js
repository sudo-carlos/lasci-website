'use strict';
importScripts('cfd-studio-solver.js?v=6.0.0','cfd-studio-wind.js?v=6.0.0');
let started=false;
self.onmessage=({data})=>{
 if(started)return;started=true;
 try{
  const re=data.re,shape=data.shape,end=CFDStudioWind.horizon(re);
  for(let index=0;index<3;index++){
   const config=CFDStudioWind.config(index,shape,re),solver=CFDStudioSolver.create(config);let s=solver.snapshot(),start=performance.now(),last=0;
   while(s.time<end-1e-10&&s.stable){s=solver.step(96,end);const now=performance.now();if(now-last>350){self.postMessage({type:'progress',index,t:s.time,end});last=now}}
   if(!s.stable||s.time<end-1e-8)throw Error(s.reason||'Incomplete calculation');
   self.postMessage({type:'result',index,result:{nx:s.nx,ny:s.ny,time:s.time,metrics:CFDStudioWind.statistics(s.wind.history,re),div:s.divRms,seconds:(performance.now()-start)/1000}});
  }
  self.postMessage({type:'done'});
 }catch(e){self.postMessage({type:'error',message:String(e.message||e)})}
};
