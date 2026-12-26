(()=>{
'use strict';
const I=window.LaSCII18n,nav=document.querySelector('#main-nav'),menu=document.querySelector('.menu'),header=document.querySelector('.topbar'),switcher=document.querySelector('.lang');
if(!I||!nav||!menu||!switcher){document.documentElement.removeAttribute('data-i18n-pending');return;}
const mobile=matchMedia('(max-width:1490px)'),scrollRegions=[...document.querySelectorAll('.i-table-wrap,.wake-table-wrap,.pipe-table-wrap,.ero-table-wrap,.settle-table-wrap,.lab-equations')];
const tr=(pt,en)=>I.t(pt,en),regionLabels={table:['Tabela com rolagem horizontal','Horizontally scrollable table'],equation:['Equações com rolagem horizontal','Horizontally scrollable equations']};
for(const [index,region] of scrollRegions.entries()){
 const math=region.classList.contains('lab-equations'),hint=document.createElement('p');
 hint.className='table-scroll-note';hint.hidden=true;hint.id='scroll-note-'+(index+1);
 hint.dataset.pt=math?'Deslize horizontalmente para visualizar a equação completa.':'Deslize horizontalmente para visualizar todas as colunas.';
 hint.dataset.en=math?'Swipe or scroll horizontally to view the full equation.':'Swipe or scroll horizontally to view all columns.';
 region.before(hint);region.dataset.scrollKind=math?'equation':'table';
}
let regionFrame=0;
function scheduleRegions(){if(!regionFrame)regionFrame=requestAnimationFrame(()=>{regionFrame=0;updateRegions()});}
function updateRegions(){
 for(const region of scrollRegions){const hint=region.previousElementSibling,overflow=region.scrollWidth>region.clientWidth+2;if(hint.hidden===overflow)hint.hidden=!overflow;
  if(overflow){region.tabIndex=0;region.setAttribute('role','region');region.setAttribute('aria-label',I.pair({pt:regionLabels[region.dataset.scrollKind][0],en:regionLabels[region.dataset.scrollKind][1]}));region.setAttribute('aria-describedby',hint.id);}
  else{region.removeAttribute('tabindex');region.removeAttribute('role');region.removeAttribute('aria-label');region.removeAttribute('aria-describedby');}
 }
}
const flags=new Map();
const flag=(code)=>{
 if(flags.has(code))return flags.get(code);
 let star=(cx,cy,r,rot=-Math.PI/2)=>{let pts=[];for(let i=0;i<10;i++){let a=rot+i*Math.PI/5,rr=i%2?r*.382:r;pts.push((cx+rr*Math.cos(a)).toFixed(2)+','+(cy+rr*Math.sin(a)).toFixed(2));}return pts.join(' ');};
 let svg={
 pt:'<rect width="36" height="24" fill="#009739"/><path d="M18 3 33 12 18 21 3 12Z" fill="#ffdf00"/><circle cx="18" cy="12" r="6.6" fill="#002776"/><path d="M12 10c5-.6 9.4 1.3 12.3 4.1" stroke="#fff" stroke-width="1.7" fill="none"/><g fill="#fff"><circle cx="17" cy="14.8" r=".5"/><circle cx="20" cy="15.7" r=".45"/><circle cx="15" cy="12.3" r=".4"/></g>',
 en:'<rect width="36" height="24" fill="#fff"/>'+Array.from({length:7},(_,i)=>'<rect y="'+(i*48/13)+'" width="36" height="'+24/13+'" fill="#b22234"/>').join('')+'<rect width="15" height="'+24*7/13+'" fill="#3c3b6e"/>'+Array.from({length:4},(_,r)=>Array.from({length:5},(_,c)=>'<circle cx="'+(1.7+c*2.8+(r%2)*.4)+'" cy="'+(1.6+r*2.9)+'" r=".57" fill="#fff"/>').join('')).join(''),
 fr:'<path fill="#0055a4" d="M0 0h12v24H0z"/><path fill="#fff" d="M12 0h12v24H12z"/><path fill="#ef4135" d="M24 0h12v24H24z"/>',
 es:'<rect width="36" height="24" fill="#aa151b"/><rect y="6" width="36" height="12" fill="#f1bf00"/><path d="M9 9h5v5l-2.5 2-2.5-2z" fill="#b5262b"/><path d="M9.5 10h4v3.7h-4z" fill="#fff0b5"/><path d="M10 10v4m2 0v-4" stroke="#b5262b" stroke-width=".6"/>',
 de:'<rect width="36" height="8" fill="#000"/><rect y="8" width="36" height="8" fill="#dd0000"/><rect y="16" width="36" height="8" fill="#ffce00"/>',
 zh:'<rect width="36" height="24" fill="#de2910"/><polygon fill="#ffde00" points="'+star(6,6,4)+'"/>'+[[12,2],[15,5],[15,9],[12,12]].map(([x,y])=>'<polygon fill="#ffde00" points="'+star(x,y,1.45,Math.atan2(6-y,6-x))+'"/>').join(''),
 ja:'<rect width="36" height="24" fill="#fff"/><circle cx="18" cy="12" r="7.1" fill="#bc002d"/>'
 };
 const mark='<svg class="lang-flag" viewBox="0 0 36 24" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+svg[code]+'</svg>';flags.set(code,mark);return mark;
};
switcher.classList.add('lang-switcher');switcher.removeAttribute('aria-label');switcher.replaceChildren();
const trigger=document.createElement('button');trigger.type='button';trigger.className='lang-trigger';trigger.id='lang-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-controls','lang-options');
const options=document.createElement('div');options.className='lang-options';options.id='lang-options';options.setAttribute('role','listbox');options.hidden=true;
const live=document.createElement('span');live.className='lang-status';live.id='lang-status';live.setAttribute('role','status');live.setAttribute('aria-live','polite');
for(const [code,v] of Object.entries(I.LANGS)){
 const b=document.createElement('button');b.type='button';b.className='lang-option';b.dataset.locale=code;b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.tabIndex=-1;
 b.innerHTML=flag(code)+'<span lang="'+v.tag+'">'+v.native+'</span><span class="lang-check" aria-hidden="true">✓</span>';options.append(b);
}
switcher.append(trigger,options,live);
const optionButtons=[...options.querySelectorAll('button')],languageNames={pt:['Português (Brasil)','Portuguese (Brazil)'],en:['Inglês (Estados Unidos)','English (United States)'],fr:['Francês','French'],es:['Espanhol','Spanish'],de:['Alemão','German'],zh:['Chinês simplificado','Simplified Chinese'],ja:['Japonês','Japanese']};
function selectedUI(){
 const code=I.lang,v=I.LANGS[code];trigger.innerHTML=flag(code)+'<span class="lang-code" lang="'+v.tag+'">'+v.code+'</span><i class="lang-caret" aria-hidden="true"></i>';
 trigger.setAttribute('aria-label',tr('Selecionar idioma','Choose language')+' · '+v.native);trigger.title=tr('Selecionar idioma','Choose language');
 options.setAttribute('aria-label',tr('Idioma','Language'));
 optionButtons.forEach(b=>{let selected=b.dataset.locale===code;b.setAttribute('aria-selected',String(selected));b.classList.toggle('selected',selected);const p=languageNames[b.dataset.locale];b.setAttribute('aria-label',tr(p[0],p[1])+' · '+I.LANGS[b.dataset.locale].native);});
}
const isOpen=()=>menu.getAttribute('aria-expanded')==='true';
function setMenu(open,focus=false){
 open=Boolean(open&&mobile.matches);nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?tr('Fechar menu','Close menu'):tr('Abrir menu','Open menu'));
 if(open)closeLanguages(false);
 if(focus){if(open)nav.querySelector('a')?.focus();else menu.focus();}
}
function closeLanguages(focus=false){options.hidden=true;trigger.setAttribute('aria-expanded','false');optionButtons.forEach(b=>b.tabIndex=-1);if(focus)trigger.focus();}
function openLanguages(){setMenu(false);options.hidden=false;trigger.setAttribute('aria-expanded','true');optionButtons.forEach(b=>b.tabIndex=0);(optionButtons.find(b=>b.dataset.locale===I.lang)||optionButtons[0]).focus();}
trigger.addEventListener('click',()=>options.hidden?openLanguages():closeLanguages(true));
trigger.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();openLanguages();if(e.key==='Home')optionButtons[0].focus();if(e.key==='End'||e.key==='ArrowUp')optionButtons.at(-1).focus();}});
options.addEventListener('keydown',e=>{
 const i=optionButtons.indexOf(document.activeElement);
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();optionButtons[e.key==='Home'?0:e.key==='End'?optionButtons.length-1:(i+(e.key==='ArrowDown'?1:-1)+optionButtons.length)%optionButtons.length].focus();}
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeLanguages(true);}
});
switcher.addEventListener('focusout',e=>{if(e.relatedTarget&&!switcher.contains(e.relatedTarget))closeLanguages(false);});
let revision=0;
async function setLang(l,explicit=false){
 const current=++revision;if(explicit){trigger.setAttribute('aria-busy','true');live.textContent=tr('Carregando idioma…','Loading language…');}
 const result=await I.activate(l,{explicit,remember:!explicit&&(I.source==='url'||I.source==='legacy')});
 if(!result.applied||current!==revision)return;
 const lang=I.lang;
 document.querySelectorAll('[data-pt][data-en]').forEach(e=>{const value=tr(e.dataset.pt,e.dataset.en);if(e.textContent!==value)e.textContent=value;});
 nav.setAttribute('aria-label',tr('Navegação principal','Main navigation'));menu.setAttribute('aria-label',isOpen()?tr('Fechar menu','Close menu'):tr('Abrir menu','Open menu'));
 document.title=(document.body.dataset.pageTitlePt&&document.body.dataset.pageTitleEn)?tr(document.body.dataset.pageTitlePt,document.body.dataset.pageTitleEn):document.body.dataset.page==='publications'?tr('LaSCI | Publicações','LaSCI | Publications'):tr('LaSCI | Física, simulação e inteligência','LaSCI | Physics, simulation and intelligence');
 for(const [attr,pt,en] of [['aria-label','ariaPt','ariaEn'],['title','titlePt','titleEn'],['alt','altPt','altEn'],['placeholder','placeholderPt','placeholderEn']]){
  const prefix=attr==='aria-label'?'aria':attr;document.querySelectorAll('[data-'+prefix+'-pt][data-'+prefix+'-en]').forEach(el=>{const value=tr(el.dataset[pt],el.dataset[en]);if(el.getAttribute(attr)!==value)el.setAttribute(attr,value);});
 }
 document.querySelectorAll('.lang-flag').forEach(e=>e.setAttribute('aria-hidden','true'));selectedUI();
 // Update the meta description with an existing translated lead when available.
 const lead=document.querySelector('main .lab-lead[data-pt],main .hero-copy p[data-pt],main .i-hero p[data-pt],main .r-hero p[data-pt],main .pub-hero-copy p[data-pt]');
 const desc=document.querySelector('meta[name="description"]');if(lead&&desc)desc.content=lead.textContent;
 const localizedPage=document.documentElement.dataset.localePage;
 if(localizedPage){try{
  const route=lang+'/'+(localizedPage==='index.html'?'':localizedPage);
  const url=new URL(route,document.baseURI),currentURL=new URL(location.href);url.search=currentURL.search;url.searchParams.delete('lang');url.hash=currentURL.hash;
  if(explicit&&!result.failed){
   // Existing locale routes have a root-relative <base>; canonical routes
   // keep their original path so all relative assets remain correctly rooted.
   if(document.documentElement.dataset.siteLocale){history.replaceState(null,'',url);document.documentElement.dataset.siteLocale=lang;}
   else{currentURL.searchParams.set('lang',lang);history.replaceState(null,'',currentURL);}
  }
  for(const a of document.querySelectorAll('a[data-local-route]')){
   const raw=a.dataset.localRoute;if(raw.startsWith('#')){a.href=location.pathname+location.search+raw;continue;}
   const next=new URL(raw,document.baseURI);const filename=next.pathname.split('/').at(-1)||'index.html';a.href=new URL(lang+'/'+(filename==='index.html'?'':filename)+next.search+next.hash,document.baseURI).href;
  }
  const alternate=document.querySelector('link[rel="alternate"][data-lang="'+lang+'"]');if(alternate){const canonical=document.querySelector('link[rel="canonical"]');if(canonical)canonical.href=alternate.href;const og=document.querySelector('meta[property="og:url"]');if(og)og.content=alternate.href;}
 }catch{}}
 else if(explicit&&!result.failed){try{const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url)}catch{}}
 for(const [key,value] of [['og:title',document.title],['og:description',desc?.content||'']]){const m=document.querySelector('meta[property="'+key+'"]');if(m)m.content=value}
 const ogLocale=document.querySelector('meta[property="og:locale"]');if(ogLocale)ogLocale.content={pt:'pt_BR',en:'en_US',fr:'fr_FR',es:'es_ES',de:'de_DE',zh:'zh_CN',ja:'ja_JP'}[lang];
 for(const [key,value] of [['twitter:title',document.title],['twitter:description',desc?.content||'']]){const m=document.querySelector('meta[name="'+key+'"]');if(m)m.content=value}
 window.dispatchEvent(new CustomEvent('lasci-language',{detail:lang}));
 trigger.removeAttribute('aria-busy');live.textContent=result.failed?tr('Não foi possível carregar o idioma. O inglês será exibido.','Could not load the language. English will be shown.'):'';
 document.documentElement.removeAttribute('data-i18n-pending');document.documentElement.dataset.lasciReady='true';scheduleRegions();
}
optionButtons.forEach(b=>b.addEventListener('click',()=>{const value=b.dataset.locale;closeLanguages(true);setLang(value,true);}));
menu.addEventListener('click',()=>setMenu(!isOpen(),true));nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!options.hidden){e.preventDefault();closeLanguages(true);}else if(isOpen()){e.preventDefault();setMenu(false,true);}}});
document.addEventListener('pointerdown',e=>{if(isOpen()&&header&&!header.contains(e.target))setMenu(false);if(!options.hidden&&!switcher.contains(e.target))closeLanguages(false);});
mobile.addEventListener('change',()=>{setMenu(false);closeLanguages(false);});
selectedUI();setLang(I.initial).catch(()=>{document.documentElement.removeAttribute('data-i18n-pending');document.documentElement.dataset.lasciReady='true';});
if(typeof ResizeObserver==='function'){const resize=new ResizeObserver(scheduleRegions);scrollRegions.forEach(r=>resize.observe(r));}
document.addEventListener('toggle',e=>{if(e.target.tagName==='DETAILS')scheduleRegions()},true);window.addEventListener('load',scheduleRegions);
})();
