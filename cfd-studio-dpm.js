/* LaSCI CFD–DPM: continuous mass-weighted point parcels, frozen-field
 * exponential relaxation and event-localized Cartesian wall impacts.
 * SI units; out-of-plane depth exactly 1 m; one-way coupling only. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./erosion-model.js'):root.ErosionModel);if(typeof module==='object'&&module.exports)module.exports=api;else root.CFDStudioDPM=api})(typeof globalThis!=='undefined'?globalThis:this,function(Oka){
'use strict';
const MAX_ACTIVE=1024,MAX_RECENT=512,FACE_STRIDE=15,EVENT_STRIDE=12,META_STRIDE=5;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const valid=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
function normalize(p){
 if(!p||p.enabled!==true||p.mode!=='dpm'||!valid(p.diameter,1e-6,.005)||!valid(p.density,.01,20000)||typeof p.gravity!=='boolean'||!Number.isInteger(p.rate)||!valid(p.rate,4,128)||!valid(p.massFlow,1e-6,.01)||!valid(p.spread,0,.8)||p.diameter*(1-p.spread)<1e-6||p.diameter*(1+p.spread)>.005||!['stick','bounce'].includes(p.wall)||!valid(p.en,.1,1)||!valid(p.et,0,1))throw Error('Invalid DPM parameters');
 let erosion=null;
 if(p.erosion!=null){
  if(!Oka||!Object.hasOwn(Oka.ERODENTS,p.erosion.erodent)||!Object.hasOwn(Oka.MATERIALS,p.erosion.material)||p.density!==Oka.ERODENTS[p.erosion.erodent].rho)throw Error('Invalid Oka material');
  erosion=Object.freeze({erodent:p.erosion.erodent,material:p.erosion.material});
 }
 return Object.freeze({enabled:true,mode:'dpm',diameter:p.diameter,density:p.density,gravity:p.gravity,rate:p.rate,massFlow:p.massFlow,spread:p.spread,wall:p.wall,en:p.en,et:p.et,erosion});
}
function radical(i,base){let s=0,f=1/base;while(i>0){s+=f*(i%base);i=Math.floor(i/base);f/=base}return s}
function impactLaw(u,v,nx,ny,en,et){
 const normal=u*nx+v*ny,speed=Math.hypot(u,v),angle=speed?Math.asin(clamp(normal/speed,0,1))*180/Math.PI:0;
 return {normal,speed,angle,u:et*(u-normal*nx)-en*normal*nx,v:et*(v-normal*ny)-en*normal*ny};
}
// Same hardness-only engineering expression as LaSCI's Oka lab. Deliberate
// extension to low velocities and positive diameters is explicitly flagged.
function okaVolume(erosion,d,speed,angle){
 if(!erosion)return {specific:0,extrapolated:false};
 const e=Oka.ERODENTS[erosion.erodent],m=Oka.MATERIALS[erosion.material],h=m.h,{k2,n1,n2}=Oka.factors(erosion.erodent,h),um=d*1e6;
 return {specific:e.K*h**e.k1*(speed/e.vref)**k2*(um/e.dref)**e.k3*Oka.angular(angle,h,n1,n2),extrapolated:speed<e.vmin-1e-9||speed>e.vmax+1e-9||um<e.dmin-1e-9||um>e.dmax+1e-9||angle<5-1e-9};
}
function create({cfg,mask,profile,carrier,relax}){
 const p=normalize(cfg.particle),{nx,ny,lx,ly,rho,nu,U}=cfg,dx=lx/nx,dy=ly/ny,ell=Math.min(dx,dy),eps=1e-8*ell;
 if(['cavity','wind'].includes(cfg.caseId))throw Error('DPM requires an open classic case');
 const rows=Array.from({length:ny},(_,j)=>j).filter(j=>!mask[j*nx]),active=[],settled=[],recent=new Array(MAX_RECENT),faces=new Map(),angleMass=new Float64Array(9);
 if(!rows.length)throw Error('No open inlet');
 const inletMassFlow=p.massFlow,parcelMass=inletMassFlow/p.rate,gravity=p.gravity?-9.81*(1-rho/p.density):0,massLoading=inletMassFlow/(rho*rows.length*dy*U);
 if(massLoading>.1)throw Error("DPM nominal inlet mass loading exceeds 0.1");
 let issued=0,injected=0,rejected=0,deposited=0,settledByGuard=0,escaped=0,invalid=0,impacts=0,extrapolated=0,impactMass=0,impactEnergy=0,volume=0,maxRe=0,weightedSpeed=0,weightedAngle=0,hitCursor=0,hitCount=0,peakActive=0;
 const fluid=(i,j)=>i>=0&&i<nx&&j>=0&&j<ny&&!mask[j*nx+i];
 function newParcel(index,t){
  const z=radical(index+1,2)*rows.length,k=Math.min(rows.length-1,Math.floor(z)),j=rows[k],y=(j+clamp(z-k,1e-7,1-1e-7))*dy,d=p.diameter*(1+p.spread*(2*radical(index+1,3)-1));
  return {id:index+1,t0:t,x:eps,y,u:profile[j],v:0,d,tau:p.density*d*d/(18*rho*nu),hits:0,state:0};
 }
 function record(q,i,j,dir,nxw,nyw,hitTime){
  const hit=impactLaw(q.u,q.v,nxw,nyw,p.en,p.et),mass=parcelMass,kin=.5*mass*hit.speed**2,er=okaVolume(p.erosion,q.d,hit.speed,hit.angle),loss=er.specific*mass;
  const id=4*(j*nx+i)+dir;let f=faces.get(id);
  if(!f){const vertical=dir<2,x1=(i+(dir===1?1:0))*dx,y1=(j+(dir===3?1:0))*dy;f={id,x1,y1,x2:vertical?x1:x1+dx,y2:vertical?y1+dy:y1,nx:nxw,ny:nyw,length:vertical?dy:dx,count:0,mass:0,energy:0,velocity:0,angle:0,volume:0,extrapolated:0};faces.set(id,f)}
  f.count++;f.mass+=mass;f.energy+=kin;f.velocity+=mass*hit.speed;f.angle+=mass*hit.angle;f.volume+=loss;f.extrapolated+=Number(er.extrapolated);
  angleMass[Math.min(8,Math.floor(hit.angle/10))]+=mass;impacts++;impactMass+=mass;impactEnergy+=kin;weightedSpeed+=mass*hit.speed;weightedAngle+=mass*hit.angle;volume+=loss;extrapolated+=Number(er.extrapolated);q.hits++;
  recent[hitCursor]=[hitTime,q.id,id,q.x,q.y,q.d,hit.speed,hit.angle,mass,kin,loss,Number(er.extrapolated)];hitCursor=(hitCursor+1)%MAX_RECENT;hitCount=Math.min(MAX_RECENT,hitCount+1);
  return hit;
 }
 // End the frozen-force substep before a possible component turning point;
 // the analytic trajectory is then monotone in each coordinate and bisection
 // locates the first crossed face (including fluid-fluid transitions).
 function advanceOne(q,dt,start){
  let remaining=dt,spent=0,iterations=0,wallEvents=0;
  while(remaining>1e-12*Math.max(1,dt)&&q.state===0){
   if(++iterations>1024||wallEvents>32){q.state=3;break}
   const i=Math.floor(q.x/dx),j=Math.floor(q.y/dy);
   if(!fluid(i,j)){q.state=3;break}
   const f=carrier(q.x,q.y);if(!f){q.state=3;break}
   const re=q.d*Math.hypot(q.u-f.u,q.v-f.v)/nu;maxRe=Math.max(re,maxRe);
   if(!Number.isFinite(re)||re>1000){q.state=3;break}
   const corr=1+.15*re**.687,rate=corr/q.tau,tx=f.u,ty=f.v+gravity/rate;
   let h=Math.min(remaining,.2*ell/Math.max(Math.hypot(q.u,q.v),Math.hypot(tx,ty),1e-12));
   for(const [a,b] of [[q.u,tx],[q.v,ty]])if(a*b<0){const turn=Math.log1p(-a/b)/rate;if(turn>1e-12&&turn<h)h=turn}
   if(!Number.isFinite(h)||h<=0){q.state=3;break}
   const at=t=>relax(q,f.u,f.v,t,q.tau,gravity,corr),end=at(h);
   if(![end.x,end.y,end.u,end.v].every(Number.isFinite)){q.state=3;break}
   let event=null;
   const candidates=[[0,'x',i*dx,-1,0],[1,'x',(i+1)*dx,1,0],[2,'y',j*dy,0,-1],[3,'y',(j+1)*dy,0,1]];
   for(const [dir,axis,bound,di,dj] of candidates){
    const sign=di||dj;
    if(sign*(end[axis]-bound)<0)continue;
    let lo=0,hi=h;
    for(let n=0;n<38;n++){const mid=(lo+hi)/2;if(sign*(at(mid)[axis]-bound)>=0)hi=mid;else lo=mid}
    if(!event||hi<event.t)event={t:hi,dir,axis,bound,di,dj};
   }
   if(!event){Object.assign(q,end);remaining-=h;spent+=h;continue}
   const {t,dir,axis,bound,di,dj}=event;Object.assign(q,at(t));q[axis]=bound;remaining-=t;spent+=t;
   const ni=i+di,nj=j+dj;
   if(fluid(ni,nj)){
    q.x=clamp(q.x,ni*dx+eps,(ni+1)*dx-eps);q.y=clamp(q.y,nj*dy+eps,(nj+1)*dy-eps);continue;
   }
   if((ni<0||ni>=nx)&&nj>=0&&nj<ny){q.state=2;break}
   const hit=record(q,i,j,dir,di,dj,start+spent);wallEvents++;
   if(p.wall==='stick'){q.state=1;break}
   // An inelastic rebound can generate a Zeno sequence under gravity.
   // If its frozen-force turning excursion is subgrid (<0.001 cell),
   // stop the parcel as numerically resting; do not count repeated chatter.
   const vn=hit.u*di+hit.v*dj,tn=tx*di+ty*dj;
   if(tn>0&&vn<=0){const turn=Math.log1p(-vn/tn)/rate,excursion=-(tn*turn+(vn-tn)*(-Math.expm1(-rate*turn))/rate);
    if(excursion<=.001*(di?dx:dy)){q.state=1;settledByGuard++;break}}
   q.u=hit.u;q.v=hit.v;q.x=clamp(q.x,i*dx+eps,(i+1)*dx-eps);q.y=clamp(q.y,j*dy+eps,(j+1)*dy-eps);
  }
 }
 function finish(q){
  if(q.state===1){deposited++;settled.push(q);if(settled.length>96)settled.shift()}
  else if(q.state===2)escaped++;
  else if(q.state===3)invalid++;
 }
 function advance(dt,time){
  const end=time+dt;let cursor=time;
  const segment=stop=>{let write=0;for(const q of active){advanceOne(q,Math.max(0,stop-cursor),cursor);if(q.state===0)active[write++]=q;else finish(q)}active.length=write;cursor=stop};
  // Advance to each release before admitting it; capacity is evaluated at
  // the physical release time rather than at the end of the fluid step.
  while((issued+.5)/p.rate<=end+1e-12){
   const t=(issued+.5)/p.rate,index=issued++;segment(clamp(t,cursor,end));
   if(active.length>=MAX_ACTIVE){rejected++;continue}
   active.push(newParcel(index,t));injected++;peakActive=Math.max(peakActive,active.length);
  }
  segment(end);
 }
 function snapshot(time){
  const drawn=[...active,...settled],particles=new Float64Array(drawn.length*5),meta=new Float64Array(drawn.length*META_STRIDE);
  drawn.forEach((q,i)=>{particles.set([q.x,q.y,q.u,q.v,q.state],i*5);meta.set([q.id,q.d,parcelMass,q.hits,q.t0],i*META_STRIDE)});
  const faceData=new Float64Array(faces.size*FACE_STRIDE);let k=0;
  for(const f of faces.values()){faceData.set([f.id,f.x1,f.y1,f.x2,f.y2,f.nx,f.ny,f.length,f.count,f.mass,f.energy,f.velocity,f.angle,f.volume,f.extrapolated],k);k+=FACE_STRIDE}
  const eventData=new Float64Array(hitCount*EVENT_STRIDE),ordered=Array.from({length:hitCount},(_,i)=>recent[(hitCursor-hitCount+i+MAX_RECENT)%MAX_RECENT]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);for(let i=0;i<hitCount;i++)eventData.set(ordered[i],i*EVENT_STRIDE);
  const stats={angleMass:Array.from(angleMass),active:active.length,deposited,settledByGuard,escaped,invalid,maxRe,tau:p.density*p.diameter**2/(18*rho*nu),issued,injected,rejected,peakActive,impacts,extrapolated,injectedMass:injected*parcelMass,impactMass,impactEnergy,volume,meanImpactSpeed:impactMass?weightedSpeed/impactMass:null,meanImpactAngle:impactMass?weightedAngle/impactMass:null,parcelMass,massError:(injected-active.length-deposited-escaped-invalid)*parcelMass,nominalMassLoading:massLoading,depth:1,simulatedTime:time};
  return {particles,particleStats:stats,dpm:{faces:faceData,recent:eventData,meta,faceStride:FACE_STRIDE,eventStride:EVENT_STRIDE,metaStride:META_STRIDE,erosion:!!p.erosion,stats}};
 }
 return {advance,snapshot};
}
return Object.freeze({normalize,create,radical,impactLaw,okaVolume,MAX_ACTIVE,MAX_RECENT,FACE_STRIDE,EVENT_STRIDE,META_STRIDE});
});
