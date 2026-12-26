const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
global.FluidRPGModel=require(path.join(base,'fluid-rpg-model.js'));
require(path.join(base,'fluid-rpg-text.js'));
global.NereidaAdventureData=require(path.join(base,'fluid-rpg-adventure-data.js'));
const A=require(path.join(base,'fluid-rpg-adventure.js')),D=global.NereidaAdventureData,M=global.FluidRPGModel;
assert.equal(D.missions.length,12);assert.equal(D.languages.length,7);
for(const [k,v] of Object.entries(D.glossary))assert.equal(v.length,7,k);
let variants=0;
for(let i=0;i<D.missions.length;i++){const d=D.missions[i],c=M.chapters[i];assert.equal(d.place.length,7);assert.equal(d.clue.length,7);assert.equal(d.values.length,c.controls.length);
 let pass=0,best=0,combinations=0;
 function walk(j,p){if(j===c.controls.length){combinations++;let x=M.solve(i,p);if(x.ok){pass++;best=Math.max(best,x.eff)}return}for(const v of d.values[j]){const ctrl=c.controls[j];assert.equal(M.normalize(i,{[ctrl.key]:v})[ctrl.key],v);walk(j+1,{...p,[ctrl.key]:v});}}
 walk(0,{});assert.ok(pass>0&&pass<combinations);assert.ok(best>=.65,c.id+' 3-star solution');variants+=combinations;
 for(const room of [0,1]){const objects=A.layout(i,room);for(const o of objects){let route=A.path([9,9],o.pos,objects,true);assert.ok(route.length>0,o.id);assert.ok(route.every(p=>A.walkable(p,objects)));assert.equal(Math.abs(route.at(-1)[0]-o.pos[0])+Math.abs(route.at(-1)[1]-o.pos[1]),1);}}
 const manipulated=D.clean({calibrated:true,room:1,seen:['partner','invalid'],stock:true},i);assert.equal(manipulated.calibrated,false);assert.equal(manipulated.room,0);
 const resumed=D.clean({calibrated:true,room:1,seen:D.keys,stock:true,choices:Object.fromEntries(c.controls.map((x,j)=>[x.key,d.values[j][0]]))},i);assert.ok(resumed.calibrated&&resumed.stock);assert.equal(Object.keys(resumed.choices).length,c.controls.length);
 console.log(c.id,pass+'/'+combinations,'assemblies, best',best.toFixed(3),'both rooms reachable');
}
console.log('PASS: 12 investigations, '+variants+' component configurations, all room routes, validation and 7 languages');
