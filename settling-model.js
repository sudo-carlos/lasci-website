/* LaSCI educational isolated rigid sphere in a quiescent Newtonian fluid.
   Stokes (1851), Schiller & Naumann (1933), Brown & Lawler (2003).
   No wall, history, added mass, turbulence, lift, or particle interaction.
   SI units. Down is positive. The displayed animation solves a quasi-steady drag ODE. */
(function(root,factory){const M=factory();if(typeof module==='object'&&module.exports)module.exports=M;else root.SettlingModel=M})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const G=9.81;
const MODELS=Object.freeze({stokes:{name:'Stokes',max:.1,color:'#a77532'},sn:{name:'Schiller–Naumann',max:1000,color:'#247c91'},bl:{name:'Brown–Lawler',max:2e5,color:'#276658'}});
const IDS=Object.keys(MODELS);
const PRESETS={water:{rho:998.2,mu:.001002},air:{rho:1.204,mu:.0000181},viscous:{rho:1200,mu:.1}};
const LIMITS={d:[10e-6,.02],rhoP:[50,20000],rhoF:[.5,1500],mu:[1e-5,2]};
function valid(p){return Object.entries(LIMITS).every(([k,[min,max]])=>Number.isFinite(p[k])&&p[k]>=min&&p[k]<=max)}
// Stable product C_D Re^2; exactly zero at rest rather than 0 * infinity.
function dragRe2(id,re){
 if(!MODELS[id]||!Number.isFinite(re)||re<0)return NaN;
 if(id==='stokes')return 24*re;
 if(id==='sn')return 24*re*(1+.15*re**.687);
 return 24*re*(1+.15*re**.681)+.407*re**3/(re+8710);
}
function cd(id,re){return re>0?dragRe2(id,re)/(re*re):Infinity}
function terminal(id,p){
 if(!valid(p)||!MODELS[id])return {valid:false,reason:'input',id};
 const {d,rhoP,rhoF,mu}=p,dr=rhoP-rhoF,Ar=rhoF*Math.abs(dr)*G*d**3/mu**2,dir=Math.sign(dr);
 if(!dir)return {valid:true,neutral:true,id,dir,Ar:0,re:0,v:0,cd:null,t95:null,force:0};
 const target=4*Ar/3, max=MODELS[id].max;
 if(target>dragRe2(id,max)*(1+1e-12))return {valid:false,reason:'domain',id,dir,Ar,limit:max};
 let lo=0,hi=Math.min(max,Ar/18);
 for(let i=0;i<72;i++){const mid=(lo+hi)/2;if(dragRe2(id,mid)<target)lo=mid;else hi=mid}
 const re=(lo+hi)/2,v=dir*re*mu/(rhoF*d),a=G*Math.abs(dr)/rhoP,tau=Math.abs(v)/a;
 return {id,valid:true,dir,Ar,re,v,cd:cd(id,re),tau,force:Math.abs(dr)*G*Math.PI*d**3/6};
}
// Dimensionless ODE q'=1-F_D(q)/F_D(1), q=|v|/|v_t|, theta=t/(|v_t|/a0).
// Fixed small RK4 step on [0,8], stable over all declared correlations. Simultaneously
// integrate x'=q with dimensionless position. Initial condition v=x=0.
function trajectory(result,p){
 if(!result.valid)return null;
 if(result.neutral)return {...result,duration:1,t95:null,samples:[{t:0,v:0,z:0,re:0,drag:0},{t:1,v:0,z:0,re:0,drag:0}]};
 const {id,re,dir,v,tau,force}=result;
 const N=800,h=8/N,base=dragRe2(id,re),acc=q=>1-dragRe2(id,Math.max(0,Math.min(1,q))*re)/base;
 let q=0,x=0,t95=null;const samples=[];
 const push=i=>samples.push({t:i*h*tau,v:q*v,z:x*v*tau,re:q*re,drag:force*dragRe2(id,q*re)/base});
 push(0);
 for(let i=1;i<=N;i++){
  const old=q,k1=acc(q),q2=q+h*k1/2,k2=acc(q2),q3=q+h*k2/2,k3=acc(q3),q4=q+h*k3,k4=acc(q4);
  x+=h*(q+2*q2+2*q3+q4)/6;
  q=Math.min(1,Math.max(q,q+h*(k1+2*k2+2*k3+k4)/6));
  if(t95===null&&q>=.95)t95=((i-1)+(.95-old)/(q-old))*h*tau;
  push(i);
 }
 return {...result,t95,duration:8*tau,samples};
}
function at(sol,t){
 if(!sol?.samples)return null;
 const last=sol.samples.at(-1);
 if(t<=0)return sol.samples[0];
 if(t===sol.duration)return last;
 if(t>sol.duration){
  if(sol.neutral)return {...last,t};
  // Smooth asymptotic continuation beyond 8 characteristic times, linearized
  // about terminal speed. Remaining relative speed deficit is below 0.04%.
  const eps=1e-5,base=dragRe2(sol.id,sol.re),k=(dragRe2(sol.id,sol.re*(1+eps))-dragRe2(sol.id,sol.re*(1-eps)))/(2*eps*base);
  const delta=1-Math.abs(last.v/sol.v),dt=t-last.t,e=Math.exp(-k*dt/sol.tau),q=1-delta*e;
  return {t,v:sol.v*q,z:last.z+sol.v*(dt-delta*sol.tau/k*(1-e)),re:sol.re*q,drag:sol.force*dragRe2(sol.id,sol.re*q)/base};
 }
 const scaled=t/sol.duration*(sol.samples.length-1),i=Math.floor(scaled),a=sol.samples[i],b=sol.samples[i+1],u=scaled-i;
 return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+u*(b[k]-a[k])]));
}
function solve(p){return IDS.map(id=>{const r=terminal(id,p);return r.valid?trajectory(r,p):r})}
return Object.freeze({G,MODELS,IDS,PRESETS,LIMITS,valid,cd,dragRe2,terminal,trajectory,at,solve});
});
