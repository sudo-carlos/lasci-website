const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(process.argv[2]||path.join(__dirname,'../..')),M=require(path.join(base,'fluid-rpg-model.js'));require(path.join(base,'fluid-rpg-text.js'));const T=global.FluidRPGText;
assert.equal(M.chapters.length,12);assert.equal(T.languages.length,7);
for(const v of Object.values(T.keys))assert.ok(v.length===7&&v.every(x=>typeof x==='string'&&x.trim()));
let total=0;
for(let i=0;i<M.chapters.length;i++){const c=M.chapters[i];assert.ok(!M.solve(i,M.defaults(i)).ok,c.id+' default must need repair');
let n=0,wins=0,top=0;
function walk(j,p){if(j===c.controls.length){const r=M.solve(i,p);n++;assert.ok(Number.isFinite(r.eff));for(const g of r.goals){assert.ok(T.keys[g.key]);assert.ok(typeof g.value==='string'||Number.isFinite(g.value),c.id+' metric');}if(r.ok){wins++;top=Math.max(top,r.eff)}return;}
 const x=c.controls[j];assert.ok(T.keys[x.key]);for(let v=x.min;v<=x.max+1e-9;v+=x.step)walk(j+1,{...p,[x.key]:v});}
 walk(0,{});assert.ok(wins>=2,c.id+' multiple solutions required');assert.ok(top>=.65,c.id+' 3 stars attainable');total+=n;
 for(const k of ['m_'+c.id,c.id+'Brief',c.id+'Hint',c.id+'Done'])assert.ok(T.keys[k],k);
 console.log(c.id,n,'configurations',wins,'passing');
}
assert.ok(M.solve(11,{cells:100,cfl:.8}).ok);assert.ok(!M.solve(11,{cells:100,cfl:1.3}).ok);
const s=M.transport(100,.8),sum=a=>a.reduce((x,y)=>x+y,0);
assert.ok(Math.abs(sum(s.q)-sum(s.exact))<1e-9,'periodic mass conservation');
console.log('PASS',total,'parameter combinations, 12 chapters, 7 localized texts, conservation');
