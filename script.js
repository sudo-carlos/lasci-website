(()=>{
const btns=[...document.querySelectorAll('[data-language]')],nav=document.querySelector('#main-nav'),menu=document.querySelector('.menu');let lang='pt';
const setLang=l=>{
lang=l==='en'?'en':'pt';document.documentElement.lang=lang==='en'?'en':'pt-BR';
document.querySelectorAll('[data-pt][data-en]').forEach(e=>e.textContent=e.dataset[lang]);btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===lang)));
nav.setAttribute('aria-label',lang==='en'?'Main navigation':'Navegação principal');menu.setAttribute('aria-label',menu.getAttribute('aria-expanded')==='true'?(lang==='en'?'Close menu':'Fechar menu'):(lang==='en'?'Open menu':'Abrir menu'));
document.title=(document.body.dataset.pageTitlePt&&document.body.dataset.pageTitleEn)?(lang==='en'?document.body.dataset.pageTitleEn:document.body.dataset.pageTitlePt):document.body.dataset.page==='publications'?(lang==='en'?'LaSCI | Publications':'LaSCI | Publicações'):(lang==='en'?'LaSCI | Physics, simulation and intelligence':'LaSCI | Física, simulação e inteligência');
document.querySelectorAll('[data-aria-pt][data-aria-en]').forEach(el=>el.setAttribute('aria-label',lang==='en'?el.dataset.ariaEn:el.dataset.ariaPt));document.querySelectorAll('[data-title-pt][data-title-en]').forEach(el=>el.title=lang==='en'?el.dataset.titleEn:el.dataset.titlePt);document.querySelectorAll('[data-alt-pt][data-alt-en]').forEach(el=>el.alt=lang==='en'?el.dataset.altEn:el.dataset.altPt);try{localStorage.setItem('lasci-language',lang)}catch(e){}
window.dispatchEvent(new CustomEvent('lasci-language',{detail:lang}));
};
btns.forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.language)));
const setMenu=open=>{nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?(lang==='en'?'Close menu':'Fechar menu'):(lang==='en'?'Open menu':'Abrir menu'));};menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false);});
try{setLang(localStorage.getItem('lasci-language')||'pt')}catch(e){setLang('pt')}
})();
