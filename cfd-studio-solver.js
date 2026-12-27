/* LaSCI CFD Studio. A local, two-dimensional incompressible MAC finite-volume
 * solver: explicit donor-cell transport, centred viscous fluxes and a
 * compatible staggered pressure projection (modified incomplete-Cholesky CG).
 * Uniform Cartesian cells; solid boundaries are stair-stepped, not immersed
 * boundary interpolation. SI units; pressure is gauge pressure. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./cfd-studio-dpm.js'):root.CFDStudioDPM);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CFDStudioSolver=api;
})(typeof globalThis==='undefined'?this:globalThis,function(DPM){
'use strict';
const CASES=['channel','cavity','obstacle','step','free','wind'], SHAPES=['circle','rectangle','triangle'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function finite(value,name,min,max){if(!Number.isFinite(value)||value<min||value>max)throw Error(name+' out of range');return value}
function geometry(config){
  const {nx,ny,lx,ly,caseId}=config, mask=new Uint8Array(nx*ny);
  let obstacles=config.obstacles;
  if(obstacles==null){
    if(caseId==='obstacle'){const d=.22*Math.min(lx,ly);obstacles=[{shape:'circle',x:.32,y:.5,w:d/lx,h:d/ly}]}
    else if(caseId==='step')obstacles=[{shape:'rectangle',x:.18,y:.2,w:.36,h:.4}];
    else obstacles=[];
  }
  if(!Array.isArray(obstacles)||obstacles.length>12)throw Error('Invalid obstacle list');
  obstacles=obstacles.map(o=>{
    if(!o||!SHAPES.includes(o.shape))throw Error('Invalid obstacle shape');
    return {shape:o.shape,x:finite(o.x,'Obstacle x',0,1),y:finite(o.y,'Obstacle y',0,1),w:finite(o.w,'Obstacle width',0.001,1),h:finite(o.h,'Obstacle height',0.001,1)};
  });
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i+.5)/nx,y=(j+.5)/ny;
    for(const o of obstacles){
      const xx=2*(x-o.x)/o.w,yy=2*(y-o.y)/o.h;
      if(o.shape==='circle'?xx*xx+yy*yy<=1:o.shape==='rectangle'?Math.abs(xx)<=1&&Math.abs(yy)<=1:yy>=-1&&yy<=1&&Math.abs(xx)<=(1-yy)/2){mask[j*nx+i]=1;break}
    }
  }
  const first=mask.indexOf(0),fluid=mask.reduce((n,x)=>n+1-x,0);
  if(first<0||fluid<8)throw Error('Insufficient fluid cells');
  // All fluid cells belong to one pressure-connected component.
  const visit=new Uint8Array(nx*ny), queue=new Int32Array(fluid);let a=0,b=1;
  queue[0]=first;visit[first]=1;
  while(a<b){const c=queue[a++],i=c%nx,j=(c/nx)|0;
    if(i>0&&!mask[c-1]&&!visit[c-1]){visit[c-1]=1;queue[b++]=c-1}
    if(i<nx-1&&!mask[c+1]&&!visit[c+1]){visit[c+1]=1;queue[b++]=c+1}
    if(j>0&&!mask[c-nx]&&!visit[c-nx]){visit[c-nx]=1;queue[b++]=c-nx}
    if(j<ny-1&&!mask[c+nx]&&!visit[c+nx]){visit[c+nx]=1;queue[b++]=c+nx}
  }
  if(b!==fluid)throw Error('Geometry leaves disconnected fluid regions');
  return {mask,obstacles,fluid};
}
// Exact relaxation under frozen carrier velocity and frozen drag correction.
// Schiller–Naumann correction is recomputed every particle substep. Units SI.
function particleRelax(p,uf,vf,dt,tau,gravity,correction=1){
  const rate=correction/tau,retain=Math.exp(-rate*dt),gain=-Math.expm1(-rate*dt),tx=uf,ty=vf+gravity/rate;
  return {x:p.x+tx*dt+(p.u-tx)*gain/rate,y:p.y+ty*dt+(p.v-ty)*gain/rate,u:tx+(p.u-tx)*retain,v:ty+(p.v-ty)*retain};
}
function create(input={}){
  const wind=input.caseId==='wind';
  const nx=finite(input.nx??(input.caseId==='cavity'?40:64),'nx',8,wind?440:160),ny=finite(input.ny??(input.caseId==='cavity'?40:32),'ny',8,128);
  if(!Number.isInteger(nx)||!Number.isInteger(ny))throw Error('Grid dimensions must be integers');
  const caseId=input.caseId??'channel',inlet=input.inlet??(caseId==='channel'?'parabolic':'uniform');
  const lx=finite(input.lx??(caseId==='cavity'?1:2),'lx',1e-6,1000),ly=finite(input.ly??1,'ly',1e-6,1000),rho=finite(input.rho??1,'rho',1e-6,1e6),nu=finite(input.nu??.001,'nu',1e-12,1e4),U=finite(input.U??.1,'U',1e-7,1e5);
  if(!CASES.includes(caseId)||!['uniform','parabolic'].includes(inlet))throw Error('Unsupported flow case or inlet profile');
  const cavity=caseId==='cavity',cfg={nx,ny,lx,ly,rho,nu,U,caseId,inlet,obstacles:input.obstacles};
  if(wind){
    if(lx!==2.2||ly!==.41||rho!==1||nu!==.001||![.2,1].includes(U)||inlet!=='parabolic'||![[110,41],[220,41],[330,82]].some(([a,b])=>a===nx&&b===ny)||input.thermal||input.particle)throw Error('Invalid wind tunnel configuration');
    const shape=input.wind?.shape??'circle';if(!SHAPES.includes(shape))throw Error('Invalid wind tunnel shape');
    cfg.wind=Object.freeze({shape});cfg.obstacles=[{shape,x:.2/lx,y:.2/ly,w:.1/lx,h:.1/ly}];
  }
  const raw=input.thermal,mode=raw?.mode??'off';if(!['off','forced','natural'].includes(mode))throw Error('Unsupported thermal model');
  const thermal=mode==='off'?null:{mode,alpha:finite(raw.alpha,'thermal diffusivity',1e-10,10),cold:finite(raw.cold,'cold wall temperature',200,500),hot:finite(raw.hot,'hot wall temperature',200,600),beta:mode==='natural'?finite(raw.beta,'thermal expansion',0,.02):0};
  if(thermal){if(!(thermal.hot>thermal.cold)||thermal.hot-thermal.cold>100)throw Error('Temperature difference out of range');if(mode==='natural'&&(!cavity||thermal.beta*(thermal.hot-thermal.cold)>.1||9.81*thermal.beta*(thermal.hot-thermal.cold)*ly**3/(nu*thermal.alpha)>1e4+1e-7))throw Error('Natural convection requires a closed cavity and Ra ≤ 10000, βΔT ≤ 0.1');cfg.thermal=Object.freeze(thermal)}
  const buoyancy=mode==='natural'?9.81*thermal.beta*(thermal.hot-thermal.cold):0,lid=mode==='natural'?0:U;
  const pp=input.particle,advanced=pp?.enabled===true&&pp.mode==='dpm';
  if(advanced&&(U<.05||U>5||lx!==2||ly!==1||![[48,24],[96,48],[160,80]].some(([x,y])=>x===nx&&y===ny)))throw Error('DPM requires supported open geometry, mesh and inlet speed');
  const particle=advanced?DPM.normalize(pp):pp?.enabled===true?{enabled:true,diameter:finite(pp.diameter,'particle diameter',1e-6,.005),density:finite(pp.density,'particle density',.01,20000),gravity:pp.gravity!==false,count:finite(pp.count??64,'particle count',8,128)}:null;
  if(particle){if(!advanced&&!Number.isInteger(particle.count))throw Error('Invalid particle count');cfg.particle=Object.freeze(particle)}
  const parcels=[],tauP=particle?particle.density*particle.diameter**2/(18*rho*nu):0,gravityP=particle?.gravity?-9.81*(1-rho/particle.density):0;let maxParticleRe=0;
  const {mask,obstacles,fluid}=geometry(cfg);cfg.obstacles=Object.freeze(obstacles.map(o=>Object.freeze(o)));
  const dx=lx/nx,dy=ly/ny,ix=1/dx,iy=1/dy,ix2=ix*ix,iy2=iy*iy,n=nx*ny,us=nx+1;
  const ui=(i,j)=>j*us+i,vi=(i,j)=>j*nx+i;
  let u=new Float64Array(us*ny),v=new Float64Array(nx*(ny+1)),un=new Float64Array(u.length),vn=new Float64Array(v.length);
  // Face types: closed 0, internal 1, prescribed inlet 2, pressure outlet 3.
  const ut=new Uint8Array(u.length),vt=new Uint8Array(v.length),profile=new Float64Array(ny);
  let nin=0,nout=0,totalShape=0;
  for(let j=0;j<ny;j++){
    for(let i=1;i<nx;i++)if(!mask[j*nx+i-1]&&!mask[j*nx+i])ut[ui(i,j)]=1;
    if(!cavity&&!mask[j*nx]){
      ut[ui(0,j)]=2;nin++;
      // For a step or an inlet partly obstructed, the parabolic profile
      // uses each contiguous opening rather than forcing flow into a solid.
      if(inlet==='uniform')profile[j]=1;
      else{
        let lo=j,hi=j;while(lo>0&&!mask[(lo-1)*nx])lo--;while(hi<ny-1&&!mask[(hi+1)*nx])hi++;
        const y=(j-lo+.5)/(hi-lo+1);profile[j]=4*y*(1-y);
      }
      totalShape+=profile[j];
    }
    if(!cavity&&!mask[j*nx+nx-1]){ut[ui(nx,j)]=3;nout++}
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++)if(!mask[(j-1)*nx+i]&&!mask[j*nx+i])vt[vi(i,j)]=1;
  if(!cavity&&(nin<2||nout<2))throw Error('Inlet and outlet must contain at least two open cells');
  for(let j=0;j<ny;j++)if(ut[ui(0,j)]===2)profile[j]*=U*nin/totalShape;
  let theta=thermal?new Float64Array(n):null,thetaNext=thermal?new Float64Array(n):null;
  if(thermal&&cavity)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(!mask[j*nx+i])theta[j*nx+i]=1-(i+.5)/nx;
  const fluidIds=new Int32Array(fluid),cellU=new Int32Array(n),diag=new Float64Array(n),west=new Int32Array(n).fill(-1),east=new Int32Array(n).fill(-1),south=new Int32Array(n).fill(-1),north=new Int32Array(n).fill(-1);
  let fi=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const c=j*nx+i;if(mask[c])continue;fluidIds[fi++]=c;cellU[c]=ui(i,j);
    if(i>0&&!mask[c-1]){west[c]=c-1;diag[c]+=ix2}
    if(i<nx-1&&!mask[c+1]){east[c]=c+1;diag[c]+=ix2}
    else if(i===nx-1&&ut[ui(nx,j)]===3)diag[c]+=2*ix2;
    if(j>0&&!mask[c-nx]){south[c]=c-nx;diag[c]+=iy2}
    if(j<ny-1&&!mask[c+nx]){north[c]=c+nx;diag[c]+=iy2}
    if(!(diag[c]>0))throw Error('Isolated fluid cell');
  }
  // Modified incomplete Cholesky LDLᵀ, assembled once per static geometry.
  // West/south are the lower-triangular links in row-major ordering. Dropped
  // diagonal-neighbour fill is compensated (tau=0.97), with a positive-pivot
  // safeguard for walls, narrow passages and the closed-cavity nullspace.
  // Only the preconditioner changes: the discrete Poisson operator, RHS,
  // residual criterion and correction remain exactly the same.
  const invPivot=new Float64Array(n),lowerW=new Float64Array(n),lowerS=new Float64Array(n),upperE=new Float64Array(n),upperN=new Float64Array(n);
  for(let f=0;f<fluid;f++){
    const c=fluidIds[f],w=west[c],s=south[c];let d=diag[c];
    if(w>=0){d-=ix2*ix2*invPivot[w];if(north[w]>=0)d-=.97*ix2*iy2*invPivot[w];lowerW[c]=ix2*invPivot[w]}
    if(s>=0){d-=iy2*iy2*invPivot[s];if(east[s]>=0)d-=.97*ix2*iy2*invPivot[s];lowerS[c]=iy2*invPivot[s]}
    if(!(d>=.25*diag[c]))d=diag[c];
    invPivot[c]=1/d;upperE[c]=east[c]>=0?ix2*invPivot[c]:0;upperN[c]=north[c]>=0?iy2*invPivot[c]:0;
  }
  const q=new Float64Array(n),p=new Float64Array(n),rhs=new Float64Array(n),res=new Float64Array(n),z=new Float64Array(n),direction=new Float64Array(n),Ad=new Float64Array(n),forward=new Float64Array(n);
  function precondition(r,out){
    for(let f=0;f<fluid;f++){
      const c=fluidIds[f],w=west[c],s=south[c];let v=r[c];
      if(w>=0)v+=lowerW[c]*forward[w];if(s>=0)v+=lowerS[c]*forward[s];forward[c]=v;
    }
    let rz=0;
    for(let f=fluid-1;f>=0;f--){
      const c=fluidIds[f],e=east[c],n=north[c];let v=forward[c]*invPivot[c];
      if(e>=0)v+=upperE[c]*out[e];if(n>=0)v+=upperN[c]*out[n];out[c]=v;rz+=r[c]*v;
    }
    return rz;
  }
  let time=0,steps=0,lastDt=0,cfl=0,divRms=0,divMax=0,massImbalance=0,pResidual=0,pIterations=0,maxSpeed=0,inletFlux=0,outletFlux=0,stable=true,reason='';
  const applyBC=(a,b,outletExtrapolate=false)=>{
    for(let k=0;k<a.length;k++)if(!ut[k])a[k]=0;
    for(let k=0;k<b.length;k++)if(!vt[k])b[k]=0;
    if(!cavity)for(let j=0;j<ny;j++){if(ut[ui(0,j)]===2)a[ui(0,j)]=profile[j];if(outletExtrapolate&&ut[ui(nx,j)]===3)a[ui(nx,j)]=a[ui(nx-1,j)]}
  };
  // MAC tangential ghost velocities: reflected about the zero wall velocity,
  // except at the moving lid. Normal faces at solid walls have value zero.
  function uVert(i,j,dir,center){
    if(j+dir<0)return -center;
    if(j+dir>=ny)return cavity?2*lid-center:-center;
    const k=ui(i,j+dir);return ut[k]?u[k]:-center;
  }
  function vHoriz(i,j,dir,center){
    if(i+dir<0)return -center; // inlet transverse velocity = 0
    if(i+dir>=nx)return cavity?-center:center; // open outlet zero normal gradient
    const k=vi(i+dir,j);return vt[k]?v[k]:-center;
  }
  const prevU=wind?new Float64Array(u.length):null,prevV=wind?new Float64Array(v.length):null;let prevDt=0;
  function advectDiffuse(dt){
    const flux=wind?(f,a,b)=>f*(.5*(a+b)-.025*Math.sign(f)*(b-a)):(f,a,b)=>f*(f>=0?a:b);
    // Donor-cell fluxes across staggered momentum control-volume faces.
    for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
      const k=ui(i,j);if(ut[k]!==1){un[k]=0;continue}
      const a=u[k],w=u[k-1],e=u[k+1],s=uVert(i,j,-1,a),t=uVert(i,j,1,a);
      const fw=.5*(w+a),fe=.5*(a+e),fs=.5*(v[vi(i-1,j)]+v[vi(i,j)]),ft=.5*(v[vi(i-1,j+1)]+v[vi(i,j+1)]);
      const conv=(flux(fe,a,e)-flux(fw,w,a))*ix+(flux(ft,a,t)-flux(fs,s,a))*iy;
      const diff=nu*((e-2*a+w)*ix2+(t-2*a+s)*iy2);
      const rate=diff-conv;if(wind){un[k]=a+dt*(prevDt&&dt/prevDt<=1.5?rate+.5*dt/prevDt*(rate-prevU[k]):rate);prevU[k]=rate}else un[k]=a+dt*rate;
    }
    for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
      const k=vi(i,j);if(vt[k]!==1){vn[k]=0;continue}
      const a=v[k],w=vHoriz(i,j,-1,a),e=vHoriz(i,j,1,a),s=v[k-nx],t=v[k+nx];
      const fw=.5*(u[ui(i,j-1)]+u[ui(i,j)]),fe=.5*(u[ui(i+1,j-1)]+u[ui(i+1,j)]),fs=.5*(s+a),ft=.5*(a+t);
      const conv=(flux(fe,a,e)-flux(fw,w,a))*ix+(flux(ft,a,t)-flux(fs,s,a))*iy;
      const diff=nu*((e-2*a+w)*ix2+(t-2*a+s)*iy2);
      const rate=diff-conv+(buoyancy?buoyancy*(.5*(theta[(j-1)*nx+i]+theta[j*nx+i])-.5):0);if(wind){vn[k]=a+dt*(prevDt&&dt/prevDt<=1.5?rate+.5*dt/prevDt*(rate-prevV[k]):rate);prevV[k]=rate}else vn[k]=a+dt*rate;
    }
    if(wind)prevDt=dt;applyBC(un,vn,true);
  }
  // Finite-volume energy transport on the same cell grid. The normalized
  // scalar θ=(T-Tcold)/ΔT is transported by conservative donor-cell fluxes.
  // Dirichlet walls use half-cell diffusive distances; solids are adiabatic.
  function advanceHeat(dt){
    if(!thermal)return;
    const alpha=thermal.alpha;
    for(let f=0;f<fluid;f++){
      const c=fluidIds[f],i=c%nx,j=(c/nx)|0,a=theta[c];
      const uw=u[ui(i,j)],ue=u[ui(i+1,j)],vs=v[vi(i,j)],vnorth=v[vi(i,j+1)];
      const w=west[c]>=0?theta[west[c]]:i===0?(cavity?1:0):a;
      const e=east[c]>=0?theta[east[c]]:i===nx-1&&cavity?0:a;
      const bot=south[c]>=0?theta[south[c]]:j===0&&!cavity?1:a;
      const top=north[c]>=0?theta[north[c]]:a;
      const flux=(ue*(ue>=0?a:(i===nx-1&&!cavity?0:e))-uw*(uw>=0?w:a))*ix+(vnorth*(vnorth>=0?a:top)-vs*(vs>=0?bot:a))*iy;
      const diff=((west[c]>=0?w-a:i===0?2*(w-a):0)+(east[c]>=0?e-a:i===nx-1&&cavity?2*(e-a):0))*ix2+((south[c]>=0?bot-a:j===0&&!cavity?2*(bot-a):0)+(north[c]>=0?top-a:0))*iy2;
      thetaNext[c]=a+dt*(alpha*diff-flux);
      if(!Number.isFinite(thetaNext[c])||thetaNext[c]<-1e-5||thetaNext[c]>1+1e-5){stable=false;reason='thermal scalar out of bounds'}
    }
    [theta,thetaNext]=[thetaNext,theta];
  }
  function pointCell(x,y){
    if(x<0||x>=lx||y<0||y>=ly)return -1;
    const c=Math.floor(y/dy)*nx+Math.floor(x/dx);return mask[c]?-1:c;
  }
  function carrier(x,y){
    if(pointCell(x,y)<0)return null;
    const fx=clamp(x/dx-.5,0,nx-1),fy=clamp(y/dy-.5,0,ny-1),i0=Math.floor(fx),j0=Math.floor(fy),i1=Math.min(nx-1,i0+1),j1=Math.min(ny-1,j0+1);let su=0,sv=0,sum=0;
    for(let b=0;b<2;b++)for(let a=0;a<2;a++){const i=a?i1:i0,j=b?j1:j0,c=j*nx+i,w=(a?fx-i0:1-(fx-i0))*(b?fy-j0:1-(fy-j0));if(mask[c]||!w)continue;su+=w*.5*(u[ui(i,j)]+u[ui(i+1,j)]);sv+=w*.5*(v[vi(i,j)]+v[vi(i,j+1)]);sum+=w}
    return sum?{u:su/sum,v:sv/sum}:null;
  }
  const dpm=advanced?DPM.create({cfg,mask,profile,carrier,relax:particleRelax}):null;
  function initParticles(){
    if(!particle||dpm)return;const available=[];for(let j=0;j<ny;j++)if(!mask[j*nx])available.push(j);
    for(let k=0;k<particle.count;k++){
      let x,y;
      if(cavity){const m=Math.ceil(Math.sqrt(particle.count));x=(.15+.7*((k%m+.5)/m))*lx;y=(.15+.7*((Math.floor(k/m)+.5)/m))*ly;}
      else{const z=(k+.5)*available.length/particle.count,idx=Math.min(available.length-1,Math.floor(z));x=dx*.18;y=(available[idx]+z-Math.floor(z))*dy;}
      const a=carrier(x,y);if(a)parcels.push({x,y,u:cavity?0:profile[Math.floor(y/dy)],v:0,state:0});
    }
  }
  function advanceParticles(dt){
    if(dpm){dpm.advance(dt,time);return}
    if(!particle)return;
    const length=.23*Math.min(dx,dy);
    for(const p of parcels){
      if(p.state)continue;
      let remaining=dt,stepsP=0;
      while(remaining>1e-12*Math.max(1,dt)&&!p.state){
        const f=carrier(p.x,p.y);if(!f){p.state=1;break;}
        const rep=particle.diameter*Math.hypot(p.u-f.u,p.v-f.v)/nu;maxParticleRe=Math.max(maxParticleRe,rep);
        if(!Number.isFinite(rep)||rep>1000){p.state=3;break;}
        const corr=1+.15*Math.pow(rep,.687),targetV=f.v+gravityP*tauP/corr;
        // Bound the path increment using initial and asymptotic velocities.
        const vmax=Math.max(Math.hypot(p.u,p.v),Math.hypot(f.u,targetV),1e-9),h=Math.min(remaining,length/vmax);
        if(++stepsP>512||!Number.isFinite(h)||h<=0){p.state=3;break;}
        const a=particleRelax(p,f.u,f.v,h,tauP,gravityP,corr);
        if(a.x>=lx&&!cavity){p.x=lx;p.y=clamp(a.y,0,ly);p.state=2;break}
        if(a.x<0&&!cavity){p.x=0;p.y=clamp(a.y,0,ly);p.state=2;break}
        // Quarter-cell increments plus midpoint check prevent crossing the
        // staircase wall in a single update. All contact is perfectly sticking.
        if(pointCell(a.x,a.y)<0||pointCell(.5*(p.x+a.x),.5*(p.y+a.y))<0){p.state=1;break}
        p.x=a.x;p.y=a.y;p.u=a.u;p.v=a.v;remaining-=h;
      }
    }
  }
  function particleStats(){
    if(dpm)return dpm.snapshot(time);
    if(!particle)return null;const out=new Float32Array(parcels.length*5),stats={active:0,deposited:0,escaped:0,invalid:0,maxRe:maxParticleRe,tau:tauP};
    for(let i=0;i<parcels.length;i++){const p=parcels[i];out.set([p.x,p.y,p.u,p.v,p.state],5*i);stats[['active','deposited','escaped','invalid'][p.state]]++}
    return {particles:out,particleStats:stats};
  }
  function thermalStats(){
    if(!thermal)return null;
    let hot=0,cold=0,nh=0,nc=0,tmin=Infinity,tmax=-Infinity;
    for(let f=0;f<fluid;f++){const c=fluidIds[f],i=c%nx,j=(c/nx)|0,a=theta[c];tmin=Math.min(tmin,a);tmax=Math.max(tmax,a);
      if(cavity?i===0:j===0){hot+=2*(1-a)*(cavity?ix:iy)*ly;nh++}
      if(cavity&&i===nx-1){cold+=2*a*ix*ly;nc++}
    }
    return {cold:thermal.cold,hot:thermal.hot,pr:nu/thermal.alpha,ra:buoyancy*ly**3/(nu*thermal.alpha),nuHot:nh?hot/nh:null,nuCold:nc?cold/nc:null,minTemperature:thermal.cold+(thermal.hot-thermal.cold)*tmin,maxTemperature:thermal.cold+(thermal.hot-thermal.cold)*tmax};
  }
  function multiply(a,b,withDot=false){
    let sum=0;
    for(let f=0;f<fluid;f++){
      const c=fluidIds[f];let r=diag[c]*a[c];
      if(west[c]>=0)r-=ix2*a[west[c]];if(east[c]>=0)r-=ix2*a[east[c]];
      if(south[c]>=0)r-=iy2*a[south[c]];if(north[c]>=0)r-=iy2*a[north[c]];
      b[c]=r;if(withDot)sum+=a[c]*r;
    }
    return sum;
  }
  function divergence(a,b,c){
    const k=cellU[c];return (a[k+1]-a[k])*ix+(b[c+nx]-b[c])*iy;
  }
  function zeroMean(a){let s=0;for(let f=0;f<fluid;f++)s+=a[fluidIds[f]];s/=fluid;for(let f=0;f<fluid;f++)a[fluidIds[f]]-=s}
  function pressure(dt){
    // q=dt*p/rho; solve -Laplacian(q)=-div(u*). Homogeneous Neumann
    // at impermeable walls and prescribed inlet, zero Dirichlet at outlet
    // a half-cell from its centre. This operator matches face correction.
    let bnorm=0;for(let f=0;f<fluid;f++){const c=fluidIds[f];rhs[c]=-divergence(un,vn,c);q[c]=p[c]*dt/rho}
    if(cavity){zeroMean(rhs);zeroMean(q)}
    for(let f=0;f<fluid;f++){const c=fluidIds[f];bnorm+=rhs[c]*rhs[c]}
    multiply(q,Ad);
    let rnorm=0;for(let f=0;f<fluid;f++){const c=fluidIds[f],r=rhs[c]-Ad[c];res[c]=r;rnorm+=r*r}
    let rz=precondition(res,z);direction.set(z);
    // Both a scaled absolute target and a relative residual are available;
    // the actual post-projection divergence is separately measured.
    const norm=Math.sqrt(bnorm),abs=1e-9*U/Math.min(lx,ly)*Math.sqrt(fluid),tol=Math.max(abs,1e-8*norm),limit=Math.max(250,5*(nx+ny));
    let iter=0;
    for(;iter<limit&&Math.sqrt(rnorm)>tol;iter++){
      const dAd=multiply(direction,Ad,true);
      if(!(dAd>0)||!Number.isFinite(dAd)||!(rz>0))break;
      const alpha=rz/dAd;
      rnorm=0;for(let f=0;f<fluid;f++){const c=fluidIds[f];q[c]+=alpha*direction[c];const r=res[c]-alpha*Ad[c];res[c]=r;rnorm+=r*r}
      // Periodically replace recursively accumulated residual with the true one.
      if(iter%64===63){multiply(q,Ad);rnorm=0;for(let f=0;f<fluid;f++){const c=fluidIds[f],r=rhs[c]-Ad[c];res[c]=r;rnorm+=r*r}}
      if(!Number.isFinite(rnorm))break;
      if(Math.sqrt(rnorm)<=tol){iter++;break}
      const next=precondition(res,z);if(!Number.isFinite(next))break;
      const beta=next/rz;
      for(let f=0;f<fluid;f++){const c=fluidIds[f];direction[c]=z[c]+beta*direction[c]}rz=next;
    }
    if(cavity)zeroMean(q);
    multiply(q,Ad);rnorm=0;
    for(let f=0;f<fluid;f++){const c=fluidIds[f],r=rhs[c]-Ad[c];rnorm+=r*r;p[c]=q[c]*rho/dt}
    pResidual=Math.sqrt(rnorm)/Math.max(norm,abs,1e-30);pIterations=iter;
    return Number.isFinite(pResidual)&&Math.sqrt(rnorm)<=Math.max(tol*5,abs*5);
  }
  function project(){
    for(let j=0;j<ny;j++){
      for(let i=1;i<nx;i++){const k=ui(i,j),c=j*nx+i;if(ut[k]===1)un[k]-=(q[c]-q[c-1])*ix}
      if(ut[ui(nx,j)]===3)un[ui(nx,j)]+=2*q[j*nx+nx-1]*ix;
    }
    for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const k=vi(i,j),c=j*nx+i;if(vt[k]===1)vn[k]-=(q[c]-q[c-nx])*iy}
    applyBC(un,vn,false);
  }
  function metrics(){
    let s=0,m=0,max=0;
    for(let f=0;f<fluid;f++){const c=fluidIds[f],k=cellU[c],d=divergence(u,v,c),a=.5*(u[k]+u[k+1]),b=.5*(v[c]+v[c+nx]);s+=d*d;m=Math.max(m,Math.abs(d));max=Math.max(max,Math.hypot(a,b))}
    divRms=Math.sqrt(s/fluid);divMax=m;maxSpeed=max;inletFlux=0;outletFlux=0;
    if(!cavity)for(let j=0;j<ny;j++){inletFlux+=u[ui(0,j)]*dy;outletFlux+=u[ui(nx,j)]*dy}
    massImbalance=cavity?0:(outletFlux-inletFlux)/Math.max(Math.abs(inletFlux),1e-30);
  }
  const solidFaces=[];
  if(wind)for(let f=0;f<fluid;f++){const c=fluidIds[f],i=c%nx,j=(c/nx)|0;
    if(i>0&&mask[c-1])solidFaces.push([c,1,0]);
    if(i<nx-1&&mask[c+1])solidFaces.push([c,-1,0]);
    if(j>0&&mask[c-nx])solidFaces.push([c,0,1]);
    if(j<ny-1&&mask[c+nx])solidFaces.push([c,0,-1]);
  }
  const windHistory=[];let nextForce=.02;
  const iw=Math.round(.08/dx),ie=Math.round(.40/dx),js=Math.round(.05/dy),jn=Math.round(.35/dy);
  const uc=(i,j)=>.5*(u[ui(i,j)]+u[ui(i+1,j)]),vc=(i,j)=>.5*(v[vi(i,j)]+v[vi(i,j+1)]);
  function momentum(){let a=0,b=0;for(let j=js;j<jn;j++)for(let i=iw;i<ie;i++)if(!mask[j*nx+i]){a+=uc(i,j);b+=vc(i,j)}return [rho*a*dx*dy,rho*b*dx*dy]}
  let prevMomentum=null,forceX=0,forceY=0;
  function budget(dt){
    const [mx,my]=momentum();let fx=0,fy=0;
    for(const [i,sign] of [[iw,-1],[ie,1]])for(let j=js;j<jn;j++){
      const uu=u[ui(i,j)],vv=.5*(vc(i-1,j)+vc(i,j)),pp=.5*(p[j*nx+i-1]+p[j*nx+i]);
      fx+=sign*dy*(rho*nu*.5*(u[ui(i+1,j)]-u[ui(i-1,j)])*ix-pp-rho*uu*uu);
      fy+=sign*dy*(rho*nu*(vc(i,j)-vc(i-1,j))*ix-rho*uu*vv);
    }
    for(const [j,sign] of [[js,-1],[jn,1]])for(let i=iw;i<ie;i++){
      const vv=v[vi(i,j)],uu=.5*(uc(i,j-1)+uc(i,j)),pp=.5*(p[(j-1)*nx+i]+p[j*nx+i]);
      fx+=sign*dx*(rho*nu*(uc(i,j)-uc(i,j-1))*iy-rho*uu*vv);
      fy+=sign*dx*(rho*nu*.5*(v[vi(i,j+1)]-v[vi(i,j-1)])*iy-pp-rho*vv*vv);
    }
    if(prevMomentum){forceX=fx-(mx-prevMomentum[0])/dt;forceY=fy-(my-prevMomentum[1])/dt}
    prevMomentum=[mx,my];
  }
  function windForces(){
    let px=0,py=0,sx=0,sy=0;
    for(const [c,nxw,nyw] of solidFaces){const k=cellU[c],a=.5*(u[k]+u[k+1]),b=.5*(v[c]+v[c+nx]);
      if(nxw){px-=p[c]*nxw*dy;sy+=rho*nu*2*b*ix*dy}
      else{py-=p[c]*nyw*dx;sx+=rho*nu*2*a*iy*dx}
    }
    const scale=2/(rho*U*U*.1);
    return {cd:forceX*scale,cl:forceY*scale,cdWall:(px+sx)*scale,clWall:(py+sy)*scale,cdPressure:px*scale,cdViscous:sx*scale};
  }
  function stepOne(maxDt=Infinity){
    if(!stable)return;
    let umax=U,vmax=0;for(let k=0;k<u.length;k++)umax=Math.max(umax,Math.abs(u[k]));for(let k=0;k<v.length;k++)vmax=Math.max(vmax,Math.abs(v[k]));
    const conv=umax*ix+vmax*iy,diff=nu*(ix2+iy2),thermalLimit=thermal? .65/Math.max(conv+3*thermal.alpha*(ix2+iy2),1e-30):Infinity,dt=Math.min(.65/Math.max(conv,1e-30),.4/diff,.8/(conv+2*diff),thermalLimit,wind?Math.min(.43/Math.max(conv,1e-30),.23/diff):Infinity,maxDt);
    if(!Number.isFinite(dt)||dt<=0){stable=false;reason='invalid timestep';return}
    advectDiffuse(dt);const ok=pressure(dt);project();
    [u,un]=[un,u];[v,vn]=[vn,v];advanceHeat(dt);advanceParticles(dt);time+=dt;steps++;lastDt=dt;cfl=dt*conv;metrics();
    if(wind)budget(dt);
    if(wind&&time>=nextForce-1e-10){const f=windForces();windHistory.push({t:time,...f});nextForce=time+.02;if(windHistory.length>2000)windHistory.shift()}
    if(!ok){stable=false;reason='pressure Poisson solver did not converge'}
    else if(!Number.isFinite(maxSpeed)||!Number.isFinite(divMax)||maxSpeed>100*U){stable=false;reason='nonfinite or unstable solution'}
  }
  function snapshot(){
    const cu=new Float32Array(n),cv=new Float32Array(n),cp=new Float32Array(n),omega=new Float32Array(n);
    for(let f=0;f<fluid;f++){const c=fluidIds[f],k=cellU[c];cu[c]=.5*(u[k]+u[k+1]);cv[c]=.5*(v[c]+v[c+nx]);cp[c]=p[c]}
    // Cell-centred reported curl, with centred differences and wall ghosts.
    for(let f=0;f<fluid;f++){
      const c=fluidIds[f],i=c%nx,j=(c/nx)|0,a=cu[c],b=cv[c];
      const vs=west[c]>=0?cv[west[c]]:-b,ve=east[c]>=0?cv[east[c]]:i===nx-1&&!cavity?b:-b;
      const ub=south[c]>=0?cu[south[c]]:-a,utop=north[c]>=0?cu[north[c]]:j===ny-1&&cavity?2*lid-a:-a;
      omega[c]=.5*((ve-vs)*ix-(utop-ub)*iy);
    }
    const temperature=thermal?Float32Array.from(theta,(t,i)=>mask[i]?0:thermal.cold+(thermal.hot-thermal.cold)*t):null;
    return {nx,ny,lx,ly,u:cu,v:cv,p:cp,omega,mask:mask.slice(),...(thermal?{temperature,thermal:thermalStats()}:{}),...(particle?particleStats():{}),...(wind?{wind:{...windForces(),history:windHistory.slice(),shape:cfg.wind.shape,re:U*.1/nu}}:{}),time,step:steps,dt:lastDt,cfl,diffusionNumber:lastDt*nu*(ix2+iy2),divRms,divMax,massImbalance,pressureResidual:pResidual,pressureIterations:pIterations,maxSpeed,stable,reason,inletFlux,outletFlux};
  }
  if(wind){
    for(let j=0;j<ny;j++)for(let i=0;i<=nx;i++)if(ut[ui(i,j)])u[ui(i,j)]=profile[j];
  }
  applyBC(u,v,false);metrics();initParticles();if(wind)prevMomentum=momentum();
  return Object.freeze({config:Object.freeze({...cfg}),faceSnapshot(){return {u:u.slice(),v:v.slice(),uType:ut.slice(),vType:vt.slice(),nx,ny,dx,dy}},step(count=1,endTime=Infinity){const c=finite(count,'step count',0,1000000);if(!Number.isInteger(c))throw Error('step count must be an integer');if(endTime!==Infinity)finite(endTime,'end time',0,1e9);for(let i=0;i<c&&stable&&endTime-time>1e-12*Math.max(1,Math.abs(time));i++)stepOne(endTime-time);return snapshot()},snapshot});
}
return Object.freeze({version:'1.3.0',create,particleRelax});
});
