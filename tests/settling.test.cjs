const assert=require('node:assert/strict');
const M=require('../settling-model.js');
const G=9.81,water={rhoF:998.2,mu:.001002};
const close=(a,b,rel=1e-7)=>assert(Math.abs(a-b)<=rel*Math.max(Math.abs(b),1e-30),a+' vs '+b);
const micro={...water,d:20e-6,rhoP:2650},st=M.solve(micro)[0];
assert(st.valid);close(st.v,G*(micro.rhoP-micro.rhoF)*micro.d**2/(18*micro.mu));
const tau=micro.rhoP*micro.d**2/(18*micro.mu);close(st.tau,tau);close(st.t95,-Math.log(.05)*tau,2e-5);
for(const k of [.4,1,3,7]){
 const t=k*tau,now=M.at(st,t);close(now.v,st.v*(1-Math.exp(-k)),1e-6);
 close(now.z,st.v*tau*(k-1+Math.exp(-k)),1e-6);
}
close(M.cd('sn',1000),24/1000*(1+.15*1000**.687));
close(M.cd('bl',1000),24/1000*(1+.150*1000**.681)+.407/(1+8710/1000));
assert(!M.terminal('stokes',{...water,d:.001,rhoP:2650}).valid);
const neutral=M.solve({...water,d:.001,rhoP:water.rhoF});
for(const r of neutral){assert(r.valid&&r.neutral&&r.v===0&&r.re===0&&r.t95===null);assert.equal(M.at(r,2).z,0)}
const rise=M.solve({...water,d:.002,rhoP:900}).find(r=>r.id==='bl');
assert(rise.valid&&rise.v<0&&M.at(rise,rise.duration).z<0);
assert(M.solve({d:.02,rhoP:20000,rhoF:1500,mu:1e-5}).every(r=>!r.valid));
assert(M.solve({...water,d:0,rhoP:2650}).every(r=>!r.valid));
let checked=0;
for(const d of [10e-6,20e-6,250e-6,.001,.005,.02])
for(const rhoP of [50,900,998.2,2650,7850,20000])
for(const rhoF of [.5,1.204,998.2,1500])
for(const mu of [1e-5,.001002,.1,2]){
 const p={d,rhoP,rhoF,mu};
 for(const r of M.solve(p)){
  if(!r.valid||r.neutral)continue;
  assert(r.re<=M.MODELS[r.id].max*(1+1e-12));close(M.dragRe2(r.id,r.re),4*r.Ar/3);
  assert(Math.sign(r.v)===Math.sign(rhoP-rhoF));assert(r.t95>0&&r.t95<r.duration);
  const q=M.at(r,r.t95);close(Math.abs(q.v),.95*Math.abs(r.v),1e-6);
  let last=0;
  for(const s of r.samples){assert(Object.values(s).every(Number.isFinite));assert(Math.abs(s.v)>=last-1e-14*Math.abs(r.v));last=Math.abs(s.v);assert(Math.abs(s.v)<=Math.abs(r.v)*(1+1e-13));}
  const final=r.samples.at(-1);assert(Math.abs(final.v)>=.9996*Math.abs(r.v));
  const continued=M.at(r,1.1*r.duration);assert(Math.abs(continued.v)>=Math.abs(final.v));assert(Math.abs(continued.z)>=Math.abs(final.z));checked++;
 }
}
console.log('PASS:',checked,'valid sphere/model combinations, analytic Stokes velocity and transient, 95% time, signed rising, neutral and out-of-domain guards.');
