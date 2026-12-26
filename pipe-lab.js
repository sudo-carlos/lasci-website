(()=>{'use strict';
const I=window.LaSCII18n,M=window.PipeModel,$=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const numberFormatters=new Map();
function numberFormatter(d){const locale=I.locale(),key=locale+'|'+d;let f=numberFormatters.get(key);if(!f){f=new Intl.NumberFormat(locale,{maximumSignificantDigits:d});numberFormatters.set(key,f)}return f}
const N={circle:['Circular','Circular'],square:['Quadrada','Square'],rectangle:['Retangular','Rectangular'],triangle:['Triangular equilátera','Equilateral triangular'],annulus:['Anular concêntrica','Concentric annular']},R={laminar:['Laminar','Laminar'],turbulent:['Turbulento','Turbulent'],transition:['Transição','Transition'],outside:['Fora do domínio','Outside domain']};
let shape='circle',basis='dh',S,rows,sectionCache=null,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,phase=0,raf=0,last=0,visible=false;
const tr=(a,b)=>I.t(a,b),tx=(a)=>I.t(a[0],a[1]),fmt=(x,n=3)=>!Number.isFinite(x)?'—':((Math.abs(x)<.0001&&x!==0)||Math.abs(x)>=1e7?x.toExponential(2).replace('.',I.decimalMark()):numberFormatter(n).format(x));
const metrics=['pipeRe','pipeF','pipeQ','pipeDP','pipeHead','pipePower','pipePo'];
function range(a,scale=1,n=4){if(!a)return'—';const lo=fmt(a[0]*scale,n),hi=fmt(a[1]*scale,n);return lo===hi?lo:lo+'–'+hi;}
const specs={pipeD:[10,300,true],pipeAspect:[.2,1,false],pipeRatio:[.15,.8,false],pipeU:[.001,8,true],pipeL:[.5,100,true],pipeEps:[0,.5,false],pipeMinor:[0,20,false]};
const val=id=>Number($(id).value);
function fromSlider(id,k){const [a,b,log]=specs[id];return log?a*(b/a)**(k/1000):a+(b-a)*k/1000;}
function toSlider(id,v){const [a,b,log]=specs[id];return Math.round(1000*(log?Math.log(v/a)/Math.log(b/a):(v-a)/(b-a)));}
function set(id,v){let e=$(id);e.value=Number(v.toPrecision(8));if(specs[id])$(id+'Range').value=clamp(toSlider(id,v),0,1000);}
function synchronize(){for(const id of Object.keys(specs)){let v=val(id);$(id+'Range').value=clamp(toSlider(id,v),0,1000);}}
function selectShape(x){shape=x;all('[data-shape]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.shape===shape)));$('group-pipeAspect').hidden=shape!=='rectangle';$('group-pipeRatio').hidden=shape!=='annulus';update();}
for(const [id,[min,max]] of Object.entries(specs)){
 $(id+'Range').addEventListener('input',e=>{set(id,fromSlider(id,Number(e.target.value)));update();});
 $(id).addEventListener('input',()=>{let x=val(id);if($(id).value!==''&&x>=min&&x<=max){$(id+'Range').value=toSlider(id,x);update();}});
 $(id).addEventListener('change',()=>{set(id,clamp(Number.isFinite(val(id))?val(id):min,min,max));update();});
}
for(const id of ['pipeRho','pipeMu']){
 $(id).addEventListener('input',()=>{const e=$(id);if(e.value!==''&&e.checkValidity()){$('pipeFluid').value='custom';update();}});
 $(id).addEventListener('change',()=>{let e=$(id);set(id,clamp(val(id),Number(e.min),Number(e.max)));$('pipeFluid').value='custom';update();});
}
$('pipeFluid').addEventListener('change',()=>{if($('pipeFluid').value==='water'){set('pipeRho',998.2);set('pipeMu',.001002);}if($('pipeFluid').value==='viscous'){set('pipeRho',1000);set('pipeMu',.1);}update();});
all('[data-shape]').forEach(e=>e.addEventListener('click',()=>selectShape(e.dataset.shape)));
all('[data-basis]').forEach(e=>e.addEventListener('click',()=>{basis=e.dataset.basis;all('[data-basis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.basis===basis)));update();}));
function setFlowRe(re){set('pipeU',clamp(re*val('pipeMu')/(val('pipeRho')*val('pipeD')/1000),.001,8));}
all('[data-example]').forEach(e=>e.addEventListener('click',()=>{const x=e.dataset.example;if(x==='laminar'||x==='transition'){setFlowRe(x==='laminar'?700:3000);}else{setFlowRe(80000);set('pipeEps',x==='smooth'?0:.4);}update();}));
$('pipeReset').addEventListener('click',()=>{for(const [id,v] of Object.entries({pipeD:50,pipeAspect:.4,pipeRatio:.5,pipeU:.5,pipeL:20,pipeEps:.045,pipeMinor:0,pipeRho:998.2,pipeMu:.001002}))set(id,v);$('pipeFluid').value='water';basis='dh';all('[data-basis]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.basis===basis)));selectShape('circle');});
$('pipePlay').addEventListener('click',()=>{playing=!playing;last=0;renderPlay();if(playing&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(animate);else if(!playing&&raf){cancelAnimationFrame(raf);raf=0;}});
function renderPlay(){$('pipePlay').textContent=playing?tr('Pausar animação','Pause animation'):tr('Reproduzir animação','Play animation');$('pipePlay').setAttribute('aria-pressed',String(!playing));}
function update(){const g=M.geom(shape,val('pipeD')/1000,val('pipeAspect'),val('pipeRatio'));const par={U:val('pipeU'),L:val('pipeL'),rho:val('pipeRho'),mu:val('pipeMu'),eps:val('pipeEps')/1000,Kminor:val('pipeMinor')};if(Object.values(par).some(x=>!Number.isFinite(x))||!(par.U>0&&par.rho>0&&par.mu>0))return;
 S=M.solve(g,par);rows=M.compare(g,par,basis,val('pipeAspect'),val('pipeRatio'));
 $('pipeRegime').textContent=tx(R[S.f.regime]);$('pipeRe').textContent=fmt(S.re,5);$('pipeF').textContent=range(S.f.low===null?null:[S.f.low,S.f.high]);$('pipeQ').textContent=fmt(S.Q*1000,4);$('pipeDP').textContent=range(S.total,.001);$('pipeHead').textContent=range(S.head);$('pipePower').textContent=range(S.power);$('pipePo').textContent=fmt(g.Po,5);
 $('pipeArea').textContent=fmt(g.A*1e4,5)+' cm²';$('pipePerimeter').textContent=fmt(g.P*1000,5)+' mm';$('pipeDimensions').textContent=g.shape==='annulus'?tr('Ø externo / interno: ','Outer / inner Ø: ')+fmt(2*g.ro*1000,4)+' / '+fmt(2*g.ri*1000,4)+' mm':g.shape==='circle'?'Ø = '+fmt(g.dh*1000,4)+' mm':tr('Largura × altura: ','Width × height: ')+fmt(g.w*1000,4)+' × '+fmt(g.h*1000,4)+' mm';$('pipeScaleMax').textContent=fmt(2.25,3);
 $('pipeDistributed').textContent=range(S.distributed,.001)+' kPa';$('pipeLocal').textContent=fmt(S.minor*.001,4)+' kPa';
 let frac=S.total&&S.total[0]>0?100*S.distributed[0]/S.total[0]:0;$('pipeLossD').style.width=frac+'%';$('pipeLossK').style.width=S.total?(100-frac)+'%':'0%';
 const note={laminar:tr('Perfil analítico laminar. A geometria determina a resistência viscosa; a rugosidade não entra na solução ideal de parede lisa.','Analytical laminar profile. Geometry determines viscous resistance; roughness is not included in the ideal smooth-wall solution.'),turbulent:tr('Perfil turbulento esquemático (lei de potência de 1/7 normalizada). Não representa turbulência resolvida nem escoamento secundário.','Schematic turbulent profile (normalized one-seventh power law). Does not represent resolved turbulence or secondary flow.'),transition:tr('Transição: o perfil não é unívoco. Nenhum campo de velocidade é atribuído.','Transition: the profile is not unique. No velocity field is assigned.'),outside:tr('Condição fora do domínio adotado.','Condition outside the adopted domain.')};$('pipeProfileNote').textContent=note[S.f.regime];
 const status={laminar:tr('Regime laminar · resistência específica da seção, f = Po/Re.','Laminar flow · section-specific resistance, f = Po/Re.'),turbulent:tr('Regime turbulento · Colebrook, usando diâmetro hidráulico.','Turbulent flow · Colebrook, using hydraulic diameter.'),transition:tr('Faixa de transição · o intervalo mostra as extrapolações das duas leis; não é uma previsão única nem uma faixa garantida.','Transition range · the interval shows extrapolations of both laws, not a unique prediction or guaranteed range.'),outside:tr('Fora do domínio: 1 ≤ Re ≤ 10⁸ e ε/Dₕ ≤ 0,05.','Outside domain: 1 ≤ Re ≤ 10⁸ and ε/Dₕ ≤ 0.05.')};
 $('pipeStatus').dataset.regime=S.f.regime;$('pipeStatus').textContent=status[S.f.regime]+'  ε/Dₕ = '+fmt(S.rr,4)+'.';
 $('pipeCompareInfo').textContent=tr('Vazão fixa: ','Fixed flow rate: ')+fmt(S.Q*1000,4)+' L/s · '+tr('referência circular','circular reference');
 table();drawMoody();drawSection();drawPressure();renderPlay();
}
function table(){const ref=rows[0].total,ratio=r=>r.total&&ref&&ref[0]>0?(r.g.shape==='circle'?[1,1]:[r.total[0]/ref[1],r.total[1]/ref[0]]):null,max=Math.max(1,...rows.map(r=>ratio(r)?.[1]||0));$('pipeCompare').innerHTML=rows.map(r=>{const a=ratio(r),selected=r.g.shape===shape,selectable=r.g.dh*1000>=10-1e-8&&r.g.dh*1000<=300+1e-8&&r.U>=.001&&r.U<=8;return '<tr class="'+(selected?'selected':'')+'"><td>'+(selectable?'<button type="button" data-table-shape="'+r.g.shape+'">'+tx(N[r.g.shape])+'</button>':tx(N[r.g.shape]))+'</td><td>'+fmt(r.g.dh*1000,4)+'</td><td>'+fmt(r.g.A*1e4,4)+'</td><td>'+fmt(r.U,4)+'</td><td>'+fmt(r.re,5)+'</td><td>'+range(r.f.low===null?null:[r.f.low,r.f.high])+'</td><td>'+range(r.total,.001)+'</td><td><div class="pipe-relative"><i><b style="width:'+(a?100*a[1]/max:0)+'%"></b></i><span>'+range(a,1,3)+(a?'×':'')+'</span></div></td></tr>';}).join('');all('[data-table-shape]').forEach(e=>e.addEventListener('click',()=>{const r=rows.find(x=>x.g.shape===e.dataset.tableShape);set('pipeD',clamp(r.g.dh*1000,10,300));set('pipeU',clamp(r.U,.001,8));selectShape(r.g.shape);}));}
const ink='#2e5751',grid='#dbe8e1',accent='#176861',pale='#93aca3';
function setup(id){const c=$(id),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return null;const d=Math.min(2,devicePixelRatio||1),W=Math.round(w*d),H=Math.round(h*d);if(c.width!==W||c.height!==H){c.width=W;c.height=H;}const z=c.getContext('2d');z.setTransform(d,0,0,d,0,0);z.clearRect(0,0,w,h);return{z,w,h,c};}
function line(z,x1,y1,x2,y2,stroke=grid,width=1,dash=[]){z.beginPath();z.strokeStyle=stroke;z.lineWidth=width;z.setLineDash(dash);z.moveTo(x1,y1);z.lineTo(x2,y2);z.stroke();z.setLineDash([]);}
function label(z,text,x,y,size=11,color=ink,align='center',weight=500){z.font=weight+' '+size+'px system-ui,sans-serif';z.fillStyle=color;z.textAlign=align;z.textBaseline='middle';z.fillText(text,x,y);}
let chartBounds;
function drawMoody(){if(!S)return;const t=setup('pipeMoody');if(!t)return;const {z,w,h}=t,m={l:51,r:w<400?39:53,t:23,b:43},x0=m.l,x1=w-m.r,y0=m.t,y1=h-m.b;
 const xmin=Math.min(2,Math.floor(Math.log10(Math.max(1,S.re)))),xmax=Math.max(6,Math.ceil(Math.log10(Math.max(1,S.re)))),lo=-2.55,hi=Math.max(-.5,Math.ceil(Math.log10(Math.max(.2,S.f.high||.2))*2)/2),X=r=>x0+(Math.log10(r)-xmin)/(xmax-xmin)*(x1-x0),Y=f=>y1-(Math.log10(f)-lo)/(hi-lo)*(y1-y0);chartBounds={xmin,xmax,x0,x1};
 z.fillStyle='#fff';z.fillRect(x0,y0,x1-x0,y1-y0);
 for(let l=xmin;l<=xmax;l++){const x=X(10**l);line(z,x,y0,x,y1,'#c4d5cd');label(z,l===0?'1':'10'+['⁰','¹','²','³','⁴','⁵','⁶','⁷','⁸'][l],x,y1+14,10);}
 for(let k=Math.ceil(lo*2);k<=Math.floor(hi*2);k++){let f=10**(k/2),y=Y(f);line(z,x0,y,x1,y);label(z,fmt(f,2),x0-7,y,10,ink,'right');}
 z.save();z.beginPath();z.rect(x0,y0,x1-x0,y1-y0);z.clip();
 z.fillStyle='#e8c57c35';z.fillRect(X(2300),y0,X(4000)-X(2300),y1-y0);
 const curve=(start,end,fun,color,width=1,dash=[])=>{z.beginPath();z.strokeStyle=color;z.lineWidth=width;z.setLineDash(dash);for(let i=0;i<=120;i++){let re=10**(Math.log10(start)+(Math.log10(end)-Math.log10(start))*i/120),f=fun(re);if(i===0)z.moveTo(X(re),Y(f));else z.lineTo(X(re),Y(f));}z.stroke();z.setLineDash([]);};
 const begin=10**xmin,end=10**xmax;
 for(const rr of [0,.0001,.001,.005,.01,.02,.05]){curve(4000,end,r=>M.colebrook(r,rr),pale,1);}
 for(const id of M.SHAPES){const po=M.geom(id,1,val('pipeAspect'),val('pipeRatio')).Po;curve(begin,2300,r=>po/r,'#9eb8af',.9,[3,3]);}
 curve(begin,2300,r=>S.g.Po/r,accent,2.4);if(S.rr<=.05){curve(4000,end,r=>M.colebrook(r,S.rr),accent,2.4);curve(2300,4000,r=>S.g.Po/r,'#b18a50',1.2,[3,3]);curve(2300,4000,r=>M.colebrook(r,S.rr),'#b18a50',1.2,[3,3]);}
 if(S.f.low!==null){const x=X(S.re),a=Y(S.f.low),b=Y(S.f.high);line(z,x,y0,x,y1,'#bd8a49',1,[3,4]);if(S.f.low!==S.f.high)line(z,x,a,x,b,'#b78144',4);for(const y of new Set([a,b])){z.beginPath();z.arc(x,y,6,0,Math.PI*2);z.fillStyle='#fff';z.fill();z.strokeStyle='#9a693b';z.lineWidth=2;z.stroke();z.beginPath();z.arc(x,y,3,0,Math.PI*2);z.fillStyle='#c88945';z.fill();}}
 z.restore();
 z.strokeStyle='#78988c';z.strokeRect(x0,y0,x1-x0,y1-y0);
 for(const rr of [0,.001,.005,.02,.05]){let y=Y(M.colebrook(end,rr));if(y>=y0&&y<=y1)label(z,fmt(rr,2),x1+5,y,9,'#66857a','left');}
 label(z,'ε/Dₕ',x1+6,y0-9,10,ink,'left');label(z,'Re',.5*(x0+x1),h-9,12,ink,'center',700);z.save();z.translate(12,.5*(y0+y1));z.rotate(-Math.PI/2);label(z,tr('Fator de Darcy · f','Darcy factor · f'),0,0,11,ink,'center',700);z.restore();
}
$('pipeMoody').addEventListener('click',e=>{if(!chartBounds)return;const b=$('pipeMoody').getBoundingClientRect(),x=e.clientX-b.left,{xmin,xmax,x0,x1}=chartBounds;if(x<x0||x>x1)return;setFlowRe(10**(xmin+(x-x0)/(x1-x0)*(xmax-xmin)));update();});
const palette=[[36,60,119],[44,124,170],[103,183,161],[226,214,122],[231,154,73]];
function col(v){const t=clamp(v/2.25,0,1)*(palette.length-1),i=Math.floor(t),j=Math.min(i+1,palette.length-1),a=t-i;return palette[i].map((x,k)=>Math.round(x*(1-a)+palette[j][k]*a));}
function sectionBitmap(g,regime){const key=[g.shape,g.dh,g.aspect,g.ratio,regime].join('|');if(sectionCache?.key===key)return sectionCache;const n=145,cv=document.createElement('canvas');cv.width=cv.height=n;const c=cv.getContext('2d'),im=c.createImageData(n,n),extent=Math.max(g.w,g.h)*1.04,cy=g.shape==='triangle'?g.h/6:0,fun=M.profile(g,regime);let max=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=extent*((i+.5)/n-.5),y=cy+extent*(.5-(j+.5)/n),k=4*(j*n+i);if(M.distances(g,x,y)>0){const v=fun?fun(x,y):0;max=Math.max(max,v);const rgb=fun?col(v):[82,120,119];im.data.set([...rgb,255],k);}}
 c.putImageData(im,0,0);sectionCache={key,cv,extent,cy,max};return sectionCache;}
function drawSection(){if(!S)return;const t=setup('pipeSection');if(!t)return;const {z,w,h}=t,g=S.g,bm=sectionBitmap(g,S.f.regime),dim=Math.min(w-58,h-64),cx=w/2,cy=(h-10)/2;
 z.fillStyle='#163e43';z.fillRect(0,0,w,h);
 for(let k=0;k<w;k+=28)line(z,k,0,k,h,'#7ea5a21c');for(let k=0;k<h;k+=28)line(z,0,k,w,k,'#7ea5a21c');
 z.imageSmoothingEnabled=true;z.drawImage(bm.cv,cx-dim/2,cy-dim/2,dim,dim);const X=x=>cx+x/bm.extent*dim,Y=y=>cy-(y-bm.cy)/bm.extent*dim;
 z.strokeStyle='#d1eade';z.lineWidth=1.4;z.beginPath();if(g.shape==='circle'||g.shape==='annulus'){z.arc(X(0),Y(0),g.ro/bm.extent*dim,0,Math.PI*2);if(g.ri){z.moveTo(X(g.ri),Y(0));z.arc(X(0),Y(0),g.ri/bm.extent*dim,0,Math.PI*2);}}else if(g.shape==='triangle'){z.moveTo(X(-g.w/2),Y(-g.H/3));z.lineTo(X(g.w/2),Y(-g.H/3));z.lineTo(X(0),Y(2*g.H/3));z.closePath();}else{z.rect(X(-g.w/2),Y(g.h/2),dim*g.w/bm.extent,dim*g.h/bm.extent);}z.stroke();
 label(z,tx(N[g.shape]),12,15,12,'#d8eae2','left',650);label(z,'Dₕ = '+fmt(g.dh*1000,4)+' mm',w-12,h-14,12,'#d8eae2','right');
 if(S.f.regime==='transition'||S.f.regime==='outside')label(z,tr('Sem perfil único','No unique profile'),cx,cy,12,'#fff','center',700);else label(z,'uₘₐₓ/U ≈ '+fmt(bm.max,3),11,h-14,11,'#d8eae2','left');
}
let pressureCache=null;
function drawPressure(){if(!S)return;const t=setup('pipePressure');if(!t)return;const {z,w,h}=t,x0=57,x1=w-24,pTop=19,pBottom=h*.57,tubeTop=h*.68,tubeH=Math.max(34,h*.21),width=x1-x0;
 const max=S.total?Math.max(S.total[1],1e-12):1,Y=p=>pBottom-(p/max)*(pBottom-pTop-9),cv=t.c,key=[cv.width,cv.height,w,h,I.locale()].join('|');
 if(pressureCache?.key===key&&pressureCache.S===S){z.save();z.setTransform(1,0,0,1,0,0);z.drawImage(pressureCache.bitmap,0,0);z.restore();}
 else{
 z.fillStyle='#f8fbf8';z.fillRect(0,0,w,h);for(let j=0;j<=3;j++){let v=max*j/3,y=Y(v);line(z,x0,y,x1,y);label(z,fmt(v*.001,3),x0-7,y,10,ink,'right');}line(z,x0,pTop,x0,pBottom,'#648e80');line(z,x0,pBottom,x1,pBottom,'#648e80');
 label(z,tr('Pressão relativa (kPa)','Relative pressure (kPa)'),x0,pTop-8,10,ink,'left',700);
 if(S.total){if(S.total[0]!==S.total[1]){z.fillStyle='#d4be8d50';z.beginPath();z.moveTo(x0,Y(S.total[0]));z.lineTo(x0,Y(S.total[1]));z.lineTo(x1,Y(S.minor));z.lineTo(x1,Y(S.minor));z.closePath();z.fill();}for(const v of new Set(S.total)){line(z,x0,Y(v),x1,Y(S.minor),accent,2.5,S.total[0]!==S.total[1]?[5,3]:[]);}if(S.minor>0)line(z,x1,Y(S.minor),x1,Y(0),'#d1a15f',3,[3,2]);}
 label(z,'0',x0,pBottom+12,10);label(z,fmt(S.L,4)+' m',x1,pBottom+12,10);label(z,tr('Distância axial','Axial distance'),(x0+x1)/2,pBottom+12,10);
 const grad=z.createLinearGradient(x0,0,x1,0);grad.addColorStop(0,'#649f9a');grad.addColorStop(1,'#2b6272');z.fillStyle=grad;z.fillRect(x0,tubeTop,width,tubeH);line(z,x0,tubeTop,x1,tubeTop,'#22514f',3);line(z,x0,tubeTop+tubeH,x1,tubeTop+tubeH,'#22514f',3);
 const bitmap=pressureCache?.bitmap||document.createElement('canvas');bitmap.width=cv.width;bitmap.height=cv.height;bitmap.getContext('2d').drawImage(cv,0,0);pressureCache={key,S,bitmap};
 }
 z.save();z.beginPath();z.rect(x0,tubeTop,width,tubeH);z.clip();for(let i=0;i<32;i++){const r=(i%8+.5)/8,velocity=S.f.regime==='laminar'?Math.max(.08,4*r*(1-r)):S.f.regime==='turbulent'?(Math.min(r,1-r)*2)**(1/7):.8;let x=x0+((i*.137+phase*velocity)%1)*width,y=tubeTop+r*tubeH;line(z,x-9,y,x+5,y,'#dceee6aa',1.4);z.fillStyle='#eaf5eb';z.beginPath();z.arc(x+5,y,1.6,0,Math.PI*2);z.fill();}z.restore();
 label(z,tr('Entrada','Inlet'),x0,tubeTop+tubeH+12,10,ink,'left');label(z,tr('Saída','Outlet'),x1,tubeTop+tubeH+12,10,ink,'right');
}
function animate(ts){raf=0;if(!playing||!visible||document.hidden)return;let dt=last?Math.min(.05,(ts-last)/1000):0;last=ts;phase=(phase+dt*(.12+.09*Math.log10(1+100*(S?.U||.5))))%500;drawPressure();raf=requestAnimationFrame(animate);}
let debounce=0;const resize=()=>{cancelAnimationFrame(debounce);debounce=requestAnimationFrame(()=>{drawMoody();drawSection();drawPressure();});};new ResizeObserver(resize).observe($('pipeMoody'));new ResizeObserver(resize).observe($('pipeSection'));new ResizeObserver(resize).observe($('pipePressure'));
window.addEventListener('lasci-language',update);
function syncAnimation(){last=0;if(playing&&visible&&!document.hidden){if(!raf)raf=requestAnimationFrame(animate);}else if(raf){cancelAnimationFrame(raf);raf=0;}}
new IntersectionObserver(e=>{visible=e[0].isIntersecting;syncAnimation();if(visible)drawPressure();}).observe($('pipePressure'));
document.addEventListener('visibilitychange',syncAnimation);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches){playing=false;renderPlay();syncAnimation();}});
synchronize();update();
const pipeRow=s=>({shape:s.g.shape,D_h_m:s.g.dh,area_m2:s.g.A,length_m:s.L,velocity_m_s:s.U,flow_m3_s:s.Q,density_kg_m3:s.rho,viscosity_Pa_s:s.mu,roughness_m:s.eps,minor_loss_coefficient:s.Kminor,Re:s.re,relative_roughness:s.rr,regime:s.f.regime,f_Darcy_low:s.f.low,f_Darcy_high:s.f.high,pressure_loss_low_Pa:s.total?.[0],pressure_loss_high_Pa:s.total?.[1],head_low_m:s.head?.[0],head_high_m:s.head?.[1],power_low_W:s.power?.[0],power_high_W:s.power?.[1]});
window.LaSCILabData={id:'pipe',legend:id=>id==='pipeSection'&&S&&['laminar','turbulent'].includes(S.f.regime)?{title:'u/U',min:'0',max:'2.25',palette}:null,datasets:[
{id:'condition',label:['Condição de operação','Operating point'],read:()=>S?[pipeRow(S)]:[]},
{id:'sections',label:['Comparação de geometrias','Shape comparison'],read:()=>rows.map(r=>({comparison_basis:basis,...pipeRow(r)}))},
{id:'pressure',label:['Perfil de pressão','Pressure profile'],read:()=>S?.total?[...Array.from({length:121},(_,i)=>({axial_distance_m:S.L*i/120,location:'upstream_of_outlet_local_loss',pressure_low_Pa:S.minor+S.distributed[0]*(1-i/120),pressure_high_Pa:S.minor+S.distributed[1]*(1-i/120)})),{axial_distance_m:S.L,location:'downstream_of_outlet_local_loss',pressure_low_Pa:0,pressure_high_Pa:0}]:[]},
{id:'moody',label:['Curvas de Moody','Moody curves'],read:()=>{if(!S||!chartBounds)return[];const {xmin,xmax}=chartBounds,curve=(from,to,fn,regime,rr)=>Array.from({length:121},(_,i)=>{const Re=10**(Math.log10(from)+(Math.log10(to)-Math.log10(from))*i/120);return {shape:S.g.shape,regime,relative_roughness:rr,Re,f_Darcy:fn(Re)}});let r=curve(10**xmin,2300,v=>S.g.Po/v,'laminar',null);if(S.rr<=.05)r.push(...curve(4000,10**xmax,v=>M.colebrook(v,S.rr),'turbulent',S.rr));return r}}]};
})();
