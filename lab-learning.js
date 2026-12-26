(() => {'use strict';
const I=window.LaSCII18n,$=id=>document.getElementById(id),tr=(pt,en)=>I.t(pt,en);
const filters=[...document.querySelectorAll('[data-level-filter]')],cards=[...document.querySelectorAll('.lab-experiment-card[data-level]')];
filters.forEach(b=>b.addEventListener('click',()=>{
 const level=b.dataset.levelFilter;filters.forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
 cards.forEach(card=>card.hidden=level!=='all'&&card.dataset.level!==level);
}));
const cfg=window.LaSCILabData,cs=$('lab-csv-select'),ps=$('lab-png-select'),status=$('lab-export-status');
if(!cfg||!cs||!ps||!status)return;
function resetOptions(){
 const prior=cs.value,priorPng=ps.value;
 cs.replaceChildren(...cfg.datasets.map(x=>{const e=document.createElement('option');e.value=x.id;e.textContent=tr(...x.label);return e}));
 const canvases=[...document.querySelectorAll('main canvas[id]')];ps.replaceChildren(...canvases.map(x=>{const e=document.createElement('option');e.value=x.id;e.textContent=x.getAttribute('aria-label')||x.id;return e}));
 if([...cs.options].some(x=>x.value===prior))cs.value=prior;
 if([...ps.options].some(x=>x.value===priorPng))ps.value=priorPng;
 $('lab-png').disabled=!ps.options.length;
}
const setStatus=(pt,en)=>{status.textContent=tr(pt,en)};
function cell(v){if(v==null||typeof v==='number'&&!Number.isFinite(v))return '';const s=String(v);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function csv(rows){const keys=[...new Set(rows.flatMap(o=>Object.keys(o)))];return keys.map(cell).join(',')+'\r\n'+rows.map(o=>keys.map(k=>cell(o[k])).join(',')).join('\r\n')+'\r\n'}
$('lab-csv').addEventListener('click',()=>{
 const d=cfg.datasets.find(x=>x.id===cs.value);if(!d)return;
 try{const rows=d.read();if(!Array.isArray(rows)||!rows.length){setStatus('Não há dados numéricos disponíveis para esta condição.','No numerical data are available for this condition.');return}
 download(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}),'lasci-'+cfg.id+'-'+d.id+'.csv');setStatus('Dados exportados.','Data exported.');
 }catch{setStatus('Não há dados numéricos disponíveis para esta condição.','No numerical data are available for this condition.')}
});
$('lab-png').addEventListener('click',()=>{
 const canvas=$(ps.value);if(!canvas||!canvas.width||!canvas.height||cfg.ready&&!cfg.ready(canvas.id)){setStatus('Figura ainda não disponível.','Figure not ready.');return}
 try{
 // Capture immediately at the displayed instant, preserving physical axes and colors.
 const snapshot=document.createElement('canvas');const legend=cfg.legend?.(canvas.id),k=Math.max(1,Math.min(2,canvas.width/(canvas.clientWidth||canvas.width)));snapshot.width=canvas.width;snapshot.height=canvas.height+(legend?Math.round(66*k):0);const c=snapshot.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,snapshot.width,snapshot.height);c.drawImage(canvas,0,0);
 if(legend){const w=snapshot.width,y=canvas.height,margin=Math.max(14,16*k),size=12*k;c.font='600 '+size+'px system-ui';c.fillStyle='#244f47';c.textBaseline='top';c.textAlign='center';c.fillText(legend.title||'',w/2,y+4*k,w-2*margin);const grad=c.createLinearGradient(margin,0,w-margin,0);legend.palette.forEach((rgb,i)=>grad.addColorStop(i/(legend.palette.length-1),'rgb('+rgb.join(',')+')'));c.fillStyle=grad;c.fillRect(margin,y+21*k,w-2*margin,13*k);c.fillStyle='#244f47';c.font='500 '+size+'px system-ui';c.textAlign='left';c.fillText(legend.min,margin,y+40*k);if(legend.mid!=null){c.textAlign='center';c.fillText(legend.mid,w/2,y+40*k)}c.textAlign='right';c.fillText(legend.max,w-margin,y+40*k)}
 snapshot.toBlob(blob=>{if(!blob){setStatus('Figura ainda não disponível.','Figure not ready.');return}download(blob,'lasci-'+cfg.id+'-'+canvas.id+'.png');setStatus('Figura exportada.','Figure exported.')},'image/png');
 }catch{setStatus('Figura ainda não disponível.','Figure not ready.')}
});
window.addEventListener('lasci-language',()=>{resetOptions();status.textContent=''});resetOptions();
})();
