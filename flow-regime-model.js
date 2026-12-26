/*
 LaSCI — Educational, local, steady air/water flow-regime classifier.
 Independent implementation of physical equations, not a CFD solver.
 Horizontal: Taitel & Dukler (1976), doi:10.1002/aic.690220105;
 Taitel, Lee & Dukler (1977), DOE/ID/01571-T1, Eqs. (1)–(3),
 Vallée (2012), HZDR-018 §2.1.2.2 (geometry, friction, equilibrium).
 Vertical upflow: Taitel, Barnea & Dukler (1980), doi:10.1002/aic.690260304,
 as reproduced by Heydari, Zendehboudi & Butt (2026), doi:10.3390/fluids11010006,
 Eqs. (25), (26), (28), (30), (32), Figure 2 / classification sequence.
 No published graph, third-party code, or experimental dataset is embedded.
*/
(function(root,factory){
 const M=factory(); if(typeof module==="object"&&module.exports)module.exports=M;
 else root.FlowRegimeModel=M;
})(typeof globalThis!=="undefined"?globalThis:this,()=>{
 "use strict";
 const FLUID=Object.freeze({rhoL:998.2,rhoG:1.204,muL:1.002e-3,muG:1.81e-5,sigma:0.0728,g:9.81,T:20,p:101325});
 const DOMAIN=Object.freeze({gMin:0.01,gMax:100,lMin:0.01,lMax:20,diameters:[55,60,75,100],lengths:[32,64,128,256,512]});
 const IDS={SS:'SS',SW:'SW',I:'I',A:'A',DB:'DB',B:'B',S:'S',C:'C'};
 const order={horizontal:['SS','SW','I','A','DB'],vertical:['B','S','C','A','DB']};
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 function fanning(re){
   if(!(re>0))return Infinity;
   const lam=16/re, turb=.046*re**(-.2);
   // Numerical smoothing only in the uncertain laminar–turbulent band; not a fitted flow-map boundary.
   if(re<=2000)return lam;
   if(re>=3000)return turb;
   const a=(re-2000)/1000, w=a*a*(3-2*a);
   return (1-w)*lam+w*turb;
 }
 function geometry(h,D){
   const r=D/2, phi=Math.acos(clamp(1-2*h,-1,1)), sinn=Math.sin(phi);
   const all=Math.PI*r*r, al=r*r*(phi-sinn*Math.cos(phi)), ag=all-al;
   return {al,ag,sl:D*phi,sg:D*(Math.PI-phi),si:D*sinn,all};
 }
 function stratified(Jg,Jl,D,f=FLUID){
   const {rhoL,rhoG,muL,muG}=f;
   const state=h=>{
     const z=geometry(h,D), ul=Jl*z.all/z.al, ug=Jg*z.all/z.ag;
     const rel=rhoL*ul*(4*z.al/z.sl)/muL, reg=rhoG*ug*(4*z.ag/(z.sg+z.si))/muG;
     const fl=fanning(rel),fg=fanning(reg),tl=.5*fl*rhoL*ul*ul,tg=.5*fg*rhoG*ug*ug;
     // Interface stress equal to gas-wall stress under the original smooth-interface approximation.
     const eq=tl*z.sl/z.al-tg*(z.sg/z.ag+z.si/z.ag+z.si/z.al);
     return {...z,ul,ug,rel,reg,fl,fg,tl,tg,eq,h};
   };
   let left=1e-7,right=1-1e-7,lo=state(left),hi=state(right);
   if(!(lo.eq>0&&hi.eq<0))return null;
   let mid=lo;
   for(let i=0;i<45;i++){
    mid=state((left+right)/2);
    if(mid.eq>0)left=mid.h;else right=mid.h;
   }
   return mid;
 }
 function horizontal(Jg,Jl,D,f=FLUID){
   const a=stratified(Jg,Jl,D,f);
   if(!a)return {id:'NA',reason:'solver'};
   const {rhoL,rhoG,muL,g}=f,dr=rhoL-rhoG;
   // Dimensional forms of transitions A–D, DOE/ID/01571-T1 p. -6-.
   const criticalKH=(1-a.h)*Math.sqrt(dr*g*a.ag/(rhoG*a.si));
   const criticalWave=Math.sqrt(400*(muL/rhoL)*dr*g/(rhoG*a.ul));
   const criticalDB=Math.sqrt(4*a.ag*g*dr/(a.si*a.fl*rhoL));
   const kh=a.ug/criticalKH,wave=a.ug/criticalWave,disperse=a.ul/criticalDB;
   let id;
   if(kh<1)id=wave>=1?'SW':'SS';
   else if(a.h<.5)id='A';
   else id=disperse>=1?'DB':'I';
   return {id,h:a.h,liquidArea:a.al/a.all,kh,wave,disperse,
     criticalKH,criticalWave,criticalDB,
     reL:a.rel,reG:a.reg,rootResidual:a.eq,
     residualRelative:Math.abs(a.eq)/Math.max(1e-20,Math.abs(a.tl*a.sl/a.al),Math.abs(a.tg*(a.sg/a.ag+a.si/a.ag+a.si/a.al)))};
 }
 function verticalLimits(D,LoverD,f=FLUID){
   const {rhoL,rhoG,muL,sigma,g}=f;const dr=rhoL-rhoG;
   return {
     minimumD:19*Math.sqrt(sigma/(rhoL*g))*Math.sqrt(dr/rhoL),
     bubbleOffset:(1.15/3)*(g*sigma*dr/(rhoL*rhoL))**.25,
     annular:3.1*(sigma*g*dr)**.25/Math.sqrt(rhoG),
     disperse:4*(sigma/rhoL)**.089*(muL/rhoL)**(-.072)*(g*dr/rhoL)**.446*D**.429,
     slug:(LoverD/40.6-.22)*Math.sqrt(g*D)
   };
 }
 function vertical(Jg,Jl,D,LoverD,f=FLUID){
   const lim=verticalLimits(D,LoverD,f),um=Jg+Jl, bubbleBound=Jl/3+lim.bubbleOffset;
   let id;
   // Classic Taitel et al. sequence as redrawn in Heydari et al. Fig. 2;
   // avoid the small-bore bubbly-regime restriction by limiting selectable diameters to >=55 mm.
   if(D<lim.minimumD)return {id:'NA',reason:'diameter',...lim};
   if(Jg>=lim.annular)id='A';
   else if(Jg<=bubbleBound)id=um>=lim.disperse?'DB':'B';
   else id=um>lim.slug?'C':'S';
   return {id,bubbleBound,mixture:um,slugLength:40.6*D*(um/Math.sqrt(f.g*D)+.22),...lim};
 }
 function calculate(orientation,Jg,Jl,Dmm=60,LoverD=128,f=FLUID){
   if(!Number.isFinite(Jg)||!Number.isFinite(Jl)||!(Jg>0&&Jl>0&&Dmm>0&&LoverD>0))return {id:'NA',reason:'input'};
   return orientation==='vertical'?vertical(Jg,Jl,Dmm/1000,LoverD,f):horizontal(Jg,Jl,Dmm/1000,f);
 }
 function nearTransition(orientation,Jg,Jl,Dmm=60,LoverD=128){
   const id=calculate(orientation,Jg,Jl,Dmm,LoverD).id;
   // A teaching sensitivity indicator: re-evaluate one input at +/-10%, not a confidence interval.
   return [[Jg*.9,Jl],[Jg*1.1,Jl],[Jg,Jl*.9],[Jg,Jl*1.1]].some(([x,y])=>calculate(orientation,x,y,Dmm,LoverD).id!==id);
 }
 return Object.freeze({FLUID,DOMAIN,IDS,order,geometry,fanning,stratified,horizontal,vertical,verticalLimits,calculate,nearTransition});
});
