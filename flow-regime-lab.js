/* LaSCI interactive flow laboratory. Canvas illustration and maps rendered locally, without external dependencies. */
(()=>{
"use strict";
const I=window.LaSCII18n,M=window.FlowRegimeModel;
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
if(!M||!document.getElementById('regimeMap'))return;
const $=id=>document.getElementById(id);
const V=M.DOMAIN, F=M.FLUID, log=Math.log10, clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const state={orientation:'horizontal',gas:.5,liquid:.1,diameter:60,length:128,
 lang:I.lang,paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
 time:0,visible:false};
const names={
 SS:{pt:'Estratificado liso',en:'Smooth stratified',shortPt:['Estratificado','liso'],shortEn:['Smooth','stratified'],color:'#d3e9f3',edge:'#507b93',
 ptDesc:'A gravidade separa as fases: a água ocupa a parte inferior e o ar escoa acima de uma interface aproximadamente plana. A tensão interfacial é insuficiente para gerar ondas sustentadas.',
 enDesc:'Gravity separates the phases: water occupies the lower part and air flows above a nearly flat interface. Interfacial shear is insufficient to sustain waves.'},
 SW:{pt:'Estratificado ondulado',en:'Wavy stratified',shortPt:['Estratificado','ondulado'],shortEn:['Wavy','stratified'],color:'#a8d3e6',edge:'#396a8d',
 ptDesc:'A água permanece no fundo, mas o cisalhamento exercido pelo gás gera ondas que se deslocam ao longo da interface. A seção do tubo ainda não é bloqueada pelas ondas.',
 enDesc:'Water remains below, but shear from the gas generates waves that travel along the interface. Waves do not yet block the cross-section.'},
 I:{pt:'Intermitente (plug/slug)',en:'Intermittent (plug/slug)',shortPt:['Intermitente'],shortEn:['Intermittent'],color:'#f3d6a6',edge:'#9b6b32',
 ptDesc:'Bolsões alongados de gás alternam-se com tampões ou golfadas de líquido que ocupam a seção. O mapa clássico não diferencia plug de slug; a animação ilustra uma topologia intermitente.',
 enDesc:'Elongated gas pockets alternate with liquid plugs or slugs occupying the cross-section. The classical map groups plug and slug; the animation illustrates intermittent topology.'},
 A:{pt:'Anular',en:'Annular',shortPt:['Anular'],shortEn:['Annular'],color:'#d9d6ed',edge:'#726b9b',
 ptDesc:'Uma corrente contínua de ar percorre o núcleo e a água forma um filme junto à parede. Gotículas podem ser arrastadas no gás. No horizontal, o filme inferior tende a ser mais espesso.',
 enDesc:'A continuous gas core carries entrained droplets while liquid forms a wall film. In horizontal flow the bottom film is typically thicker.'},
 DB:{pt:'Bolhas dispersas',en:'Dispersed bubbles',shortPt:['Bolhas','dispersas'],shortEn:['Dispersed','bubbles'],color:'#bfe2cb',edge:'#468260',
 ptDesc:'A turbulência da fase líquida favorece a fragmentação e dispersão do gás em diversas pequenas bolhas transportadas pela água, que constitui a fase contínua.',
 enDesc:'Liquid turbulence promotes gas breakup and dispersion into many small bubbles carried by the continuous water phase.'},
 B:{pt:'Borbulhante',en:'Bubbly',shortPt:['Borbulhante'],shortEn:['Bubbly'],color:'#d3e9f3',edge:'#507b93',
 ptDesc:'Bolhas de ar distintas sobem imersas na fase líquida contínua. O deslizamento do gás em relação à água é uma característica essencial do escoamento vertical.',
 enDesc:'Distinct air bubbles rise within the continuous liquid phase. Gas slip relative to water is a defining feature of upward flow.'},
 S:{pt:'Golfadas (slug)',en:'Slug',shortPt:['Golfadas'],shortEn:['Slug'],color:'#f3d6a6',edge:'#9b6b32',
 ptDesc:'Bolhas de Taylor alongadas ocupam quase o diâmetro do tubo e são separadas por golfadas líquidas. A água forma um filme ao redor de cada bolha de Taylor.',
 enDesc:'Elongated Taylor bubbles occupy nearly the pipe diameter and are separated by liquid slugs. A liquid film surrounds each Taylor bubble.'},
 C:{pt:'Agitado (churn)',en:'Churn',shortPt:['Agitado','(churn)'],shortEn:['Churn'],color:'#edc1ac',edge:'#a45c45',
 ptDesc:'As estruturas alongadas perdem estabilidade; parcelas de água oscilam e bolsões de gás assumem formas irregulares, com intensa interação entre fases.',
 enDesc:'Elongated structures lose stability; liquid parcels oscillate and gas pockets become irregular, with vigorous phase interaction.'},
 NA:{pt:'Fora do domínio',en:'Outside scope',shortPt:['Fora do domínio'],shortEn:['Outside scope'],color:'#e4e7e5',edge:'#64746d',ptDesc:'Parâmetros fora do domínio deste experimento.',enDesc:'Parameters outside this experiment’s scope.'}
};
const map=$('regimeMap'),anim=$('flowAnimation');
const mapCtx=map.getContext('2d'),simCtx=anim.getContext('2d');
let cached={key:null,grid:null,candidates:{},labels:{}},mapGeometry=null,layout=null,lastFrame=0,raf=0,current={horizontal:null,vertical:null};
const range={gas:[V.gMin,V.gMax],liquid:[V.lMin,V.lMax]};
function localized(pt,en){return I.t(pt,en)}
function fmt(x,d=3){return numberFormatter(d).format(x)}
function inputNumber(x){return String(Number(x.toPrecision(4)))}
function toSlider(value,kind){const [a,b]=range[kind];return Math.round((log(value)-log(a))/(log(b)-log(a))*1000)}
function fromSlider(value,kind){const [a,b]=range[kind];return Number((10**(log(a)+(log(b)-log(a))*value/1000)).toPrecision(4))}
function syncInputs(){['gas','liquid'].forEach(k=>{$(k+'Slider').value=toSlider(state[k],k);$(k+'Input').value=inputNumber(state[k]);$(k+'Slider').setAttribute('aria-valuetext',fmt(state[k])+' m/s')});$('diameter').value=String(state.diameter);$('lengthRatio').value=String(state.length);$('horizontalMode').setAttribute('aria-pressed',String(state.orientation==='horizontal'));$('verticalMode').setAttribute('aria-pressed',String(state.orientation==='vertical'))}
function setVelocities(jg,jl,update=true){state.gas=Number(clamp(jg,V.gMin,V.gMax).toPrecision(4));state.liquid=Number(clamp(jl,V.lMin,V.lMax).toPrecision(4));if(update){syncInputs();refresh()}}
function fit(canvas,ctx){
 const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height)),dpr=Math.min(window.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);return {w,h};
}
function makeGrid(){
 const key=[state.orientation,state.diameter,state.orientation==='vertical'?state.length:0].join(':');
 if(cached.key===key)return false;
 const nx=260,ny=190,grid=new Array(nx*ny),ids=M.order[state.orientation];
 const jg=x=>10**(log(V.gMin)+(log(V.gMax)-log(V.gMin))*x);
 const jl=y=>10**(log(V.lMax)-(log(V.lMax)-log(V.lMin))*y);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)grid[j*nx+i]=M.calculate(state.orientation,jg((i+.5)/nx),jl((j+.5)/ny),state.diameter,state.length).id;
 // Manhattan distance to nearest cell in another regime or outer edge, used for stable label placement and presets.
 const dist=new Float64Array(nx*ny);dist.fill(nx+ny);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,c=grid[k];if(i===0||j===0||i===nx-1||j===ny-1||grid[k-1]!==c||grid[k+1]!==c||grid[k-nx]!==c||grid[k+nx]!==c)dist[k]=0;
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(i)dist[k]=Math.min(dist[k],dist[k-1]+1);if(j)dist[k]=Math.min(dist[k],dist[k-nx]+1)}
 for(let j=ny-1;j>=0;j--)for(let i=nx-1;i>=0;i--){const k=j*nx+i;if(i<nx-1)dist[k]=Math.min(dist[k],dist[k+1]+1);if(j<ny-1)dist[k]=Math.min(dist[k],dist[k+nx]+1)}
 const labels={},candidates={};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,id=grid[k];if(!labels[id]||dist[k]>labels[id].d){labels[id]={i,j,d:dist[k]};candidates[id]=[jg((i+.5)/nx),jl((j+.5)/ny)]}
 }
 const raster=document.createElement('canvas');raster.width=nx;raster.height=ny;const rc=raster.getContext('2d');
 const colors={};for(const id of Object.keys(names))colors[id]=names[id].color;
 for(let j=0;j<ny;j++){let i=0;while(i<nx){const id=grid[j*nx+i];let end=i+1;while(end<nx&&grid[j*nx+end]===id)end++;rc.fillStyle=colors[id]||colors.NA;rc.fillRect(i,j,end-i,1);i=end}}
 cached={key,grid,nx,ny,raster,labels,candidates,ids};return true;
}
function renderMap(){
 const {w,h}=fit(map,mapCtx),c=mapCtx;
 if(w<70||h<70)return;
 const compact=w<405,left=compact?43:60,right=14,top=22,bottom=compact?45:54,pw=w-left-right,ph=h-top-bottom;
 if(pw<=0||ph<=0)return;
 mapGeometry={left,top,pw,ph,w,h};
 const xp=x=>left+(log(x)-log(V.gMin))/(log(V.gMax)-log(V.gMin))*pw;
 const yp=y=>top+(log(V.lMax)-log(y))/(log(V.lMax)-log(V.lMin))*ph;
 c.clearRect(0,0,w,h);c.fillStyle='#fbfdfa';c.fillRect(0,0,w,h);
 c.save();c.beginPath();c.rect(left,top,pw,ph);c.clip();
 c.imageSmoothingEnabled=false;c.drawImage(cached.raster,left,top,pw,ph);c.imageSmoothingEnabled=true;
 // Main and minor logarithmic grid lines, plus boundaries from classified cells.
 c.lineWidth=.6;
 for(let de=-2;de<=2;de++)for(let k=1;k<=9;k++){const v=k*10**de;if(v<V.gMin||v>V.gMax)continue;c.strokeStyle=k===1?'#42625763':'#42625722';c.beginPath();c.moveTo(xp(v),top);c.lineTo(xp(v),top+ph);c.stroke()}
 for(let de=-2;de<=1;de++)for(let k=1;k<=9;k++){const v=k*10**de;if(v<V.lMin||v>V.lMax)continue;c.strokeStyle=k===1?'#42625763':'#42625722';c.beginPath();c.moveTo(left,yp(v));c.lineTo(left+pw,yp(v));c.stroke()}
 const {nx,ny,grid}=cached,dx=pw/nx,dy=ph/ny;c.strokeStyle='#385a55';c.lineWidth=.85;c.beginPath();
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i,id=grid[k];
  if(i+1<nx&&id!==grid[k+1]){c.moveTo(left+(i+1)*dx,top+j*dy);c.lineTo(left+(i+1)*dx,top+(j+1)*dy)}
  if(j+1<ny&&id!==grid[k+nx]){c.moveTo(left+i*dx,top+(j+1)*dy);c.lineTo(left+(i+1)*dx,top+(j+1)*dy)}
 }c.stroke();
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#20433f';
 for(const [id,loc] of Object.entries(cached.labels)){
  if(loc.d<2)continue;let lines=compact||loc.d<8?[id]:(I.lang==='pt'?names[id].shortPt:I.lang==='en'?names[id].shortEn:I.t(names[id].shortPt.join(' '),names[id].shortEn.join(' ')).split(/\s+/));
  const font=compact?10:12;c.font='700 '+font+'px system-ui,sans-serif';
  let xx=left+(loc.i+.5)*dx, yy=top+(loc.j+.5)*dy;
  // Keep the representative point marker from obscuring its region label when space permits.
  if(Math.hypot(xx-xp(state.gas),yy-yp(state.liquid))<21 && loc.d*dy>17) yy+=yy+23<top+ph?21:-21;
  if(lines.some(l=>c.measureText(l).width>Math.max(14,loc.d*dx*2.2)))lines=[id];
  for(let n=0;n<lines.length;n++){let y=yy+(n-(lines.length-1)/2)*(font+2);c.lineWidth=3;c.strokeStyle='#ffffff7d';c.strokeText(lines[n],xx,y);c.fillText(lines[n],xx,y)}
 }
 const x=xp(state.gas),y=yp(state.liquid);
 c.strokeStyle='#174a50ba';c.lineWidth=1.1;c.setLineDash([4,4]);c.beginPath();c.moveTo(left,y);c.lineTo(left+pw,y);c.moveTo(x,top);c.lineTo(x,top+ph);c.stroke();c.setLineDash([]);
 c.shadowColor='#183b3b45';c.shadowBlur=4;c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fillStyle='#fff';c.fill();c.shadowBlur=0;c.lineWidth=2.2;c.strokeStyle='#183f45';c.stroke();c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle='#c2652e';c.fill();
 c.restore();
 c.strokeStyle='#3e6a61';c.lineWidth=1.2;c.strokeRect(left,top,pw,ph);
 c.fillStyle='#355d57';c.font=(compact?10:11)+'px system-ui,sans-serif';c.textBaseline='top';c.textAlign='center';
 for(const v of [.01,.1,1,10,100])c.fillText(fmt(v),xp(v),top+ph+7);
 c.textAlign='right';c.textBaseline='middle';
 for(const v of [.01,.1,1,10,20])c.fillText(fmt(v),left-6,yp(v));
 // Canvas cannot render HTML subscripts: measure and draw each part at its own baseline.
 const axisSize=compact?10:12,axisFont='650 '+axisSize+'px system-ui,sans-serif',
 subFont='650 '+Math.round(axisSize*.72)+'px system-ui,sans-serif';
 function axisLabel(sub,suffix,x,y){
  c.save();c.translate(x,y);c.textAlign='left';c.textBaseline='alphabetic';
  c.font=axisFont;const jWidth=c.measureText('J').width,suffixWidth=c.measureText(suffix).width;
  c.font=subFont;const subWidth=c.measureText(sub).width;
  let start=-(jWidth+subWidth+suffixWidth)/2;
  c.font=axisFont;c.fillText('J',start,0);
  c.font=subFont;c.fillText(sub,start+jWidth,axisSize*.27);
  c.font=axisFont;c.fillText(suffix,start+jWidth+subWidth,0);c.restore();
 }
 axisLabel('G',localized(' · Ar (m/s)',' · Air (m/s)'),left+pw/2,h-10);
 c.save();c.translate(compact?11:14,top+ph/2);c.rotate(-Math.PI/2);
 axisLabel('L',localized(' · Água (m/s)',' · Water (m/s)'),0,0);c.restore();
}
const rr=(ctx,x,y,w,h,r)=>{r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath()};
const frac=x=>x-Math.floor(x);
function rnd(seed){return frac(Math.sin(seed*12.9898+78.233)*43758.5453123)}
function arrow(ctx,x1,y1,x2,y2,color,sz=6){
 const a=Math.atan2(y2-y1,x2-x1);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-sz*Math.cos(a-.5),y2-sz*Math.sin(a-.5));ctx.lineTo(x2-sz*Math.cos(a+.5),y2-sz*Math.sin(a+.5));ctx.closePath();ctx.fill();
}
// Qualitative, advected level-set illustrations. Signed phase fields are blended,
// not the rendered pictures: interfaces grow, connect and break up without ghosting.
// They are deliberately independent of the steady-state regime classifier.
const fieldCanvas=document.createElement('canvas'),fieldCtx=fieldCanvas.getContext('2d');
let visual=null,fieldBuffer=null,combined=null,scratch=null;
const CAP=.19, clampField=v=>clamp(v,-CAP,CAP);
function retargetVisual(){
 const r=current[state.orientation];if(!r)return;
 const target={id:r.id,h:clamp(r.h??.5,.035,.965),gas:state.gas,liquid:state.liquid};
 if(!visual||visual.orientation!==state.orientation||state.paused){
  visual={orientation:state.orientation,weights:{[r.id]:1},target,h:target.h,gas:target.gas,liquid:target.liquid,phase:visual?.phase??0};
 }else visual.target=target;
}
function advanceVisual(dt){
 if(!visual)return;
 const t=visual.target,a=1-Math.exp(-dt/0.32),b=1-Math.exp(-dt/0.48);
 for(const id of Object.keys(visual.weights)){
  visual.weights[id]*=1-b;
  if(visual.weights[id]<.0005)delete visual.weights[id];
 }
 visual.weights[t.id]=(visual.weights[t.id]||0)+b;
 const sum=Object.values(visual.weights).reduce((s,v)=>s+v,0);
 for(const id of Object.keys(visual.weights))visual.weights[id]/=sum;
 visual.h+=(t.h-visual.h)*a;
 visual.gas=Math.exp(Math.log(visual.gas)+(Math.log(t.gas)-Math.log(visual.gas))*a);
 visual.liquid=Math.exp(Math.log(visual.liquid)+(Math.log(t.liquid)-Math.log(visual.liquid))*a);
 // A bounded aesthetic speed in pipe diameters per second, not a physical timescale.
 visual.phase+=dt*(.26+.30*Math.log10(1+10*visual.gas)+.21*Math.log10(1+8*visual.liquid));
}
function buildField(out,id,nx,ny,aspect,v,time){
 const vertical=v.orientation==='vertical',dx=aspect/nx,dy=1/ny,phase=v.phase;
 out.fill(-CAP);
 function shape(cx,cy,rx,ry,kind='ellipse',seed=0,subtract=false){
  const pad=CAP+.06,ix0=Math.max(0,Math.floor((cx-rx-pad)/dx)),ix1=Math.min(nx-1,Math.ceil((cx+rx+pad)/dx));
  const iy0=Math.max(0,Math.floor((cy-ry-pad+.5)/dy)),iy1=Math.min(ny-1,Math.ceil((cy+ry+pad+.5)/dy));
  for(let j=iy0;j<=iy1;j++){
   const y=(j+.5)*dy-.5-cy;
   for(let i=ix0;i<=ix1;i++){
    const x=(i+.5)*dx-cx;
    let d;
    if(kind==='capsule'){
     // Taylor bubbles have a rounded leading nose, flatter trailing end and a liquid film.
     const nose=ry*(x>0?1.0:.54),ax=Math.max(0,Math.abs(x)-(rx-nose));
     const ratio=Math.sqrt((ax/nose)**2+(y/ry)**2);
     d=(1-ratio)*ry;
    }else{
     const xx=x/rx,yy=y/ry,rr=Math.sqrt(xx*xx+yy*yy);
     let contour=1;
     if(kind==='churn'){
      const angle=Math.atan2(yy,xx);
      contour+=.19*Math.sin(3*angle+seed+time*2.1)+.10*Math.sin(5*angle-time*1.5+seed);
     }
     d=(contour-rr)*Math.min(rx,ry);
    }
    const k=j*nx+i;
    out[k]=subtract?Math.min(out[k],clampField(-d)):Math.max(out[k],clampField(d));
   }
  }
 }
 // Stable spatial indices keep individual bubbles coherent as they enter and leave the pipe.
 function train(spacing,offset,fn){
  const first=Math.floor((-offset-phase)/spacing)-2,last=Math.ceil((aspect-offset-phase)/spacing)+2;
  for(let i=first;i<=last;i++)fn(i,i*spacing+offset+phase);
 }
 if(id==='SS'||id==='SW'){
  const level=.5-v.h;
  const amp=id==='SW'?Math.min(.125,.50*Math.min(v.h,1-v.h)):.003;
  for(let i=0;i<nx;i++){
   const u=(i+.5)*dx-phase;
   const wave=amp*(.72*Math.sin(u*6.0)+.22*Math.sin(u*11.4+.8)+.06*Math.sin(u*20.1-time*1.7));
   for(let j=0;j<ny;j++)out[j*nx+i]=clampField(level+wave-((j+.5)*dy-.5));
  }
 }else if(id==='A'){
  const film=.075+.055*clamp(log(1+v.liquid)/log(21),0,1),bottom=vertical?film:film*1.65;
  for(let i=0;i<nx;i++){
   const u=(i+.5)*dx-phase*1.15;
   const top=-.5+film+.020*Math.sin(u*10)+.009*Math.sin(u*24+.6);
   const low=.5-bottom-.026*Math.sin(u*8.8+1.2)-.012*Math.sin(u*19);
   for(let j=0;j<ny;j++){const y=(j+.5)*dy-.5;out[j*nx+i]=clampField(Math.min(y-top,low-y))}
  }
  // Small entrained droplets, advected faster than the waves.
  for(let lane=0;lane<3;lane++){
   const stride=.30,drift=phase*1.7;
   for(let k=Math.floor(-drift/stride)-2;k<Math.ceil((aspect-drift)/stride)+2;k++){
    const seed=k*11+lane*143;
    shape(k*stride+drift+rnd(seed)*stride,(lane-1)*.18+(rnd(seed+6)-.5)*.09,.018+.014*rnd(seed+1),.011+.013*rnd(seed+2),'ellipse',0,true);
   }
  }
 }else if(id==='I'||id==='S'){
  const slug=id==='S',spacing=2.1;
  train(spacing,0,(i,x)=>{
   const seed=i*17,rx=.62+.16*rnd(seed+2),ry=slug?.38+.025*rnd(seed+3):.28+.035*rnd(seed+3);
   const y=slug?.024*Math.sin(time*1.7+i):-.5+ry+.055;
   shape(x,y,rx,ry,'capsule',seed);
   for(let k=0;k<4;k++){
    const s=seed*3+k*7;
    shape(x-rx-.10-rnd(s)*.24,(rnd(s+1)-.5)*.56,.027+.022*rnd(s+2),.021+.018*rnd(s+3));
   }
  });
 }else if(id==='C'){
  train(1.02,.15,(i,x)=>{
   const seed=i*19,cy=.10*Math.sin(time*1.9+i*1.5);
   shape(x,cy,.29+.20*rnd(seed+9),.22+.10*rnd(seed+2),'churn',i*1.7);
   shape(x-.39,-cy*.6,.075+.045*rnd(seed+5),.05+.04*rnd(seed+3),'churn',i);
  });
  for(let lane=0;lane<3;lane++)train(.53,lane*.12,(i,x)=>{
   const k=i*13+lane*53;
   shape(x+.14*rnd(k),(lane-1)*.25+.07*Math.sin(time*2+i),.037+.025*rnd(k+5),.026+.015*rnd(k+6));
  });
 }else if(id==='B'||id==='DB'){
  const dense=id==='DB',lanes=dense?7:4,stride=dense?.35:.65;
  for(let lane=0;lane<lanes;lane++)train(stride,lane*.19,(i,x)=>{
   const k=i*37+lane*101,rr=dense?.018+.019*rnd(k+5):.043+.032*rnd(k+5);
   let y=(lane/(lanes-1)-.5)*.73+(rnd(k+2)-.5)*.105+.016*Math.sin(time*2+i*1.6+lane);
   if(!vertical)y-=.04;
   const stretch=dense?1.14:1.25+.17*Math.sin(time*1.4+i);
   shape(x+(rnd(k+4)-.5)*stride*.8,y,rr*stretch,rr);
  });
 }
}
function paintPhase(l,diam){
 const aspect=l/diam,ny=70,nx=Math.max(70,Math.min(410,Math.round(aspect*ny)));
 if(!fieldBuffer||fieldCanvas.width!==nx||fieldCanvas.height!==ny){
  fieldCanvas.width=nx;fieldCanvas.height=ny;
  fieldBuffer=fieldCtx.createImageData(nx,ny);combined=new Float32Array(nx*ny);scratch=new Float32Array(nx*ny);
 }
 combined.fill(0);
 // Interpolate signed fields; the visible interface is always a single zero contour.
 // Pure phases do not cross-fade. Rapid control changes retain the current mixture.
 for(const [id,weight] of Object.entries(visual.weights)){
  buildField(scratch,id,nx,ny,aspect,visual,state.time);
  for(let i=0;i<combined.length;i++)combined[i]+=weight*scratch[i];
 }
 const image=fieldBuffer.data,aa=.009;
 for(let j=0;j<ny;j++){
  const y=(j+.5)/ny,light=Math.sin(Math.PI*y),wallLight=Math.exp(-(((y-.10)*8)**2));
  for(let i=0;i<nx;i++){
   const k=j*nx+i,p=k*4,d=combined[k],gas=clamp(.5+d/(2*aa),0,1);
   // Restrained optical depth and thin highlights at the moving air–water interface.
   const rim=Math.exp(-Math.abs(d)*95),shine=2.5*Math.sin(i*.075-visual.phase*4+j*.13);
   const wr=20+20*light+9*wallLight+shine,wg=107+43*light+12*wallLight+shine,wb=151+42*light+9*wallLight;
   const ar=183+30*light+10*wallLight,ag=213+23*light,ab=213+22*light;
   image[p]=wr*(1-gas)+ar*gas+rim*24;
   image[p+1]=wg*(1-gas)+ag*gas+rim*16;
   image[p+2]=wb*(1-gas)+ab*gas+rim*12;image[p+3]=255;
  }
 }
 fieldCtx.putImageData(fieldBuffer,0,0);
}
function drawSim(){
 const {w,h}=fit(anim,simCtx),c=simCtx;if(w<60||h<60||!visual)return;
 const vertical=state.orientation==='vertical';
 const l=vertical?Math.max(80,h-90):Math.max(80,w-64),diam=Math.min(vertical?Math.min(w*.24,h*.22):h*.35,vertical?85:130),half=diam/2;
 const x0=-l/2,y0=-half,x1=l/2;
 c.clearRect(0,0,w,h);
 const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#173f46');bg.addColorStop(1,'#0e3039');c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.strokeStyle='#e2f6f00b';c.lineWidth=1;
 for(let x=16;x<w;x+=28){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
 for(let y=16;y<h;y+=28){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
 paintPhase(l,diam);
 c.save();c.translate(w/2,h/2);if(vertical)c.rotate(-Math.PI/2);
 rr(c,x0-7,y0-7,l+14,diam+14,12);c.fillStyle='#092c33';c.shadowColor='#071a2188';c.shadowBlur=8;c.fill();c.shadowBlur=0;c.strokeStyle='#9ac3c3';c.lineWidth=1.6;c.stroke();
 c.save();rr(c,x0,y0,l,diam,5);c.clip();
 c.imageSmoothingEnabled=true;c.drawImage(fieldCanvas,x0,y0,l,diam);
 // Subtle glass shading, keeping the air/liquid boundaries clear.
 const glass=c.createLinearGradient(0,y0,0,y0+diam);
 glass.addColorStop(0,'#081f3834');glass.addColorStop(.10,'#ffffff12');glass.addColorStop(.35,'#ffffff00');glass.addColorStop(.84,'#ffffff00');glass.addColorStop(1,'#071b353a');
 c.fillStyle=glass;c.fillRect(x0,y0,l,diam);c.restore();
 rr(c,x0,y0,l,diam,5);c.strokeStyle='#b9dddc';c.lineWidth=1.2;c.stroke();
 c.strokeStyle='#e5efee55';c.lineWidth=1.8;c.beginPath();c.moveTo(x0+8,y0+2);c.lineTo(x1-8,y0+2);c.stroke();
 arrow(c,x0+12,y0-20,x0+52,y0-20,'#e8be83');c.restore();
 c.font='650 11px system-ui,sans-serif';c.fillStyle='#edcb90';c.textAlign='left';c.fillText(localized('ESCOAMENTO','FLOW'),14,20);
 c.font='11px system-ui,sans-serif';c.fillStyle='#d7eee7';c.textAlign='left';c.fillText(vertical?'90° ↑':'0° →',14,h-13);
 c.textAlign='right';c.fillText(localized('Gravidade','Gravity'),w-25,20);arrow(c,w-14,14,w-14,42,'#d7eee7',5);c.fillStyle='#d7eee7';c.fillText('g',w-25,43);
}
function renderLegend(){
 const container=$('regimeLegend');container.replaceChildren();
 for (const id of cached.ids){
  const button=document.createElement('button');button.type='button';button.dataset.regime=id;const swatch=document.createElement('i');swatch.className='lab-legend-swatch';swatch.style.backgroundColor=names[id].color;swatch.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=I.pair(names[id]);button.append(swatch,label);
  button.setAttribute('aria-pressed',String(current[state.orientation].id===id));button.setAttribute('aria-label',I.format('Explorar exemplo de {0}','Explore example of {0}',[I.pair(names[id])]));button.disabled=!cached.candidates[id];
  button.addEventListener('click',()=>{const q=cached.candidates[id];if(q)setVelocities(q[0],q[1])});
  container.append(button)
 }
}
function renderStatus(){
 const r=current[state.orientation],name=names[r.id]||names.NA;
 $('mapModel').textContent=state.orientation==='horizontal'?'Taitel & Dukler (1976)':'Taitel et al. (1980)';
 $('regimeName').textContent=I.pair(name);$('regimeDot').style.backgroundColor=name.color;$('regimeDescription').textContent=I.t(name.ptDesc,name.enDesc);
 $('resultOrientation').textContent=state.orientation==='horizontal'?localized('Horizontal · 0°','Horizontal · 0°'):localized('Vertical ascendente · 90°','Upward vertical · 90°');
 $('horizontalResult').textContent=I.pair(names[current.horizontal.id]);$('verticalResult').textContent=I.pair(names[current.vertical.id]);
 $('compareHorizontal').classList.toggle('active',state.orientation==='horizontal');$('compareVertical').classList.toggle('active',state.orientation==='vertical');
 $('mixtureValue').textContent=fmt(state.gas+state.liquid,4)+' m/s';$('gasFraction').textContent=fmt(100*state.gas/(state.gas+state.liquid),4)+' %';
 $('transitionWarning').hidden=!M.nearTransition(state.orientation,state.gas,state.liquid,state.diameter,state.length);
 const pause=$('motionToggle');pause.dataset.pt=state.paused?'Reproduzir':'Pausar';pause.dataset.en=state.paused?'Play':'Pause';pause.textContent=I.t(pause.dataset.pt,pause.dataset.en);pause.setAttribute('aria-pressed',String(state.paused));$('motionStatus').textContent=state.paused?localized('Animação pausada','Animation paused'):localized('Animação esquemática','Schematic animation');
 for(const b of $('regimeLegend').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.regime===r.id));
}
function refresh(){
 current.horizontal=M.calculate('horizontal',state.gas,state.liquid,state.diameter,state.length);
 current.vertical=M.calculate('vertical',state.gas,state.liquid,state.diameter,state.length);
 if(makeGrid())renderLegend();
 retargetVisual();renderStatus();renderMap();drawSim();
}
for(const kind of ['gas','liquid']){
 const slider=$(kind+'Slider'),input=$(kind+'Input');
 slider.addEventListener('input',()=>{state[kind]=fromSlider(Number(slider.value),kind);syncInputs();refresh()});
 input.addEventListener('input',()=>{let val=Number(input.value);if(input.value.trim()!==''&&Number.isFinite(val)&&val>=range[kind][0]&&val<=range[kind][1]){
  state[kind]=val;slider.value=toSlider(val,kind);slider.setAttribute('aria-valuetext',fmt(val)+' m/s');refresh()
 }});
 input.addEventListener('change',()=>{let val=Number(input.value);if(input.value.trim()!==''&&Number.isFinite(val))state[kind]=clamp(val,...range[kind]);syncInputs();refresh()});
}
for(const dir of ['horizontal','vertical'])$(dir+'Mode').addEventListener('click',()=>{state.orientation=dir;syncInputs();refresh()});
$('diameter').addEventListener('change',()=>{state.diameter=Number($('diameter').value);refresh()});
$('lengthRatio').addEventListener('change',()=>{state.length=Number($('lengthRatio').value);refresh()});
$('resetLab').addEventListener('click',()=>{Object.assign(state,{orientation:'horizontal',gas:.5,liquid:.1,diameter:60,length:128,time:0});visual=null;syncInputs();refresh()});
$('motionToggle').addEventListener('click',()=>{state.paused=!state.paused;renderStatus();drawSim();syncFrame()});
function mapPick(e){
 if(!mapGeometry)return;const rect=map.getBoundingClientRect(),{left,top,pw,ph}=mapGeometry;
 const x=e.clientX-rect.left,y=e.clientY-rect.top;
 if(x<left||x>left+pw||y<top||y>top+ph)return;
 setVelocities(10**(log(V.gMin)+(log(V.gMax)-log(V.gMin))*(x-left)/pw),10**(log(V.lMax)-(log(V.lMax)-log(V.lMin))*(y-top)/ph));
}
map.addEventListener('pointerup',mapPick);
map.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===1)mapPick(e)});
document.querySelectorAll('[data-explore]').forEach(b=>b.addEventListener('click',()=>{
 if(b.dataset.explore==='gas-sweep'){state.orientation='horizontal';state.gas=.5;state.liquid=.03}
 if(b.dataset.explore==='compare'){state.orientation='horizontal';state.gas=.5;state.liquid=.1}
 if(b.dataset.explore==='length'){state.orientation='vertical';state.gas=1.1;state.liquid=.4;state.length=32}
 syncInputs();refresh();$('work-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}));
window.addEventListener('lasci-language',e=>{state.lang=e.detail;renderLegend();syncInputs();refresh()});
const motion=matchMedia('(prefers-reduced-motion: reduce)');motion.addEventListener('change',()=>{if(motion.matches){state.paused=true;renderStatus();drawSim();syncFrame()}});
new ResizeObserver(()=>{renderMap();drawSim()}).observe(map);
new ResizeObserver(drawSim).observe(anim);
function canAnimate(){return !state.paused&&state.visible&&!document.hidden}
function syncFrame(){if(canAnimate()){if(!raf){lastFrame=0;raf=requestAnimationFrame(frame)}}else{if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0}}
new IntersectionObserver(e=>{state.visible=e[0].isIntersecting;if(state.visible)drawSim();syncFrame()}).observe(anim);
document.addEventListener('visibilitychange',syncFrame);
function frame(now){raf=0;if(!canAnimate()){lastFrame=0;return}const dt=lastFrame?Math.min(.06,(now-lastFrame)/1000):0;lastFrame=now;state.time+=dt;advanceVisual(dt);drawSim();raf=requestAnimationFrame(frame)}
syncInputs();refresh();syncFrame();
window.LaSCILabData={id:'two-phase',datasets:[
{id:'condition',label:['Condição de operação','Operating point'],read:()=>['horizontal','vertical'].map(o=>{const r=current[o];return {orientation:o,J_G_m_s:state.gas,J_L_m_s:state.liquid,D_mm:state.diameter,L_over_D:state.length,regime_code:r?.id,h_over_D:r?.h,liquid_area_fraction:r?.liquidArea,Re_G:r?.reG,Re_L:r?.reL}})},
{id:'map',label:['Malha do mapa de regimes','Regime map grid'],read:()=>{makeGrid();const {grid,nx,ny}=cached;return grid.map((regime_code,k)=>({orientation:state.orientation,D_mm:state.diameter,L_over_D:state.length,J_G_m_s:10**(log(V.gMin)+(log(V.gMax)-log(V.gMin))*((k%nx+.5)/nx)),J_L_m_s:10**(log(V.lMax)-(log(V.lMax)-log(V.lMin))*((Math.floor(k/nx)+.5)/ny)),regime_code}))}}]};
})();
