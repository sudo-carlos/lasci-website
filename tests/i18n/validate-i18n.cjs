const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(process.argv[2] || path.join(__dirname, '../..'));
const I = require(path.join(base, 'i18n.js'));
const scenarios = [
 ['America/Sao_Paulo','pt'], ['Europe/Lisbon','pt'], ['Atlantic/Azores','pt'],
 ['Asia/Shanghai','zh'], ['PRC','zh'], ['Asia/Tokyo','ja'], ['Europe/Berlin','de'],
 ['Europe/Vienna','de'], ['Europe/Madrid','es'], ['America/Mexico_City','es'],
 ['Europe/Paris','fr'], ['America/New_York','en'], ['Asia/Kolkata','en'],
 ['Australia/Sydney','en'], ['Africa/Luanda','pt'], ['America/Montreal','fr',['fr-CA']],
 ['America/Toronto','en',['en-CA']], ['Europe/Zurich','fr',['fr-CH']],
 ['UTC','de',['de-DE']], ['UTC','en',['ar']], ['UTC','en',[]],
 ['UTC','en',['zh-Hant-TW']], ['UTC','zh',['zh-Hans-CN']]
];
for(const [timezone,lang,languages=['pt-BR']] of scenarios)
 assert.equal(I.detect({timezone,languages}).lang,lang,timezone);
assert.equal(I.detect({timezone:'Asia/Tokyo',manual:'de'}).lang,'de');
assert.equal(I.detect({timezone:'Asia/Tokyo',manual:'de',param:'fr'}).lang,'fr');
assert.equal(I.detect({timezone:'Asia/Tokyo',legacy:'en'}).lang,'en');
assert.equal(I.detect({timezone:'Europe/Lisbon',param:'invalid'}).lang,'pt');
assert.deepEqual(Object.keys(I.LANGS),['pt','en','fr','es','de','zh','ja']);
const langs=['fr','es','de','zh','ja'];
const dicts=langs.map(l=>JSON.parse(fs.readFileSync(path.join(base,'locales',l+'.json'))));
const keys=Object.keys(dicts[0]).sort();
const placeholder=s=>(s.match(/\{\d+\}/g)||[]).sort();
for(let i=0;i<langs.length;i++){
 const d=dicts[i];assert.deepEqual(Object.keys(d).sort(),keys,langs[i]);
 for(const k of keys){assert.equal(typeof d[k],'string');assert.ok(d[k].trim());assert.deepEqual(placeholder(d[k]),placeholder(k),langs[i]+': '+k);}
 I._setForTest(langs[i],d);
 for(const k of keys)assert.equal(I.t('Português',k),d[k]);
 assert.equal(I.missing.length,0);
 console.log(langs[i]+': '+keys.length+' keys; placeholders intact; locale '+I.locale());
}
I._setForTest('en',{});assert.equal(I.t('cor','colour'),'color');
assert.equal(I.t('Modelling','Modelling'),'Modelling');
I._setForTest('pt',{});assert.equal(I.t('Olá','Hello'),'Olá');
console.log('PASS: '+(scenarios.length+4)+' detection scenarios, 7 languages and '+keys.length*langs.length+' translations.');
