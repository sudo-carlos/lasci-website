/* Shared configuration and force-history analysis for the confined 2D wind tunnel. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CFDStudioWind=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const grids=[[110,41],[220,41],[330,82]];
const shapes=['circle','rectangle','triangle'];
function config(index,shape='circle',re=20){
 const g=grids[index];if(!g||!shapes.includes(shape)||![20,100].includes(re))throw Error('Wind tunnel configuration');
 return{caseId:'wind',nx:g[0],ny:g[1],lx:2.2,ly:.41,rho:1,nu:.001,U:re/100,inlet:'parabolic',obstacles:[{shape,x:.2/2.2,y:.2/.41,w:.1/2.2,h:.1/.41}],wind:{shape}};
}
function horizon(re){return re===100?6:8}
function statistics(h,re){
 const clean=(h||[]).filter(p=>[p.t,p.cd,p.cl].every(Number.isFinite)),latest=clean.at(-1);if(!latest)return null;
 const tail=clean.filter(p=>p.t>=Math.max(0,latest.t-1.5)),avg=k=>tail.length>1?tail.slice(1).reduce((a,p,i)=>a+(p[k]+tail[i][k])*.5*(p.t-tail[i].t),0)/(tail.at(-1).t-tail[0].t):tail[0][k];
 const ext=k=>[Math.min(...tail.map(p=>p[k])),Math.max(...tail.map(p=>p[k]))];
 const [cmin,cmax]=ext('cd'),[lmin,lmax]=ext('cl');
 // Require at least four successive lift maxima; estimate sub-sample peak
 // time via a quadratic fit on the irregularly spaced three-point stencil.
 const peaks=[];
 for(let i=1;i<tail.length-1;i++){const a=tail[i-1],b=tail[i],c=tail[i+1];if(b.cl>a.cl&&b.cl>=c.cl){const x=a.t-b.t,y=c.t-b.t,sl=(a.cl-b.cl)/x,sr=(c.cl-b.cl)/y,A=(sr-sl)/(y-x),B=sl-A*x,offset=A<0?Math.max(x,Math.min(y,-B/(2*A))):0;peaks.push(b.t+offset)}}
 let st=null,frequency=null,periodic=false;
 if(re===100&&peaks.length>=4&&lmax-lmin>.12&&latest.t>=2.5){
  const p=peaks.slice(-4),d=p.slice(1).map((t,i)=>t-p[i]),mean=d.reduce((a,b)=>a+b,0)/3;
  if(mean>.1&&mean<1&&Math.max(...d.map(x=>Math.abs(x-mean)/mean))<.08){
   frequency=1/mean;st=frequency*.1;periodic=true;
  }
 }
 return{t:latest.t,cd:latest.cd,cl:latest.cl,cdMean:avg('cd'),clMean:avg('cl'),cdMin:cmin,cdMax:cmax,clMin:lmin,clMax:lmax,st,frequency,periodic,steady:re===20&&latest.t>=4&&cmax-cmin<.01&&lmax-lmin<.01};
}
return Object.freeze({grids,shapes,config,horizon,statistics});
});
