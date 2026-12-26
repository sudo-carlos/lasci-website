const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../dist/i18n.js'),'utf8');
function make(locale,href='https://example.org/site/fr/',lang='fr-FR'){
 const events=[];const attributes=new Map();let calls=0,resolveFetch;
 const document={currentScript:{src:'https://example.org/site/i18n.js'},documentElement:{dataset:locale?{siteLocale:locale}:{},lang:'pt-BR',setAttribute:(k,v)=>attributes.set(k,v),removeAttribute:k=>attributes.delete(k)}};
 const window={document,location:{href},navigator:{languages:[lang]},localStorage:{getItem:()=>null,setItem:(k,v)=>events.push([k,v])},setTimeout:()=>{},fetch:(u)=>{calls++;return new Promise(r=>resolveFetch=()=>r({ok:true,json:async()=>({Hello:'Bonjour'})}))}};
 const context={window,URL,Intl,AbortController,setTimeout,clearTimeout,console};
 vm.createContext(context);vm.runInContext(code,context);
 return {I:context.LaSCII18n,attributes,events,finish:()=>resolveFetch?.(),calls:()=>calls};
}
(async()=>{
 let f=make('fr');assert.equal(f.I.initial,'fr');assert.equal(f.I.lang,'fr');assert(!f.attributes.has('data-i18n-pending'));assert.equal(f.calls(),1);
 let p=f.I.activate('fr');assert.equal(f.calls(),1);f.finish();assert.equal((await p).lang,'fr');assert.equal(f.I.t('Olá','Hello'),'Bonjour');
 assert.equal((await f.I.activate('fr')).lang,'fr');assert.equal(f.calls(),1);
 for(const code of ['pt','en','fr','es','de','zh','ja']){f.I._setForTest(code,{});const n=12345.678,opts={maximumFractionDigits:2};assert.equal(f.I.formatNumber(n,opts),new Intl.NumberFormat(f.I.locale(),opts).format(n));assert.equal(f.I.decimalMark(),new Intl.NumberFormat(f.I.locale()).formatToParts(1.1).find(p=>p.type==='decimal')?.value||'.')}
 let pt=make('pt','https://example.org/site/pt/');assert(!pt.attributes.has('data-i18n-pending'));assert.equal(pt.calls(),0);
 let en=make(null,'https://example.org/site/?lang=en','en-US');assert(en.attributes.has('data-i18n-pending'));assert.equal(en.calls(),0);
 let can=make(null,'https://example.org/site/?lang=fr');assert(can.attributes.has('data-i18n-pending'));assert.equal(can.calls(),1);let cp=can.I.activate('fr');can.finish();await cp;
 console.log('PASS: early loading, single request, nonblank localized first paint, seven locale-identical number formats, canonical detection');
})().catch(e=>{console.error(e);process.exitCode=1});
