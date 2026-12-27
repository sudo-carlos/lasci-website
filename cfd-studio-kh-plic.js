/* Geometric VOF building blocks: Youngs normal, piecewise linear interface
 * construction (PLIC) and exact donor strip/line intersections. The line
 * divides normalized cell coordinates into liquid n·x <= c and gas.
 * Geometric candidate fluxes subsequently receive a shared FCT limiter.
 * Not a reproduction of a directionally split geometric VOF algorithm.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CFDStudioKHPLIC=api;
})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
/* Normalized rectangle area under a line, including sign changes.
 * Positive normal components reduce area to the CDF of sum of two uniforms.
 * Piecewise formula avoids cancellation for nearly axial normals. */
function area(nx,ny,c,x0=0,y0=0,w=1,h=1){
 if(w<=0||h<=0)return 0;
 let z=c-nx*x0-ny*y0,a=nx*w,b=ny*h;
 if(a<0){z-=a;a=-a}if(b<0){z-=b;b=-b}
 if(a>b){const t=a;a=b;b=t}
 if(z<=0)return 0;if(z>=a+b)return w*h;
 let f;
 if(a<1e-14*Math.max(1,b))f=z/b;
 else if(z<a)f=z*z/(2*a*b);
 else if(z<=b)f=(z-.5*a)/b;
 else{const q=a+b-z;f=1-q*q/(2*a*b)}
 return w*h*clamp(f,0,1);
}
function intercept(nx,ny,f){
 // Analytic quantile of area, no iterative solve.
 const a=Math.min(Math.abs(nx),Math.abs(ny)),b=Math.max(Math.abs(nx),Math.abs(ny)),base=Math.min(0,nx)+Math.min(0,ny);
 if(!(b>0))return f<=0?0:1;
 if(f<=0)return base;if(f>=1)return base+a+b;
 const edge=.5*a/b;
 let q;if(f<edge)q=Math.sqrt(2*f*a*b);else if(f>1-edge)q=a+b-Math.sqrt(2*(1-f)*a*b);else q=b*f+.5*a;
 return base+q;
}
function create(nx,ny){
 const xx=new Float64Array(nx*ny),yy=new Float64Array(nx*ny),cc=new Float64Array(nx*ny);
 const west=Int32Array.from({length:nx},(_,i)=>(i+nx-1)%nx),east=Int32Array.from({length:nx},(_,i)=>(i+1)%nx),south=Int32Array.from({length:ny},(_,j)=>Math.max(0,j-1)*nx),north=Int32Array.from({length:ny},(_,j)=>Math.min(ny-1,j+1)*nx);
 function build(alpha){
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,f=alpha[k];if(f<=0||f>=1)continue;
   // Youngs weighted directional gradient in normalized cell coordinates.
   const jm=j*nx,w=west[i],e=east[i],so=south[j],no=north[j];
   const sw=alpha[so+w],se=alpha[so+e],mw=alpha[jm+w],me=alpha[jm+e],nw=alpha[no+w],ne=alpha[no+e];
   let gx=se+2*me+ne-sw-2*mw-nw,gy=nw+2*alpha[no+i]+ne-sw-2*alpha[so+i]-se;
   if(Math.hypot(gx,gy)<1e-12){gx=me-mw;gy=alpha[no+i]-alpha[so+i]}
   // Ambiguous single mixed cell: deterministic normal rather than NaN.
   if(Math.abs(gx)+Math.abs(gy)<1e-12)gx=-1;
   const norm=Math.hypot(gx,gy),a=-gx/norm,b=-gy/norm;
   xx[k]=a;yy[k]=b;cc[k]=intercept(a,b,f);
  }
 }
 function strip(alpha,k,axis,signedWidth){
  const w=Math.min(1,Math.abs(signedWidth)),f=alpha[k];
  if(w===0||f<=0)return 0;if(f>=1)return w;
  const start=signedWidth>0?1-w:0;
  return axis===0?area(xx[k],yy[k],cc[k],start,0,w,1):area(xx[k],yy[k],cc[k],0,start,1,w);
 }
 return {build,strip,normalX:xx,normalY:yy,intercept:cc};
}
/* Conservative bounded candidate transport. This single routine is used
 * by the standalone prescribed-velocity benchmark and the coupled solver.
 * Output alphaNew, fx/fy (m/s liquid flux) and limiter statistics. */
function createTransport(nx,ny,dx,dy){
 const plic=create(nx,ny),n=nx*ny,us=nx+1,ix=1/dx,iy=1/dy;
 const ax=new Float64Array(us*ny),ay=new Float64Array(nx*(ny+1)),plus=new Float64Array(n),minus=new Float64Array(n),rp=new Float64Array(n),rm=new Float64Array(n);
 function update(alpha,u,v,dt,out,fx,fy,geometric=true){
  if(geometric)plic.build(alpha);
  plus.fill(0);minus.fill(0);let attempted=0,accepted=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const c=j*nx+i,l=j*nx+(i+nx-1)%nx,k=j*us+i,s=u[k],d=s>=0?l:c,base=s*alpha[d];
   const width=s*dt*ix,candidate=geometric?(s===0||alpha[d]<=0||alpha[d]>=1?base:Math.sign(width)*plic.strip(alpha,d,0,width)/(dt*ix)):.5*s*(alpha[l]+alpha[c]);
   fx[k]=base;ax[k]=dt*ix*(candidate-base);if(i===0){fx[k+nx]=base;ax[k+nx]=ax[k]}
  }
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){
   const c=j*nx+i,s=v[c],d=s>=0?c-nx:c,base=s*alpha[d],width=s*dt*iy;
   const candidate=geometric?(s===0||alpha[d]<=0||alpha[d]>=1?base:Math.sign(width)*plic.strip(alpha,d,1,width)/(dt*iy)):.5*s*(alpha[c-nx]+alpha[c]);
   fy[c]=base;ay[c]=dt*iy*(candidate-base);
  }
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,k=j*us+i;out[c]=alpha[c]-dt*((fx[k+1]-fx[k])*ix+(fy[c+nx]-fy[c])*iy)}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,l=j*nx+(i+nx-1)%nx,a=ax[j*us+i];if(a>=0){minus[l]+=a;plus[c]+=a}else{plus[l]-=a;minus[c]-=a}}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,a=ay[c];if(a>=0){minus[c-nx]+=a;plus[c]+=a}else{plus[c-nx]-=a;minus[c]-=a}}
  for(let c=0;c<n;c++){const a=out[c];rp[c]=plus[c]>0?clamp((1-a)/plus[c],0,1):1;rm[c]=minus[c]>0?clamp(a/minus[c],0,1):1}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,l=j*nx+(i+nx-1)%nx,k=j*us+i,a=ax[k],lim=a>=0?Math.min(rm[l],rp[c]):Math.min(rp[l],rm[c]),b=a*lim;out[l]-=b;out[c]+=b;fx[k]+=b/(dt*ix);if(i===0)fx[k+nx]=fx[k];attempted+=Math.abs(a);accepted+=Math.abs(b)}
  for(let j=1;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,a=ay[c],lim=a>=0?Math.min(rm[c-nx],rp[c]):Math.min(rp[c-nx],rm[c]),b=a*lim;out[c-nx]-=b;out[c]+=b;fy[c]+=b/(dt*iy);attempted+=Math.abs(a);accepted+=Math.abs(b)}
  return attempted?accepted/attempted:1;
 }
 return {update,plic};
}
return Object.freeze({area,intercept,create,createTransport,version:'1.0.0'});
});
