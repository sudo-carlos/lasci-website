/* Browser worker: all numerical work stays away from the UI thread. */
'use strict';
importScripts('erosion-model.js?v=6.1.0','cfd-studio-dpm.js?v=6.1.0','cfd-studio-solver.js?v=6.1.0');
let simulation=null,revision=0;
function sendSnapshot(kind,snapshot){
  if(!snapshot)throw new Error('Solver returned no snapshot');
  const fields=['u','v','p','omega','mask','temperature','particles','liquid'];
  const buffers=[...new Set([...fields.map(key=>snapshot[key]?.buffer),snapshot.dpm?.faces?.buffer,snapshot.dpm?.recent?.buffer,snapshot.dpm?.meta?.buffer].filter(buffer=>buffer instanceof ArrayBuffer))];
  self.postMessage({type:kind,revision,snapshot},buffers);
}
self.onmessage=event=>{
 const message=event.data||{};
 try{
  if(message.type==='init'){
   revision=message.revision;simulation=null;
   if(message.config?.caseId==='kelvin-helmholtz'){if(typeof CFDStudioKHPLIC==='undefined')importScripts('cfd-studio-kh-plic.js?v=6.0.0');if(typeof CFDStudioKHSolver==='undefined')importScripts('cfd-studio-kh-solver.js?v=6.0.0');simulation=CFDStudioKHSolver.create(message.config);}else if(message.config?.vof){if(typeof CFDStudioPLIC==='undefined')importScripts('cfd-studio-plic.js?v=6.0.0');if(typeof CFDStudioInterfaceSolver==='undefined')importScripts('cfd-studio-interface-solver.js?v=6.0.0');simulation=CFDStudioInterfaceSolver.create(message.config);}else simulation=CFDStudioSolver.create(message.config);
   sendSnapshot('ready',simulation.snapshot());
  }else if(message.type==='step'&&simulation&&message.revision===revision){
   const count=Math.max(1,Math.min(24,Math.trunc(message.count)||1));
   const next=simulation.step(count,Number.isFinite(message.endTime)?message.endTime:Infinity);
   sendSnapshot('snapshot',next?.nx?next:simulation.snapshot());
  }
 }catch(error){
  simulation=null;
  self.postMessage({type:'error',revision,message:String(error?.message||error)});
 }
};
