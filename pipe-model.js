/* LaSCI Virtual Laboratory 05. SI units; Darcy (not Fanning) friction. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PipeModel=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const PI=Math.PI, G=9.80665, SHAPES=['circle','square','rectangle','triangle','annulus'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function geom(shape,dh=1,aspect=.4,ratio=.5){
 if(!(dh>0)||!SHAPES.includes(shape))throw Error('geometry');
 let w,h,A,P,ro,ri,H,K;
 if(shape==='circle'){w=h=dh;ro=dh/2;A=PI*ro**2;P=2*PI*ro;K=dh**2/32;}
 else if(shape==='annulus'){ratio=clamp(ratio,.15,.8);ro=dh/(2*(1-ratio));ri=ratio*ro;w=h=2*ro;A=PI*(ro**2-ri**2);P=2*PI*(ro+ri);K=(ro**2+ri**2-(ro**2-ri**2)/Math.log(ro/ri))/8;}
 else if(shape==='triangle'){H=1.5*dh;w=2*H/Math.sqrt(3);h=H;A=w*H/2;P=3*w;K=H**2/60;}
 else{const a=shape==='square'?1:clamp(aspect,.2,1);h=dh*(1+a)/2;w=h/a;A=w*h;P=2*(w+h);
 let sum=0;for(let n=1;n<=101;n+=2)sum+=Math.tanh(n*PI*w/(2*h))/n**5;
 K=h*h/12*(1-192*h/(PI**5*w)*sum);}
 return {shape,dh,w,h,A,P,K,Po:2*dh**2/K,ro,ri,H,aspect,ratio};
}
// Stable cosh ratio for the rectangular series.
function coshRatio(a,b){a=Math.abs(a);return Math.exp(a-b)*(1+Math.exp(-2*a))/(1+Math.exp(-2*b));}
function distances(g,x,y){
 let r=Math.hypot(x,y);
 if(g.shape==='circle')return g.ro-r;
 if(g.shape==='annulus')return Math.min(g.ro-r,r-g.ri);
 if(g.shape==='triangle')return Math.min(y+g.H/3,(2*g.H/3-y-Math.sqrt(3)*x)/2,(2*g.H/3-y+Math.sqrt(3)*x)/2);
 return Math.min(g.w/2-Math.abs(x),g.h/2-Math.abs(y));
}
function laminar(g,x,y){if(distances(g,x,y)<=0)return 0;
 let r=Math.hypot(x,y),k;
 if(g.shape==='circle')k=(g.ro**2-r*r)/4;
 else if(g.shape==='annulus')k=(g.ro**2-r*r-(g.ro**2-g.ri**2)*Math.log(g.ro/r)/Math.log(g.ro/g.ri))/4;
 else if(g.shape==='triangle')k=(y+g.H/3)*(2*g.H/3-y-Math.sqrt(3)*x)*(2*g.H/3-y+Math.sqrt(3)*x)/(4*g.H);
 else{let sum=0;for(let n=1;n<=39;n+=2)sum+=(1-coshRatio(n*PI*x/g.h,n*PI*g.w/(2*g.h)))*Math.sin(n*PI*(y+g.h/2)/g.h)/n**3;k=4*g.h**2/PI**3*sum;}
 return Math.max(0,k/g.K);
}
function turbulentRaw(g,x,y){return Math.max(0,distances(g,x,y)/g.dh)**(1/7);}
function profile(g,regime){if(regime==='laminar')return(x,y)=>laminar(g,x,y);
 if(regime!=='turbulent')return null;
 // Only a qualitative illustration, normalized to unit mean by quadrature.
 let s=0,n=0;for(let j=0;j<100;j++)for(let i=0;i<100;i++){const x=g.w*((i+.5)/100-.5),y=g.shape==='triangle'?g.h*((j+.5)/100-1/3):g.h*((j+.5)/100-.5);if(distances(g,x,y)>0){s+=turbulentRaw(g,x,y);n++;}}
 const m=s/n;return(x,y)=>turbulentRaw(g,x,y)/m;
}
function colebrook(re,rr){if(!(re>0)||rr<0||rr>.05)return NaN;let lo=1,hi=20;for(let n=0;n<64;n++){const x=(lo+hi)/2;const v=x+2*Math.log10(rr/3.7+2.51*x/re);if(v>0)hi=x;else lo=x;}return 1/((lo+hi)/2)**2;}
function friction(re,rr,po){if(!(re>=1-1e-10&&re<=1e8+1e-2&&rr>=0&&rr<=.05+1e-12))return{regime:'outside',low:null,high:null};re=clamp(re,1,1e8);rr=clamp(rr,0,.05);if(Math.abs(re-2300)<1e-7)re=2300;if(Math.abs(re-4000)<1e-7)re=4000;
 if(re<2300)return{regime:'laminar',low:po/re,high:po/re};
 if(re>=4000){let f=colebrook(re,rr);return{regime:'turbulent',low:f,high:f};}
 let a=po/re,b=colebrook(re,rr);return{regime:'transition',low:Math.min(a,b),high:Math.max(a,b)};
}
function solve(g,{U,L,rho,mu,eps,Kminor=0}){
 const re=rho*U*g.dh/mu,rr=eps/g.dh,f=friction(re,rr,g.Po),Q=U*g.A,q=.5*rho*U*U,minor=Kminor*q;
 if(f.low===null)return{g,U,L,rho,mu,eps,Kminor,re,rr,Q,f,minor,distributed:null,total:null,head:null,power:null};
 const distributed=[f.low*L/g.dh*q,f.high*L/g.dh*q],total=distributed.map(x=>x+minor);
 return{g,U,L,rho,mu,eps,Kminor,re,rr,Q,f,minor,distributed,total,head:total.map(x=>x/(rho*G)),power:total.map(x=>x*Q)};
}
function compare(g,params,mode,aspect,ratio){
 const q=params.U*g.A;
 return SHAPES.map(shape=>{const a=geom(shape,1,aspect,ratio),dh=mode==='area'?Math.sqrt(g.A/a.A):g.dh,b=geom(shape,dh,aspect,ratio);return solve(b,{...params,U:q/b.A});});
}
return{G,SHAPES,geom,distances,laminar,turbulentRaw,profile,colebrook,friction,solve,compare};
});
