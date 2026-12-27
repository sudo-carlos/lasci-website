/* LaSCI CFD Studio — two immiscible incompressible fluids in a closed 2D tank.
 * MAC finite volumes, conservative algebraic flux-corrected VOF, phase-
 * consistent mass and momentum advection, Newtonian viscous stress, gravity,
 * variable-coefficient pressure projection via MIC-preconditioned CG.
 * Optional balanced-force CSF for an interior liquid droplet; height-function
 * curvature plus filtered-normal fallback. Optional hybrid PLIC–FCT
 * transport uses geometric donor strips; no contact-angle model.
 * SI units; unit out-of-plane depth; pressure is zero-mean gauge pressure.
 */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./cfd-studio-plic.js'):root.CFDStudioPLIC);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CFDStudioInterfaceSolver=api;
})(typeof globalThis==='undefined'?this:globalThis,function(PLIC){
'use strict';
const CASES=['dam-break','bubble','stratified','droplet'],clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function finite(value,name,min,max){if(!Number.isFinite(value)||value<min||value>max)throw Error(name+' out of range');return value}
function create(input={}){
 const caseId=input.caseId??'dam-break';if(!CASES.includes(caseId))throw Error('Unsupported interface case');
 const drop=caseId==='droplet';
 const nx=finite(input.nx??(drop?48:64),'nx',8,160),ny=finite(input.ny??(drop?48:32),'ny',8,160);
 if(!Number.isInteger(nx)||!Number.isInteger(ny))throw Error('Grid dimensions must be integers');
 const lx=finite(input.lx??(drop?.04:caseId==='bubble'?.6:1.2),'lx',.01,20),ly=finite(input.ly??(drop?.04:.6),'ly',.01,20);
 if(input.obstacles!=null&&(!Array.isArray(input.obstacles)||input.obstacles.length))throw Error('Interface tank does not support obstacles');
 const raw=input.vof??{},transport=raw.transport??'algebraic';if(!['algebraic','plic'].includes(transport)||transport==='plic'&&!PLIC)throw Error('Unsupported geometric transport');
 const rhoL=finite(raw.rhoL??998.2,'liquid density',1,20000),rhoG=finite(raw.rhoG??1.204,'gas density',.1,20000);
 if(rhoL<rhoG||rhoL/rhoG>1000+1e-10)throw Error('Density ratio must be between 1 and 1000');
 const muL=finite(raw.muL??.001002,'liquid dynamic viscosity',1e-6,10),muG=finite(raw.muG??1.81e-5,'gas dynamic viscosity',1e-6,10),gravity=finite(raw.gravity??(drop?0:9.81),'gravity',0,20),sigma=finite(raw.sigma??(drop?.072:0),'surface tension',0,drop?.2:0);
 const fill=finite(raw.fill??(caseId==='bubble'?.25:caseId==='dam-break'?.75:.5),'initial fill',drop?.35:caseId==='bubble'?.08:.1,drop?.65:caseId==='bubble'?.4:.9);
 const perturbation=finite(raw.perturbation??0,'interface perturbation',0,.1),deformation=finite(raw.deformation??0,'drop deformation',0,drop?.3:0);
 if(drop&&gravity!==0)throw Error('Capillary droplet requires zero gravity');
 if(caseId!=='stratified'&&perturbation!==0)throw Error('Perturbation is supported only for stratified interface');
 if(perturbation>=Math.min(fill,1-fill)&&perturbation>0)throw Error('Perturbation crosses tank boundary');
 const radius=.5*fill*Math.min(lx,ly),rx=radius*(1+deformation),ry=radius/(1+deformation);
 if(drop&&(rx>=.48*lx||ry>=.48*ly||Math.min(rx/(lx/nx),ry/(ly/ny))<6))throw Error('Drop requires a resolved interface separated from tank walls');
 const cfg=Object.freeze({caseId,nx,ny,lx,ly,rho:rhoL,nu:muL/rhoL,U:Math.max(Math.sqrt(gravity*ly),drop?Math.sqrt(sigma/(rhoL*radius)):.01,.01),obstacles:Object.freeze([]),vof:Object.freeze({rhoL,rhoG,muL,muG,gravity,sigma,fill,perturbation,...(drop?{deformation}:{}),...(transport==='plic'?{transport}:{})})});
 const n=nx*ny,us=nx+1,nu=(nx+1)*ny,nv=nx*(ny+1),ns=(nx+1)*(ny+1);
 const dx=lx/nx,dy=ly/ny,ix=1/dx,iy=1/dy,ix2=ix*ix,iy2=iy*iy,h=Math.min(dx,dy),area=dx*dy,deltaRho=rhoL-rhoG,deltaMu=muL-muG,speedScale=cfg.U;
 let alpha=new Float64Array(n),alphaNew=new Float64Array(n),u=new Float64Array(nu),v=new Float64Array(nv),un=new Float64Array(nu),vn=new Float64Array(nv);
 let density=new Float64Array(n),densityNew=new Float64Array(n);const viscosity=new Float64Array(n);
 const fx=new Float64Array(nu),fy=new Float64Array(nv),antiX=new Float64Array(nu),antiY=new Float64Array(nv),plus=new Float64Array(n),minus=new Float64Array(n),rp=new Float64Array(n),rm=new Float64Array(n);
 const mx=new Float64Array(nu),my=new Float64Array(nv),txx=new Float64Array(n),tyy=new Float64Array(n),txy=new Float64Array(ns);
 const aU=new Float64Array(nu),aV=new Float64Array(nv),diag=new Float64Array(n),W=new Float64Array(n),E=new Float64Array(n),S=new Float64Array(n),N=new Float64Array(n);
 const pivot=new Float64Array(n),lowerW=new Float64Array(n),lowerS=new Float64Array(n),upperE=new Float64Array(n),upperN=new Float64Array(n);
 const q=new Float64Array(n),p=new Float64Array(n),rhs=new Float64Array(n),r=new Float64Array(n),z=new Float64Array(n),dir=new Float64Array(n),Ad=new Float64Array(n),forward=new Float64Array(n);
 const cellU=new Int32Array(n),mask=new Uint8Array(n);
 const smooth=sigma?new Float64Array(n):null,temp=sigma?new Float64Array(n):null,nxField=sigma?new Float64Array(n):null,nyField=sigma?new Float64Array(n):null,magField=sigma?new Float64Array(n):null,kappa=sigma?new Float64Array(n):null,rawK=sigma?new Float64Array(n):null,hf=sigma?new Uint8Array(n):null;
 let hfCoverage=0,meanCurvature=null,maxCurvature=null,geometricAcceptance=1;const geometric=transport==='plic'?PLIC.createTransport(nx,ny,dx,dy):null;
 const ui=(i,j)=>j*us+i,vi=(i,j)=>j*nx+i,ci=(i,j)=>j*nx+i;
 let time=0,steps=0,lastDt=0,cfl=0,divRms=0,divMax=0,maxSpeed=0,pResidual=0,pIterations=0,stable=true,reason='',roundoffRepair=0,maxBoundExcess=0,maxRawVolumeError=0,initialSum=0,volumeError=0,diffusionNumber=0,massImbalance=0;
 // Exact cell/ellipse intersection by integrating clipped vertical segments.
 function ellipseFraction(i,j){
  const cx=.5*lx,cy=.5*ly,x0=Math.max(i*dx,cx-rx),x1=Math.min((i+1)*dx,cx+rx),y0=j*dy,y1=(j+1)*dy;
  if(x1<=x0||y1<=cy-ry||y0>=cy+ry)return 0;
  const points=[x0,x1];
  for(const y of [y0,y1])if(Math.abs(y-cy)<ry){const t=rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2));for(const x of [cx-t,cx+t])if(x>x0&&x<x1)points.push(x)}
  points.sort((a,b)=>a-b);
  const primitive=x=>{const q=clamp((x-cx)/rx,-1,1);return .5*rx*(q*Math.sqrt(Math.max(0,1-q*q))+Math.asin(q))};
  let total=0;for(let k=1;k<points.length;k++){
   const l=points[k-1],r=points[k],x=.5*(l+r),ss=Math.sqrt(Math.max(0,1-((x-cx)/rx)**2)),top=cy+ry*ss,bot=cy-ry*ss;
   if(Math.min(top,y1)<=Math.max(bot,y0))continue;
   const topCurve=top<y1,botCurve=bot>y0,constant=(topCurve?cy:y1)-(botCurve?cy:y0),coefficient=(topCurve?1:0)+(botCurve?1:0);
   total+=constant*(r-l)+coefficient*ry*(primitive(r)-primitive(l));
  }return clamp(total/area,0,1);
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const c=ci(i,j);cellU[c]=ui(i,j);let a=0;
  if(caseId==='dam-break'){
   a=clamp((.30*lx-i*dx)/dx,0,1)*clamp((fill*ly-j*dy)/dy,0,1);
  }else if(caseId==='stratified'){
   // Exact vertical cut fraction, eight-point horizontal quadrature if perturbed.
   for(let k=0;k<8;k++){const x=(i+(k+.5)/8)*dx,ht=(fill+perturbation*Math.cos(2*Math.PI*x/lx))*ly;a+=clamp((ht-j*dy)/dy,0,1)/8}
  }else if(drop){a=ellipseFraction(i,j)}else{
   // Discrete initial bubble from deterministic 8x8 sub-cell sampling.
   const rad=.5*fill*Math.min(lx,ly),cx=.5*lx,cy=.25*ly;let gas=0;
   for(let b=0;b<8;b++)for(let k=0;k<8;k++){
    const x=(i+(k+.5)/8)*dx-cx,y=(j+(b+.5)/8)*dy-cy;if(x*x+y*y<=rad*rad)gas++;
   }
   a=1-gas/64;
  }
  alpha[c]=a;initialSum+=a;density[c]=rhoG+deltaRho*a;viscosity[c]=muG+deltaMu*a;
 }
 if(initialSum<=0||initialSum>=n)throw Error('Mesh does not resolve both phases');
 // Conservative unsplit algebraic VOF: a bounded donor-cell base flux plus
 // a centred candidate corrected by shared, multidimensional FCT face
 // limiters (Zalesak-type). It is not geometrical VOF or PLIC.
 function advectVolume(dt){
  if(geometric)geometricAcceptance=geometric.update(alpha,u,v,dt,alphaNew,fx,fy,true);else{
  plus.fill(0);minus.fill(0);
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
   const c=ci(i,j),k=ui(i,j),speed=u[k],left=alpha[c-1],right=alpha[c];
   const up=speed>=0?left:right,ad=.5*speed*(left+right)-speed*up;
   fx[k]=speed*up;antiX[k]=dt*ix*ad;
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),speed=v[c],bot=alpha[c-nx],top=alpha[c];
   const up=speed>=0?bot:top,ad=.5*speed*(bot+top)-speed*up;
   fy[c]=speed*up;antiY[c]=dt*iy*ad;
  }
  // Boundary flux arrays are initialized to zero and never overwritten.
  for(let c=0;c<n;c++){const k=cellU[c];alphaNew[c]=alpha[c]-dt*((fx[k+1]-fx[k])*ix+(fy[c+nx]-fy[c])*iy)}
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
   const c=ci(i,j),a=antiX[ui(i,j)];if(a>=0){minus[c-1]+=a;plus[c]+=a}else{plus[c-1]-=a;minus[c]-=a}
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),a=antiY[c];if(a>=0){minus[c-nx]+=a;plus[c]+=a}else{plus[c-nx]-=a;minus[c]-=a}
  }
  for(let c=0;c<n;c++){const a=alphaNew[c];rp[c]=plus[c]>0?clamp((1-a)/plus[c],0,1):1;rm[c]=minus[c]>0?clamp(a/minus[c],0,1):1}
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
   const c=ci(i,j),k=ui(i,j),a=antiX[k],lim=a>=0?Math.min(rm[c-1],rp[c]):Math.min(rp[c-1],rm[c]),b=a*lim;
   alphaNew[c-1]-=b;alphaNew[c]+=b;fx[k]+=b/(dt*ix);
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),a=antiY[c],lim=a>=0?Math.min(rm[c-nx],rp[c]):Math.min(rp[c-nx],rm[c]),b=a*lim;
   alphaNew[c-nx]-=b;alphaNew[c]+=b;fy[c]+=b/(dt*iy);
  }
  }
  // A finite projection residual permits only roundoff-sized pure-cell
  // overshoots. Correct that tiny residual conservatively and expose its
  // accumulated magnitude; never hide a materially unbounded update.
  let sum=0,rawSum=0,clipped=0,excess=0,capacity=0;
  for(let c=0;c<n;c++){
   const a=alphaNew[c];if(!Number.isFinite(a)){stable=false;reason='nonfinite volume fraction';return false}
   rawSum+=a;excess=Math.max(excess,-a,a-1);const b=clamp(a,0,1);clipped+=Math.abs(b-a);alphaNew[c]=b;sum+=b;
  }
  maxBoundExcess=Math.max(maxBoundExcess,excess);maxRawVolumeError=Math.max(maxRawVolumeError,Math.abs(rawSum-initialSum)/initialSum);
  const correction=initialSum-sum;
  if(excess>1e-7||Math.abs(correction)>1e-8*n){stable=false;reason='VOF bounds or phase mass residual exceeded tolerance';return false}
  // Prefer mixed cells for correction; if none, use only cells with capacity.
  if(Math.abs(correction)>1e-15){
   for(let c=0;c<n;c++){const a=alphaNew[c];if(a>1e-12&&a<1-1e-12)capacity+=correction>0?1-a:a}
   const mixed=capacity>=Math.abs(correction);
   if(!mixed){capacity=correction>0?n-sum:sum}
   if(capacity>0)for(let c=0;c<n;c++){
    const a=alphaNew[c];if(!mixed||a>1e-12&&a<1-1e-12)alphaNew[c]=clamp(a+correction*(correction>0?1-a:a)/capacity,0,1);
   }
  }
  roundoffRepair+=(clipped+Math.abs(correction))*area;
  for(let c=0;c<n;c++)densityNew[c]=rhoG+deltaRho*alphaNew[c];
  // Reuse *exactly* the accepted liquid flux for density transport and
  // dual-control-volume momentum convection (no separate density upwinding).
  for(let k=0;k<nu;k++)mx[k]=rhoG*u[k]+deltaRho*fx[k];
  for(let k=0;k<nv;k++)my[k]=rhoG*v[k]+deltaRho*fy[k];
  return true;
 }
 function viscousStress(){
  // Newtonian stress divergence, including cross derivatives for variable μ.
  for(let c=0;c<n;c++){const k=cellU[c],mu=viscosity[c];txx[c]=2*mu*(u[k+1]-u[k])*ix;tyy[c]=2*mu*(v[c+nx]-v[c])*iy}
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   let recip=0,count=0;
   for(let b=-1;b<=0;b++)for(let a=-1;a<=0;a++){const x=i+a,y=j+b;if(x>=0&&x<nx&&y>=0&&y<ny){recip+=1/viscosity[ci(x,y)];count++}}
   const mu=count/recip;
   // Odd tangential ghost velocities across stationary no-slip tank walls.
   const duDy=j===0?2*u[ui(i,0)]*iy:j===ny?-2*u[ui(i,ny-1)]*iy:(u[ui(i,j)]-u[ui(i,j-1)])*iy;
   const dvDx=i===0?2*v[vi(0,j)]*ix:i===nx?-2*v[vi(nx-1,j)]*ix:(v[vi(i,j)]-v[vi(i-1,j)])*ix;
   txy[j*us+i]=mu*(duDy+dvDx);
  }
 }
 // Curvature from integrated local liquid heights, with opposite nearly
 // pure terminal phases and consistent column orientation. If no such
 // stencil is available, use -div of normals of a twice-filtered fraction.
 // Locally average reliable height estimates before falling back; no
 // initial analytic radius is supplied to the force calculation.
 function curvature(a){
  const get=(arr,i,j)=>arr[ci(clamp(i,0,nx-1),clamp(j,0,ny-1))];
  for(let c=0;c<n;c++)smooth[c]=a[c];
  for(let pass=0;pass<2;pass++){
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);temp[c]=(get(smooth,i-1,j)+2*smooth[c]+get(smooth,i+1,j))*.25}
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);smooth[c]=(get(temp,i,j-1)+2*temp[c]+get(temp,i,j+1))*.25}
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),gx=.5*(get(smooth,i+1,j)-get(smooth,i-1,j))*ix,gy=.5*(get(smooth,i,j+1)-get(smooth,i,j-1))*iy,m=Math.hypot(gx,gy);magField[c]=m;nxField[c]=m>1e-12/h?gx/m:0;nyField[c]=m>1e-12/h?gy/m:0}
  // Integrate three columns (or rows), reject a non-monotone or multiply
  // intersecting stencil. Liquid height is measured from its pure side.
  function heightEstimate(i,j,vertical,half){
   const ti=vertical?i:j,mi=vertical?j:i,nt=vertical?nx:ny,nm=vertical?ny:nx,dm=vertical?dy:dx,dt=vertical?dx:dy;
   if(ti<1||ti>=nt-1||mi-half<0||mi+half>=nm)return NaN;
   const val=(t,m)=>vertical?a[ci(t,m)]:a[ci(m,t)];let sgn=0,H=[0,0,0];
   for(let b=-1;b<=1;b++){
    const t=ti+b,first=val(t,mi-half),last=val(t,mi+half),orient=first>.995&&last<.005?-1:first<.005&&last>.995?1:0;
    if(!orient||(sgn&&sgn!==orient))return NaN;sgn=orient;
    let prev=first,sum=first;
    for(let m=mi-half+1;m<=mi+half;m++){const x=val(t,m);if((x-prev)*orient<-.04)return NaN;sum+=x;prev=x}
    H[b+1]=sum*dm;
   }
   const slope=(H[2]-H[0])/(2*dt),second=(H[2]-2*H[1]+H[0])/(dt*dt);
   return -second/(1+slope*slope)**1.5;
  }
  hf.fill(0);let total=0,reliable=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),m=magField[c];let k=0;
   if(m>.01/h){
    k=-.5*((get(nxField,i+1,j)-get(nxField,i-1,j))*ix+(get(nyField,i,j+1)-get(nyField,i,j-1))*iy);
    if(a[c]>1e-5&&a[c]<1-1e-5){
     total++;const vert=Math.abs(nyField[c])>=Math.abs(nxField[c]);let kH=heightEstimate(i,j,vert,3);
     if(!Number.isFinite(kH))kH=heightEstimate(i,j,vert,4);
     if(Number.isFinite(kH)&&Math.abs(kH)<1/h){k=kH;hf[c]=1;reliable++}
    }
   }rawK[c]=clamp(k,-1/h,1/h);
  }
  // Locally extend curvature over adjacent cells where ∇α is supported.
  // Prioritize valid height functions; filtered normal fallback otherwise.
  let ks=0,weight=0,mx=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j);if(magField[c]<1e-6/h){kappa[c]=0;continue}
   let sh=0,wh=0,sf=0,wf=0;
   for(let b=-2;b<=2;b++)for(let d=-2;d<=2;d++){
    const x=i+d,y=j+b;if(x<0||x>=nx||y<0||y>=ny)continue;const k=ci(x,y),w=1/(1+d*d+b*b);
    if(hf[k]){sh+=w*rawK[k];wh+=w}
    if(magField[k]>.01/h){const fw=w*magField[k];sf+=fw*rawK[k];wf+=fw}
   }
   const v=wh>0?sh/wh:wf?sf/wf:rawK[c];kappa[c]=v;
   if(a[c]>1e-5&&a[c]<1-1e-5){ks+=v*magField[c];weight+=magField[c];mx=Math.max(mx,Math.abs(v))}
  }
  hfCoverage=total?reliable/total:0;meanCurvature=weight?ks/weight:null;maxCurvature=weight?mx:null;
 }
 function faceCurvature(a,b){
  const wa=magField[a],wb=magField[b],sum=wa+wb;return sum>1e-12/h?(wa*kappa[a]+wb*kappa[b])/sum:0;
 }
 function momentum(dt){
  viscousStress();if(sigma)curvature(alphaNew);
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){
   const c=ci(i,j),k=ui(i,j),vel=u[k],rhoOld=.5*(density[c-1]+density[c]),rhoNew=.5*(densityNew[c-1]+densityNew[c]);
   const mw=.5*(mx[k-1]+mx[k]),me=.5*(mx[k]+mx[k+1]),ms=.5*(my[c-1]+my[c]),mn=.5*(my[c-1+nx]+my[c+nx]);
   const ub=j>0?u[k-us]:-vel,ut=j<ny-1?u[k+us]:-vel;
   const conv=(me*(me>=0?vel:u[k+1])-mw*(mw>=0?u[k-1]:vel))*ix+(mn*(mn>=0?vel:ut)-ms*(ms>=0?ub:vel))*iy;
   const stress=(txx[c]-txx[c-1])*ix+(txy[k+us]-txy[k])*iy;
   un[k]=(rhoOld*vel+dt*(stress-conv+(sigma?sigma*faceCurvature(c-1,c)*(alphaNew[c]-alphaNew[c-1])*ix:0)))/rhoNew;
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),k=ui(i,j),vel=v[c],rhoOld=.5*(density[c-nx]+density[c]),rhoNew=.5*(densityNew[c-nx]+densityNew[c]);
   const mw=.5*(mx[k-us]+mx[k]),me=.5*(mx[k-us+1]+mx[k+1]),ms=.5*(my[c-nx]+my[c]),mn=.5*(my[c]+my[c+nx]);
   const vl=i>0?v[c-1]:-vel,vr=i<nx-1?v[c+1]:-vel;
   const conv=(me*(me>=0?vel:vr)-mw*(mw>=0?vl:vel))*ix+(mn*(mn>=0?vel:v[c+nx])-ms*(ms>=0?v[c-nx]:vel))*iy;
   const stress=(txy[k+1]-txy[k])*ix+(tyy[c]-tyy[c-nx])*iy;
   vn[c]=(rhoOld*vel+dt*(stress-conv+(sigma?sigma*faceCurvature(c-nx,c)*(alphaNew[c]-alphaNew[c-nx])*iy:0)))/rhoNew-gravity*dt;
  }
 }
 function assemble(){
  // q=dt*p/rhoL. The face coefficient rhoL/rho_face uses the same arithmetic
  // density as dual mass. Neumann on closed faces; constant nullspace.
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){const c=ci(i,j);aU[ui(i,j)]=2*rhoL/(densityNew[c-1]+densityNew[c])}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);aV[c]=2*rhoL/(densityNew[c-nx]+densityNew[c])}
  for(let c=0;c<n;c++){const k=cellU[c];W[c]=aU[k]*ix2;E[c]=aU[k+1]*ix2;S[c]=aV[c]*iy2;N[c]=aV[c+nx]*iy2;diag[c]=W[c]+E[c]+S[c]+N[c]}
  // Variable-coefficient MIC(0), with robust positive-pivot safeguard.
  for(let c=0;c<n;c++){
   const w=W[c],s=S[c];let d=diag[c];
   if(w){d-=w*(w+.97*N[c-1])*pivot[c-1];lowerW[c]=w*pivot[c-1]}else lowerW[c]=0;
   if(s){d-=s*(s+.97*E[c-nx])*pivot[c-nx];lowerS[c]=s*pivot[c-nx]}else lowerS[c]=0;
   if(!(d>=.25*diag[c]))d=diag[c];pivot[c]=1/d;upperE[c]=E[c]*pivot[c];upperN[c]=N[c]*pivot[c];
  }
 }
 function apply(a,out,dot=false){
  let sum=0;
  for(let c=0;c<n;c++){
   let v=diag[c]*a[c];if(W[c])v-=W[c]*a[c-1];if(E[c])v-=E[c]*a[c+1];if(S[c])v-=S[c]*a[c-nx];if(N[c])v-=N[c]*a[c+nx];out[c]=v;if(dot)sum+=a[c]*v;
  }
  return sum;
 }
 function precondition(inR,out){
  for(let c=0;c<n;c++){let a=inR[c];if(W[c])a+=lowerW[c]*forward[c-1];if(S[c])a+=lowerS[c]*forward[c-nx];forward[c]=a}
  let rz=0;for(let c=n-1;c>=0;c--){let a=forward[c]*pivot[c];if(E[c])a+=upperE[c]*out[c+1];if(N[c])a+=upperN[c]*out[c+nx];out[c]=a;rz+=inR[c]*a}
  return rz;
 }
 function zeroMean(a){let s=0;for(let c=0;c<n;c++)s+=a[c];s/=n;for(let c=0;c<n;c++)a[c]-=s}
 function divergence(a,b,c){const k=cellU[c];return (a[k+1]-a[k])*ix+(b[c+nx]-b[c])*iy}
 function pressure(dt){
  assemble();
  for(let c=0;c<n;c++){rhs[c]=-divergence(un,vn,c);q[c]=p[c]*dt/rhoL}
  zeroMean(rhs);zeroMean(q);apply(q,Ad);
  let bnorm=0,rnorm=0;for(let c=0;c<n;c++){const a=rhs[c]-Ad[c];r[c]=a;rnorm+=a*a;bnorm+=rhs[c]*rhs[c]}
  const norm=Math.sqrt(bnorm),abs=1e-9*speedScale/Math.min(lx,ly)*Math.sqrt(n),tol=Math.max(abs,1e-8*norm),limit=Math.max(500,8*(nx+ny));
  let rz=precondition(r,z),it=0;dir.set(z);
  for(;it<limit&&Math.sqrt(rnorm)>tol;it++){
   const da=apply(dir,Ad,true);if(!(da>0)||!Number.isFinite(da)||!(rz>0))break;const a=rz/da;rnorm=0;
   for(let c=0;c<n;c++){q[c]+=a*dir[c];const b=r[c]-a*Ad[c];r[c]=b;rnorm+=b*b}
   if(it%64===63){apply(q,Ad);rnorm=0;for(let c=0;c<n;c++){const b=rhs[c]-Ad[c];r[c]=b;rnorm+=b*b}}
   if(!Number.isFinite(rnorm))break;if(Math.sqrt(rnorm)<=tol){it++;break}
   const next=precondition(r,z);if(!Number.isFinite(next))break;const b=next/rz;for(let c=0;c<n;c++)dir[c]=z[c]+b*dir[c];rz=next;
  }
  zeroMean(q);apply(q,Ad);rnorm=0;for(let c=0;c<n;c++){const a=rhs[c]-Ad[c];rnorm+=a*a;p[c]=q[c]*rhoL/dt}
  pResidual=Math.sqrt(rnorm)/Math.max(norm,abs,1e-30);pIterations=it;
  return Number.isFinite(pResidual)&&Math.sqrt(rnorm)<=5*tol;
 }
 function project(){
  for(let j=0;j<ny;j++)for(let i=1;i<nx;i++){const c=ci(i,j),k=cellU[c];un[k]-=aU[k]*(q[c]-q[c-1])*ix}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j);vn[c]-=aV[c]*(q[c]-q[c-nx])*iy}
  // All normal boundary faces are fixed at zero and never updated.
 }
 function metrics(){
  let ss=0,max=0,speed=0,sum=0;
  for(let c=0;c<n;c++){const k=cellU[c],d=divergence(u,v,c),a=.5*(u[k]+u[k+1]),b=.5*(v[c]+v[c+nx]);ss+=d*d;max=Math.max(max,Math.abs(d));speed=Math.max(speed,Math.hypot(a,b));sum+=alpha[c]}
  divRms=Math.sqrt(ss/n);divMax=max;maxSpeed=speed;volumeError=(sum-initialSum)/initialSum;
  let net=0;for(let j=0;j<ny;j++)net+=(u[ui(nx,j)]-u[ui(0,j)])*dy;for(let i=0;i<nx;i++)net+=(v[vi(i,ny)]-v[vi(i,0)])*dx;
  massImbalance=net/(speedScale*(lx+ly));
 }
 const maxNu=Math.max(muG/rhoG,muL/rhoL);
 function stepOne(maxDt=Infinity){
  if(!stable)return;let um=0,vm=0;
  for(let k=0;k<nu;k++)um=Math.max(um,Math.abs(u[k]));for(let k=0;k<nv;k++)vm=Math.max(vm,Math.abs(v[k]));
  const conv=um*ix+vm*iy,diff=maxNu*(ix2+iy2),gLimit=gravity>0?.22*Math.sqrt(h/gravity):.05;
  const capLimit=sigma?.25*Math.sqrt((rhoL+rhoG)*h**3/(2*Math.PI*sigma)):Infinity;
  const dt=Math.min(.4/Math.max(conv,1e-30),.18/diff,.62/Math.max(conv+3*diff,1e-30),gLimit,capLimit,maxDt);
  if(!Number.isFinite(dt)||!(dt>0)){stable=false;reason='invalid timestep';return}
  if(!advectVolume(dt))return;momentum(dt);
  const ok=pressure(dt);project();
  [u,un]=[un,u];[v,vn]=[vn,v];[alpha,alphaNew]=[alphaNew,alpha];[density,densityNew]=[densityNew,density];
  for(let c=0;c<n;c++)viscosity[c]=muG+deltaMu*alpha[c];
  time+=dt;steps++;lastDt=dt;cfl=dt*conv;diffusionNumber=dt*diff;metrics();
  if(!ok){stable=false;reason='variable-density pressure solver did not converge'}
  else if(!Number.isFinite(maxSpeed)||!Number.isFinite(divMax)||maxSpeed>20*speedScale){stable=false;reason='nonfinite or unstable interface flow'}
  else if(sigma&&hfCoverage<.5){stable=false;reason='capillary curvature coverage too low'}
  else if(Math.abs(volumeError)>1e-8){stable=false;reason='phase volume conservation exceeded tolerance'}
 }
 function interfaceStats(){
  let sum=0,amin=1,amax=0,inter=0,gx=0,gy=0,gas=0,lxSum=0,lySum=0,frontX=null,momentumX=0,momentumY=0,ke=0,pL=0,pG=0,nL=0,nG=0,mxx=0,myy=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const c=ci(i,j),a=alpha[c],g=1-a,x=(i+.5)*dx,y=(j+.5)*dy,k=cellU[c],uc=.5*(u[k]+u[k+1]),vc=.5*(v[c]+v[c+nx]);
   sum+=a;amin=Math.min(amin,a);amax=Math.max(amax,a);if(a>1e-3&&a<1-1e-3)inter++;gas+=g;gx+=g*x;gy+=g*y;lxSum+=a*x;lySum+=a*y;
   if(drop){if(a>.99){pL+=p[c];nL++}else if(a<.01){pG+=p[c];nG++}mxx+=a*(x-.5*lx)**2;myy+=a*(y-.5*ly)**2}
   momentumX+=density[c]*uc;momentumY+=density[c]*vc;ke+=.5*density[c]*(uc*uc+vc*vc);
  }
  if(caseId==='dam-break'){
   for(let i=nx-1;i>=0;i--)if(alpha[i]>=.5){frontX=i===nx-1?lx:((i+.5)+clamp((alpha[i]-.5)/(alpha[i]-alpha[i+1]),0,1))*dx;break}
  }
  const pressureJump=drop&&nL&&nG&&steps?pL/nL-pG/nG:null,laplaceReference=drop? sigma/Math.sqrt(sum*area/Math.PI):null;
  return {liquidVolume:sum*area,initialLiquidVolume:initialSum*area,gasVolume:gas*area,volumeError:(sum-initialSum)/initialSum,alphaMin:amin,alphaMax:amax,interfaceCells:inter,frontX,gasCentroidX:gas?gx/gas:null,gasCentroidY:gas?gy/gas:null,liquidCentroidX:sum?lxSum/sum:null,liquidCentroidY:sum?lySum/sum:null,densityRatio:rhoL/rhoG,...(geometric?{geometricAcceptance}:{}),roundoffRepair,roundoffRepairRelative:roundoffRepair/(initialSum*area),maxRawVolumeError,maxBoundExcess,kineticEnergy:ke*area,momentumX:momentumX*area,momentumY:momentumY*area,...(drop?{sigma,pressureJump,laplaceReference,laplaceError:deformation===0&&sigma&&pressureJump!==null?(pressureJump-laplaceReference)/laplaceReference:null,spuriousVelocity:deformation===0&&gravity===0?maxSpeed:null,capillaryNumber:sigma?muL*maxSpeed/sigma:null,hfCoverage:sigma?hfCoverage:null,meanCurvature,maxCurvature,shapeRatio:sum&&myy?Math.sqrt(mxx/myy):null,capillaryDt:sigma?.25*Math.sqrt((rhoL+rhoG)*h**3/(2*Math.PI*sigma)):null}:{})};
 }
 function snapshot(){
  const cu=new Float32Array(n),cv=new Float32Array(n),cp=new Float32Array(n),omega=new Float32Array(n),liquid=new Float32Array(alpha);
  for(let c=0;c<n;c++){const k=cellU[c];cu[c]=.5*(u[k]+u[k+1]);cv[c]=.5*(v[c]+v[c+nx]);cp[c]=p[c]}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=ci(i,j),a=cu[c],b=cv[c],vl=i>0?cv[c-1]:-b,vr=i<nx-1?cv[c+1]:-b,ub=j>0?cu[c-nx]:-a,ut=j<ny-1?cu[c+nx]:-a;omega[c]=.5*((vr-vl)*ix-(ut-ub)*iy)}
  return {nx,ny,lx,ly,u:cu,v:cv,p:cp,omega,mask:mask.slice(),liquid,interfaceStats:interfaceStats(),time,step:steps,dt:lastDt,cfl,diffusionNumber,divRms,divMax,massImbalance,pressureResidual:pResidual,pressureIterations:pIterations,maxSpeed,stable,reason,inletFlux:0,outletFlux:0};
 }
 if(sigma)curvature(alpha);metrics();
 return Object.freeze({config:cfg,step(count=1,endTime=Infinity){const countSteps=finite(count,'step count',0,1000000);if(!Number.isInteger(countSteps))throw Error('step count must be integral');if(endTime!==Infinity)finite(endTime,'end time',0,1e9);if(drop)endTime=Math.min(endTime,deformation>0?.05:.2);for(let i=0;i<countSteps&&stable&&endTime-time>1e-12*Math.max(1,Math.abs(time));i++)stepOne(endTime-time);return snapshot()},snapshot,faceSnapshot(){return {u:u.slice(),v:v.slice(),density:density.slice(),alpha:alpha.slice(),nx,ny,dx,dy}}});
}
return Object.freeze({version:'2.0.0',create});
});
