(()=>{
'use strict';
const btns=[...document.querySelectorAll('[data-language]')],nav=document.querySelector('#main-nav'),menu=document.querySelector('.menu'),header=document.querySelector('.topbar');
if(!nav||!menu)return;
let lang='pt';
const mobile=matchMedia('(max-width:1120px)');
const scrollRegions=[...document.querySelectorAll('.i-table-wrap,.wake-table-wrap,.pipe-table-wrap,.ero-table-wrap,.settle-table-wrap,.lab-equations')];
const regionLabels={table:['Tabela com rolagem horizontal','Horizontally scrollable table'],equation:['Equações com rolagem horizontal','Horizontally scrollable equations']};
for(const region of scrollRegions){
 const math=region.classList.contains('lab-equations'),hint=document.createElement('p');
 hint.className='table-scroll-note';hint.hidden=true;hint.id='scroll-note-'+(scrollRegions.indexOf(region)+1);
 hint.dataset.pt=math?'Deslize horizontalmente para visualizar a equação completa.':'Deslize horizontalmente para visualizar todas as colunas.';
 hint.dataset.en=math?'Swipe or scroll horizontally to view the full equation.':'Swipe or scroll horizontally to view all columns.';
 region.before(hint);region.dataset.scrollKind=math?'equation':'table';
}
function updateRegions(){
 for(const region of scrollRegions){
  const hint=region.previousElementSibling,overflow=region.scrollWidth>region.clientWidth+2;
  hint.hidden=!overflow;
  if(overflow){region.tabIndex=0;region.setAttribute('role','region');region.setAttribute('aria-label',regionLabels[region.dataset.scrollKind][lang==='en'?1:0]);region.setAttribute('aria-describedby',hint.id);}
  else{region.removeAttribute('tabindex');region.removeAttribute('role');region.removeAttribute('aria-label');region.removeAttribute('aria-describedby');}
 }
}
const setLang=(l,explicit=false)=>{
 lang=l==='en'?'en':'pt';document.documentElement.lang=lang==='en'?'en':'pt-BR';
 document.querySelectorAll('[data-pt][data-en]').forEach(e=>e.textContent=e.dataset[lang]);btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===lang)));
 nav.setAttribute('aria-label',lang==='en'?'Main navigation':'Navegação principal');menu.setAttribute('aria-label',menu.getAttribute('aria-expanded')==='true'?(lang==='en'?'Close menu':'Fechar menu'):(lang==='en'?'Open menu':'Abrir menu'));
 document.title=(document.body.dataset.pageTitlePt&&document.body.dataset.pageTitleEn)?(lang==='en'?document.body.dataset.pageTitleEn:document.body.dataset.pageTitlePt):document.body.dataset.page==='publications'?(lang==='en'?'LaSCI | Publications':'LaSCI | Publicações'):(lang==='en'?'LaSCI | Physics, simulation and intelligence':'LaSCI | Física, simulação e inteligência');
 document.querySelectorAll('[data-aria-pt][data-aria-en]').forEach(el=>el.setAttribute('aria-label',lang==='en'?el.dataset.ariaEn:el.dataset.ariaPt));
 document.querySelectorAll('[data-title-pt][data-title-en]').forEach(el=>el.title=lang==='en'?el.dataset.titleEn:el.dataset.titlePt);
 document.querySelectorAll('[data-alt-pt][data-alt-en]').forEach(el=>el.alt=lang==='en'?el.dataset.altEn:el.dataset.altPt);
 try{localStorage.setItem('lasci-language',lang)}catch(e){}
 if(explicit){try{const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url)}catch(e){}}
 window.dispatchEvent(new CustomEvent('lasci-language',{detail:lang}));
 requestAnimationFrame(updateRegions);
};
btns.forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.language,true)));
const isOpen=()=>menu.getAttribute('aria-expanded')==='true';
const setMenu=(open,focus=false)=>{
 open=Boolean(open&&mobile.matches);nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?(lang==='en'?'Close menu':'Fechar menu'):(lang==='en'?'Open menu':'Abrir menu'));
 if(focus){if(open)nav.querySelector('a')?.focus();else menu.focus();}
};
menu.addEventListener('click',()=>setMenu(!isOpen(),true));
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){e.preventDefault();setMenu(false,true)}});
document.addEventListener('pointerdown',e=>{if(isOpen()&&header&&!header.contains(e.target))setMenu(false)});
mobile.addEventListener('change',()=>setMenu(false));
let initial='pt';try{const param=new URL(location.href).searchParams.get('lang');initial=param==='en'||param==='pt'?param:(localStorage.getItem('lasci-language')||'pt')}catch(e){}
setLang(initial);document.documentElement.dataset.lasciReady='true';
if(typeof ResizeObserver==='function'){const resize=new ResizeObserver(updateRegions);scrollRegions.forEach(r=>resize.observe(r));}
document.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS')requestAnimationFrame(updateRegions)},true);
window.addEventListener('load',updateRegions);
})();
