(()=>{"use strict";
const I=window.LaSCII18n,M=window.SettlingModel;if(!M)return;
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
const $=id=>document.getElementById(id),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const S={lang:I.lang,p:{d:250e-6,rhoP:2650,rhoF:998.2,mu:.001002},id:'bl',fluid:'water',fraction:0,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,visible:false};
const fields={diam:[10,20000,'d',1e-6],rhoP:[50,20000,'rhoP',1],rhoF:[.5,1500,'rhoF',1],mu:[1e-5,2,'mu',1]};
let solutions=[],active=null,duration=1,previous=0,raf=0;
const L=(pt,en)=>I.t(pt,en);
function fmt(x,d=4){
 if(x===null||!Number.isFinite(x))return '—';
 if(x!==0&&(Math.abs(x)<.0001||Math.abs(x)>=1e6)){
  const [m,e]=x.toExponential(d-1).split('e');return numberFormatter(d).format(Number(m))+'e'+String(Number(e));
 }
 return numberFormatter(d).format(x);
}
function timeFmt(t){if(t===null||!Number.isFinite(t))return '—';if(t>0&&t<.001)return fmt(t*1e6)+' µs';if(t>0&&t<1)return fmt(t*1000)+' ms';return fmt(t)+' s'}
function valFor(k){const [,,prop,s]=fields[k];return S.p[prop]/s}
function syncInputs(){
 for(const [k,[min,max]] of Object.entries(fields)){
  const v=valFor(k);$(k+'Input').value=String(Number(v.toPrecision(7)));$(k+'Slider').value=Math.round(1000*Math.log(v/min)/Math.log(max/min));$(k+'Slider').setAttribute('aria-valuetext',fmt(v));
 }
 $('fluidPreset').value=S.fluid;$('dragModel').value=S.id;
}
function makePresets(key){
 const p={...M.PRESETS.water};S.fluid='water';
 if(key==='micro'){S.p={d:20e-6,rhoP:2650,rhoF:p.rho,mu:p.mu};S.id='stokes'}
 else if(key==='air'){S.fluid='air';S.p={d:.001,rhoP:2500,rhoF:M.PRESETS.air.rho,mu:M.PRESETS.air.mu};S.id='bl'}
 else if(key==='float'){S.p={d:.002,rhoP:900,rhoF:p.rho,mu:p.mu};S.id='bl'}
 else if(key==='viscous'){S.fluid='viscous';S.p={d:.002,rhoP:2650,rhoF:M.PRESETS.viscous.rho,mu:M.PRESETS.viscous.mu};S.id='bl'}
 else{S.p={d:250e-6,rhoP:2650,rhoF:p.rho,mu:p.mu};S.id='bl'}
 S.fraction=0;syncInputs();calculate();
}
function calculate(){
 solutions=M.solve(S.p);
 let chosen=solutions.find(r=>r.id===S.id&&r.valid);
 if(!chosen){chosen=solutions.find(r=>r.id==='bl'&&r.valid)||solutions.find(r=>r.valid);if(chosen)S.id=chosen.id;}
 active=chosen||null;
 duration=Math.max(1e-14,...solutions.filter(r=>r.valid&&!r.neutral).map(r=>r.duration));
 if(active?.neutral||!active)duration=1;
 S.fraction=0;
 for(const opt of $('dragModel').options){const r=solutions.find(x=>x.id===opt.value);opt.disabled=!r.valid}
 $('dragModel').disabled=!active;$('dragModel').value=S.id;
 render();
}
function renderTable(){
 const tbody=$('settleTable');tbody.replaceChildren();
 for(const r of solutions){
  const tr=document.createElement('tr');if(r.id===S.id&&r.valid)tr.className='selected';
  const vals=[M.MODELS[r.id].name,r.valid?fmt(r.v):'—',r.valid?fmt(r.re):'—',r.valid?fmt(r.cd):'—',r.valid&&r.t95!==null?fmt(r.t95):'—',r.valid?L('Dentro da faixa','Within range'):L('Fora da faixa','Out of range')];
  vals.forEach((v,i)=>{const td=document.createElement(i===0?'th':'td');if(i===0)td.scope='row';if(i===5&&!r.valid)td.className='invalid';td.textContent=v;tr.append(td)});tbody.append(tr)
 }
}
function legend(id){
 const el=$(id);el.replaceChildren();
 for(const key of M.IDS){const s=document.createElement('span'),i=document.createElement('i');i.style.backgroundColor=M.MODELS[key].color;s.append(i,document.createTextNode(M.MODELS[key].name));if(id==='timeLegend'&&!solutions.find(x=>x.id===key)?.valid)s.style.opacity='.47';el.append(s)}
}
function render(){
 $('settleNotice').hidden=!!active;
 $('settleNotice').textContent=L('As condições excedem a faixa terminal de todos os modelos. Reduza o diâmetro ou aumente a viscosidade.','These conditions exceed the terminal range of every model. Reduce the diameter or increase viscosity.');
 $('motionModel').textContent=active?M.MODELS[S.id].name:'—';
 $('terminalValue').textContent=fmt(active?.v);$('reTerminal').textContent=fmt(active?.re);$('time95').textContent=timeFmt(active?.t95);$('archimedes').textContent=fmt(solutions[0]?.Ar);
 $('settleInsight').textContent=!active?L('Nenhuma correlação aplicável a esta condição.','No correlation is applicable to this condition.'):active.neutral?L('Equilíbrio neutro: peso e empuxo se cancelam. A esfera permanece em repouso.','Neutral equilibrium: weight and buoyancy cancel. The sphere remains at rest.'):active.dir>0?L('Sedimentação: a esfera é mais densa que o fluido. À medida que ganha velocidade, o arrasto cresce até equilibrar o peso aparente.','Settling: the sphere is denser than the fluid. As it accelerates, drag increases until it balances the apparent weight.'):L('Flutuação: o empuxo supera o peso. A esfera sobe e a força de arrasto atua para baixo.','Rising: buoyancy exceeds weight. The sphere rises and drag acts downward.');
 renderTable();legend('timeLegend');legend('dragLegend');drawDrag();drawFrame();syncFrame();
}
function updateField(k,value,doSync=true){
 const [a,b,prop,scale]=fields[k];S.p[prop]=clamp(clamp(value,a,b)*scale,...M.LIMITS[prop]);
 if(k==='rhoF'||k==='mu')S.fluid='custom';
 if(doSync)syncInputs();else{$(k+'Slider').value=Math.round(1000*Math.log(valFor(k)/a)/Math.log(b/a));$(k+'Slider').setAttribute('aria-valuetext',fmt(valFor(k)));$('fluidPreset').value=S.fluid}
 calculate();
}
for(const [k,[a,b]] of Object.entries(fields)){
 $(k+'Slider').addEventListener('input',()=>updateField(k,Number((a*(b/a)**(Number($(k+'Slider').value)/1000)).toPrecision(7))));
 $(k+'Input').addEventListener('input',()=>{const raw=$(k+'Input').value,n=Number(raw);if(raw!==''&&Number.isFinite(n)&&n>=a&&n<=b)updateField(k,n,false)});
 $(k+'Input').addEventListener('change',()=>{const raw=$(k+'Input').value,n=Number(raw);if(raw!==''&&Number.isFinite(n))updateField(k,n);else syncInputs()});
}
$('fluidPreset').addEventListener('change',()=>{const id=$('fluidPreset').value;S.fluid=id;if(M.PRESETS[id]){S.p.rhoF=M.PRESETS[id].rho;S.p.mu=M.PRESETS[id].mu;syncInputs();calculate()}});
$('dragModel').addEventListener('change',()=>{S.id=$('dragModel').value;active=solutions.find(r=>r.id===S.id&&r.valid)||null;S.fraction=0;render()});
$('settleReset').addEventListener('click',()=>makePresets('sand'));
document.querySelectorAll('[data-preset]').forEach(el=>el.addEventListener('click',()=>makePresets(el.dataset.preset)));
document.querySelectorAll('[data-guide]').forEach(el=>el.addEventListener('click',()=>{makePresets(el.dataset.guide);$('settle-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}));
$('settlePlay').addEventListener('click',()=>{if(S.fraction>=1){S.fraction=0;S.paused=false}else S.paused=!S.paused;drawFrame();syncFrame()});
$('settleReplay').addEventListener('click',()=>{S.fraction=0;S.paused=matchMedia('(prefers-reduced-motion: reduce)').matches;drawFrame();syncFrame()});
$('timeSlider').addEventListener('input',()=>{S.fraction=Number($('timeSlider').value)/1000;S.paused=true;drawFrame();syncFrame()});
function fit(id){
 const cv=$(id),r=cv.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),dpr=Math.min(devicePixelRatio||1,2);
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w,h}
}
function line(c,x1,y1,x2,y2,color,width=1,dash=[]){c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.setLineDash([])}
function text(c,txt,x,y,{color='#365d55',align='left',font='12px system-ui,sans-serif',baseline='middle'}={}){c.font=font;c.fillStyle=color;c.textAlign=align;c.textBaseline=baseline;c.fillText(txt,x,y)}
function tickFmt(x){if(x!==0&&(Math.abs(x)<.001||Math.abs(x)>=1e4)){const [m,e]=x.toExponential(1).split('e');return fmt(Number(m),2)+'e'+Number(e)}return fmt(x,3)}
function marker(c,x,y,col,large=false){c.beginPath();c.arc(x,y,large?6:4,0,2*Math.PI);c.fillStyle=col;c.fill();c.strokeStyle='#fff';c.lineWidth=large?2:1;c.stroke()}
function axes(id,{xmin,xmax,ymin,ymax,xticks,yticks,xlabel,ylabel,xlog=false,ylog=false}){
 const {c,w,h}=fit(id);if(w<70||h<70)return null;
 const l=w<400?63:78,r=33,t=17,b=49,pw=w-l-r,ph=h-t-b;
 const xf=x=>l+((xlog?Math.log10(x):x)-xmin)/(xmax-xmin)*pw,yf=y=>t+(ymax-(ylog?Math.log10(y):y))/(ymax-ymin)*ph;
 c.clearRect(0,0,w,h);c.fillStyle='#fbfdfa';c.fillRect(0,0,w,h);
 for(const x of xticks){const xx=xf(x);if(xx<l-1||xx>l+pw+1)continue;line(c,xx,t,xx,t+ph,'#dfe9e3',.8);text(c,tickFmt(x),xx,t+ph+12,{align:'center',font:'10px system-ui'})}
 for(const y of yticks){const yy=yf(y);if(yy<t-1||yy>t+ph+1)continue;line(c,l,yy,l+pw,yy,'#dfe9e3',.8);text(c,tickFmt(y),l-7,yy,{align:'right',font:'10px system-ui'})}
 c.strokeStyle='#75918a';c.lineWidth=1;c.strokeRect(l,t,pw,ph);
 text(c,xlabel,l+pw/2,h-12,{align:'center',font:'650 12px system-ui'});
 c.save();c.translate(13,t+ph/2);c.rotate(-Math.PI/2);text(c,ylabel,0,0,{align:'center',font:'650 12px system-ui'});c.restore();
 return {c,w,h,l,t,pw,ph,xf,yf};
}
function dragPlotRange(){
 const valid=solutions.filter(r=>r.valid&&r.re>0),min=valid.length?Math.min(.01,...valid.map(r=>r.re*.4)):.01;
 const xmin=Math.max(-16,Math.floor(Math.log10(min))),xmax=6,ymax=Math.ceil(Math.log10(M.cd('bl',10**xmin))),ymin=-1;
 return {xmin,xmax,ymin,ymax,valid};
}
function decades(a,b,max=9){const step=Math.max(1,Math.ceil((b-a)/max));return Array.from({length:Math.floor((b-a)/step)+1},(_,i)=>10**(a+i*step))}
function drawDrag(){
 const {xmin,xmax,ymin,ymax,valid}=dragPlotRange();
 const a=axes('dragChart',{xmin,xmax,ymin,ymax,xticks:decades(xmin,xmax),yticks:decades(ymin,ymax,6),xlabel:L('Número de Reynolds · Re','Reynolds number · Re'),ylabel:L('Coeficiente de arrasto','Drag coefficient'),xlog:true,ylog:true});if(!a)return;
 const {c,l,t,pw,ph,xf,yf}=a;c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
 for(const id of M.IDS){
  const max=Math.log10(M.MODELS[id].max);c.strokeStyle=M.MODELS[id].color;c.lineWidth=id===S.id?2.6:1.7;c.setLineDash(id==='stokes'?[5,4]:id==='sn'?[7,3]:[]);c.beginPath();
  for(let i=0;i<=190;i++){const v=10**(xmin+(max-xmin)*i/190),x=xf(v),y=yf(M.cd(id,v));if(i===0)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke();c.setLineDash([]);
 }
 for(const r of valid){const large=r.id===S.id;if(large){line(c,xf(r.re),t,xf(r.re),t+ph,'#7b9891',1,[3,4])}marker(c,xf(r.re),yf(r.cd),M.MODELS[r.id].color,large)}
 c.restore();
}
let velocityCache=null;
function drawVelocity(){
 const cv=$('velocityChart'),f=fit('velocityChart'),cacheKey=[cv.width,cv.height,f.w,f.h,S.id,duration,I.locale()].join('|');
 if(f.w<70||f.h<70)return;
 if(velocityCache?.key===cacheKey&&velocityCache.solutions===solutions&&active){
  const {bitmap,geometry}=velocityCache,{c}=f,{l,t,pw,ph,xf,yf}=geometry;
  c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(bitmap,0,0);c.restore();
  c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
  const tm=S.fraction*duration;line(c,xf(tm),t,xf(tm),t+ph,'#879f99',1,[3,4]);marker(c,xf(tm),yf(M.at(active,tm).v),M.MODELS[S.id].color,true);c.restore();
  return;
 }
 const valid=solutions.filter(r=>r.valid),mag=Math.max(1e-12,...valid.map(r=>Math.abs(r.v))),sign=active?.dir??1;
 const ymax=active?.neutral ? .01:sign<0?0:mag*1.16,ymin=active?.neutral?-.01:sign<0?-mag*1.16:0;
 const a=axes('velocityChart',{xmin:0,xmax:duration,ymin,ymax,xticks:Array.from({length:5},(_,i)=>duration*i/4),yticks:Array.from({length:5},(_,i)=>ymin+(ymax-ymin)*i/4),xlabel:L('Tempo (s)','Time (s)'),ylabel:L('Velocidade axial (m/s)','Axial velocity (m/s)')});if(!a)return;
 const {c,l,t,pw,ph,xf,yf}=a;
 if(!active){text(c,L('Fora da faixa de validade','Outside validity range'),l+pw/2,t+ph/2,{align:'center'});return}
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
 for(const r of valid){
  const col=M.MODELS[r.id].color;line(c,l,yf(r.v),l+pw,yf(r.v),col,1,[4,5]);c.strokeStyle=col;c.lineWidth=r.id===S.id?2.5:1.55;c.setLineDash(r.id==='sn'?[6,3]:r.id==='stokes'?[3,3]:[]);c.beginPath();
  for(let i=0;i<=210;i++){const tm=duration*i/210,x=xf(tm),y=yf(M.at(r,tm).v);if(i===0)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke();c.setLineDash([]);
 }
 c.restore();
 // The curves and axes depend on the selected input, not the animation time.
 const bitmap=velocityCache?.bitmap||document.createElement('canvas');bitmap.width=cv.width;bitmap.height=cv.height;bitmap.getContext('2d').drawImage(cv,0,0);
 velocityCache={key:cacheKey,solutions,bitmap,geometry:{l,t,pw,ph,xf,yf}};
 c.save();c.beginPath();c.rect(l,t,pw,ph);c.clip();
 const tm=S.fraction*duration;line(c,xf(tm),t,xf(tm),t+ph,'#879f99',1,[3,4]);marker(c,xf(tm),yf(M.at(active,tm).v),M.MODELS[S.id].color,true);c.restore();
}
function arrow(c,x,y,len,color){
 if(Math.abs(len)<1)return;
 line(c,x,y,x,y+len,color,2.4);const s=Math.sign(len);c.fillStyle=color;c.beginPath();c.moveTo(x,y+len);c.lineTo(x-5,y+len-s*8);c.lineTo(x+5,y+len-s*8);c.closePath();c.fill();
}
function drawParticle(){
 const {c,w,h}=fit('particleView');if(w<70||h<70)return;
 const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#173e45');bg.addColorStop(1,'#0e3039');c.fillStyle=bg;c.fillRect(0,0,w,h);
 const left=w*.23,right=w*.77,top=26,bottom=h-26,cx=w/2,small=w<330;
 c.strokeStyle='#8cb9bd55';c.lineWidth=1.2;c.strokeRect(left,top,right-left,bottom-top);
 for(let x=left+19;x<right;x+=25)line(c,x,top,x,bottom,'#cce8dd0c');
 for(let y=top+20;y<bottom;y+=25)line(c,left,y,right,y,'#cce8dd0e');
 text(c,L('FLUIDO EM REPOUSO','FLUID AT REST'),12,13,{color:'#cde8df',font:'650 10px system-ui'});
 if(!active){text(c,L('Fora da faixa','Outside range'),cx,h/2,{align:'center',color:'#f0c68b'});return}
 const a=M.at(active,S.fraction*duration),end=M.at(active,duration),sign=active.dir,r=Math.max(12,Math.min(24,w*.053,h*.08)),pad=r+18;
 const start=sign<0?bottom-pad:sign>0?top+pad:h/2,finish=sign<0?top+pad:sign>0?bottom-pad:h/2;
 const progress=active.neutral?0:clamp(Math.abs(a.z)/Math.max(Math.abs(end.z),1e-30),0,1),cy=start+(finish-start)*progress;
 line(c,cx,start,cx,cy,'#a7d2cf99',1,[4,5]);c.beginPath();c.arc(cx,start,3,0,Math.PI*2);c.fillStyle='#94c5c8';c.fill();
 const sphere=c.createRadialGradient(cx-r*.35,cy-r*.4,1,cx,cy,r);sphere.addColorStop(0,'#ffe3a8');sphere.addColorStop(.55,'#e3b56d');sphere.addColorStop(1,'#92603a');c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fillStyle=sphere;c.fill();c.lineWidth=1.2;c.strokeStyle='#ffe7b4';c.stroke();
 const W=S.p.rhoP*M.G*Math.PI*S.p.d**3/6,B=S.p.rhoF*M.G*Math.PI*S.p.d**3/6,D=a.drag,m=Math.max(W,B,D,1e-30),maxLen=Math.min(h*.185,56);
 const fy=clamp(cy,top+maxLen+8,bottom-maxLen-8),fx1=left-9,fx2=right+9;
 // Common force scale and separate lanes avoid overlapping the particle or the other vectors.
 // A separate diagram origin stays in view even near the trajectory endpoints.
 line(c,fx1,fy,fx2,fy,'#a9c2bf50',.8,[3,4]);
 arrow(c,fx1,fy,W/m*maxLen,'#ffc184');arrow(c,fx2,fy,-B/m*maxLen,'#9bdadb');arrow(c,cx+(right-cx)*.7,fy,sign?-sign*D/m*maxLen:0,'#f4faf6');
 text(c,'W',fx1,fy+W/m*maxLen+9,{align:'center',color:'#ffc184',font:'700 10px system-ui'});
 text(c,'B',fx2,fy-B/m*maxLen-9,{align:'center',color:'#9bdadb',font:'700 10px system-ui'});
 text(c,'D',cx+(right-cx)*.7,fy+(sign?-sign*D/m*maxLen:0)+(sign<0?10:-10),{align:'center',color:'#fff',font:'700 10px system-ui'});
 text(c,sign>0?L('SEDIMENTAÇÃO','SETTLING'):sign<0?L('FLUTUAÇÃO','RISING'):L('EQUILÍBRIO NEUTRO','NEUTRAL EQUILIBRIUM'),12,h-10,{color:'#efc58c',font:'650 10px system-ui'});
 text(c,'g ↓',w-10,13,{align:'right',color:'#cde8df',font:'650 10px system-ui'});
}
function drawFrame(){
 const tm=S.fraction*duration,r=active?M.at(active,tm):null;
 $('liveTime').textContent=r?timeFmt(r.t):'—';$('livePosition').textContent=r?fmt(r.z)+' m':'—';$('liveSpeed').textContent=r?fmt(r.v)+' m/s':'—';$('liveDrag').textContent=r?fmt(r.drag)+' N':'—';const vol=Math.PI*S.p.d**3/6;$('liveWeight').textContent=fmt(S.p.rhoP*M.G*vol)+' N';$('liveBuoyancy').textContent=fmt(S.p.rhoF*M.G*vol)+' N';
 $('timeSlider').value=Math.round(S.fraction*1000);$('timeSlider').setAttribute('aria-valuetext',timeFmt(tm));$('timeSlider').disabled=!active;
 $('settlePlay').disabled=!active;$('settleReplay').disabled=!active;
 const wgt=S.p.rhoP*M.G*vol,buy=S.p.rhoF*M.G*vol,drag=r?.drag??0,dir=active?.dir??0,
 down=wgt+(dir<0?drag:0),up=buy+(dir>0?drag:0),forceMax=Math.max(down,up,1e-30);
 $('forceDown').style.width=(active?100*down/forceMax:0)+'%';$('forceUp').style.width=(active?100*up/forceMax:0)+'%';
 $('forceDownVal').textContent=active?fmt(down)+' N':'—';$('forceUpVal').textContent=active?fmt(up)+' N':'—';
 $('forceNetVal').textContent=active?fmt(down-up)+' N':'—';
 $('forceBalance').hidden=!active;
 const play=$('settlePlay'),paused=S.paused||S.fraction>=1,pt=paused?'Reproduzir':'Pausar',en=paused?'Play':'Pause',caption=I.t(pt,en);
 if(play.dataset.pt!==pt)play.dataset.pt=pt;if(play.dataset.en!==en)play.dataset.en=en;if(play.textContent!==caption)play.textContent=caption;if(play.getAttribute('aria-pressed')!==String(paused))play.setAttribute('aria-pressed',String(paused));
 drawParticle();drawVelocity();
}
window.addEventListener('lasci-language',e=>{S.lang=e.detail;syncInputs();render()});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');reduced.addEventListener('change',()=>{if(reduced.matches){S.paused=true;drawFrame();syncFrame()}});
for(const id of ['particleView','velocityChart','dragChart'])new ResizeObserver(()=>{if(id==='dragChart')drawDrag();else drawFrame()}).observe($(id));
function canAnimate(){return !!active&&!S.paused&&S.fraction<1&&S.visible&&!document.hidden}
function syncFrame(){if(canAnimate()){if(!raf){previous=0;raf=requestAnimationFrame(tick)}}else{if(raf)cancelAnimationFrame(raf);raf=0;previous=0}}
new IntersectionObserver(e=>{S.visible=e[0].isIntersecting;if(S.visible)drawFrame();syncFrame()}).observe($('particleView'));
document.addEventListener('visibilitychange',syncFrame);
function tick(now){raf=0;if(!canAnimate()){previous=0;return}const dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;S.fraction=Math.min(1,S.fraction+dt/9);drawFrame();if(canAnimate())raf=requestAnimationFrame(tick);else previous=0;}
syncInputs();calculate();syncFrame();
const settleInput=()=>({diameter_m:S.p.d,rho_particle_kg_m3:S.p.rhoP,rho_fluid_kg_m3:S.p.rhoF,viscosity_Pa_s:S.p.mu});
window.LaSCILabData={id:'settling',datasets:[
{id:'terminal',label:['Comparação de velocidades terminais','Terminal velocity comparison'],read:()=>solutions.map(r=>({...settleInput(),model:M.MODELS[r.id].name,selected:r.id===S.id,valid:r.valid,terminal_velocity_m_s:r.valid?r.v:null,Re:r.valid?r.re:null,drag_coefficient:r.valid?r.cd:null,t95_s:r.valid?r.t95:null,Archimedes:r.Ar}))},
{id:'velocity',label:['Série temporal de velocidade','Velocity time series'],read:()=>solutions.filter(r=>r.valid).flatMap(r=>Array.from({length:211},(_,j)=>{const time_s=duration*j/210;return {...settleInput(),model:M.MODELS[r.id].name,time_s,axial_velocity_m_s:M.at(r,time_s).v,terminal_velocity_m_s:r.v}}))},
{id:'drag',label:['Curvas de arrasto','Drag curves'],read:()=>{const {xmin}=dragPlotRange();return M.IDS.flatMap(id=>Array.from({length:191},(_,i)=>{const Re=10**(xmin+(Math.log10(M.MODELS[id].max)-xmin)*i/190);return {model:M.MODELS[id].name,Re,drag_coefficient:M.cd(id,Re)}}))}}]};
})();
