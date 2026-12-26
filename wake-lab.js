(()=>{'use strict';
const I=window.LaSCII18n,M=window.WakeCases;if(!M)return;
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const SHAPES={circle:{pt:'Cilindro circular',en:'Circular cylinder'},square:{pt:'Quadrado',en:'Square'},diamond:{pt:'Quadrado rotacionado',en:'Rotated square'},'tri-tip':{pt:'Triângulo · vértice a montante',en:'Triangle · apex upstream'},'tri-base':{pt:'Triângulo · base a montante',en:'Triangle · base upstream'}};
const FIELDS={
 vort:{channel:0,pt:'Vorticidade adimensional',en:'Dimensionless vorticity',unit:'ωD/U',min:-3.5,max:3.5,palette:[[31,75,145],[107,157,199],[249,248,236],[212,128,101],[165,49,52]]},
 vel:{channel:1,pt:'Magnitude da velocidade',en:'Velocity magnitude',unit:'|u|/U',min:0,max:1.8,palette:[[21,46,63],[32,87,117],[54,148,156],[167,210,191],[248,226,164]]},
 pressure:{channel:2,pt:'Coeficiente de pressão',en:'Pressure coefficient',unit:'Cₚ',min:-2.5,max:2.5,palette:[[35,76,149],[112,166,207],[247,248,236],[222,150,95],[164,72,48]]}
};
let S={shape:'circle',re:100,field:'vort',frame:90,start:90,speed:1,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,lang:I.lang,visible:false};
let data=null,active=M.cases['circle-100'],version=0,last=0,raf=0,signalGeom=null;const cache=new Map(),pendingAtlases=new Map();
const scratch=document.createElement('canvas');scratch.width=M.width;scratch.height=M.height;const sc=scratch.getContext('2d'),render=sc.createImageData(M.width,M.height);
const L=(pt,en)=>I.t(pt,en),shapeName=k=>I.pair(SHAPES[k]);
function fmt(v,n=3){if(!Number.isFinite(v))return '—';if(v!==0&&Math.abs(v)<.001)return numberFormatter(n).format(v);return numberFormatter(n).format(v)}
function colorAt(palette,q){const z=clamp(q,0,1)*(palette.length-1),i=Math.min(palette.length-2,Math.floor(z)),u=z-i;return palette[i].map((x,j)=>Math.round(x+(palette[i+1][j]-x)*u))}
const LUT={};for(const [k,f] of Object.entries(FIELDS)){LUT[k]=Array.from({length:256},(_,v)=>colorAt(f.palette,clamp(v/252,0,1)))}
function syncButtons(){
 document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shape===S.shape)));
 document.querySelectorAll('[data-re]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.re)===S.re)));
 document.querySelectorAll('[data-field]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.field===S.field)));
 $('wakeSpeed').value=String(S.speed);const b=$('wakePlay');b.dataset.pt=S.paused?'Reproduzir':'Pausar';b.dataset.en=S.paused?'Play':'Pause';b.textContent=I.t(b.dataset.pt,b.dataset.en);b.setAttribute('aria-pressed',String(S.paused));
}
async function atlas(meta){
 const key=meta.shape+'-'+meta.re;
 if(cache.has(key)){const d=cache.get(key);cache.delete(key);cache.set(key,d);return d}
 if(pendingAtlases.has(key))return pendingAtlases.get(key);
 const pending=(async()=>{
 const im=new Image();im.src=meta.file;await im.decode();
 if(im.naturalWidth!==meta.width*meta.cols||im.naturalHeight!==meta.height*Math.ceil(meta.frames/meta.cols))throw Error('atlas dimensions');
 const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);
 const raw=c.getImageData(0,0,cv.width,cv.height).data,d={raw,width:cv.width};cache.set(key,d);
 while(cache.size>4)cache.delete(cache.keys().next().value);
 return d;
 })();pendingAtlases.set(key,pending);
 try{return await pending}finally{pendingAtlases.delete(key)}
}
async function loadCase(reset=true){
 const key=S.shape+'-'+S.re,meta=M.cases[key],v=++version;
 active=meta;data=null;syncButtons();renderStats();drawSignal();drawView();syncFrame();
 const el=$('wakeLoading');el.hidden=false;el.textContent=L('Carregando a simulação…','Loading the simulation…');
 try{const d=await atlas(meta);if(v!==version)return;data=d;if(reset){S.frame=90;S.start=90}el.hidden=true;drawView();drawSignal();syncFrame()}
 catch(e){if(v!==version)return;el.hidden=false;el.textContent=L('Não foi possível carregar o caso. Selecione outra geometria ou Reynolds para tentar novamente.','The case could not be loaded. Select another shape or Reynolds number to retry.');console.error('Wake case load failed',key,e)}
}
function choose(shape,re){S.shape=shape;S.re=re;syncButtons();loadCase(true)}
document.querySelectorAll('[data-shape]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.shape,S.re)));
document.querySelectorAll('[data-re]').forEach(b=>b.addEventListener('click',()=>choose(S.shape,Number(b.dataset.re))));
document.querySelectorAll('[data-field]').forEach(b=>b.addEventListener('click',()=>{S.field=b.dataset.field;syncButtons();renderScale();drawView()}));
$('wakeReset').addEventListener('click',()=>{S.field='vort';S.speed=1;S.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;choose('circle',100)});
$('wakePlay').addEventListener('click',()=>{S.paused=!S.paused;syncButtons();syncFrame()});
$('wakeStart').addEventListener('click',()=>{S.frame=0;S.start=0;S.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;syncButtons();drawView();drawSignal();syncFrame()});
$('wakeDeveloped').addEventListener('click',()=>{S.frame=90;S.start=90;S.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;syncButtons();drawView();drawSignal();syncFrame()});
$('wakeTimeSlider').addEventListener('input',()=>{S.frame=Number($('wakeTimeSlider').value);S.start=0;S.paused=true;syncButtons();drawView();drawSignal();syncFrame()});
$('wakeSpeed').addEventListener('change',()=>{S.speed=Number($('wakeSpeed').value)});
document.querySelectorAll('[data-guide]').forEach(b=>b.addEventListener('click',async()=>{const guide=b.dataset.guide;S.field='vort';S.shape=guide==='shape'?'diamond':'circle';S.re=guide==='steady'?20:100;await loadCase(true);if(guide==='shedding'){S.frame=0;S.start=0;drawView();drawSignal()}$('wake-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}));
function renderScale(){const f=FIELDS[S.field];$('wakeFieldLabel').textContent=I.pair(f);$('wakeMin').textContent=fmt(f.min);$('wakeMax').textContent=fmt(f.max);$('wakeFieldUnit').textContent=f.unit;$('wakeScale').style.background='linear-gradient(90deg,'+f.palette.map(x=>'rgb('+x.join(',')+')').join(',')+')'}
function renderStats(){
 $('wakeRe').textContent=String(S.re);$('wakeSt').textContent=active.st===null?'—':fmt(active.st,4);$('wakeCd').textContent=fmt(active.cd,4);$('wakeRms').textContent=fmt(active.rms,3);$('wakeCaseLabel').textContent=shapeName(S.shape)+' · Re = '+S.re;
 const t=$('wakeCompare');t.replaceChildren();
 for(const id of Object.keys(SHAPES)){
  const m=M.cases[id+'-'+S.re],tr=document.createElement('tr');if(id===S.shape)tr.className='selected';
  const th=document.createElement('th');th.scope='row';const b=document.createElement('button');b.type='button';b.textContent=shapeName(id);b.addEventListener('click',()=>choose(id,S.re));th.append(b);tr.append(th);
  for(const v of [m.st,m.cd,m.rms]){const td=document.createElement('td');td.textContent=fmt(v,3);tr.append(td)}t.append(tr);
 }
 $('wakeInsight').textContent=active.st===null?L('Não foi detectado desprendimento periódico coerente na janela final. O sinal transversal é pequeno ou não possui ciclos suficientes para estimar St.','No coherent periodic shedding was detected in the final window. The transverse signal is small or contains too few cycles to estimate St.'):I.format("Nesta simulação foram identificados {0} ciclos completos na janela final. O número de Strouhal estimado é {1}. O valor depende do confinamento e da malha.","This simulation resolved {0} full cycles in the final window. The estimated Strouhal number is {1}. The value depends on confinement and grid resolution.",[active.cycles,fmt(active.st,4)]);
 renderScale();
}
function fit(id){const cv=$(id),r=cv.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),dpr=Math.min(devicePixelRatio||1,2);if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w,h}}
function text(c,str,x,y,opt={}){c.font=opt.font||'12px system-ui,sans-serif';c.fillStyle=opt.color||'#365f56';c.textAlign=opt.align||'left';c.textBaseline=opt.base||'middle';c.fillText(str,x,y)}
function line(c,x,y,xx,yy,col,width=1,dash=[]){c.strokeStyle=col;c.lineWidth=width;c.setLineDash(dash);c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();c.setLineDash([])}
function bodyPath(c,xf,yf){
 c.beginPath();if(S.shape==='circle'){c.arc(xf(0),yf(0),xf(.5)-xf(0),0,2*Math.PI);}
 else{
 let pts=S.shape==='square'?[[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]]:S.shape==='diamond'?[[0,.5],[.5,0],[0,-.5],[-.5,0]]:S.shape==='tri-tip'?[[-Math.sqrt(3)/3,0],[Math.sqrt(3)/6,.5],[Math.sqrt(3)/6,-.5]]:[[Math.sqrt(3)/3,0],[-Math.sqrt(3)/6,.5],[-Math.sqrt(3)/6,-.5]];
 pts.forEach(([x,y],i)=>i===0?c.moveTo(xf(x),yf(y)):c.lineTo(xf(x),yf(y)));c.closePath();
 }
}
function paint(){
 if(!data)return;const W=active.width,H=active.height,a=Math.floor(S.frame),b=Math.min(active.frames-1,a+1),u=S.frame-a,f=FIELDS[S.field],raw=data.raw,aw=data.width,col=f.channel,lut=LUT[S.field],pixels=render.data;
 const ax=a%active.cols*W,ay=Math.floor(a/active.cols)*H,bx=b%active.cols*W,by=Math.floor(b/active.cols)*H;
 const v=1-u;
 for(let j=0;j<H;j++){
  let ka=((ay+j)*aw+ax)*4+col,kb=((by+j)*aw+bx)*4+col,k=j*W*4;
  for(let i=0;i<W;i++,ka+=4,kb+=4,k+=4){
   const rgb=lut[Math.round(raw[ka]*v+raw[kb]*u)];
   pixels[k]=rgb[0];pixels[k+1]=rgb[1];pixels[k+2]=rgb[2];pixels[k+3]=255;
  }
 }
 sc.putImageData(render,0,0);
}
function drawView(){
 const {c,w,h}=fit('wakeView');if(w<100||h<90)return;
 c.fillStyle='#f8fbf8';c.fillRect(0,0,w,h);
 const left=w<500?41:51,right=15,top=16,bottom=38;const scale=Math.min((w-left-right)/12,(h-top-bottom)/6),pw=12*scale,ph=6*scale,l=left+(w-left-right-pw)/2,t=top+(h-top-bottom-ph)/2;
 const xf=x=>l+(x+2)*scale,yf=y=>t+(3-y)*scale;
 if(data){paint();c.imageSmoothingEnabled=true;c.drawImage(scratch,l,t,pw,ph)}
 else{c.fillStyle='#edf5ef';c.fillRect(l,t,pw,ph)}
 // Overlay nominal geometry, grid and the monitoring point, not fabricated vorticity.
 bodyPath(c,xf,yf);c.fillStyle='#173c42';c.fill();c.strokeStyle='#0d292f';c.lineWidth=1.1;c.stroke();
 c.strokeStyle='#486d64';c.lineWidth=.9;c.strokeRect(l,t,pw,ph);
 for(const x of [-2,0,2,4,6,8,10]){line(c,xf(x),t+ph,xf(x),t+ph+4,'#60786e');text(c,String(x),xf(x),t+ph+12,{align:'center',font:'10px system-ui'})}
 for(const y of [-3,-2,-1,0,1,2,3]){line(c,l-4,yf(y),l,yf(y),'#60786e');text(c,String(y),l-7,yf(y),{align:'right',font:'10px system-ui'})}
 text(c,'x/D',l+pw/2,h-10,{align:'center',font:'650 12px system-ui'});
 c.save();c.translate(12,t+ph/2);c.rotate(-Math.PI/2);text(c,'y/D',0,0,{align:'center',font:'650 12px system-ui'});c.restore();
 // Physical flow direction and a probe at x/D about 3 on the centreline.
 line(c,xf(-1.75),yf(2.43),xf(-.65),yf(2.43),'#244e45',1.7);
 c.fillStyle='#244e45';c.beginPath();c.moveTo(xf(-.65),yf(2.43));c.lineTo(xf(-.65)-6,yf(2.43)-4);c.lineTo(xf(-.65)-6,yf(2.43)+4);c.closePath();c.fill();
 text(c,'U',xf(-1.75),yf(2.7),{font:'700 11px system-ui',color:'#244e45'});
 c.beginPath();c.arc(xf(3.02),yf(.02),4,0,2*Math.PI);c.fillStyle='#fff';c.fill();c.lineWidth=1.8;c.strokeStyle='#203d3d';c.stroke();
 text(c,L('Sonda','Probe'),xf(3.02)+7,yf(.02)-9,{font:'650 10px system-ui',color:'#244b45'});
 $('wakeTime').textContent='t* = '+fmt(S.frame*active.dt,3);$('wakeTimeSlider').value=String(Math.round(S.frame));$('wakeTimeSlider').setAttribute('aria-valuetext',fmt(S.frame*active.dt,3));
}
let signalCache=null;
function drawSignal(){
 const {c,w,h}=fit('wakeSignal');if(w<100||h<80)return;
 const l=51,t=15,r=17,b=40,pw=w-l-r,ph=h-t-b,max=signalCache?.active===active?signalCache.max:Math.max(.05,...active.probe.map(x=>Math.abs(x)))*1.12;
 const xf=x=>l+x/65*pw,yf=y=>t+(max-y)/(2*max)*ph;
 const cv=$('wakeSignal'),key=[cv.width,cv.height,w,h,I.locale()].join('|');
 if(signalCache?.key===key&&signalCache.active===active){c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(signalCache.bitmap,0,0);c.restore();}
 else{
 c.fillStyle='#fbfdfa';c.fillRect(0,0,w,h);
 c.fillStyle='#e9f2ec';c.fillRect(xf(35),t,xf(65)-xf(35),ph);
 for(const x of [0,10,20,30,40,50,60]){line(c,xf(x),t,xf(x),t+ph,'#dce8e2',.8);text(c,String(x),xf(x),t+ph+11,{align:'center',font:'10px system-ui'})}
 for(const y of [-max,-max/2,0,max/2,max]){line(c,l,yf(y),l+pw,yf(y),y===0?'#8da89e':'#dce8e2',.8);text(c,fmt(y,2),l-6,yf(y),{align:'right',font:'10px system-ui'})}
 c.strokeStyle='#6f9184';c.strokeRect(l,t,pw,ph);
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();c.strokeStyle='#ad7441';c.lineWidth=1.5;c.beginPath();
 active.probe.forEach((v,i)=>{const x=xf(i*active.probeDt),y=yf(v);if(!i)c.moveTo(x,y);else c.lineTo(x,y)});c.stroke();c.restore();
 text(c,'t* = tU/D',l+pw/2,h-11,{align:'center',font:'650 12px system-ui'});c.save();c.translate(12,t+ph/2);c.rotate(-Math.PI/2);text(c,'v/U',0,0,{align:'center',font:'650 12px system-ui'});c.restore();
 const bitmap=signalCache?.bitmap||document.createElement('canvas');bitmap.width=cv.width;bitmap.height=cv.height;bitmap.getContext('2d').drawImage(cv,0,0);signalCache={key,active,bitmap,max};
 }
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
 const time=S.frame*active.dt,i=clamp(Math.floor(time/active.probeDt),0,active.probe.length-1);
 line(c,xf(time),t,xf(time),t+ph,'#275f58',1,[4,4]);c.beginPath();c.arc(xf(time),yf(active.probe[i]),4,0,2*Math.PI);c.fillStyle='#175e56';c.fill();c.strokeStyle='#fff';c.stroke();c.restore();
 signalGeom={l,pw,t,ph};
}
$('wakeSignal').addEventListener('pointerup',e=>{if(!signalGeom)return;const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(x<signalGeom.l||x>signalGeom.l+signalGeom.pw||y<signalGeom.t||y>signalGeom.t+signalGeom.ph)return;S.frame=clamp(Math.round(130*(x-signalGeom.l)/signalGeom.pw),0,130);S.start=0;S.paused=true;syncButtons();drawView();drawSignal();syncFrame()});
window.addEventListener('lasci-language',e=>{S.lang=e.detail;syncButtons();renderStats();drawView();drawSignal();if(!data)$('wakeLoading').textContent=L('Carregando a simulação…','Loading the simulation…')});
const motion=matchMedia('(prefers-reduced-motion: reduce)');motion.addEventListener('change',()=>{if(motion.matches){S.paused=true;syncButtons();syncFrame()}});
for(const id of ['wakeView','wakeSignal'])new ResizeObserver(()=>id==='wakeView'?drawView():drawSignal()).observe($(id));
function canAnimate(){return !!data&&!S.paused&&S.visible&&!document.hidden}
function syncFrame(){if(canAnimate()){if(!raf){last=0;raf=requestAnimationFrame(tick)}}else{if(raf)cancelAnimationFrame(raf);raf=0;last=0}}
new IntersectionObserver(e=>{S.visible=e[0].isIntersecting;if(S.visible){drawView();drawSignal()}syncFrame()}).observe($('wakeView'));
document.addEventListener('visibilitychange',syncFrame);
function tick(now){raf=0;if(!canAnimate()){last=0;return}const dt=last?Math.min(.07,(now-last)/1000):0;last=now;S.frame+=dt*8*S.speed;if(S.frame>active.frames-1)S.frame=S.start;drawView();drawSignal();raf=requestAnimationFrame(tick)}
syncButtons();loadCase(false);syncFrame();
window.LaSCILabData={id:'wake',legend:id=>id==='wakeView'?{title:I.pair(FIELDS[S.field])+' · '+FIELDS[S.field].unit,min:fmt(FIELDS[S.field].min),max:fmt(FIELDS[S.field].max),palette:FIELDS[S.field].palette}:null,ready:id=>id!=='wakeView'||!!data,datasets:[
{id:'probe',label:['Série temporal da sonda','Probe time series'],read:()=>active.probe.map((v,i)=>({shape:active.shape,Re:active.re,t_U_over_D:i*active.probeDt,v_over_U:v,final_window:i*active.probeDt>=35}))},
{id:'shape',label:['Comparação de geometrias','Shape comparison'],read:()=>Object.keys(SHAPES).map(shape=>{const r=M.cases[shape+'-'+S.re];return {shape,Re:S.re,selected:shape===S.shape,Strouhal:r.st,mean_drag_coefficient:r.cd,probe_rms_v_over_U:r.rms,cycles:r.cycles}})}]};
})();
