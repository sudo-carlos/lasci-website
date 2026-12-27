'use strict';
importScripts('erosion-model.js?v=6.1.0','cfd-studio-dpm.js?v=6.1.0','cfd-studio-solver.js?v=6.1.0','cfd-design-core.js?v=1');
self.onmessage=({data})=>{
 const {id,design}=data;try {
  const solver=CFDStudioSolver.create(design.config);let s=solver.snapshot();const values=[],ts=CFDDesign.timesFor(design.end);let last=0;
  for(const target of ts){while(s.stable&&s.time<target-1e-10){s=solver.step(24,target);if(s.time-last>=design.end/25){last=s.time;self.postMessage({id,type:'progress',time:s.time})}}if(!s.stable)throw Error(s.reason||'Unstable');values.push(CFDDesign.pressure(s))}
  const result=CFDDesign.collect(s,design,values);
  // Only the final velocity field and particle positions are retained for comparison.
  const field={nx:s.nx,ny:s.ny,lx:s.lx,ly:s.ly,u:s.u,v:s.v,p:s.p,omega:s.omega,mask:s.mask,particles:s.particles,time:s.time,stable:s.stable};
  self.postMessage({id,type:'result',result,field},[field.u.buffer,field.v.buffer,field.p.buffer,field.omega.buffer,field.mask.buffer,field.particles.buffer]);
 }catch(e){self.postMessage({id,type:'error',message:String(e.message||e)})}
};
