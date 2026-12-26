const assert=require('node:assert/strict'),M=require(process.argv[2]||require('node:path').resolve(__dirname,'../../porous-model.js'));
const near=(a,b,rt=1e-8,at=1e-14)=>assert.ok(Math.abs(a-b)<=Math.max(at,rt*Math.abs(b)),a+' != '+b);
let tests=0;
for(const e of [.35,.4,.5,.6])for(const d of [.0001,.001,.01])for(const L of [.05,.2,2])for(const rho of [500,998.2,2000])for(const mu of [.0001,.001002,.1])for(const U of [.00001,.001,.01,.1,1]){
 const b=M.solveBed({e,d,L,rho,mu,U}); const a=M.solveBed({e,d,L,rho,mu,dp:b.dp,mode:'pressure'});
 near(a.U,U,1e-11);near(b.K,d*d*e**3/(150*(1-e)**2));near(b.dp,b.viscous+b.inertial);near(b.ratio,1.75/150*b.reM);near(b.phi,b.ratio/(1+b.ratio));near(b.interstitial,U/e);near(b.darcyAtPressure/U,1+b.ratio);assert.equal(b.valid,b.reM<=500*(1+1e-12));tests++;
}
const nx=M.NX,ny=M.NY,uniform=M.solveDarcy(M.scenario('uniform'));
near(uniform.mean,1);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*nx+i;near(uniform.p[a],1-(i+.5)/nx);near(uniform.ux[a],1);near(uniform.uy[a],0);}
let expected={uniform:1,layers:2/(1/.18+1/3),parallel:(.18+3)/2};
for(const name of ['uniform','layers','parallel','channel','clog']){
 const s=M.solveDarcy(M.scenario(name));assert.ok(s.converged&&s.res<1e-9&&s.imbalance<1e-7&&s.maxDiv<1e-4,name+' failed');if(name in expected)near(s.mean,expected[name],1e-7);if(name==='channel')assert.ok(s.mean>1);if(name==='clog')assert.ok(s.mean<1);
 const lines=M.streamlines(s);assert.ok(lines.length===22);for(const l of lines){assert.ok(l.points.length>1&&l.points.every(p=>p[0]>=0&&p[0]<=1&&p[1]>=0&&p[1]<=.5));assert.ok(l.points.at(-1)[0]>.98,name+' streamline not connected');}
 console.log(name,s.mean.toFixed(8),'relative residual',s.res.toExponential(2),'mass balance',s.imbalance.toExponential(2));
}
let seed=123456789;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
for(let n=0;n<24;n++){let k=M.scenario('uniform');for(let i=0;i<k.length;i++){const x=rng();k[i]=x<.25?.03:x<.5?.2:x<.75?1:10;}const r=M.solveDarcy(k);assert(r.converged&&r.imbalance<1e-7&&r.maxDiv<1e-4);assert(r.mean>=M.MIN&&r.mean<=M.MAX);assert(r.minP>=-1e-8&&r.maxP<=1+1e-8);}
for(const name of ['channel','clog']){const a=M.solveDarcy(M.scenario(name,72,36),72,36),b=M.solveDarcy(M.scenario(name,144,72),144,72);console.log(name,'coarse/fine',a.mean.toFixed(6),b.mean.toFixed(6),'difference (%)',(100*Math.abs(a.mean-b.mean)/b.mean).toFixed(3));assert(b.converged);}
console.log('PASS',tests,'packed-bed conditions; exact 2D fields, two-layer analytical solutions, 24 heterogeneous stress tests, two grid comparisons and streamline checks.');
