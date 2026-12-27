(()=>{'use strict';
const $=id=>document.getElementById(id),I=window.LaSCII18n,D=window.CFDDesign,R=window.CFDStudioRender,L=window.CFDDesignLabels,script=document.currentScript.src;
const tr=k=>I.t(...L[k]),fmt=(v,n=3)=>Number.isFinite(v)?I.formatNumber(v,{maximumFractionDigits:n}):'—';
let pinnedB=false,plan=[],rows=[],fields=new Map(),worker=null,running=false,index=0,token=0,state='ready',progress=0,timer=null,lastStudy=null,failures=0;
const renderers={A:new R.Renderer($('designCanvasA')),B:new R.Renderer($('designCanvasB'))};
const chosen=name=>[...document.querySelectorAll('input[name="'+name+'"]:checked')].map(x=>x.value);
const input=()=>({selected:chosen('shape'),heights:chosen('height').map(Number),nx:+$('designMesh').value,U:+$('designSpeed').value,diameter:+$('designDiameter').value,end:+$('designTime').value});
function label(r){return tr(r.shape)+(r.h?' · '+Math.round(r.h*100)+'%':'')}
function updateCount(){const c=input(),n=c.selected.length*c.heights.length;$('designCount').textContent=n?String(n+1):'0';$('designRun').disabled=running||!n;if(!running&&state==='ready'){$('designStatus').textContent=tr(n?'ready':'invalid')}}
function status(){ $('designStatus').textContent=tr(state)+(running&&index<plan.length?' · '+(index+1)+' / '+plan.length+' · t = '+fmt(progress,2)+' s':'');$('designProgress').max=Math.max(1,plan.length);$('designProgress').value=running&&index<plan.length?index+progress/plan[index].end:rows.length; $('designSettings').disabled=running;$('designStop').disabled=!running;updateCount()}
function svg(name,attrs,text){const e=document.createElementNS('http://www.w3.org/2000/svg',name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!==undefined)e.textContent=text;return e}
function graph(){
 const g=$('designPlot');g.replaceChildren();const a=rows.filter(x=>x.valid),front=new Set(D.frontier(a)),w=560,h=350,l=66,r=516,t=20,b=304;
 if(!a.length){g.append(svg('text',{x:w/2,y:h/2,'text-anchor':'middle',fill:'#527571','font-size':15},tr('ready')));return}
 let min=Math.min(0,...a.map(x=>x.pressure)),max=Math.max(...a.map(x=>x.pressure),.01);max+=(max-min)*.08;
 const maxY=Math.max(5,...a.map(x=>x.capture))*1.15,x=v=>l+(r-l)*(v-min)/(max-min),y=v=>b-(b-t)*v/maxY;
 for(let k=0;k<=5;k++){const u=min+(max-min)*k/5,v=maxY*k/5;g.append(svg('line',{x1:x(u),x2:x(u),y1:t,y2:b,stroke:'#ccdcd6','stroke-dasharray':'3 4'}),svg('line',{x1:l,x2:r,y1:y(v),y2:y(v),stroke:'#ccdcd6','stroke-dasharray':'3 4'}),svg('text',{x:x(u),y:b+23,'text-anchor':'middle',fill:'#536e71','font-size':13},fmt(u,2)),svg('text',{x:l-9,y:y(v)+4,'text-anchor':'end',fill:'#536e71','font-size':13},fmt(v,1)))}
 g.append(svg('path',{d:'M'+l+' '+t+'V'+b+'H'+r,fill:'none',stroke:'#315f5b','stroke-width':1.5}));
 const f=a.filter(z=>front.has(z.id)).sort((x,y)=>x.pressure-y.pressure);if(f.length>1)g.append(svg('polyline',{points:f.map(z=>x(z.pressure)+','+y(z.capture)).join(' '),fill:'none',stroke:'#b88950','stroke-width':2,'stroke-dasharray':'5 5'}));
 for(const z of a){const c=svg('circle',{cx:x(z.pressure),cy:y(z.capture),r:front.has(z.id)?7:5,fill:front.has(z.id)?'#176353':'#88b6ad',stroke:front.has(z.id)?'#d8ad70':'#fff','stroke-width':2});c.append(svg('title',{},label(z)+' · '+fmt(z.pressure,3)+' Pa · '+fmt(z.capture,2)+'%'));g.append(c)}
}
function table(){
 const body=$('designRows'),front=new Set(D.frontier(rows));body.replaceChildren();
 for(const z of rows){const row=document.createElement('tr');row.dataset.pareto=front.has(z.id);row.dataset.valid=z.valid;
 const values=[(front.has(z.id)?'★ ':'')+label(z),z.h?fmt(z.h,2):'—',fmt(z.pressure),fmt(z.capture,2),fmt(z.wall,2),fmt(z.escaped,2),fmt(z.active,2),Number.isFinite(z.impactEnergy)?z.impactEnergy.toExponential(2):'—',tr(z.valid?'valid':'failed')];values.forEach(v=>{const td=document.createElement('td');td.textContent=v;row.append(td)});body.append(row)}
 $('designValid').textContent=rows.length?rows.filter(x=>x.valid).length+' / '+(plan.length||rows.length):'—';$('designHint').hidden=rows.length>0;
 const fl=$('designFront');fl.replaceChildren();for(const z of rows.filter(x=>front.has(x.id)).sort((a,b)=>a.pressure-b.pressure)){const li=document.createElement('li'),name=document.createElement('strong'),data=document.createElement('span');name.textContent='★ '+label(z);data.textContent=fmt(z.pressure,2)+' Pa · '+fmt(z.capture,1)+'%';li.append(name,data);fl.append(li)}
 $('designCSV').disabled=!rows.length;$('designJSON').disabled=!rows.length;graph();selectors();
}
function selectors(){const a=rows.filter(z=>z.valid&&fields.has(z.id)),front=new Set(D.frontier(a));
 for(const k of ['A','B']){const sel=$('designSelect'+k),old=sel.value;sel.replaceChildren();for(const z of a){const o=document.createElement('option');o.value=z.id;o.textContent=label(z)+(front.has(z.id)?' ★':'');sel.append(o)}sel.disabled=!a.length;if((k==='A'||pinnedB)&&a.some(z=>z.id===old))sel.value=old;else if(a.length)sel.value=k==='A'?a[0].id:a.reduce((x,y)=>x.capture>y.capture?x:y).id;}
 draw();
}
function studioLink(z){const lang=document.documentElement.dataset.siteLocale||I.lang;const u=new URL('cfd-studio.html',location.href);u.search='';u.hash='';u.searchParams.set('setup',JSON.stringify({version:1,config:z.config,endTime:z.end}));return u.href}
function draw(){
 const z=['A','B'].map(k=>rows.find(x=>x.id===$('designSelect'+k).value)),a=z.map(q=>fields.get(q?.id));let m=0;for(const s of a)if(s)m=Math.max(m,R.fieldRange(s,'speed').max);
 $('designScale').textContent=m>0?'0 – '+fmt(m,3):'—';
 for(let i=0;i<2;i++){const k=['A','B'][i],link=$('designOpen'+k);link.hidden=!a[i];if(a[i]){renderers[k].draw(a[i],{field:'speed',range:{min:0,max:m},paused:true,inertial:true,streamlines:false});link.href=studioLink(z[i])}else renderers[k].clear()}
}
function dispose(){if(timer)clearTimeout(timer);timer=null;if(worker)worker.terminate();worker=null}
function finish(cancelled=false){dispose();running=false;state=cancelled?'cancelled':failures?'partial':'done';status();table()}
function failed(design){failures++;rows.push({id:design.id,shape:design.shape,h:design.h,config:design.config,end:design.end,valid:false});index++;progress=0;status();table();next()}
function next(){if(!running)return;if(index>=plan.length){finish();return}const current=plan[index],id=++token;
 try{worker=new Worker(new URL('cfd-design-worker.js?v=1',script));}catch{failed(current);return}
 timer=setTimeout(()=>{dispose();failed(current)},120000);
 worker.onmessage=({data})=>{if(!running||data.id!==token)return;if(data.type==='progress'){progress=data.time;status();return}dispose();if(data.type!=='result'){failed(current);return}
 rows.push(data.result);if(data.result.valid)fields.set(current.id,data.field);else failures++;index++;progress=0;table();if(index<plan.length)status();next()};
 worker.onerror=()=>{dispose();if(running&&token===id)failed(current)};worker.postMessage({id,design:current});status()
}
function run(){try{plan=D.plan(input())}catch{state='ready';updateCount();return}dispose();rows=[];fields.clear();pinnedB=false;index=0;progress=0;failures=0;lastStudy=input();running=true;state='running';table();next()}
function download(name,value,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([value],{type}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('designRun').addEventListener('click',run);$('designStop').addEventListener('click',()=>{token++;finish(true)});$('designSettings').addEventListener('change',updateCount);
$('designSelectA').addEventListener('change',draw);$('designSelectB').addEventListener('change',()=>{pinnedB=true;draw()});
$('designCSV').addEventListener('click',()=>{const keys=['id','shape','h','pressure','capture','wall','escaped','active','impactEnergy','end','injected','steps','divRms','massImbalance','particleBalance','invalid','rejected','valid'];download('lasci-design-study.csv',[keys.join(','),...rows.map(r=>keys.map(k=>r[k]??'').join(','))].join('\n'),'text/csv;charset=utf-8')});
$('designJSON').addEventListener('click',()=>download('lasci-design-study.json',JSON.stringify({version:1,parameters:lastStudy,planned:plan,results:rows,pareto:D.frontier(rows)},null,2),'application/json'));
window.addEventListener('lasci-language',()=>{status();table()});window.addEventListener('pagehide',()=>{if(running){token++;finish(true)}else dispose()});if(window.ResizeObserver){const ro=new ResizeObserver(draw);ro.observe($('designCanvasA'));ro.observe($('designCanvasB'))}else window.addEventListener('resize',draw);
status();table();
})();
