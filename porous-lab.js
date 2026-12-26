(()=>{'use strict';
const I=window.LaSCII18n,M=window.PorousModel,$=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
const tr=(pt,enText)=>I.t(pt,enText),fmt=(x,n=4)=>!Number.isFinite(x)?'—':((Math.abs(x)<.001&&x!==0)||Math.abs(x)>=1e6?x.toExponential(2).replace('.',I.decimalMark()):numberFormatter(n).format(x));
const scenes={uniform:['Homogêneo','Homogeneous'],channel:['Canal preferencial','Preferential channel'],layers:['Camadas em série','Layers in series'],parallel:['Camadas em paralelo','Parallel layers'],clog:['Entupimento parcial','Partial clogging'],current:['Meio atual','Current medium']},name=k=>I.t(scenes[k][0],scenes[k][1]);
let mode='velocity',bed,activeScene='channel',k=M.scenario(activeScene),sol=M.solveDarcy(k),lines=M.streamlines(sol),field='speed',brush=.03,history=[],painting=false,cursor=null,lastCell=null,phase=0,raf=0,last=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false;
const scenarioResults={};for(const v of Object.keys(scenes).filter(x=>x!=='current'))scenarioResults[v]=M.solveDarcy(M.scenario(v)).mean;
const specs={porE:[.35,.6,false],porD:[.1,10,true],porL:[.05,2,true],porCol:[20,300,true],porQ:[.0001,5000,true],porU:[.00001,1,true],porDP:[.1,1000000,true],porDrive:[.1,10000,true]},val=id=>Number($(id).value);
function fromSlider(id,p){const[a,b,log]=specs[id];return log?a*(b/a)**(p/1000):a+(b-a)*p/1000;}
function toSlider(id,x){const[a,b,log]=specs[id];return clamp(1000*(log?Math.log(x/a)/Math.log(b/a):(x-a)/(b-a)),0,1000);}
function set(id,x){$(id).value=Number(x.toPrecision(9));if(specs[id])$(id+'Range').value=toSlider(id,x);}
function sync(){for(const id of Object.keys(specs))$(id+'Range').value=toSlider(id,val(id));}
for(const [id,[lo,hi]] of Object.entries(specs)){
 $(id+'Range').addEventListener('input',e=>{set(id,fromSlider(id,Number(e.target.value)));update();});
 $(id).addEventListener('input',()=>{const x=val(id);if($(id).value!==''&&x>=lo&&x<=hi){$(id+'Range').value=toSlider(id,x);update();}});
 $(id).addEventListener('change',()=>{set(id,clamp(val(id)||lo,lo,hi));update();});
}
for(const id of ['porRho','porMu']){
 $(id).addEventListener('input',()=>{if($(id).value!==''&&$(id).checkValidity()){$('porFluid').value='custom';update();}});
 $(id).addEventListener('change',()=>{const e=$(id);set(id,clamp(val(id)||Number(e.min),Number(e.min),Number(e.max)));$('porFluid').value='custom';update();});
}
$('porFluid').addEventListener('change',()=>{const s=$('porFluid').value;if(s==='water'){set('porRho',998.2);set('porMu',.001002);}if(s==='viscous'){set('porRho',1000);set('porMu',.1);}update();});
const area=()=>Math.PI*(val('porCol')/1000)**2/4;
function chooseMode(m){if(mode!==m&&bed){if(m==='pressure')set('porDP',clamp(bed.dp,.1,1000000));else if(m==='flow')set('porQ',clamp(bed.U*area()*60000,.0001,5000));else set('porU',clamp(bed.U,.00001,1));}mode=m;all('[data-drive]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.drive===m)));$('group-porU').hidden=m!=='velocity';$('group-porDP').hidden=m!=='pressure';$('group-porQ').hidden=m!=='flow';}
all('[data-drive]').forEach(e=>e.addEventListener('click',()=>{chooseMode(e.dataset.drive);update();}));
function selectU(u){chooseMode('velocity');set('porU',clamp(u,.00001,1));update();}
all('[data-bed]').forEach(e=>e.addEventListener('click',()=>{if(!bed)return;const ratio={viscous:.02,equal:1,inertial:3}[e.dataset.bed];selectU(ratio*bed.mu/(bed.rho*bed.beta*bed.K));}));
function pushUndo(){history.push({k:k.slice(),scene:activeScene});if(history.length>25)history.shift();}
function chooseScene(s,push=true){if(push)pushUndo();activeScene=s;k=M.scenario(s);recalculate();}
all('[data-scene]').forEach(e=>e.addEventListener('click',()=>chooseScene(e.dataset.scene)));
all('[data-field]').forEach(e=>e.addEventListener('click',()=>{field=e.dataset.field;all('[data-field]').forEach(b=>b.setAttribute('aria-pressed',String(field===b.dataset.field)));drawField();read2D();}));
all('[data-brush]').forEach(e=>e.addEventListener('click',()=>{brush=Number(e.dataset.brush);all('[data-brush]').forEach(b=>b.setAttribute('aria-pressed',String(brush===Number(b.dataset.brush))));editMessage();drawEdit();}));
$('porUndo').addEventListener('click',()=>{const a=history.pop();if(a){k=a.k;activeScene=a.scene;recalculate();}});
$('porClear').addEventListener('click',()=>chooseScene('uniform'));
$('porPlay').addEventListener('click',()=>{playing=!playing;last=0;renderPlay();if(playing&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(anim);else if(!playing&&raf){cancelAnimationFrame(raf);raf=0;}drawField();});
function renderPlay(){$('porPlay').textContent=playing?tr('Pausar','Pause'):tr('Reproduzir','Play');$('porPlay').setAttribute('aria-pressed',String(!playing));}
$('porReset').addEventListener('click',()=>{chooseMode('velocity');for(const [id,v] of Object.entries({porE:.4,porD:1,porL:.2,porCol:100,porQ:4.712,porU:.01,porDP:2018,porRho:998.2,porMu:.001002,porDrive:100}))set(id,v);$('porFluid').value='water';history=[];cursor=null;brush=.03;all('[data-brush]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.brush)===brush)));$('porSize').value='3';field='speed';all('[data-field]').forEach(b=>b.setAttribute('aria-pressed',String(field===b.dataset.field)));chooseScene('channel',false);update();});
function update(){
 const p={e:val('porE'),d:val('porD')/1000,L:val('porL'),rho:val('porRho'),mu:val('porMu'),U:mode==='flow'?val('porQ')/(60000*area()):val('porU'),dp:val('porDP'),mode:mode==='pressure'?'pressure':'velocity'};if(!Object.values(p).slice(0,7).every(Number.isFinite)||!(p.mu>0&&p.rho>0&&p.e>0&&p.e<1&&p.d>0&&p.L>0&&p.U>0&&p.dp>0))return;
 bed=M.solveBed(p);
 for(const [id,x] of Object.entries({porK:bed.K,porBeta:bed.beta,porResultDP:bed.dp,porResultU:bed.U,porPoreU:bed.interstitial,porRe:bed.reM,porFo:bed.ratio,porResultQ:bed.U*area()*60000}))$(id).textContent=fmt(x,4);
 $('porDarcyComparison').textContent=tr('Sem o termo inercial, à mesma Δp: U = ','Without the inertial term, at the same Δp: U = ')+fmt(bed.darcyAtPressure,4)+' m/s.';
 $('porVisc').textContent=fmt(bed.viscous,4)+' Pa';$('porInert').textContent=fmt(bed.inertial,4)+' Pa';$('porViscPct').textContent=fmt(100*(1-bed.phi),3)+'%';$('porInertPct').textContent=fmt(100*bed.phi,3)+'%';$('porViscBar').style.width=100*(1-bed.phi)+'%';$('porInertBar').style.width=100*bed.phi+'%';
 let note=bed.phi<.1?tr('Predomínio viscoso: a lei linear de Darcy aproxima bem a perda de pressão.','Viscous-dominated: the linear Darcy law closely approximates pressure loss.'):bed.phi>=.5?tr('Contribuição inercial dominante ou igual à viscosa: desprezar a inércia subestima a perda de pressão.','Inertial contribution dominant or equal to the viscous term: neglecting inertia underestimates pressure loss.'):tr('Contribuição inercial relevante: o termo quadrático torna o balanço não linear.','Relevant inertial contribution: the quadratic term makes the balance nonlinear.');
 if(!bed.valid)note=tr('Extrapolação: Reₘ > 500, fora do limite conservador adotado para Ergun.','Extrapolation: Reₘ > 500, outside the adopted conservative Ergun limit.')+' '+note;
 const smallColumn=val('porCol')/val('porD')<10||bed.L/bed.d<10;if(smallColumn)note+=' '+tr('A coluna é curta ou estreita em relação aos grãos; efeitos de parede/comprimento finito não são corrigidos.','Column is short or narrow relative to particles; wall/finite-length effects are not corrected.');$('porStatus').dataset.warn=String(!bed.valid||smallColumn);$('porStatus').textContent=note;
 drawChart();drawBed();read2D();drawEdit();drawField();renderPlay();
}
function recalculate(){sol=M.solveDarcy(k);lines=sol.converged?M.streamlines(sol):[];fieldBitmap=null;editBitmap=null;all('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(activeScene===b.dataset.scene)));$('porUndo').disabled=!history.length;editMessage();update();}
function read2D(){if(!bed)return;const scale=bed.K*val('porDrive')/(bed.mu*bed.L),u=scale*sol.mean,maximum=scale*sol.maxSpeed,fo=bed.rho*bed.beta*bed.K*scale/bed.mu;
 for(const [id,x] of Object.entries({porKeff:bed.K*sol.mean,porKratio:sol.mean,porU2:u,porMaxU:maximum,porResidual:sol.res,porBalance:sol.imbalance*100}))$(id).textContent=fmt(x,4);
 const note=sol.converged?tr('Solução convergida','Converged solution')+' · '+sol.it+' '+tr('iterações','iterations')+' · '+tr('Fo do leito homogêneo de referência ≈ ','Reference homogeneous-bed Fo ≈ ')+fmt(fo,3)+'.':tr('Solução não convergida; resultados não devem ser interpretados.','Solution not converged; results should not be interpreted.');
 $('porSolverStatus').dataset.warn=String(!sol.converged||fo>.1);$('porSolverStatus').textContent=note+(fo>.1?' '+tr('A inércia pode ser importante: o solver 2D permanece estritamente Darcy.','Inertia may matter: the 2D solver remains strictly Darcy.'):'');
 $('porKmin').textContent=fmt(.03);$('porFieldMin').textContent='0';$('porFieldMax').textContent=field==='pressure'?fmt(val('porDrive'),4):fmt(maximum,4);$('porFieldUnit').textContent=field==='pressure'?'Pa':'m/s';$('porFieldScale').classList.toggle('pressure',field==='pressure');
 $('porFieldNote').textContent=field==='pressure'?tr('Pressão relativa à saída, de Δp na entrada a zero na saída. As linhas de corrente provêm dos fluxos numéricos.','Pressure relative to the outlet, from Δp at the inlet to zero at the outlet. Streamlines follow numerical fluxes.'):tr('Módulo da velocidade superficial de Darcy. A escala se ajusta ao máximo de cada campo. Os traçadores são apenas uma visualização das linhas de corrente.','Magnitude of superficial Darcy velocity. The scale adjusts to each field maximum. Tracers only visualize the streamlines.');
 const allResults={...scenarioResults,current:sol.mean},max=Math.max(1,...Object.values(allResults));
 $('porBars').innerHTML=Object.entries(allResults).map(([id,q])=>'<div class="por-scenario-row '+(id==='current'?'current':'')+'"><span>'+name(id)+'</span><span class="track"><i style="width:'+100*q/max+'%"></i></span><strong>'+fmt(q,4)+'×</strong></div>').join('');
}
const ink='#2e5751',grid='#deebe4',teal='#16645d',blue='#3b879c',ochre='#c08c43';
function ctx(id){let c=$(id),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return null;const d=Math.min(2,devicePixelRatio||1),W=Math.round(w*d),H=Math.round(h*d);if(c.width!==W||c.height!==H){c.width=W;c.height=H;}let z=c.getContext('2d');z.setTransform(d,0,0,d,0,0);z.clearRect(0,0,w,h);return{z,w,h};}
function line(z,a,b,c,d,stroke=grid,width=1,dash=[]){z.beginPath();z.strokeStyle=stroke;z.lineWidth=width;z.setLineDash(dash);z.moveTo(a,b);z.lineTo(c,d);z.stroke();z.setLineDash([]);}
function label(z,s,x,y,size=11,color=ink,align='center',weight=500){z.font=weight+' '+size+'px system-ui,sans-serif';z.fillStyle=color;z.textAlign=align;z.textBaseline='middle';z.fillText(s,x,y);}
let chartBounds;
function drawChart(){if(!bed)return;const T=ctx('porChart');if(!T)return;const {z,w,h}=T,x0=61,x1=w-18,y0=17,y1=h-43,limit=M.RE_LIMIT*bed.mu*(1-bed.e)/(bed.rho*bed.d),a=bed.mu/bed.K,b=bed.rho*bed.beta;
 let xmin=Math.min(-5,Math.floor(Math.log10(bed.U))),xmax=Math.max(0,Math.ceil(Math.log10(bed.U))),umin=10**xmin,umax=10**xmax;
 let ymin=Math.floor(Math.log10(Math.max(1e-20,Math.min(a*umin,b*umin*umin)))),ymax=Math.ceil(Math.log10(a*umax+b*umax*umax));
 const X=u=>x0+(Math.log10(u)-xmin)/(xmax-xmin)*(x1-x0),Y=g=>y1-(Math.log10(g)-ymin)/(ymax-ymin)*(y1-y0);chartBounds={x0,x1,xmin,xmax};
 z.fillStyle='#fff';z.fillRect(x0,y0,x1-x0,y1-y0);
 for(let j=xmin;j<=xmax;j++){let x=X(10**j);line(z,x,y0,x,y1);label(z,fmt(10**j,2),x,y1+12,10);}
 const step=Math.ceil((ymax-ymin)/6);for(let j=ymin;j<=ymax;j+=Math.max(1,step)){let y=Y(10**j);line(z,x0,y,x1,y);label(z,fmt(10**j,2),x0-5,y,10,ink,'right');}
 z.save();z.beginPath();z.rect(x0,y0,x1-x0,y1-y0);z.clip();
 if(limit<umax){z.fillStyle='#eac88745';const x=clamp(X(limit),x0,x1);z.fillRect(x,y0,x1-x,y1-y0);line(z,x,y0,x,y1,ochre,1,[4,3]);label(z,'Reₘ = 500',Math.min(x1-35,Math.max(x0+35,x+32)),y0+10,10,'#88663b');}
 function curve(fun,color,width,dash=[]){z.beginPath();z.lineWidth=width;z.strokeStyle=color;z.setLineDash(dash);for(let i=0;i<=150;i++){let u=10**(xmin+(xmax-xmin)*i/150);if(i===0)z.moveTo(X(u),Y(fun(u)));else z.lineTo(X(u),Y(fun(u)));}z.stroke();z.setLineDash([]);}
 curve(u=>a*u,blue,1.8,[6,3]);curve(u=>b*u*u,ochre,1.8,[4,3]);curve(u=>a*u+b*u*u,teal,2.7);
 const x=X(bed.U),y=Y(bed.dp/bed.L);line(z,x,y0,x,y1,'#8a6b4d',1,[3,4]);line(z,x0,y,x,y,'#8a6b4d',1,[3,4]);z.beginPath();z.arc(x,y,6,0,Math.PI*2);z.fillStyle='#fff';z.fill();z.strokeStyle='#a26939';z.lineWidth=2;z.stroke();z.beginPath();z.arc(x,y,3,0,Math.PI*2);z.fillStyle='#c98b47';z.fill();z.restore();
 z.strokeStyle='#78998c';z.strokeRect(x0,y0,x1-x0,y1-y0);label(z,tr('Velocidade superficial U (m/s)','Superficial velocity U (m/s)'),(x0+x1)/2,h-9,11,ink,'center',650);z.save();z.translate(13,(y0+y1)/2);z.rotate(-Math.PI/2);label(z,'Δp/L (Pa/m)',0,0,12,ink,'center',650);z.restore();
}
$('porChart').addEventListener('click',e=>{if(!chartBounds)return;const x=e.clientX-$('porChart').getBoundingClientRect().left,{x0,x1,xmin,xmax}=chartBounds;if(x>=x0&&x<=x1)selectU(10**(xmin+(x-x0)/(x1-x0)*(xmax-xmin)));});
function drawBed(){if(!bed)return;const T=ctx('porBed');if(!T)return;const{z,w,h}=T,x0=34,x1=w-34,yt=46,yb=h-43,ww=x1-x0,hh=yb-yt;
 z.fillStyle='#173f45';z.fillRect(0,0,w,h);
 const g=z.createLinearGradient(x0,0,x1,0);g.addColorStop(0,'#c49e5e');g.addColorStop(.48,'#679c94');g.addColorStop(1,'#285778');z.fillStyle=g;z.fillRect(x0,yt,ww,hh);
 const cols=clamp(Math.round(8-2*Math.log10(bed.d/.001)),5,11),rows=Math.max(3,Math.round(hh/(ww/cols))),step=Math.min(ww/cols,hh/rows),radius=step*clamp(.47-(bed.e-.35)*.52,.30,.47);
 z.save();z.beginPath();z.rect(x0,yt,ww,hh);z.clip();
 for(let j=0;j<=rows;j++)for(let i=-1;i<=cols;i++){const x=x0+(i+.5+(j%2)*.5)*ww/cols,y=yt+(j+.5)*hh/rows;let r=radius*(.92+.06*Math.sin(i*12.3+j*5.6));const gg=z.createRadialGradient(x-r*.28,y-r*.35,r*.1,x,y,r);gg.addColorStop(0,'#f1dfb5');gg.addColorStop(1,'#9b8162');z.beginPath();z.arc(x,y,r,0,Math.PI*2);z.fillStyle=gg;z.fill();z.strokeStyle='#efe1bd';z.lineWidth=.7;z.stroke();}
 z.restore();line(z,x0,yt,x1,yt,'#e2e9d9',2);line(z,x0,yb,x1,yb,'#e2e9d9',2);
 line(z,5,yt+hh/2,x0-4,yt+hh/2,'#f3e3b9',2);line(z,x0-10,yt+hh/2-5,x0-4,yt+hh/2,'#f3e3b9',2);line(z,x0-10,yt+hh/2+5,x0-4,yt+hh/2,'#f3e3b9',2);
 line(z,x1+3,yt+hh/2,w-6,yt+hh/2,'#d6eee3',2);line(z,w-12,yt+hh/2-5,w-6,yt+hh/2,'#d6eee3',2);line(z,w-12,yt+hh/2+5,w-6,yt+hh/2,'#d6eee3',2);
 label(z,tr('Entrada','Inlet'),x0,14,10,'#d9ede1','left');label(z,fmt(bed.dp,4)+' Pa',x0,29,12,'#f0d3a1','left',700);label(z,tr('Saída','Outlet'),x1,14,10,'#d9ede1','right');label(z,'0 Pa',x1,29,12,'#d9ede1','right',700);
 label(z,'ε = '+fmt(bed.e,3),x0,h-16,11,'#deeee4','left');label(z,'dₚ = '+fmt(bed.d*1000,3)+' mm',x1,h-16,11,'#deeee4','right');label(z,tr('Representação esquemática','Schematic representation'),(x0+x1)/2,h-30,10,'#d9ede1');
}
const KP=[[53,63,112],[54,126,170],[117,182,157],[221,189,111],[233,156,77]],VP=[[36,69,114],[46,140,168],[110,182,161],[225,199,121],[233,156,77]],PP=[[34,60,105],[54,124,158],[141,203,180],[234,215,161]];
function palette(arr,v){let f=clamp(v,0,1)*(arr.length-1),i=Math.floor(f),j=Math.min(i+1,arr.length-1),t=f-i;return arr[i].map((x,k)=>Math.round(x*(1-t)+arr[j][k]*t));}
function kval(q){const a=Math.log10(q),lo=Math.log10(M.MIN),hi=Math.log10(M.MAX),v=a<=0?.5*(a-lo)/(-lo):.5+.5*a/hi;return palette(KP,v);}
let editBitmap=null,fieldBitmap=null;
function raster(kind){if(kind==='edit'&&editBitmap)return editBitmap;if(kind===field&&fieldBitmap?.field===field)return fieldBitmap.cv;
 let c=document.createElement('canvas');c.width=M.NX;c.height=M.NY;let z=c.getContext('2d'),im=z.createImageData(M.NX,M.NY);
 for(let a=0;a<k.length;a++){let rgb=kind==='edit'?kval(k[a]):kind==='pressure'?palette(PP,sol.p[a]):palette(VP,sol.speed[a]/Math.max(1e-30,sol.maxSpeed));im.data.set([...rgb,255],a*4);}z.putImageData(im,0,0);
 if(kind==='edit')editBitmap=c;else fieldBitmap={field:kind,cv:c};return c;
}
function mapBounds(w,h){const aw=w-44,ah=h-46,width=Math.min(aw,2*ah),height=width*.5;return{x:(w-width)/2,y:(h-height)/2,width,height};}
const mapBackgroundCache=new WeakMap();
function mapBackground(T,bitmap){let{z,w,h}=T;const b=mapBounds(w,h),canvas=z.canvas,key=[canvas.width,canvas.height,w,h,I.locale()].join('|'),old=mapBackgroundCache.get(canvas);
 if(old?.key===key&&old.raster===bitmap){z.imageSmoothingEnabled=false;z.save();z.setTransform(1,0,0,1,0,0);z.drawImage(old.bitmap,0,0);z.restore();return b}
z.fillStyle='#163e43';z.fillRect(0,0,w,h);for(let x=0;x<w;x+=27)line(z,x,0,x,h,'#8bb7b212');for(let y=0;y<h;y+=27)line(z,0,y,w,y,'#8bb7b212');z.imageSmoothingEnabled=false;z.drawImage(bitmap,b.x,b.y,b.width,b.height);z.strokeStyle='#d6e9dc';z.lineWidth=1.2;z.strokeRect(b.x,b.y,b.width,b.height);
 label(z,tr('Entrada','Inlet'),b.x,12,10,'#e0efe5','left');label(z,tr('Saída','Outlet'),b.x+b.width,12,10,'#e0efe5','right');label(z,'L',w/2,h-10,10,'#dcebe2','center');
 const layer=old?.bitmap||document.createElement('canvas');layer.width=canvas.width;layer.height=canvas.height;layer.getContext('2d').drawImage(canvas,0,0);mapBackgroundCache.set(canvas,{key,raster:bitmap,bitmap:layer});return b;}
function drawEdit(){let T=ctx('porEdit');if(!T)return;const{z}=T,b=mapBackground(T,raster('edit'));if(cursor){const dx=b.width/M.NX,dy=b.height/M.NY,r=Number($('porSize').value);z.strokeStyle='#fff';z.lineWidth=1.5;z.beginPath();z.arc(b.x+(cursor.i+.5)*dx,b.y+(cursor.j+.5)*dy,(r+.5)*dx,0,Math.PI*2);z.stroke();}}
let linePaths=null;
function drawField(){let T=ctx('porField');if(!T)return;const{z}=T,b=mapBackground(T,raster(field)),X=p=>b.x+p[0]*b.width,Y=p=>b.y+2*p[1]*b.height;
 const key=[b.x,b.y,b.width,b.height].join('|');if(typeof Path2D==='function'&&(!linePaths||linePaths.lines!==lines||linePaths.key!==key)){linePaths={lines,key,paths:lines.map(l=>{const p=new Path2D();l.points.forEach((point,j)=>j?p.lineTo(X(point),Y(point)):p.moveTo(X(point),Y(point)));return p})};}

 z.save();z.beginPath();z.rect(b.x,b.y,b.width,b.height);z.clip();for(let i=0;i<lines.length;i++){const l=lines[i],points=l.points;z.strokeStyle='#fcf8e6a0';z.lineWidth=.85;if(linePaths?.lines===lines&&linePaths.key===key)z.stroke(linePaths.paths[i]);else{z.beginPath();for(let j=0;j<points.length;j++){j===0?z.moveTo(X(points[j]),Y(points[j])):z.lineTo(X(points[j]),Y(points[j]));}z.stroke();}
 const d=((phase+i*.137)%1)*l.len;let lo=0,hi=l.dist.length-1;while(hi-lo>1){let m=(hi+lo)>>1;if(l.dist[m]<d)lo=m;else hi=m;}const d1=l.dist[lo],d2=l.dist[hi],t=d2>d1?(d-d1)/(d2-d1):0,a=points[lo],c=points[hi],p=[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t];z.fillStyle='#fff7d9';z.beginPath();z.arc(X(p),Y(p),1.8,0,Math.PI*2);z.fill();}
 z.restore();}
function editMessage(){const text=activeScene?name(activeScene):tr('Meio personalizado','Custom medium');$('porEditStatus').textContent=text+' · '+tr('Pincel: ','Brush: ')+fmt(brush,3)+' K₀'+(cursor?' · '+tr('Célula ','Cell ')+(cursor.i+1)+', '+(cursor.j+1):'');}
function cellFromEvent(e){const c=$('porEdit'),r=c.getBoundingClientRect(),b=mapBounds(c.clientWidth,c.clientHeight),x=e.clientX-r.left-c.clientLeft-b.x,y=e.clientY-r.top-c.clientTop-b.y;if(x<0||y<0||x>=b.width||y>=b.height)return null;return{i:clamp(Math.floor(x/b.width*M.NX),0,M.NX-1),j:clamp(Math.floor(y/b.height*M.NY),0,M.NY-1)};}
function paintAt(i,j){let r=Number($('porSize').value);for(let y=Math.max(0,j-r);y<=Math.min(M.NY-1,j+r);y++)for(let x=Math.max(0,i-r);x<=Math.min(M.NX-1,i+r);x++)if((x-i)**2+(y-j)**2<=r*r)k[y*M.NX+x]=brush;editBitmap=null;}
function paintTo(c){if(lastCell){let dx=c.i-lastCell.i,dy=c.j-lastCell.j,n=Math.max(1,Math.abs(dx),Math.abs(dy));for(let i=1;i<=n;i++)paintAt(Math.round(lastCell.i+dx*i/n),Math.round(lastCell.j+dy*i/n));}else paintAt(c.i,c.j);lastCell=c;cursor=c;activeScene=null;drawEdit();editMessage();}
const editor=$('porEdit');
editor.addEventListener('pointerdown',e=>{const c=cellFromEvent(e);if(!c)return;e.preventDefault();editor.setPointerCapture(e.pointerId);pushUndo();painting=true;lastCell=null;paintTo(c);});
editor.addEventListener('pointermove',e=>{const c=cellFromEvent(e);if(!c)return;if(painting)paintTo(c);else{cursor=c;drawEdit();}});
function finish(){if(!painting)return;painting=false;lastCell=null;recalculate();}
editor.addEventListener('pointerup',finish);editor.addEventListener('pointercancel',finish);editor.addEventListener('lostpointercapture',finish);editor.addEventListener('pointerleave',()=>{if(!painting){cursor=null;drawEdit();}});
editor.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return;e.preventDefault();if(!cursor)cursor={i:Math.floor(M.NX/2),j:Math.floor(M.NY/2)};if(e.key==='Enter'||e.key===' '){pushUndo();paintAt(cursor.i,cursor.j);activeScene=null;recalculate();return;}cursor.i=clamp(cursor.i+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0),0,M.NX-1);cursor.j=clamp(cursor.j+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0),0,M.NY-1);drawEdit();editMessage();});
function anim(t){raf=0;if(!playing||!visible||document.hidden)return;const dt=last?Math.min(.05,(t-last)/1000):0;last=t;phase=(phase+dt*.12)%1;drawField();raf=requestAnimationFrame(anim);}
let rAF=0;const resize=()=>{cancelAnimationFrame(rAF);rAF=requestAnimationFrame(()=>{drawEdit();drawField();drawChart();drawBed();});};const ro=new ResizeObserver(resize);for(const id of ['porChart','porBed','porEdit','porField'])ro.observe($(id));
window.addEventListener('lasci-language',()=>{update();editMessage();});
function syncAnimation(){last=0;if(playing&&visible&&!document.hidden){if(!raf)raf=requestAnimationFrame(anim);}else if(raf){cancelAnimationFrame(raf);raf=0;}}
new IntersectionObserver(e=>{visible=e[0].isIntersecting;syncAnimation();if(visible)drawField();}).observe($('porField'));
document.addEventListener('visibilitychange',syncAnimation);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches){playing=false;renderPlay();syncAnimation();}});
sync();$('porUndo').disabled=true;editMessage();update();
const porScale=()=>bed.K*val('porDrive')/(bed.mu*bed.L);
window.LaSCILabData={id:'porous',legend:id=>id==='porEdit'?{title:'K/K₀',min:fmt(M.MIN),mid:'1',max:fmt(M.MAX),palette:KP}:id==='porField'&&bed&&sol.converged?{title:field==='pressure'?'p (Pa)':'|u| (m/s)',min:'0',max:fmt(field==='pressure'?val('porDrive'):sol.maxSpeed*porScale()),palette:field==='pressure'?PP:VP}:null,datasets:[
{id:'bed',label:['Resultados do leito granular','Packed bed results'],read:()=>bed?[{porosity:bed.e,particle_diameter_m:bed.d,length_m:bed.L,density_kg_m3:bed.rho,viscosity_Pa_s:bed.mu,superficial_velocity_m_s:bed.U,flow_m3_s:bed.U*area(),pressure_drop_Pa:bed.dp,permeability_m2:bed.K,beta_per_m:bed.beta,viscous_drop_Pa:bed.viscous,inertial_drop_Pa:bed.inertial,modified_Re:bed.reM,Forchheimer_ratio:bed.ratio,Ergun_in_range:bed.valid,solver_2D_converged:sol.converged,relative_permeability_2D:sol.mean,effective_permeability_2D_m2:bed.K*sol.mean,drive_2D_Pa:val('porDrive')}]:[]},
{id:'curves',label:['Curvas de Darcy–Forchheimer','Darcy–Forchheimer curves'],read:()=>{if(!bed)return[];const a=bed.mu/bed.K,b=bed.rho*bed.beta,xmin=Math.min(-5,Math.floor(Math.log10(bed.U))),xmax=Math.max(0,Math.ceil(Math.log10(bed.U)));return Array.from({length:151},(_,i)=>{const U=10**(xmin+(xmax-xmin)*i/150),Re_m=bed.rho*U*bed.d/(bed.mu*(1-bed.e));return {U_m_s:U,Darcy_gradient_Pa_m:a*U,inertial_gradient_Pa_m:b*U*U,total_gradient_Pa_m:a*U+b*U*U,modified_Re:Re_m,Ergun_in_range:Re_m<=M.RE_LIMIT}})}},
{id:'field',label:['Campo 2D calculado','Computed 2D field'],read:()=>{if(!bed||!sol.converged)return[];const scale=porScale();return Array.from({length:sol.nx*sol.ny},(_,i)=>({scene:activeScene,i:i%sol.nx,j:Math.floor(i/sol.nx),x_over_L:(i%sol.nx+.5)/sol.nx,y_down_over_L:(Math.floor(i/sol.nx)+.5)/sol.ny*.5,relative_permeability:k[i],permeability_m2:k[i]*bed.K,pressure_Pa:sol.p[i]*val('porDrive'),velocity_x_m_s:sol.ux[i]*scale,velocity_y_down_m_s:sol.uy[i]*scale,speed_m_s:sol.speed[i]*scale,solver_converged:sol.converged}))}}]};
})();
