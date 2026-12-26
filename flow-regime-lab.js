/* LaSCI interactive flow laboratory. Canvas illustration and maps rendered locally, without external dependencies. */
(()=>{
"use strict";
const M=window.FlowRegimeModel;
if(!M||!document.getElementById('regimeMap'))return;
const $=id=>document.getElementById(id);
const V=M.DOMAIN, F=M.FLUID, log=Math.log10, clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const state={orientation:'horizontal',gas:.5,liquid:.1,diameter:60,length:128,
 lang:document.documentElement.lang==='en'?'en':'pt',paused:matchMedia('(prefers-reduced-motion: reduce)').matches,
 time:0,visible:true};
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
let cached={key:null,grid:null,candidates:{},labels:{}},mapGeometry=null,layout=null,lastFrame=0,current={horizontal:null,vertical:null};
const range={gas:[V.gMin,V.gMax],liquid:[V.lMin,V.lMax]};
function localized(pt,en){return state.lang==='en'?en:pt}
function fmt(x,d=3){return new Intl.NumberFormat(state.lang==='en'?'en-US':'pt-BR',{maximumSignificantDigits:d}).format(x)}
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
  if(loc.d<2)continue;let lines=compact||loc.d<8?[id]:names[id][state.lang==='en'?'shortEn':'shortPt'];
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
 c.font='650 '+(compact?10:12)+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='alphabetic';
 c.fillText(localized('J_G · Ar (m/s)','J_G · Air (m/s)'),left+pw/2,h-10);
 c.save();c.translate(compact?11:14,top+ph/2);c.rotate(-Math.PI/2);c.fillText(localized('J_L · Água (m/s)','J_L · Water (m/s)'),0,0);c.restore();
}
const rr=(ctx,x,y,w,h,r)=>{r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath()};
function pathFill(ctx,coords,fill,outline=null){
 ctx.beginPath();ctx.moveTo(coords[0][0],coords[0][1]);for(let i=1;i<coords.length;i++)ctx.lineTo(coords[i][0],coords[i][1]);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(outline){ctx.strokeStyle=outline;ctx.lineWidth=1.25;ctx.stroke()}
}
const frac=x=>x-Math.floor(x);
function rnd(seed){return frac(Math.sin(seed*12.9898+78.233)*43758.5453123)}
function arrow(ctx,x1,y1,x2,y2,color,sz=6){
 const a=Math.atan2(y2-y1,x2-x1);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-sz*Math.cos(a-.5),y2-sz*Math.sin(a-.5));ctx.lineTo(x2-sz*Math.cos(a+.5),y2-sz*Math.sin(a+.5));ctx.closePath();ctx.fill();
}
function ellipse(ctx,x,y,rx,ry,fill,stroke){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke()}
}
function drawSim(){
 const {w,h}=fit(anim,simCtx),c=simCtx;if(w<60||h<60)return;
 const vertical=state.orientation==='vertical',r=current[state.orientation];if(!r)return;const id=r.id,t=state.time;
 const l=vertical?Math.max(80,h-90):Math.max(80,w-64),diam=Math.min(vertical?Math.min(w*.24,h*.22):h*.35,vertical?85:130),half=diam/2;
 const x0=-l/2,x1=l/2,y0=-half,y1=half;
 // animation speed is qualitative and log-scaled; avoids claiming real residence time, size or void fraction.
 const phaseSpeed=18+17*Math.log10(1+state.gas*10)+12*Math.log10(1+state.liquid*8);
 c.clearRect(0,0,w,h);c.fillStyle='#153e44';c.fillRect(0,0,w,h);
 c.strokeStyle='#e2f6f00b';c.lineWidth=1;
 for(let x=16;x<w;x+=28){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
 for(let y=16;y<h;y+=28){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
 c.save();c.translate(w/2,h/2);if(vertical)c.rotate(-Math.PI/2);
 const air='#dcefed',airStroke='#f5fffb',water=c.createLinearGradient(0,y0,0,y1);water.addColorStop(0,'#61b8d3');water.addColorStop(.55,'#2b94bf');water.addColorStop(1,'#14648a');
 rr(c,x0-7,y0-7,l+14,diam+14,12);c.fillStyle='#092c33';c.fill();c.strokeStyle='#a4d6cf';c.lineWidth=2;c.stroke();
 c.save();rr(c,x0,y0,l,diam,5);c.clip();c.fillStyle=water;c.fillRect(x0,y0,l,diam);
 const moving=(i,spacing,speed,offset=0)=>x0+frac((i*spacing+speed*t+offset)/(l+spacing))*(l+spacing)-spacing/2;
 if(id==='SS'||id==='SW'){
   const layer=clamp(r.h??.5,.035,.965),level=y1-diam*layer;
   const amp=id==='SW'?Math.min(diam*.11,diam*Math.min(layer,1-layer)*.6):0;
   c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y0);
   for(let i=80;i>=0;i--){let x=x0+l*i/80;let q=amp*(.72*Math.sin(x/21-t*2.6)+.28*Math.sin(x/8-t*3.6));c.lineTo(x,level+q)}
   c.lineTo(x0,y0);c.closePath();c.fillStyle=air;c.fill();
   c.beginPath();for(let i=0;i<=80;i++){let x=x0+l*i/80,yy=level+amp*(.72*Math.sin(x/21-t*2.6)+.28*Math.sin(x/8-t*3.6));if(i===0)c.moveTo(x,yy);else c.lineTo(x,yy)}c.strokeStyle=airStroke;c.lineWidth=1.5;c.stroke();
   for(let i=0;i<5;i++){
    const x=moving(i,l/5,phaseSpeed);
    if(level-y0>11)arrow(c,x-10,(level+y0)/2,x+8,(level+y0)/2,'#78a49f',4);
    if(y1-level>11)arrow(c,x-10,(level+y1)/2,x+8,(level+y1)/2,'#b1eaf5',4)
   }
 }else if(id==='A'){
   const film=diam*(.09+.05*clamp(log(1+state.liquid)/log(21),0,1)),bottomFilm=vertical?film:film*1.6;
   const pts=[];for(let i=0;i<=80;i++){let x=x0+l*i/80,y=y0+film+diam*.025*Math.sin(x/13-t*4);pts.push([x,y])}
   for(let i=80;i>=0;i--){let x=x0+l*i/80,y=y1-bottomFilm+diam*.03*Math.sin(x/17-t*3.8+1);pts.push([x,y])}
   pathFill(c,pts,air,airStroke);
   for(let i=0;i<35;i++){const x=moving(i,l/35,phaseSpeed*2,rnd(i+21)*32),y=y0+film+4+rnd(i+11)*(diam-film-bottomFilm-8);ellipse(c,x,y,1.2+2*rnd(i+2),1+1.5*rnd(i+8),'#439dc2',null)}
   for(let i=0;i<5;i++){let x=moving(i,l/5,phaseSpeed*1.8);arrow(c,x-12,0,x+11,0,'#679d96',5)}
 }else if(id==='I'||id==='S'){
   const spacing=id==='S'?diam*2.20:diam*2.1,rx=diam*(id==='S'?.72:.75),ry=diam*(id==='S'?.39:.28);
   const y=id==='S'?0:y0+ry+diam*.08;
   for(let i=-1;i<Math.ceil(l/spacing)+3;i++){
    const x=x0+i*spacing+(phaseSpeed*t)%spacing;
    rr(c,x-rx,y-ry,rx*2,ry*2,ry);c.fillStyle=air;c.fill();c.strokeStyle=airStroke;c.lineWidth=1;c.stroke();
    for(let k=0;k<5;k++){const xx=x+rx+diam*.12+rnd(i*8+k+30)*diam*.45;const yy=(rnd(10*i+k+60)-.5)*diam*.75;ellipse(c,xx,yy,2+rnd(i*4+k)*3,2+rnd(i*5+k)*2.5,'#dcefedb0',null)}
   }
 }else if(id==='C'){
   const spacing=diam*1.04;
   for(let i=-2;i<Math.ceil(l/spacing)+3;i++){
    const x=x0+i*spacing+(phaseSpeed*.9*t)%spacing,rx=diam*(.29+.16*rnd(i+4)),ry=diam*(.21+.15*rnd(i+9)),centerY=diam*.15*Math.sin(t*2+i*1.7);
    const p=[];for(let k=0;k<=33;k++){let a=2*Math.PI*k/33,factor=1+.18*Math.sin(3*a+t*4+i)+.12*Math.sin(5*a-t*2);p.push([x+rx*factor*Math.cos(a),centerY+ry*factor*Math.sin(a)])}
    pathFill(c,p,air,airStroke);
   }
   for(let i=0;i<18;i++){let x=moving(i,l/18,phaseSpeed*.7,rnd(i+4)*15),yy=(rnd(i+5)-.5)*diam*.77+5*Math.sin(t*4+i);ellipse(c,x,yy,2+rnd(i)*3,2+rnd(i+3)*4,'#e4f8f5b0',null)}
   for(let i=0;i<4;i++){let x=moving(i,l/4,-phaseSpeed*.3);arrow(c,x+8,y1-9,x-8,y1-9,'#a0e4f4',4)}
 }else if(id==='DB'||id==='B'){
   const dense=id==='DB',n=dense?68:23;
   for(let i=0;i<n;i++){
    const x=x0+frac(rnd(i+12)+t*phaseSpeed/l*(.8+rnd(i+33)*.4))*l;
    let y=(rnd(i+80)-.5)*diam*.82;if(!vertical)y-=diam*.10*(1-rnd(i+4));
    const radius=dense?diam*(.014+.018*rnd(i+29)):diam*(.035+.03*rnd(i+29));
    ellipse(c,x,y+Math.sin(t*2+i)*1.4,radius*(1+.12*Math.sin(t*2+i)),radius,air,'#fff9');
   }
   for(let i=0;i<5;i++){let x=moving(i,l/5,phaseSpeed*.9);arrow(c,x-9,0,x+8,0,'#93d5e7a0',4)}
 }
 c.restore();rr(c,x0,y0,l,diam,5);c.strokeStyle='#b9dddc';c.lineWidth=1.5;c.stroke();
 c.strokeStyle='#e5efee6b';c.lineWidth=2;c.beginPath();c.moveTo(x0+8,y0+2);c.lineTo(x1-8,y0+2);c.stroke();
 arrow(c,x0+12,y0-20,x0+52,y0-20,'#e8be83');c.restore();
 c.font='650 11px system-ui,sans-serif';c.fillStyle='#edcb90';c.textAlign='left';c.fillText(localized('ESCOAMENTO','FLOW'),14,20);
 c.font='11px system-ui,sans-serif';c.fillStyle='#d7eee7';c.textAlign='left';c.fillText(vertical?'90° ↑':'0° →',14,h-13);
 c.textAlign='right';c.fillText(localized('Gravidade','Gravity'),w-25,20);arrow(c,w-14,14,w-14,42,'#d7eee7',5);c.fillStyle='#d7eee7';c.fillText('g',w-25,43);
}
function renderLegend(){
 const container=$('regimeLegend');container.replaceChildren();
 for (const id of cached.ids){
  const button=document.createElement('button');button.type='button';button.dataset.regime=id;const swatch=document.createElement('i');swatch.className='lab-legend-swatch';swatch.style.backgroundColor=names[id].color;swatch.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=names[id][state.lang];button.append(swatch,label);
  button.setAttribute('aria-pressed',String(current[state.orientation].id===id));button.setAttribute('aria-label',localized('Explorar exemplo de ','Explore example of ')+names[id][state.lang]);button.disabled=!cached.candidates[id];
  button.addEventListener('click',()=>{const q=cached.candidates[id];if(q)setVelocities(q[0],q[1])});
  container.append(button)
 }
}
function renderStatus(){
 const r=current[state.orientation],name=names[r.id]||names.NA;
 $('mapModel').textContent=state.orientation==='horizontal'?'Taitel & Dukler (1976)':'Taitel et al. (1980)';
 $('regimeName').textContent=name[state.lang];$('regimeDot').style.backgroundColor=name.color;$('regimeDescription').textContent=name[state.lang==='en'?'enDesc':'ptDesc'];
 $('resultOrientation').textContent=state.orientation==='horizontal'?localized('Horizontal · 0°','Horizontal · 0°'):localized('Vertical ascendente · 90°','Upward vertical · 90°');
 $('horizontalResult').textContent=names[current.horizontal.id][state.lang];$('verticalResult').textContent=names[current.vertical.id][state.lang];
 $('compareHorizontal').classList.toggle('active',state.orientation==='horizontal');$('compareVertical').classList.toggle('active',state.orientation==='vertical');
 $('mixtureValue').textContent=fmt(state.gas+state.liquid,4)+' m/s';$('gasFraction').textContent=fmt(100*state.gas/(state.gas+state.liquid),4)+' %';
 $('transitionWarning').hidden=!M.nearTransition(state.orientation,state.gas,state.liquid,state.diameter,state.length);
 const pause=$('motionToggle');pause.dataset.pt=state.paused?'Reproduzir':'Pausar';pause.dataset.en=state.paused?'Play':'Pause';pause.textContent=pause.dataset[state.lang];pause.setAttribute('aria-pressed',String(state.paused));$('motionStatus').textContent=state.paused?localized('Animação pausada','Animation paused'):localized('Animação esquemática','Schematic animation');
 for(const b of $('regimeLegend').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.regime===r.id));
}
function refresh(){
 current.horizontal=M.calculate('horizontal',state.gas,state.liquid,state.diameter,state.length);
 current.vertical=M.calculate('vertical',state.gas,state.liquid,state.diameter,state.length);
 if(makeGrid())renderLegend();
 renderStatus();renderMap();drawSim();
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
$('resetLab').addEventListener('click',()=>{Object.assign(state,{orientation:'horizontal',gas:.5,liquid:.1,diameter:60,length:128,time:0});syncInputs();refresh()});
$('motionToggle').addEventListener('click',()=>{state.paused=!state.paused;renderStatus();drawSim()});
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
window.addEventListener('lasci-language',e=>{state.lang=e.detail==='en'?'en':'pt';renderLegend();syncInputs();refresh()});
const motion=matchMedia('(prefers-reduced-motion: reduce)');motion.addEventListener('change',()=>{if(motion.matches){state.paused=true;renderStatus();drawSim()}});
new ResizeObserver(()=>{renderMap();drawSim()}).observe(map);
new ResizeObserver(drawSim).observe(anim);
new IntersectionObserver(e=>{state.visible=e[0].isIntersecting;if(state.visible)drawSim()}).observe(anim);
function frame(now){if(!lastFrame)lastFrame=now;const dt=Math.min(.06,(now-lastFrame)/1000);lastFrame=now;if(!state.paused&&state.visible&&!document.hidden){state.time+=dt;drawSim()}requestAnimationFrame(frame)}
syncInputs();refresh();requestAnimationFrame(frame);
})();
