/* Design Lab: deterministic finite-horizon design comparison using the existing MAC/DPM solver. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CFDDesign=api})(globalThis,function(){
'use strict';
const shapes=['circle','rectangle','triangle'], sizes=[.2,.3,.4], meshes=[48,96], speeds=[.5,1,1.5], diameters=[.001,.0025,.004], times=[4,6,8];
function plan({selected,heights,nx,U,diameter,end}){
 if(!Array.isArray(selected)||!selected.length||selected.some(x=>!shapes.includes(x))||!Array.isArray(heights)||!heights.length||heights.some(x=>!sizes.includes(x))||!meshes.includes(nx)||!speeds.includes(U)||!diameters.includes(diameter)||!times.includes(end))throw Error('Invalid design study');
 const ids=[...new Set(selected)],hs=[...new Set(heights)],base={nx,ny:nx/2,lx:2,ly:1,rho:1,nu:.015,U,inlet:'uniform',caseId:'free',particle:{enabled:true,mode:'dpm',diameter,density:2600,gravity:false,rate:64,massFlow:.001,spread:.2,wall:'stick',en:.65,et:.9,erosion:null}};
 const make=(shape,h)=>({id:shape+'-'+Math.round(h*100),shape,h,end,config:{...base,obstacles:shape==='none'?[]:[{shape,x:.36,y:.5,w:h/2,h}]}});
 return [make('none',0),...ids.flatMap(shape=>hs.map(h=>make(shape,h)))];
}
function pressure(s){
 // fixed physical cross sections x/L=0.15 and 0.95, nearest cell centres
 const i=Math.min(s.nx-1,Math.floor(.15*s.nx)),k=Math.min(s.nx-1,Math.floor(.95*s.nx));let left=0,right=0,nl=0,nr=0;
 for(let j=0;j<s.ny;j++){let a=j*s.nx+i,b=j*s.nx+k;if(!s.mask[a]){left+=s.p[a];nl++}if(!s.mask[b]){right+=s.p[b];nr++}}
 if(!nl||!nr)throw Error('Sections obstructed');return left/nl-right/nr;
}
function collect(s,design,pSamples){
 if(!s.stable||Math.abs(s.time-design.end)>1e-8||!pSamples.length||pSamples.some(x=>!Number.isFinite(x)))throw Error('Incomplete solution');
 const q=s.particleStats,f=s.dpm.faces,stride=s.dpm.faceStride;let obstacleMass=0,obstacleEnergy=0,wallMass=0;
 for(let i=0;i<f.length;i+=stride){const y1=f[i+2],y2=f[i+4],wall=(Math.max(y1,y2)<1e-9||Math.min(y1,y2)>s.ly-1e-9);if(wall)wallMass+=f[i+9];else {obstacleMass+=f[i+9];obstacleEnergy+=f[i+10]}}
 const balance=q.massError,valid=Number.isFinite(balance)&&Math.abs(balance)<1e-12&&q.invalid===0&&q.rejected===0&&s.divRms<1e-5&&Math.abs(s.massImbalance)<1e-6;
 return {id:design.id,shape:design.shape,h:design.h,end:s.time,config:design.config,pressure:pSamples.reduce((a,b)=>a+b,0)/pSamples.length,capture:100*obstacleMass/q.injectedMass,wall:100*wallMass/q.injectedMass,escaped:100*q.escaped/q.injected,active:100*q.active/q.injected,impactEnergy:obstacleEnergy,injected:q.injected,steps:s.step,divRms:s.divRms,massImbalance:s.massImbalance,particleBalance:balance,invalid:q.invalid,rejected:q.rejected,valid};
}
function frontier(rows){return rows.filter(a=>a.valid&&!rows.some(b=>b!==a&&b.valid&&b.pressure<=a.pressure&&b.capture>=a.capture&&(b.pressure<a.pressure||b.capture>a.capture))).map(x=>x.id)}
function timesFor(end){return Array.from({length:5},(_,i)=>end*(.75+i*.25/4))}
return Object.freeze({plan,pressure,collect,frontier,timesFor});
});
