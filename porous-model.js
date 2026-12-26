/* LaSCI porous-media lab: Ergun packed bed + conservative 2D Darcy TPFA. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PorousModel=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const NX=72,NY=36,MIN=.03,MAX=10,RE_LIMIT=500;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function coefficients(e,d){if(!(e>0&&e<1&&d>0))throw Error('Invalid packed bed');return{K:d*d*e**3/(150*(1-e)**2),beta:1.75*(1-e)/(e**3*d)};}
function solveBed({e,d,L,rho,mu,U,dp,mode='velocity'}){
 const {K,beta}=coefficients(e,d),a=mu/K,b=rho*beta;
 if(mode==='pressure'){const G=dp/L;U=2*G/(a+Math.sqrt(a*a+4*b*G));}
 const viscous=a*U*L,inertial=b*U*U*L;dp=viscous+inertial;
 const re=rho*U*d/mu,reM=re/(1-e),ratio=inertial/viscous,phi=inertial/dp;
 return{e,d,L,rho,mu,U,dp,K,beta,viscous,inertial,re,reM,ratio,phi,interstitial:U/e,darcyAtPressure:dp/(a*L),valid:reM<=RE_LIMIT*(1+1e-12)};
}
function scenario(type,nx=NX,ny=NY){
 const a=new Float64Array(nx*ny);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const x=(i+.5)/nx,y=(j+.5)/ny;let k=1;
  if(type==='channel'){const center=.5+.17*Math.sin((x-.5)*Math.PI*2);k=Math.abs(y-center)<.12?8:.35;}
  else if(type==='layers')k=i<nx/2?.18:3;
  else if(type==='clog'){const dx=(x-.60)/.13,dy=(y-.5)/.38;k=dx*dx+dy*dy<1?MIN:1;}
  else if(type==='parallel')k=j<ny/2?.18:3;
  a[j*nx+i]=k;
 }
 return a;
}
function harmonic(a,b){return 2*a*b/(a+b);}
function solveDarcy(k,nx=NX,ny=NY){
 if(k.length!==nx*ny||nx<2||ny<2)throw Error('Invalid grid');
 // Coordinates x/L, y/H; physical H/L=1/2; grids are square at 72×36.
 const N=nx*ny,hx=1/nx,hy=.5/ny,tx=hy/hx,ty=hx/hy;
 const E=new Float64Array(N),W=new Float64Array(N),S=new Float64Array(N),B=new Float64Array(N),diag=new Float64Array(N),rhs=new Float64Array(N);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let a=j*nx+i,v=k[a];if(!Number.isFinite(v)||v<MIN-1e-12||v>MAX+1e-12)throw Error('Invalid permeability');
  const west=i>0?tx*harmonic(v,k[a-1]):2*tx*v,east=i<nx-1?tx*harmonic(v,k[a+1]):2*tx*v;
  const north=j>0?ty*harmonic(v,k[a-nx]):0,south=j<ny-1?ty*harmonic(v,k[a+nx]):0;
  diag[a]=west+east+north+south;
  W[a]=i>0?west:0;E[a]=i<nx-1?east:0;B[a]=north;S[a]=south;
  if(i===0)rhs[a]=west;
 }
 function apply(x,out){for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let a=j*nx+i,v=diag[a]*x[a];if(i>0)v-=W[a]*x[a-1];if(i<nx-1)v-=E[a]*x[a+1];if(j>0)v-=B[a]*x[a-nx];if(j<ny-1)v-=S[a]*x[a+nx];out[a]=v;}}
 const dot=(a,b)=>{let v=0;for(let i=0;i<N;i++)v+=a[i]*b[i];return v;};
 const p=new Float64Array(N),r=new Float64Array(N),z=new Float64Array(N),q=new Float64Array(N),Ad=new Float64Array(N);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)p[j*nx+i]=1-(i+.5)/nx;
 apply(p,Ad);for(let i=0;i<N;i++){r[i]=rhs[i]-Ad[i];z[i]=r[i]/diag[i];q[i]=z[i];}
 let rz=dot(r,z),norm=Math.sqrt(dot(rhs,rhs)),res=Math.sqrt(dot(r,r))/norm,it=0;
 for(;res>1e-11&&it<4500;it++){
  apply(q,Ad);const d=dot(q,Ad);if(!(d>0))break;const alpha=rz/d;
  for(let i=0;i<N;i++){p[i]+=alpha*q[i];r[i]-=alpha*Ad[i];}
  res=Math.sqrt(dot(r,r))/norm;if(res<=1e-11){it++;break;}
  for(let i=0;i<N;i++)z[i]=r[i]/diag[i];
  const nrz=dot(r,z),beta=nrz/rz;for(let i=0;i<N;i++)q[i]=z[i]+beta*q[i];rz=nrz;
 }
 // Independently recompute algebraic residual; face velocities share a unique face value.
 apply(p,Ad);for(let i=0;i<N;i++)r[i]=rhs[i]-Ad[i];res=Math.sqrt(dot(r,r))/norm;
 const fx=new Float64Array((nx+1)*ny),fy=new Float64Array(nx*(ny+1)),ux=new Float64Array(N),uy=new Float64Array(N),speed=new Float64Array(N);
 let inSum=0,outSum=0,maxSpeed=0,maxDiv=0,minP=Infinity,maxP=-Infinity;
 for(let j=0;j<ny;j++){let row=j*nx,f=j*(nx+1);fx[f]=2*k[row]*(1-p[row])/hx;fx[f+nx]=2*k[row+nx-1]*p[row+nx-1]/hx;inSum+=fx[f];outSum+=fx[f+nx];
  for(let i=1;i<nx;i++){const a=row+i;fx[f+i]=harmonic(k[a-1],k[a])*(p[a-1]-p[a])/hx;}}
 for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){let a=j*nx+i;fy[a]=harmonic(k[a-nx],k[a])*(p[a-nx]-p[a])/hy;}
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  let a=j*nx+i,f=j*(nx+1)+i;
  ux[a]=.5*(fx[f]+fx[f+1]);uy[a]=.5*(fy[a]+fy[a+nx]);speed[a]=Math.hypot(ux[a],uy[a]);maxSpeed=Math.max(maxSpeed,speed[a]);minP=Math.min(minP,p[a]);maxP=Math.max(maxP,p[a]);
  maxDiv=Math.max(maxDiv,Math.abs((fx[f+1]-fx[f])/hx+(fy[a+nx]-fy[a])/hy));
 }
 const mean=(inSum+outSum)/(2*ny),imbalance=Math.abs(inSum-outSum)/Math.max(1e-30,Math.abs(inSum));
 return{nx,ny,p,fx,fy,ux,uy,speed,maxSpeed,mean,imbalance,maxDiv,minP,maxP,res,it,converged:res<=1e-9&&imbalance<=1e-7&&minP>=-1e-8&&maxP<=1+1e-8};
}
// RT0-like velocity interpolation inside each cell: face-consistent normal flux.
// Coordinates x∈[0,1], y∈[0,0.5], top-to-bottom screen coordinate.
function velocityAt(sol,x,y){const {nx,ny,fx,fy}=sol;const X=clamp(x*nx,0,nx-1e-10),Y=clamp(y*2*ny,0,ny-1e-10),i=Math.floor(X),j=Math.floor(Y),f=j*(nx+1)+i,a=j*nx+i,s=X-i,t=Y-j;
 return[fx[f]*(1-s)+fx[f+1]*s,fy[a]*(1-t)+fy[a+nx]*t];}
function streamlines(sol,count=22){
 const result=[],flux=[];let total=0;for(let j=0;j<sol.ny;j++){const q=Math.max(0,sol.fx[j*(sol.nx+1)]);flux.push(q);total+=q;}
 if(!(total>0))return result;
 for(let k=0;k<count;k++){
  let target=(k+.5)*total/count,j=0;while(j<sol.ny-1&&target>flux[j])target-=flux[j++];
  let y=(j+clamp(target/Math.max(flux[j],1e-30),.015,.985))*.5/sol.ny,x=0.00001;const points=[[x,y]],dist=[0];let len=0;
  const step=.003;for(let s=0;s<1000&&x>=0&&x<1&&y>=0&&y<=.5;s++){
   let v=velocityAt(sol,x,y),mag=Math.hypot(...v);if(mag<1e-12)break;
   let mx=x+.5*step*v[0]/mag,my=clamp(y+.5*step*v[1]/mag,1e-7,.5-1e-7);
   v=velocityAt(sol,mx,my);mag=Math.hypot(...v);if(mag<1e-12)break;
   let xn=clamp(x+step*v[0]/mag,0,1),yn=clamp(y+step*v[1]/mag,1e-7,.5-1e-7);
   const d=Math.hypot(xn-x,yn-y);if(d<1e-10)break;len+=d;x=xn;y=yn;points.push([x,y]);dist.push(len);if(x>=1||x<=0)break;
  }
  if(points.length>1)result.push({points,dist,len});
 }
 return result;
}
return{NX,NY,MIN,MAX,RE_LIMIT,coefficients,solveBed,scenario,harmonic,solveDarcy,velocityAt,streamlines};
});
