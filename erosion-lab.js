(()=>{"use strict";
const I=window.LaSCII18n,M=window.ErosionModel;if(!M)return;
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),rad=x=>x*Math.PI/180;
const initial=()=>({v:104,alpha:30,d:326,h:1.34,rho:7700,flow:1,area:10,erodent:'silica',mode:'hardness',a:null,b:null});
let S={p:initial(),material:'steel',compare:'materials',lang:I.lang,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,visible:false};
let result=null,angleGeom=null,mapGeom=null,cache=null,lastFrame=0,raf=0,animationTime=0,visual={...S.p};
const L=(pt,en)=>I.t(pt,en);
function fmt(x,n=4){if(!Number.isFinite(x))return '—';if(x!==0&&(Math.abs(x)<.001||Math.abs(x)>=1e6)){const [m,e]=x.toExponential(n-1).split('e');return numberFormatter(n).format(Number(m))+'e'+Number(e)}return numberFormatter(n).format(x)}
const sl=['v','alpha','d','h'],mini=['rho','flow','area'];
function sync(){
 for(const k of sl){$(k+'Slider').value=String(S.p[k]);$(k+'Input').value=String(Number(S.p[k].toPrecision(6)));$(k+'Slider').setAttribute('aria-valuetext',fmt(S.p[k]))}
 for(const k of mini)$(k+'Input').value=String(Number(S.p[k].toPrecision(6)));
 $('targetMaterial').value=S.material;$('erodent').value=S.p.erodent;$('okaMode').value=S.p.mode;$('compareMode').value=S.compare;
 $('relaxA').disabled=$('relaxB').disabled=S.p.mode!=='relax';$('relaxA').value=S.p.a??'';$('relaxB').value=S.p.b??'';
 $('compareMode').querySelector('[value=materials]').disabled=S.p.mode==='relax';
}
function chooseMaterial(id){
 S.material=id;if(M.MATERIALS[id]){S.p.h=M.MATERIALS[id].h;S.p.rho=M.MATERIALS[id].rho}
 S.p.a=null;S.p.b=null;
}
function setCase(k){
 S.p=initial();S.material='steel';S.compare='materials';
 if(k==='normal')S.p.alpha=90;
 if(k==='soft')chooseMaterial('al');
 if(k==='hard')chooseMaterial('ss304r');
 if(k==='glass'){S.p.erodent='glass';S.p.d=200;S.p.v=100;S.p.alpha=65;S.compare='erodents'}
 sync();refresh();
}
function setField(k,x,syncAll=true){
 const [lo,hi]=M.LIMITS[k];S.p[k]=clamp(x,lo,hi);
 if(k==='h'||k==='rho')S.material='custom';
 if(syncAll)sync();else{if(sl.includes(k)){$(k+'Slider').value=String(S.p[k]);$(k+'Slider').setAttribute('aria-valuetext',fmt(S.p[k]))}$('targetMaterial').value=S.material}
 refresh();
}
for(const k of [...sl,...mini]){
 const ip=$(k+'Input'),[lo,hi]=M.LIMITS[k];
 if(sl.includes(k))$(k+'Slider').addEventListener('input',()=>setField(k,Number($(k+'Slider').value)));
 ip.addEventListener('input',()=>{const s=ip.value,n=Number(s);if(s!==''&&Number.isFinite(n)&&n>=lo&&n<=hi)setField(k,n,false)});
 ip.addEventListener('change',()=>{const s=ip.value,n=Number(s);if(s!==''&&Number.isFinite(n))setField(k,n);else sync()});
}
$('targetMaterial').addEventListener('change',()=>{chooseMaterial($('targetMaterial').value);sync();refresh()});
$('erodent').addEventListener('change',()=>{S.p.erodent=$('erodent').value;refresh()});
$('okaMode').addEventListener('change',()=>{S.p.mode=$('okaMode').value;if(S.p.mode==='relax')S.compare='erodents';sync();refresh()});
for(const [field,k] of [['relaxA','a'],['relaxB','b']])$(field).addEventListener('input',()=>{const v=$(field).value;S.p[k]=v===''?null:Number(v);refresh()});
$('compareMode').addEventListener('change',()=>{S.compare=$('compareMode').value;drawAngle()});
$('eroReset').addEventListener('click',()=>setCase('oblique'));
document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>setCase(b.dataset.case)));
document.querySelectorAll('[data-guide]').forEach(b=>b.addEventListener('click',()=>{setCase(b.dataset.guide);$('ero-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}));
$('eroMotion').addEventListener('click',()=>{S.paused=!S.paused;updateMotion();drawImpact();syncFrame()});
function updateMotion(){const b=$('eroMotion');b.dataset.pt=S.paused?'Reproduzir':'Pausar';b.dataset.en=S.paused?'Play':'Pause';b.textContent=I.t(b.dataset.pt,b.dataset.en);b.setAttribute('aria-pressed',String(S.paused))}
function refresh(){
 result=M.compute(S.p);
 $('eroRate').textContent=fmt(result.E);$('eroMass').textContent=fmt(result.massRatio);$('eroDepth').textContent=fmt(result.depth);$('eroPeak').textContent=fmt(result.peak,3);
 $('vnValue').textContent=fmt(result.normalComponent)+' m/s';$('vtValue').textContent=fmt(result.tangentComponent)+' m/s';
 $('volumeValue').textContent=result.valid?fmt(result.lossVolume)+' mm³/h':'—';$('lossValue').textContent=result.valid?fmt(result.lossMass)+' mg/h':'—';
 const warnings=[];
 if(!result.valid)warnings.push(L('Informe parâmetros de relaxação válidos (0 < aHᵥ ≤ 1 e 0 ≤ b ≤ 10 (limite numérico da bancada)) para obter a previsão original.','Enter valid relaxation parameters (0 < aHᵥ ≤ 1 and 0 ≤ b ≤ 10 (workbench numerical limit)) to obtain the original prediction.'));
 else if(S.p.mode==='hardness')warnings.push(L('Estimativa pela aproximação por dureza, sem calibração específica do material.','Hardness-based estimate without material-specific calibration.'));
 if(result.extrapolation?.speed||result.extrapolation?.size){
  const e=M.ERODENTS[S.p.erodent];warnings.push(I.format("Extrapolação das condições ensaiadas: {0} ({1}–{2} m/s; {3} µm).","Extrapolation beyond tested conditions: {0} ({1}–{2} m/s; {3} µm).",[I.t(e.shortPt,e.shortEn),e.vmin,e.vmax,e.dmin===e.dmax?e.dmin:e.dmin+'–'+e.dmax]));
 }
 $('eroNotice').hidden=!warnings.length;$('eroNotice').textContent=warnings.join(' ');
 if(result.valid){const r=result,s=S.p,peakText=fmt(r.peak,3)+'°',ratio=fmt(r.g,3);
 $('eroInsight').textContent=I.format("Para este conjunto de propriedades, o pico angular previsto ocorre em {0}. No ângulo selecionado, a erosão equivale a {1} vezes a erosão normal. O expoente da velocidade é {2}.","For this property set, the predicted angular peak occurs at {0}. At the selected angle, erosion is {1} times normal-impact erosion. The velocity exponent is {2}.",[peakText,ratio,fmt(r.k2,3)])}
 else $('eroInsight').textContent=L('A dependência angular ainda pode ser estimada, mas o valor absoluto exige os parâmetros válidos.','Angular dependence can still be estimated, but absolute erosion requires valid parameters.');
 if(S.paused)visual={...S.p};
 updateMotion();drawImpact();drawAngle();drawMap();
}
function fit(id){
 const cv=$(id),b=cv.getBoundingClientRect(),w=Math.max(1,Math.round(b.width)),h=Math.max(1,Math.round(b.height)),dpr=Math.min(devicePixelRatio||1,2);
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w,h};
}
function text(c,str,x,y,opt={}){c.font=opt.font||'12px system-ui,sans-serif';c.fillStyle=opt.color||'#365f56';c.textAlign=opt.align||'left';c.textBaseline=opt.base||'middle';c.fillText(str,x,y)}
function line(c,x,y,x2,y2,color,width=1,dash=[]){c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();c.setLineDash([])}
function dot(c,x,y,color,r=5){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()}
function arrow(c,x1,y1,x2,y2,color,size=7){line(c,x1,y1,x2,y2,color,2);const a=Math.atan2(y2-y1,x2-x1);c.fillStyle=color;c.beginPath();c.moveTo(x2,y2);c.lineTo(x2-size*Math.cos(a-.5),y2-size*Math.sin(a-.5));c.lineTo(x2-size*Math.cos(a+.5),y2-size*Math.sin(a+.5));c.closePath();c.fill()}
function axes(id,settings){
 const {c,w,h}=fit(id);if(w<100||h<100)return null;
 const l=w<400?63:73,r=20,t=20,b=49,pw=w-l-r,ph=h-t-b;
 const {xmin,xmax,ymin,ymax,xlabel,ylabel,xticks,yticks}=settings;
 const xf=x=>l+(x-xmin)/(xmax-xmin)*pw,yf=y=>t+(ymax-y)/(ymax-ymin)*ph;
 c.clearRect(0,0,w,h);c.fillStyle='#fbfdfa';c.fillRect(0,0,w,h);
 for(const x of xticks){const xx=xf(x);line(c,xx,t,xx,t+ph,'#d9e6df',.8);text(c,fmt(x,3),xx,t+ph+12,{align:'center',font:'10px system-ui'})}
 for(const y of yticks){const yy=yf(y);line(c,l,yy,l+pw,yy,'#d9e6df',.8);text(c,fmt(y,3),l-6,yy,{align:'right',font:'10px system-ui'})}
 c.strokeStyle='#6c9184';c.lineWidth=1;c.strokeRect(l,t,pw,ph);
 text(c,xlabel,l+pw/2,h-12,{align:'center',font:'650 12px system-ui'});
 c.save();c.translate(12,t+ph/2);c.rotate(-Math.PI/2);text(c,ylabel,0,0,{align:'center',font:'650 12px system-ui'});c.restore();
 return {c,w,h,l,t,pw,ph,xf,yf,xmin,xmax,ymin,ymax};
}
function curves(){
 const out=[];
 if(S.compare==='erodents'){
  for(const [id,e] of Object.entries(M.ERODENTS))out.push({p:{...S.p,erodent:id},name:L(e.shortPt,e.shortEn),color:e.color,active:id===S.p.erodent})
 }else{
  const ids=[...new Set(['al','steel','ss304r',S.material])];
  for(const id of ids){const m=M.MATERIALS[id];if(id===S.material){const name=m?L(m.shortPt,m.shortEn):L('Personalizado','Custom');out.push({p:{...S.p},name,color:'#175b59',active:true})}
   else if(m)out.push({p:{...S.p,h:m.h,rho:m.rho},name:L(m.shortPt,m.shortEn),color:m.color,active:false})}
 }
 return out.sort((a,b)=>Number(a.active)-Number(b.active));
}
function drawAngle(){
 const entries=curves(),chart=$('angleLegend');chart.replaceChildren();
 for(const e of entries){e.r=M.compute(e.p);const span=document.createElement('span'),i=document.createElement('i');i.style.background=e.color;span.append(i,document.createTextNode(e.name+(e.active?' ●':'')+(e.r.extrapolation?.speed||e.r.extrapolation?.size?' *':'')));chart.append(span)}
 const valid=entries.filter(e=>e.r.valid),max=Math.max(1e-9,...valid.map(e=>e.r.peakE))*1.12;
 const a=axes('angleChart',{xmin:0,xmax:90,ymin:0,ymax:max,xticks:[0,15,30,45,60,75,90],yticks:Array.from({length:5},(_,i)=>max*i/4),xlabel:L('Ângulo de impacto (°)','Impact angle (°)'),ylabel:L('Erosão (mm³/kg)','Erosion (mm³/kg)')});if(!a)return;angleGeom=a;
 const {c,l,t,pw,ph,xf,yf}=a;
 if(!valid.length){text(c,L('Informe os parâmetros de relaxação','Enter relaxation parameters'),l+pw/2,t+ph/2,{align:'center',font:'13px system-ui'});return}
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
 for(const e of valid){const r=e.r;c.strokeStyle=e.color;c.lineWidth=e.active?2.6:1.6;c.setLineDash(e.active?[]:[7,3]);c.beginPath();
 for(let j=0;j<=180;j++){const alpha=j/2,y=r.E90*M.angular(alpha,e.p.h,r.n1,r.n2);if(!j)c.moveTo(xf(alpha),yf(y));else c.lineTo(xf(alpha),yf(y))}c.stroke();c.setLineDash([])}
 if(result.valid){line(c,xf(S.p.alpha),t,xf(S.p.alpha),t+ph,'#75938b',1,[3,4]);dot(c,xf(S.p.alpha),yf(result.E),'#ad6934',6);line(c,xf(result.peak),yf(result.peakE)-7,xf(result.peak),yf(result.peakE)+7,'#175b59',2)}
 c.restore();
}
const stops=[[232,244,239],[129,185,192],[224,179,107],[161,91,53]];
function heatColor(q){const z=clamp(q,0,1)*3,i=Math.min(2,Math.floor(z)),u=z-i;return stops[i].map((s,j)=>Math.round(s+(stops[i+1][j]-s)*u))}
function heatRaster(){
 const p=S.p,key=[p.d,p.h,p.erodent,p.mode,p.a,p.b].join(':');if(cache?.key===key)return cache;
 if(!result.valid){cache=null;return null}
 const nx=150,ny=112,vals=new Float32Array(nx*ny);let lo=Infinity,hi=-Infinity;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const alpha=5+85*(i+.5)/nx,v=170-160*(j+.5)/ny,e=M.compute({...p,alpha,v}).E;const z=Math.log10(Math.max(e,1e-30));vals[j*nx+i]=z;lo=Math.min(lo,z);hi=Math.max(hi,z)}
 const raster=document.createElement('canvas');raster.width=nx;raster.height=ny;const c=raster.getContext('2d'),img=c.createImageData(nx,ny);
 for(let i=0;i<vals.length;i++){const [r,g,b]=heatColor((vals[i]-lo)/(hi-lo||1));img.data[i*4]=r;img.data[i*4+1]=g;img.data[i*4+2]=b;img.data[i*4+3]=255}
 c.putImageData(img,0,0);cache={key,raster,lo,hi};return cache;
}
function drawMap(){
 const a=axes('erosionMap',{xmin:5,xmax:90,ymin:10,ymax:170,xticks:[5,15,30,45,60,75,90],yticks:[10,50,90,130,170],xlabel:L('Ângulo de impacto (°)','Impact angle (°)'),ylabel:L('Velocidade (m/s)','Velocity (m/s)')});if(!a)return;mapGeom=a;
 const {c,l,t,pw,ph,xf,yf}=a,r=heatRaster();$('heatLow').textContent=r?fmt(10**r.lo,3):'—';$('heatHigh').textContent=r?fmt(10**r.hi,3):'—';
 if(!r){text(c,L('Sem previsão absoluta','No absolute prediction'),l+pw/2,t+ph/2,{align:'center'});return}
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();c.drawImage(r.raster,l,t,pw,ph);
 // The dashed limits refer to speed bounds from the cited experiment; they do not assert all in-band combinations were measured.
 const e=M.ERODENTS[S.p.erodent];
 for(const vv of [e.vmin,e.vmax])if(vv>10&&vv<170)line(c,l,yf(vv),l+pw,yf(vv),'#4b6252aa',1,[5,4]);
 for(const x of [15,30,45,60,75])line(c,xf(x),t,xf(x),t+ph,'#ffffff36',.7);
 for(const v of [50,90,130])line(c,l,yf(v),l+pw,yf(v),'#ffffff36',.7);
 const x=xf(S.p.alpha),y=yf(S.p.v);line(c,x,t,x,t+ph,'#223e3dcc',1,[3,4]);line(c,l,y,l+pw,y,'#223e3dcc',1,[3,4]);dot(c,x,y,'#81492d',6);c.restore();c.strokeStyle='#6d8c7c';c.strokeRect(l,t,pw,ph);
}
function clickPlot(ev,geom,useMap){
 if(!geom||!result.valid)return;const b=ev.currentTarget.getBoundingClientRect(),x=ev.clientX-b.left,y=ev.clientY-b.top;
 if(x<geom.l||x>geom.l+geom.pw||y<geom.t||y>geom.t+geom.ph)return;
 S.p.alpha=clamp(Math.round(geom.xmin+(geom.xmax-geom.xmin)*(x-geom.l)/geom.pw),5,90);
 if(useMap)S.p.v=clamp(Math.round(geom.ymax-(geom.ymax-geom.ymin)*(y-geom.t)/geom.ph),10,170);
 sync();refresh();
}
$('angleChart').addEventListener('pointerup',e=>clickPlot(e,angleGeom,false));$('erosionMap').addEventListener('pointerup',e=>clickPlot(e,mapGeom,true));
const rand=n=>{const x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x)};
function grain(c,x,y,r,id,angle,seed){
 c.save();c.translate(x,y);c.rotate(angle);
 const gr=c.createRadialGradient(-r*.3,-r*.35,.3,0,0,r);gr.addColorStop(0,id==='glass'?'#eefcf6':id==='sic'?'#dce0de':'#ffdf9e');gr.addColorStop(1,id==='glass'?'#8bbcbc':id==='sic'?'#626e73':'#a96f38');c.fillStyle=gr;c.strokeStyle=id==='glass'?'#e5f8f2':'#ecd09b';c.lineWidth=.7;
 c.beginPath();if(id==='glass')c.arc(0,0,r,0,Math.PI*2);else for(let j=0;j<6;j++){const a=j*Math.PI/3,rr=r*(.76+.24*rand(seed*2+j));if(j===0)c.moveTo(rr*Math.cos(a),rr*Math.sin(a));else c.lineTo(rr*Math.cos(a),rr*Math.sin(a))}c.closePath();c.fill();c.stroke();c.restore();
}
function drawImpact(){
 const {c,w,h}=fit('impactView');if(w<100||h<100)return;
 const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#183e45');bg.addColorStop(1,'#0e2b35');c.fillStyle=bg;c.fillRect(0,0,w,h);
 for(let x=12;x<w;x+=25)line(c,x,0,x,h,'#cde9df0b');for(let y=12;y<h;y+=25)line(c,0,y,w,y,'#cde9df0b');
 const wall=h*.73,alpha=rad(visual.alpha),id=S.p.erodent,central=w*.61,span=w*.21,dist=Math.min(w*.53,h*.57/Math.max(.17,Math.sin(alpha))),r=2.4+4.3*(visual.d-49)/(428-49);
 // Metallic plate and schematic impact marks. Their dimensions are deliberately not predicted.
 const metal=c.createLinearGradient(0,wall,0,h);metal.addColorStop(0,'#a4b7b7');metal.addColorStop(.2,'#758e94');metal.addColorStop(1,'#3e5864');c.fillStyle=metal;c.fillRect(17,wall,w-34,h-wall-15);line(c,17,wall,w-17,wall,'#cbd9d5',1.5);
 for(let j=0;j<8;j++){const yy=wall+6+j*(h-wall-20)/8;line(c,19,yy,w-19,yy,'#d7e5df10')}
 const wear=Math.min(1,Math.log10(1+(result?.E||0))/3);
 for(let j=0;j<13;j++){const x=central+(rand(j+17)-.5)*span*1.35,y=wall+2+rand(j+24)*4,ww=1.5+wear*6*rand(j+93);c.strokeStyle='#364c53a0';c.lineWidth=.9;c.beginPath();c.moveTo(x-ww,y);c.quadraticCurveTo(x,y+1.5+wear*2,x+ww,y);c.stroke()}
 const t=animationTime,flowSpeed=.45+.85*Math.log10(1+visual.v/35);
 const hitClock=t*flowSpeed;
 const cx=Math.cos(alpha),sy=Math.sin(alpha);
 const incomingX=central-dist*cx,incomingY=wall-dist*sy;
 // Angle measured from the wall tangent directed upstream.
 line(c,central-dist*.72*cx,wall-dist*.72*sy,central,wall,'#dfc0918a',1,[4,4]);
 line(c,central-53,wall,central,wall,'#f5ead0b0',1);
 c.strokeStyle='#e8e3bf';c.lineWidth=1.2;c.beginPath();c.arc(central,wall,34,Math.PI,Math.PI+alpha);c.stroke();
 text(c,'α = '+fmt(visual.alpha,3)+'°',Math.max(56,central-48),wall-16,{color:'#f4e5ba',align:'right',font:'650 11px system-ui'});
 for(let j=0;j<18;j++){
  const phase=(hitClock+j*.127+rand(j+1)*.09)%1,hit=central+(rand(j*7+15)-.5)*span,hitY=wall-r*.72;
  if(phase<.74){
   const progress=phase/.74,dd=dist*(1-progress),x=hit-dd*cx,y=hitY-dd*sy;
   line(c,x-dd*.05*cx,y-dd*.05*sy,x,y,'#eac58b67',1);
   grain(c,x,y,r*(.65+.65*rand(j+77)),id,t*(.8+rand(j+3))+j,j);
  }else{
   const elapsed=(phase-.74)/.26,dd=dist*.25*elapsed,x=hit+dd*Math.cos(alpha*.8),y=hitY-dd*Math.sin(alpha*.8);
   if(elapsed<.22){c.beginPath();c.arc(hit,wall-1,2+elapsed*34,Math.PI,2*Math.PI);c.strokeStyle='rgba(245,175,104,'+(1-elapsed/.22)*.65+')';c.lineWidth=1.5;c.stroke()}
   grain(c,x,y,r*(.7+.32*rand(j+77)),id,t+elapsed*4+j,j);
  }
 }
 arrow(c,Math.max(20,incomingX),Math.max(25,incomingY),Math.max(20,incomingX)+25*cx,Math.max(25,incomingY)+25*sy,'#f1ca8a',6);
 text(c,L('IMPACTO DE PARTÍCULAS','PARTICLE IMPACT'),12,15,{color:'#f0c98c',font:'650 10px system-ui'});
 text(c,L('ALVO METÁLICO','METALLIC TARGET'),w-15,h-24,{color:'#e3eeeb',align:'right',font:'650 10px system-ui'});
}
window.addEventListener('lasci-language',e=>{S.lang=e.detail;sync();refresh()});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');reduce.addEventListener('change',()=>{if(reduce.matches){S.paused=true;visual={...S.p};updateMotion();drawImpact();syncFrame()}});
new IntersectionObserver(e=>{S.visible=e[0].isIntersecting;if(S.visible)drawImpact();syncFrame()}).observe($('impactView'));
for(const id of ['impactView','angleChart','erosionMap'])new ResizeObserver(()=>{if(id==='impactView')drawImpact();else if(id==='angleChart')drawAngle();else drawMap()}).observe($(id));
function canAnimate(){return !S.paused&&S.visible&&!document.hidden}
function syncFrame(){if(canAnimate()){if(!raf){lastFrame=0;raf=requestAnimationFrame(frame)}}else{if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0}}
document.addEventListener('visibilitychange',syncFrame);
function frame(now){raf=0;if(!canAnimate()){lastFrame=0;return}const dt=lastFrame?Math.min(.06,(now-lastFrame)/1000):0;lastFrame=now;animationTime+=dt;const a=1-Math.exp(-dt/.18);for(const k of ['alpha','v','d'])visual[k]+=(S.p[k]-visual[k])*a;drawImpact();raf=requestAnimationFrame(frame)}
sync();refresh();syncFrame();
const erosionRow=(p,r)=>({erodent:p.erodent,mode:p.mode,velocity_m_s:p.v,angle_deg:p.alpha,particle_diameter_um:p.d,hardness_GPa:p.h,target_density_kg_m3:p.rho,particle_flow_kg_h:p.flow,impact_area_cm2:p.area,relaxation_a:p.a,relaxation_b:p.b,valid:r.valid,extrapolation_speed:r.extrapolation?.speed,extrapolation_size:r.extrapolation?.size,extrapolation_angle:r.extrapolation?.angle,erosion_mm3_kg:r.E,mass_ratio:r.massRatio,loss_volume_mm3_h:r.lossVolume,loss_mass_mg_h:r.lossMass,depth_mm_h:r.depth,peak_angle_deg:r.peak});
window.LaSCILabData={id:'erosion',legend:id=>{const r=id==='erosionMap'?heatRaster():null;return r?{title:'E (mm³/kg) · log₁₀',min:fmt(10**r.lo,3),max:fmt(10**r.hi,3),palette:stops}:null},datasets:[
{id:'condition',label:['Condição de operação','Operating point'],read:()=>[erosionRow(S.p,result)]},
{id:'angle',label:['Curvas de ângulo de impacto','Impact angle curves'],read:()=>curves().filter(e=>M.compute(e.p).valid).flatMap(e=>Array.from({length:181},(_,i)=>{const p={...e.p,alpha:i/2};return {series:e.name,selected:e.active,...erosionRow(p,M.compute(p))}}))},
{id:'map',label:['Malha do mapa de erosão','Erosion map grid'],read:()=>result?.valid?Array.from({length:150*112},(_,i)=>{const p={...S.p,alpha:5+85*(i%150+.5)/150,v:170-160*(Math.floor(i/150)+.5)/112};return erosionRow(p,M.compute(p))}):[]}]};
})();
