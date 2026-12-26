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
const yearCounts=new Map();for(const p of collection)yearCounts.set(p.year,(yearCounts.get(p.year)||0)+1);
const years=[...yearCounts.keys()].sort((a,b)=>b-a);
const exportButton=el('export-bib'),chart=el('pub-year-chart');let currentResults=[];
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const fold=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// Cache text folds and cards for the active language. Filtering does not change
// the immutable publication content, so avoid reparsing and rebuilding all cards.
const searchIndex=new Map(),cards=new Map();
let plural=new Intl.PluralRules(I.locale());
const titleCollator=new Intl.Collator('en',{sensitivity:'base'});
function invalidateLanguage(){searchIndex.clear();cards.clear();plural=new Intl.PluralRules(I.locale());}
function searchable(p){
 if(!searchIndex.has(p.id)){const hay=fold([p.title,p.venue,p.year,p.doi||'',...(p.authors||[]),p.summary?.[lang]||p.summary?.en||'',...p.tags,...p.tags.flatMap(k=>[themes[k].pt,themes[k].en,I.pair(themes[k]),I.pair(themes[k].short)])].join(' '));searchIndex.set(p.id,hay);}
 return searchIndex.get(p.id);
}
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
function matches(p,terms,selectedYear,selectedTheme){
 if(selectedYear&&String(p.year)!==selectedYear)return false;
 if(selectedTheme&&!p.tags.includes(selectedTheme))return false;
 if(!terms.length)return true;
 const hay=searchable(p);return terms.every(t=>hay.includes(t));
}
const typeLabels={article:['Artigo de periódico','Journal article'],inproceedings:['Trabalho em congresso','Conference paper'],incollection:['Capítulo de livro','Book chapter'],phdthesis:['Tese de doutorado','Doctoral thesis'],mastersthesis:['Dissertação de mestrado','Master’s thesis']};
function displayName(s){let c=s.indexOf(',');return c<0?s:s.slice(c+1).trim()+' '+s.slice(0,c).trim().replace(/^(Da|Das|De|Do|Dos|Van|Von)\b/,v=>v.toLowerCase())}
function citeField(s){return String(s||'').replace(/[{}]/g,'').replace(/\\/g,'').replace(/&/g,'\\&').replace(/%/g,'\\%').replace(/#/g,'\\#').replace(/_/g,'\\_')}
function bibtex(p){
 const lead=(p.authors?.[0]||'LaSCI').split(',')[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]/g,'').toLowerCase()||'lasci';
 const type=p.type||'misc',fields={author:(p.authors||[]).map(citeField).join(' and '),title:'{'+citeField(p.title)+'}',year:String(p.year)};
 fields[type==='article'?'journal':type==='phdthesis'||type==='mastersthesis'?'school':'booktitle']=citeField(p.venue);
 if(p.publisher)fields.publisher=citeField(p.publisher);
 fields.doi=p.doi||'';fields.url=p.doi?'https://doi.org/'+p.doi:p.url;
 return '@'+type+'{'+lead+p.year+'_'+p.id+',\n'+Object.entries(fields).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+v+'}').join(',\n')+'\n}';
}
function saveBib(rows,name){
 if(!rows.length)return;
 const data=rows.map(bibtex).join('\n\n')+'\n';
 const blob=new Blob([data],{type:'application/x-bibtex;charset=utf-8'}),url=URL.createObjectURL(blob);
 const a=make('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function buildChart(){
 if(!chart)return;chart.replaceChildren();const tall=Math.max(...yearCounts.values(),1);
 for(const y of [...years].reverse()){
  const n=yearCounts.get(y),b=make('button','year-bar');b.type='button';b.dataset.year=String(y);b.setAttribute('aria-label',String(y)+': '+(plural.select(n)==='one'?I.format('{0} registro','{0} record',[I.formatNumber(n)]):I.format('{0} registros','{0} records',[I.formatNumber(n)])));
  const track=make('span','bar-track'),bar=make('span','bar-fill');bar.style.height=String(100*n/tall)+'%';track.append(bar);
  b.append(make('span','bar-count',I.formatNumber(n)),track,make('span','bar-year',String(y)));b.addEventListener('click',()=>{year.value=year.value===String(y)?'':String(y);render()});chart.append(b);
 }
}
function card(p){
 const article=make('article','publication-entry');article.dataset.publicationId=p.id;
 const main=make('div','entry-content'),h=make('h3'),link=make('a',null,p.title);link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';h.append(link);
 const names=(p.authors||[]).map(displayName),authorLine=make('p','entry-authors',names.slice(0,3).join(' · ')+(names.length>3?' · et al. ('+I.formatNumber(names.length)+')':''));
 const venue=make('p','entry-venue',p.venue+(p.online_year?' · '+I.format('Online {0}','Online {0}',[p.online_year]):''));
 const tags=make('div','entry-tags');tags.append(make('span','tag pub-type',I.t(...(typeLabels[p.type]||typeLabels.article))));p.tags.forEach(k=>tags.append(make('span','tag',I.pair(themes[k]))));
 main.append(h,authorLine,venue,tags);
 const detail=make('details','entry-details'),summary=make('summary',null,tr('Visão geral e todos os autores','Overview and full authors'));
 detail.append(summary,make('p','entry-overview',p.summary?.[I.lang]||p.summary?.en||''));
 const all=make('p','full-authors');all.append(make('strong',null,tr('Todos os autores','All authors')+': '),document.createTextNode(names.join('; ')));detail.append(all);
 const record=make('p','entry-record');if(p.doi){const dl=make('a',null,'DOI: '+p.doi);dl.href='https://doi.org/'+p.doi;dl.target='_blank';dl.rel='noopener noreferrer';record.append(dl)}else record.textContent=tr('DOI não informado','No DOI listed');
 detail.append(record);main.append(detail);
 const actions=make('div','entry-actions'),go=make('a','entry-link',tr('Acessar publicação','Open publication'));go.href=p.url;go.target='_blank';go.rel='noopener noreferrer';go.setAttribute('aria-label',I.format('Acessar publicação: {0}','Open publication: {0}',[p.title]));
 const bib=make('button','citation-button',tr('Exportar BibTeX','Export BibTeX'));bib.type='button';bib.addEventListener('click',()=>saveBib([p],'lasci-'+p.year+'-'+p.id+'.bib'));actions.append(go,bib);
 if(p.image){const img=make('img','entry-image');img.loading='lazy';img.decoding='async';img.alt=tr('Imagem científica','Scientific image')+': '+p.title;if(p.imageWidth&&p.imageHeight){img.width=p.imageWidth;img.height=p.imageHeight}const a=make('a','entry-image-link');a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',I.format('Acessar publicação: {0}','Open publication: {0}',[p.title]));img.addEventListener('error',()=>{a.remove();if(cards.get(p.id)===article)cards.delete(p.id)},{once:true});img.src=p.image;a.append(img);actions.prepend(a)}
 article.append(main,actions);return article;
}
function getCard(p,flat=false){
 let c=cards.get(p.id);
 if(!c){c=card(p);cards.set(p.id,c);}
 const venue=c.querySelector('.entry-venue');
 if(!Object.hasOwn(venue.dataset,'baseVenue'))venue.dataset.baseVenue=venue.textContent;
 const label=(flat?p.year+' · ':'')+venue.dataset.baseVenue;
 if(venue.textContent!==label)venue.textContent=label;
 return c;
}
function render(){
 const terms=fold(query.value).split(/\s+/).filter(Boolean),selectedYear=year.value,selectedTheme=theme.value;
 const filtered=collection.filter(p=>matches(p,terms,selectedYear,selectedTheme));const order=sort.value||'desc';
 if(order==='title')filtered.sort((a,b)=>titleCollator.compare(a.title,b.title));
 else filtered.sort((a,b)=>(order==='asc'?a.year-b.year:b.year-a.year)||((a.id===32?0:a.id)-(b.id===32?0:b.id)));
 const fragment=document.createDocumentFragment();currentResults=filtered;let n=filtered.length;exportButton.disabled=n===0;for(const b of chart.querySelectorAll('button'))b.setAttribute('aria-pressed',String(year.value===b.dataset.year));
 count.textContent=plural.select(n)==='one'?I.format('{0} publicação encontrada','{0} publication found',[I.formatNumber(n)]):I.format('{0} publicações encontradas','{0} publications found',[I.formatNumber(n)]);
 zero.hidden=n!==0;reset.disabled=!(query.value||year.value||theme.value||order!=='desc');
 reset.style.opacity=reset.disabled?'.55':'1';
 [...chips.querySelectorAll('button')].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===theme.value)));
 if(order==='title'&&n){
 const box=make('section','year-group year-flat'),head=make('div','year-header');head.append(make('h2',null,'A–Z'),make('span',null,tr('Por título','By title')));
 const list=make('div','year-items');filtered.forEach(p=>list.append(getCard(p,true)));box.append(head,list);fragment.append(box);
 }else{
 const groups=new Map();filtered.forEach(p=>{if(!groups.has(p.year))groups.set(p.year,[]);groups.get(p.year).push(p)});
 for(const [y,items] of groups){const box=make('section','year-group');box.setAttribute('aria-labelledby','year-title-'+y);const head=make('div','year-header'),h=make('h2',null,String(y));h.id='year-title-'+y;head.append(h,make('span',null,plural.select(items.length)==='one'?I.format('{0} registro','{0} record',[I.formatNumber(items.length)]):I.format('{0} registros','{0} records',[I.formatNumber(items.length)])));const list=make('div','year-items');items.forEach(p=>list.append(getCard(p)));box.append(head,list);fragment.append(box)}
 }
 results.replaceChildren(fragment);
}
const clear=()=>{query.value='';year.value='';theme.value='';sort.value='desc';render();query.focus()};
query.addEventListener('input',render);[year,theme,sort].forEach(x=>x.addEventListener('change',render));el('publication-filters').addEventListener('submit',e=>{e.preventDefault();render()});reset.addEventListener('click',clear);el('zero-reset').addEventListener('click',clear);
exportButton.addEventListener('click',()=>saveBib(currentResults,'lasci-publications.bib'));
window.addEventListener('lasci-language',e=>{lang=e.detail;invalidateLanguage();buildFilters();buildChart();render()});
el('stat-total').textContent=collection.length;el('stat-years').textContent=Math.min(...years)+'–'+String(Math.max(...years)).slice(-2);el('stat-themes').textContent=Object.keys(themes).length;
buildFilters();buildChart();const initial=new URLSearchParams(location.search);if(themes[initial.get("theme")])theme.value=initial.get("theme");if(years.includes(Number(initial.get("year"))))year.value=initial.get("year");if(initial.get("q"))query.value=initial.get("q");render();
})();
