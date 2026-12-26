/* LaSCI educational Oka solid particle impact laboratory.
 Oka et al., Wear 259 (2005) 95–101, Eq. 2 and Tables 1–3, doi:10.1016/j.wear.2005.01.039.
 Oka & Yoshida, Wear 259 (2005) 102–109, Eq. 4 and Table 1, doi:10.1016/j.wear.2005.01.040.
 Hardness-only engineering expression follows COMSOL Erosion Theory, explicitly
 distinguished from the original load-relaxation expression. Numerical Hv in GPa.
 E: mm³ of target removed per kg of impacting erodent. No CFD or material calibration. */
(function(root,factory){const M=factory();if(typeof module==='object'&&module.exports)module.exports=M;else root.ErosionModel=M})(typeof globalThis!=='undefined'?globalThis:this,()=>{'use strict';
const ERODENTS=Object.freeze({
 silica:{pt:'Sílica angular (SiO₂-1)',en:'Angular silica (SiO₂-1)',shortPt:'Sílica',shortEn:'Silica',K:65,k1:-.12,k2s:2.3,k2q:.038,k3:.19,vref:104,dref:326,s1:.71,q1:.14,s2:2.4,q2:-.94,vmin:50,vmax:150,dmin:49,dmax:428,rho:2600,color:'#217d88'},
 sic:{pt:'Carbeto de silício (SiC)',en:'Silicon carbide (SiC)',shortPt:'SiC',shortEn:'SiC',K:45,k1:-.05,k2s:3,k2q:.085,k3:.19,vref:99,dref:326,s1:.71,q1:.14,s2:2.8,q2:-1,vmin:71,vmax:167,dmin:49,dmax:326,rho:3200,color:'#ac733d'},
 glass:{pt:'Esferas de vidro (GB)',en:'Glass beads (GB)',shortPt:'Vidro',shortEn:'Glass',K:27,k1:-.16,k2s:2.1,k2q:0,k3:.19,vref:100,dref:200,s1:2.8,q1:.41,s2:2.6,q2:-1.46,vmin:59,vmax:133,dmin:200,dmax:200,rho:2600,color:'#7969aa'}
});
// Initial hardness and density of specific specimens, Part 1, Table 2.
const MATERIALS=Object.freeze({
 al:{pt:'Alumínio puro (ALR)',en:'Aluminium (ALR)',shortPt:'Alumínio',shortEn:'Aluminium',h:.40,rho:2700,color:'#c39553'},
 al5052:{pt:'Liga de alumínio 5052',en:'Aluminium alloy 5052',shortPt:'Al 5052',shortEn:'Al 5052',h:.59,rho:2660,color:'#ad7b4f'},
 copper:{pt:'Cobre (CUR)',en:'Copper (CUR)',shortPt:'Cobre',shortEn:'Copper',h:.80,rho:9020,color:'#bb7156'},
 iron:{pt:'Ferro (FER)',en:'Iron (FER)',shortPt:'Ferro',shortEn:'Iron',h:1.20,rho:7870,color:'#557d78'},
 steel:{pt:'Aço carbono S25C',en:'Carbon steel S25C',shortPt:'S25C',shortEn:'S25C',h:1.34,rho:7700,color:'#277477'},
 ss304h:{pt:'Inoxidável 304H (tratado)',en:'Stainless steel 304H (treated)',shortPt:'304H',shortEn:'304H',h:1.80,rho:7890,color:'#6c72a5'},
 ss304r:{pt:'Inoxidável 304R (recebido)',en:'Stainless steel 304R (as received)',shortPt:'304R',shortEn:'304R',h:2.90,rho:7890,color:'#775e97'},
 spring:{pt:'Aço-mola recozido (SUPA)',en:'Annealed spring steel (SUPA)',shortPt:'SUPA',shortEn:'SUPA',h:2.70,rho:7940,color:'#738d59'}
});
const LIMITS=Object.freeze({v:[10,170],alpha:[5,90],d:[49,428],h:[.37,8],rho:[2000,9500],flow:[.01,100],area:[.1,1000]});
const inside=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
function factors(id,h){const e=ERODENTS[id];if(!e||!(h>0))return null;return {n1:e.s1*h**e.q1,n2:e.s2*h**e.q2,k2:e.k2s*h**e.k2q}}
function angular(alpha,h,n1,n2){
 if(alpha===0)return 0;if(alpha===90)return 1;
 if(!inside(alpha,0,90)||!(h>0&&n1>0&&n2>0))return NaN;
 const s=Math.sin(alpha*Math.PI/180);return s**n1*(1+h*(1-s))**n2;
}
function peakAngle(h,n1,n2){return Math.asin(Math.min(1,n1*(1+h)/(h*(n1+n2))))*180/Math.PI}
function compute(p){
 const e=ERODENTS[p.erodent];if(!e||!inside(p.v,...LIMITS.v)||!inside(p.alpha,0,90)||!inside(p.d,...LIMITS.d)||!inside(p.h,...LIMITS.h)||!inside(p.rho,...LIMITS.rho)||!inside(p.flow,...LIMITS.flow)||!inside(p.area,...LIMITS.area))return {valid:false,reason:'input'};
 const {n1,n2,k2}=factors(p.erodent,p.h),g=angular(p.alpha,p.h,n1,n2),peak=peakAngle(p.h,n1,n2);
 const extrapolation={speed:p.v<e.vmin||p.v>e.vmax,size:p.d<e.dmin||p.d>e.dmax,hardness:p.h<.37||p.h>8,angle:p.alpha<5};
 const rel=p.mode==='relax';
 const common={n1,n2,k2,g,peak,extrapolation,normalComponent:p.v*Math.sin(p.alpha*Math.PI/180),tangentComponent:p.alpha===90?0:p.v*Math.cos(p.alpha*Math.PI/180)};
 if(rel&&(!Number.isFinite(p.a)||p.a<=0||p.a*p.h>1||!Number.isFinite(p.b)||p.b<0||p.b>10))return {...common,valid:false,reason:'relax'};
 // Part 2 Eq. (4): K(aHv)^(k1*b). Engineering variant: K Hv^k1.
 const hardness=rel?(p.a*p.h)**(e.k1*p.b):p.h**e.k1;
 const E90=e.K*hardness*(p.v/e.vref)**k2*(p.d/e.dref)**e.k3,E=E90*g;
 const lossVolume=E*p.flow,lossMass=lossVolume*p.rho*1e-3,depth=lossVolume/(100*p.area); // mm³/h, mg/h, mm/h
 const massRatio=E*p.rho*1e-9;
 if(![E90,E,lossVolume,lossMass,depth,massRatio].every(Number.isFinite))return {...common,valid:false,reason:'relax'};
 return {...common,valid:true,E90,E,massRatio,lossVolume,lossMass,depth,peakE:E90*angular(peak,p.h,n1,n2)};
}
return Object.freeze({ERODENTS,MATERIALS,LIMITS,factors,angular,peakAngle,compute});
});
