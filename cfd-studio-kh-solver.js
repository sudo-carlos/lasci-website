/* LaSCI CFD Studio KH research prototype, separate from closed-tank solver.
 * 2D incompressible immiscible Newtonian layers, periodic x, slip y walls.
 * Staggered conservative VOF/consistent mass transport and momentum fluxes,
 * variable viscosity, gravity, compatible pressure projection; no sigma.
 * Finite-thickness tanh shear and a divergence-free modal seed, not vortex sheet.
 * SI and unit out-of-plane depth. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./cfd-studio-kh-plic.js'):root.CFDStudioKHPLIC);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CFDStudioKHSolver=api;
})(typeof globalThis==='undefined'?this:globalThis,function(PLIC){
'use strict';
const clamp=(a,l,h)=>Math.min(h,Math.max(l,a));
function create(input={}){
 const vcfg=input.vof??{},preset=vcfg.khPreset??input.khPreset??'shear',nx=input.nx??96,ny=input.ny??nx/2,lx=1,ly=.5;
 if(!['shear','gravity'].includes(preset)||![48,96,160].includes(nx)||ny!==nx/2||input.lx!==undefined&&input.lx!==lx||input.ly!==undefined&&input.ly!==ly||input.caseId!==undefined&&input.caseId!=='kelvin-helmholtz'||input.obstacles!=null&&(!Array.isArray(input.obstacles)||input.obstacles.length)||input.inlet!==undefined&&input.inlet!=='periodic')throw Error('Unsupported Kelvin–Helmholtz benchmark geometry');
 const rhoL=1000,rhoG=500,muL=.1,muG=.05,gravity=preset==='gravity'?9.81:0,sigma=0,fill=.5,du=1,delta=.06,A=.005,seed=.012;
 const cfg=Object.freeze({caseId:'kelvin-helmholtz',nx,ny,lx,ly,rho:rhoL,nu:muL/rhoL,U:du,obstacles:Object.freeze([]),inlet:'periodic',vof:Object.freeze({rhoL,rhoG,muL,muG,gravity,sigma,fill,perturbation:A/ly,transport:'plic',khPreset:preset,shearVelocityJump:du,shearThicknessM:delta,seedVelocity:seed})});
 for(const key of ['rho','nu','U'])if(input[key]!==undefined&&input[key]!==cfg[key])throw Error('Unsupported Kelvin–Helmholtz scaling: '+key);
 for(const key of ['rhoL','rhoG','muL','muG','gravity','sigma','fill','perturbation','transport','shearVelocityJump','shearThicknessM','seedVelocity'])if(vcfg[key]!==undefined&&vcfg[key]!==cfg.vof[key])throw Error('Unsupported Kelvin–Helmholtz physical parameters: '+key);
 const n=nx*ny,us=nx+1,nu=us*ny,nv=nx*(ny+1),ns=us*(ny+1),dx=lx/nx,dy=ly/ny,ix=1/dx,iy=1/dy,ix2=ix*ix,iy2=iy*iy,h=Math.min(dx,dy),area=dx*dy,dR=rhoL-rhoG,dM=muL-muG,kx=2*Math.PI/lx,horizonS=2.5;
 const ui=(i,j)=>j*us+i,vi=(i,j)=>j*nx+i,ci=(i,j)=>j*nx+i;
 const wi=Int32Array.from({length:nx},(_,i)=>(i+nx-1)%nx),ei=Int32Array.from({length:nx},(_,i)=>(i+1)%nx);
 const cellU=Int32Array.from({length:n},(_,c)=>ui(c%nx,(c/nx)|0)),cw=Int32Array.from({length:n},(_,c)=>c-c%nx+wi[c%nx]),ce=Int32Array.from({length:n},(_,c)=>c-c%nx+ei[c%nx]);
 let alpha=new Float64Array(n),alphaNew=new Float64Array(n),u=new Float64Array(nu),v=new Float64Array(nv),un=new Float64Array(nu),vn=new Float64Array(nv),density=new Float64Array(n),densityNew=new Float64Array(n);
 const viscosity=new Float64Array(n),fx=new Float64Array(nu),fy=new Float64Array(nv),mx=new Float64Array(nu),my=new Float64Array(nv),txx=new Float64Array(n),tyy=new Float64Array(n),txy=new Float64Array(ns);
 const aU=new Float64Array(nu),aV=new Float64Array(nv),diag=new Float64Array(n),W=new Float64Array(n),E=new Float64Array(n),S=new Float64Array(n),N=new Float64Array(n),pivot=new Float64Array(n),lowerW=new Float64Array(n),lowerS=new Float64Array(n),upperE=new Float64Array(n),upperN=new Float64Array(n),q=new Float64Array(n),p=new Float64Array(n),rhs=new Float64Array(n),r=new Float64Array(n),z=new Float64Array(n),dir=new Float64Array(n),Ad=new Float64Array(n),forward=new Float64Array(n),mask=new Uint8Array(n);
 const geometric=PLIC.createTransport(nx,ny,dx,dy);
 const cosine=Float64Array.from({length:nx},(_,i)=>(Math.sin(kx*(i+1)*dx)-Math.sin(kx*i*dx))/(kx*dx)),sine=Float64Array.from({length:nx},(_,i)=>(Math.cos(kx*i*dx)-Math.cos(kx*(i+1)*dx))/(kx*dx));
 let initialSum=0,roundoffRepair=0,maxBoundExcess=0,maxRawVolumeError=0,volumeError=0,geometricAcceptance=1;
 let time=0,steps=0,lastDt=0,cfl=0,diffusionNumber=0,divRms=0,divMax=0,maxSpeed=0,pResidual=0,pIterations=0,stable=true,reason='',momentumX=0,initialMomentumX=null,kineticEnergy=0,modeA=0,modeCos=0,modeSin=0,initialAmplitudeM=null,maxAmplitudeM=0,amplitudeHistory=[],previousAmplitude=null,nextAmplitudeTime=0;
 // Exact vertical cell intersection with initial sinusoidal interface.
 function waveFraction(i,j){
  const left=kx*i*dx,right=kx*(i+1)*dx,y0=j*dy,y1=(j+1)*dy,H=.5*ly,pts=[left,right];
  for(const y of [y0,y1]){const z=(y-H)/A;if(z>-1&&z<1){const ph=Math.acos(z);for(const t of [ph,2*Math.PI-ph])if(t>left&&t<right)pts.push(t);}}
  pts.sort((a,b)=>a-b);let sum=0;
  for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k],ht=H+A*Math.cos((a+b)*.5);if(ht>=y1)sum+=(b-a)*dy;else if(ht>y0)sum+=(H-y0)*(b-a)+A*(Math.sin(b)-Math.sin(a));}
  return clamp(sum/((right-left)*dy),0,1);
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),a=waveFraction(i,j);alpha[c]=a;density[c]=rhoG+dR*a;viscosity[c]=muG+dM*a;initialSum+=a;}
 // Continuous base velocity and curl of a weak streamfunction perturbation.
 // ψ perturbation vanishes with derivatives at horizontal slip walls.
 const psi=new Float64Array(ns);
 for(let j=0;j<=ny;j++)for(let i=0;i<nx;i++){
  const x=i*dx,yy=j*dy-.5*ly,b=Math.cos(Math.PI*yy/ly)**4;
  psi[j*us+i]=-seed/kx*Math.sin(kx*x)*Math.exp(-((yy/(2*delta))**2))*b;
 }
 for(let j=0;j<=ny;j++)psi[j*us+nx]=psi[j*us];
 for(let j=0;j<ny;j++)for(let i=0;i<=nx;i++){const k=ui(i,j),y=(j+.5)*dy-.5*ly;u[k]=-.5*du*Math.tanh(y/delta)+(psi[k+us]-psi[k])*iy}
 for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const k=j*us+i;v[vi(i,j)]=-(psi[k+1]-psi[k])*ix;}
 function advectVolume(dt){
  geometricAcceptance=geometric.update(alpha,u,v,dt,alphaNew,fx,fy,true);
  let sum=0,rawSum=0,clipped=0,excess=0,capacity=0;
  for(let c=0;c<n;c++){const a=alphaNew[c];if(!Number.isFinite(a)){stable=false;reason='nonfinite volume fraction';return false}rawSum+=a;excess=Math.max(excess,-a,a-1);const b=clamp(a,0,1);clipped+=Math.abs(b-a);alphaNew[c]=b;sum+=b}
  maxBoundExcess=Math.max(maxBoundExcess,excess);maxRawVolumeError=Math.max(maxRawVolumeError,Math.abs(rawSum-initialSum)/initialSum);const correction=initialSum-sum;
  if(excess>1e-7||Math.abs(correction)>1e-8*n){stable=false;reason='VOF bounds or phase mass residual exceeded tolerance';return false}
  if(Math.abs(correction)>1e-15){for(let c=0;c<n;c++){const a=alphaNew[c];if(a>1e-12&&a<1-1e-12)capacity+=correction>0?1-a:a}const mixed=capacity>=Math.abs(correction);if(!mixed)capacity=correction>0?n-sum:sum;if(capacity>0)for(let c=0;c<n;c++){const a=alphaNew[c];if(!mixed||a>1e-12&&a<1-1e-12)alphaNew[c]=clamp(a+correction*(correction>0?1-a:a)/capacity,0,1)}}
  roundoffRepair+=(clipped+Math.abs(correction))*area;
  for(let c=0;c<n;c++)densityNew[c]=rhoG+dR*alphaNew[c];
  for(let k=0;k<nu;k++)mx[k]=rhoG*u[k]+dR*fx[k];for(let k=0;k<nv;k++)my[k]=rhoG*v[k]+dR*fy[k];return true;
 }
 function viscousStress(){
  for(let c=0;c<n;c++){const k=cellU[c],mu=viscosity[c];txx[c]=2*mu*(u[k+1]-u[k])*ix;tyy[c]=2*mu*(v[c+nx]-v[c])*iy}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),l=cw[c],k=ui(i,j),mu=4/(1/viscosity[c]+1/viscosity[l]+1/viscosity[c-nx]+1/viscosity[l-nx]);
   txy[k]=mu*((u[k]-u[k-us])*iy+(v[c]-v[l])*ix);
   if(i===0)txy[k+nx]=txy[k];
  }
  // Free-slip traction txy = 0 at y walls; never overwritten.
 }
 function momentum(dt){
  viscousStress();
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),l=cw[c],k=ui(i,j),kw=ui(wi[i],j),ke=k+1,vel=u[k],rhoOld=.5*(density[l]+density[c]),rhoNew=.5*(densityNew[l]+densityNew[c]);
   const mw=.5*(mx[kw]+mx[k]),me=.5*(mx[k]+mx[ke]),ms=.5*(my[l]+my[c]),mn=.5*(my[l+nx]+my[c+nx]),ub=j>0?u[k-us]:vel,ut=j<ny-1?u[k+us]:vel;
   const conv=(me*(me>=0?vel:u[ke])-mw*(mw>=0?u[kw]:vel))*ix+(mn*(mn>=0?vel:ut)-ms*(ms>=0?ub:vel))*iy;
   const stress=(txx[c]-txx[l])*ix+(txy[k+us]-txy[k])*iy;
   un[k]=(rhoOld*vel+dt*(stress-conv))/rhoNew;
   if(i===0)un[k+nx]=un[k];
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),k=ui(i,j),vel=v[c],rhoOld=.5*(density[c-nx]+density[c]),rhoNew=.5*(densityNew[c-nx]+densityNew[c]);
   const mw=.5*(mx[k-us]+mx[k]),me=.5*(mx[k-us+1]+mx[k+1]),ms=.5*(my[c-nx]+my[c]),mn=.5*(my[c]+my[c+nx]);
   const conv=(me*(me>=0?vel:v[ce[c]])-mw*(mw>=0?v[cw[c]]:vel))*ix+(mn*(mn>=0?vel:v[c+nx])-ms*(ms>=0?v[c-nx]:vel))*iy;
   const stress=(txy[k+1]-txy[k])*ix+(tyy[c]-tyy[c-nx])*iy;
   vn[c]=(rhoOld*vel+dt*(stress-conv))/rhoNew-gravity*dt;
  }
 }
 function assemble(){
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),k=ui(i,j);aU[k]=2*rhoL/(densityNew[cw[c]]+densityNew[c]);if(i===0)aU[k+nx]=aU[k];}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);aV[c]=2*rhoL/(densityNew[c-nx]+densityNew[c])}
  for(let c=0;c<n;c++){const k=cellU[c];W[c]=aU[k]*ix2;E[c]=aU[k+1]*ix2;S[c]=aV[c]*iy2;N[c]=aV[c+nx]*iy2;diag[c]=W[c]+E[c]+S[c]+N[c]}
  // MIC(0) approximation drops seam off-diagonals only from preconditioner,
  // retaining the complete exact periodic pressure matrix in apply().
  for(let c=0;c<n;c++){
   const i=c%nx,w=i>0?W[c]:0,s=S[c],e=i<nx-1?E[c]:0;let d=diag[c];
   if(w){d-=w*(w+.97*N[c-1])*pivot[c-1];lowerW[c]=w*pivot[c-1]}else lowerW[c]=0;
   if(s){const ep=i<nx-1?E[c-nx]:0;d-=s*(s+.97*ep)*pivot[c-nx];lowerS[c]=s*pivot[c-nx]}else lowerS[c]=0;
   if(!(d>=.25*diag[c]))d=diag[c];pivot[c]=1/d;upperE[c]=e*pivot[c];upperN[c]=N[c]*pivot[c];
  }
 }
 function apply(a,out,dot=false){
  let sum=0;for(let c=0;c<n;c++){let b=diag[c]*a[c]-W[c]*a[cw[c]]-E[c]*a[ce[c]];if(S[c])b-=S[c]*a[c-nx];if(N[c])b-=N[c]*a[c+nx];out[c]=b;if(dot)sum+=a[c]*b}return sum;
 }
 function precondition(inR,out){
  for(let c=0;c<n;c++){let a=inR[c];if(lowerW[c])a+=lowerW[c]*forward[c-1];if(lowerS[c])a+=lowerS[c]*forward[c-nx];forward[c]=a}
  let rz=0;for(let c=n-1;c>=0;c--){let a=forward[c]*pivot[c];if(upperE[c])a+=upperE[c]*out[c+1];if(upperN[c])a+=upperN[c]*out[c+nx];out[c]=a;rz+=inR[c]*a}return rz;
 }
 function zeroMean(a){let s=0;for(let c=0;c<n;c++)s+=a[c];s/=n;for(let c=0;c<n;c++)a[c]-=s}
 function divergence(a,b,c){const k=cellU[c];return (a[k+1]-a[k])*ix+(b[c+nx]-b[c])*iy}
 function pressure(dt){
  assemble();for(let c=0;c<n;c++){rhs[c]=-divergence(un,vn,c);q[c]=p[c]*dt/rhoL}
  zeroMean(rhs);zeroMean(q);apply(q,Ad);
  let bnorm=0,rnorm=0;for(let c=0;c<n;c++){const a=rhs[c]-Ad[c];r[c]=a;rnorm+=a*a;bnorm+=rhs[c]*rhs[c]}
  const norm=Math.sqrt(bnorm),abs=1e-9*du/Math.min(lx,ly)*Math.sqrt(n),tol=Math.max(abs,1e-8*norm),limit=Math.max(500,8*(nx+ny));
  let rz=precondition(r,z),it=0;dir.set(z);
  for(;it<limit&&Math.sqrt(rnorm)>tol;it++){
   const da=apply(dir,Ad,true);if(!(da>0)||!Number.isFinite(da)||!(rz>0))break;const a=rz/da;rnorm=0;
   for(let c=0;c<n;c++){q[c]+=a*dir[c];const b=r[c]-a*Ad[c];r[c]=b;rnorm+=b*b}
   if(it%64===63){apply(q,Ad);rnorm=0;for(let c=0;c<n;c++){const b=rhs[c]-Ad[c];r[c]=b;rnorm+=b*b}}
   if(!Number.isFinite(rnorm))break;if(Math.sqrt(rnorm)<=tol){it++;break}
   const next=precondition(r,z);if(!Number.isFinite(next))break;const b=next/rz;for(let c=0;c<n;c++)dir[c]=z[c]+b*dir[c];rz=next;
  }
  zeroMean(q);apply(q,Ad);rnorm=0;for(let c=0;c<n;c++){const a=rhs[c]-Ad[c];rnorm+=a*a;p[c]=q[c]*rhoL/dt}
  pResidual=Math.sqrt(rnorm)/Math.max(norm,abs,1e-30);pIterations=it;return Number.isFinite(pResidual)&&Math.sqrt(rnorm)<=5*tol;
 }
 function project(){
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),k=ui(i,j);un[k]-=aU[k]*(q[c]-q[cw[c]])*ix;if(i===0)un[k+nx]=un[k]}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);vn[c]-=aV[c]*(q[c]-q[c-nx])*iy}
 }
 function metrics(){
  let ss=0,max=0,speed=0,sum=0,ac=0,as=0,mom=0,ke=0;
  for(let c=0;c<n;c++){const i=c%nx,k=cellU[c],d=divergence(u,v,c),a=.5*(u[k]+u[k+1]),b=.5*(v[c]+v[c+nx]);ss+=d*d;max=Math.max(max,Math.abs(d));speed=Math.max(speed,Math.hypot(a,b));sum+=alpha[c];ac+=alpha[c]*cosine[i];as+=alpha[c]*sine[i];mom+=density[c]*a;ke+=.5*density[c]*(a*a+b*b)}
  divRms=Math.sqrt(ss/n);divMax=max;maxSpeed=speed;volumeError=(sum-initialSum)/initialSum;
  modeCos=2*dy*ac/nx;modeSin=2*dy*as/nx;modeA=Math.hypot(modeCos,modeSin);if(initialAmplitudeM===null)initialAmplitudeM=modeA;maxAmplitudeM=Math.max(maxAmplitudeM,modeA);
  momentumX=mom*area;kineticEnergy=ke*area;if(initialMomentumX===null)initialMomentumX=momentumX;
  // Fixed physical sample cadence makes the growth fit comparable across grids.
  // Interpolate amplitude between solver steps, not UI frames.
  if(!previousAmplitude){amplitudeHistory.push({timeS:0,amplitudeM:modeA});nextAmplitudeTime=.01}
  else while(nextAmplitudeTime<=time+1e-12){const f=clamp((nextAmplitudeTime-previousAmplitude.timeS)/(time-previousAmplitude.timeS),0,1);amplitudeHistory.push({timeS:nextAmplitudeTime,amplitudeM:previousAmplitude.amplitudeM+f*(modeA-previousAmplitude.amplitudeM)});nextAmplitudeTime+=.01}
  previousAmplitude={timeS:time,amplitudeM:modeA};
 }
 const maxNu=Math.max(muG/rhoG,muL/rhoL);
 function stepOne(maxDt=Infinity){
  let um=0,vm=0;for(let k=0;k<nu;k++)um=Math.max(um,Math.abs(u[k]));for(let k=0;k<nv;k++)vm=Math.max(vm,Math.abs(v[k]));
  const conv=um*ix+vm*iy,diff=maxNu*(ix2+iy2),gLimit=gravity>0?.22*Math.sqrt(h/gravity):.05;
  const dt=Math.min(.4/Math.max(conv,1e-30),.18/diff,.62/Math.max(conv+3*diff,1e-30),gLimit,maxDt);
  if(!Number.isFinite(dt)||!(dt>0)){stable=false;reason='invalid timestep';return}
  if(!advectVolume(dt))return;momentum(dt);const ok=pressure(dt);project();
  [u,un]=[un,u];[v,vn]=[vn,v];[alpha,alphaNew]=[alphaNew,alpha];[density,densityNew]=[densityNew,density];for(let c=0;c<n;c++)viscosity[c]=muG+dM*alpha[c];
  time+=dt;steps++;lastDt=dt;cfl=dt*conv;diffusionNumber=dt*diff;metrics();
  if(!ok){stable=false;reason='variable-density pressure solver did not converge'}
  else if(!Number.isFinite(maxSpeed)||!Number.isFinite(divMax)||maxSpeed>20*du){stable=false;reason='nonfinite or unstable interface flow'}
  else if(Math.abs(volumeError)>1e-8){stable=false;reason='phase volume conservation exceeded tolerance'}
 }
 function fitRate(t0=.3,t1=.9){
  const pts=amplitudeHistory.filter(x=>x.timeS>=t0-1e-12&&x.timeS<=t1+1e-12&&x.amplitudeM>0);if(pts.length<3||time<t1-1e-12)return null;
  const n=pts.length,mt=pts.reduce((s,x)=>s+x.timeS,0)/n,ma=pts.reduce((s,x)=>s+Math.log(x.amplitudeM),0)/n;let cov=0,varT=0,varA=0;
  for(const x of pts){const t=x.timeS-mt,a=Math.log(x.amplitudeM)-ma;cov+=t*a;varT+=t*t;varA+=a*a}return varT&&varA?{rate:cov/varT,r2:cov*cov/(varT*varA),t0,t1,samples:n}:null;
 }
 function interfaceStats(){
  let sum=0,amin=1,amax=0,inter=0;for(let c=0;c<n;c++){const a=alpha[c];sum+=a;amin=Math.min(amin,a);amax=Math.max(amax,a);if(a>1e-3&&a<1-1e-3)inter++}
  let overturnColumns=0,maxCrossings=0;for(let i=0;i<nx;i++){let crossings=0;for(let j=1;j<ny;j++)if((alpha[ci(i,j)]>=.5)!==(alpha[ci(i,j-1)]>=.5))crossings++;if(crossings>1)overturnColumns++;maxCrossings=Math.max(maxCrossings,crossings)}
  let seamError=0;for(let j=0;j<ny;j++)seamError=Math.max(seamError,Math.abs(u[ui(0,j)]-u[ui(nx,j)]),Math.abs(fx[ui(0,j)]-fx[ui(nx,j)]));
  return {liquidVolume:sum*area,initialLiquidVolume:initialSum*area,gasVolume:(n-sum)*area,volumeError,alphaMin:amin,alphaMax:amax,interfaceCells:inter,densityRatio:rhoL/rhoG,geometricAcceptance,roundoffRepair,roundoffRepairRelative:roundoffRepair/(initialSum*area),maxRawVolumeError,maxBoundExcess,kineticEnergy,momentumX,kh:{preset,amplitudeM:modeA,initialAmplitudeM,maxAmplitudeM,normalizedAmplitude:modeA/initialAmplitudeM,maximumNormalizedAmplitude:maxAmplitudeM/initialAmplitudeM,cosAmplitudeM:modeCos,sinAmplitudeM:modeSin,fit:preset==='shear'?fitRate():null,horizonS,wavelengthM:lx,shearVelocityJump:du,shearThicknessM:delta,gravity,phaseVolumeError:volumeError,seamError,overturnColumns,maxCrossings,momentumX,initialMomentumX,relativeHorizontalMomentumError:Math.abs(momentumX-initialMomentumX)/(rhoL*du*lx*ly),kineticEnergy}};
 }
 function snapshot(){
  const cu=new Float32Array(n),cv=new Float32Array(n),cp=new Float32Array(p),omega=new Float32Array(n),liquid=new Float32Array(alpha);
  for(let c=0;c<n;c++){const k=cellU[c];cu[c]=.5*(u[k]+u[k+1]);cv[c]=.5*(v[c]+v[c+nx])}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),a=cu[c],ub=j>0?cu[c-nx]:a,ut=j<ny-1?cu[c+nx]:a;omega[c]=.5*((cv[ce[c]]-cv[cw[c]])*ix-(ut-ub)*iy)}
  return {nx,ny,lx,ly,u:cu,v:cv,p:cp,omega,mask:mask.slice(),liquid,interfaceStats:interfaceStats(),time,step:steps,dt:lastDt,cfl,diffusionNumber,divRms,divMax,massImbalance:0,pressureResidual:pResidual,pressureIterations:pIterations,maxSpeed,stable,reason,inletFlux:0,outletFlux:0};
 }
 metrics();
 return Object.freeze({config:cfg,step(count=1,endTime=Infinity){if(!Number.isInteger(count)||count<0||count>1e6)throw Error('Invalid step count');if(endTime!==Infinity&&(!Number.isFinite(endTime)||endTime<0))throw Error('Invalid end time');endTime=Math.min(endTime,horizonS);for(let i=0;i<count&&stable&&endTime-time>1e-12;i++)stepOne(endTime-time);return snapshot()},snapshot,faceSnapshot(){return {u:u.slice(),v:v.slice(),alpha:alpha.slice(),density:density.slice(),liquidFluxX:fx.slice(),liquidFluxY:fy.slice(),shearBottom:txy.slice(0,us),shearTop:txy.slice(ny*us,(ny+1)*us),nx,ny,dx,dy}}});
}
return Object.freeze({version:'0.1.0-research',create});
});
