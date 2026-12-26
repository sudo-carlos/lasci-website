(()=>{
const I=window.LaSCII18n,collection=LASCI_PUBLICATIONS;
const themes={
 cfd:{pt:'CFD e escoamentos',en:'CFD and flows',short:{pt:'CFD',en:'CFD'}},
 erosion:{pt:'Erosão e integridade',en:'Erosion and integrity',short:{pt:'Erosão',en:'Erosion'}},
 sciml:{pt:'SciML e modelos reduzidos',en:'SciML and reduced-order models',short:{pt:'SciML',en:'SciML'}},
 energy:{pt:'Energia e sustentabilidade',en:'Energy and sustainability',short:{pt:'Energia',en:'Energy'}},
 manufacturing:{pt:'Manufatura e materiais',en:'Manufacturing and materials',short:{pt:'Manufatura',en:'Manufacturing'}},
 heat:{pt:'Transferência de calor',en:'Heat transfer',short:{pt:'Calor',en:'Heat'}},
 sensors:{pt:'Sensores e fotônica',en:'Sensors and photonics',short:{pt:'Sensores',en:'Sensors'}}
};
let lang=I.lang;const tr=(p,e)=>I.t(p,e);
const el=id=>document.getElementById(id);
const query=el('pub-query'),year=el('pub-year'),theme=el('pub-theme'),sort=el('pub-sort'),results=el('pub-results'),chips=el('theme-chips'),count=el('pub-count'),zero=el('zero-state'),reset=el('reset-filters');
const years=[...new Set(collection.map(x=>x.year))].sort((a,b)=>b-a);
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const fold=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function buildFilters(){
 const y=year.value,t=theme.value;year.replaceChildren();theme.replaceChildren();
 const opt=(v,label)=>{const o=make('option',null,label);o.value=v;return o;};
 year.append(opt('',tr('Todos os anos','All years')),...years.map(x=>opt(String(x),String(x))));
 theme.append(opt('',tr('Todas as áreas','All themes')),...Object.entries(themes).map(([k,t])=>opt(k,I.pair(t))));
 year.value=y;theme.value=t;
 chips.replaceChildren();
 Object.entries(themes).forEach(([key,info])=>{const b=make('button','theme-chip',I.pair(info.short));b.type='button';b.dataset.theme=key;b.setAttribute('aria-pressed',String(theme.value===key));b.addEventListener('click',()=>{theme.value=theme.value===key?'':key;render()});chips.append(b)});
 query.placeholder=tr(query.dataset.placeholderPt,query.dataset.placeholderEn);
}
function matches(p){
 if(year.value&&String(p.year)!==year.value)return false;
 if(theme.value&&!p.tags.includes(theme.value))return false;
 const terms=fold(query.value).split(/\s+/).filter(Boolean);
 const hay=fold([p.title,p.venue,p.year,...p.tags,...p.tags.flatMap(k=>[themes[k].pt,themes[k].en,I.pair(themes[k]),I.pair(themes[k].short)])].join(' '));
 return terms.every(t=>hay.includes(t));
}
function card(p){
 const article=make('article','publication-entry');article.dataset.publicationId=p.id;
 const main=make('div','entry-content'),h=make('h3'),link=make('a',null,p.title);link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';h.append(link);
 const venue=make('p','entry-venue',p.venue);
 const tags=make('div','entry-tags');p.tags.forEach(k=>tags.append(make('span','tag',I.pair(themes[k]))));
 main.append(h,venue,tags);
 const go=make('a','entry-link',tr('Acessar publicação','Open publication'));go.href=p.url;go.target='_blank';go.rel='noopener noreferrer';go.setAttribute('aria-label',I.format('Acessar publicação: {0}','Open publication: {0}',[p.title]));
 article.append(main,go);return article;
}
function render(){
 const filtered=collection.filter(matches);const order=sort.value||'desc';
 if(order==='title')filtered.sort((a,b)=>a.title.localeCompare(b.title,'en',{sensitivity:'base'}));
 else filtered.sort((a,b)=>(order==='asc'?a.year-b.year:b.year-a.year)||a.id-b.id);
 results.replaceChildren();let n=filtered.length;
 count.textContent=new Intl.PluralRules(I.locale()).select(n)==='one'?I.format('{0} publicação encontrada','{0} publication found',[I.formatNumber(n)]):I.format('{0} publicações encontradas','{0} publications found',[I.formatNumber(n)]);
 zero.hidden=n!==0;reset.disabled=!(query.value||year.value||theme.value||order!=='desc');
 reset.style.opacity=reset.disabled?'.55':'1';
 [...chips.querySelectorAll('button')].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===theme.value)));
 if(order==='title'&&n){
 const box=make('section','year-group year-flat'),head=make('div','year-header');head.append(make('h2',null,'A–Z'),make('span',null,tr('Por título','By title')));
 const list=make('div','year-items');filtered.forEach(p=>{const c=card(p);c.querySelector('.entry-venue').prepend(document.createTextNode(p.year+' · '));list.append(c)});box.append(head,list);results.append(box);
 }else{
 const groups=new Map();filtered.forEach(p=>{if(!groups.has(p.year))groups.set(p.year,[]);groups.get(p.year).push(p)});
 for(const [y,items] of groups){const box=make('section','year-group');box.setAttribute('aria-labelledby','year-title-'+y);const head=make('div','year-header'),h=make('h2',null,String(y));h.id='year-title-'+y;head.append(h,make('span',null,new Intl.PluralRules(I.locale()).select(items.length)==='one'?I.format('{0} registro','{0} record',[I.formatNumber(items.length)]):I.format('{0} registros','{0} records',[I.formatNumber(items.length)])));const list=make('div','year-items');items.forEach(p=>list.append(card(p)));box.append(head,list);results.append(box)}
 }
}
const clear=()=>{query.value='';year.value='';theme.value='';sort.value='desc';render();query.focus()};
query.addEventListener('input',render);[year,theme,sort].forEach(x=>x.addEventListener('change',render));el('publication-filters').addEventListener('submit',e=>{e.preventDefault();render()});reset.addEventListener('click',clear);el('zero-reset').addEventListener('click',clear);
window.addEventListener('lasci-language',e=>{lang=e.detail;buildFilters();render()});
el('stat-total').textContent=collection.length;el('stat-years').textContent=Math.min(...years)+'–'+String(Math.max(...years)).slice(-2);el('stat-themes').textContent=Object.keys(themes).length;
buildFilters();const initial=new URLSearchParams(location.search);if(themes[initial.get("theme")])theme.value=initial.get("theme");if(years.includes(Number(initial.get("year"))))year.value=initial.get("year");if(initial.get("q"))query.value=initial.get("q");render();
})();
