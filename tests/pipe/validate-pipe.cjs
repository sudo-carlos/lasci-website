const assert=require('node:assert/strict'),M=require(process.argv[2]||require('node:path').resolve(__dirname,'../../pipe-model.js'));const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' != '+b);
let n=0;
for(const shape of M.SHAPES)for(const dh of [.01,.05,.3])for(const a of [.2,.4,1])for(const r of [.15,.5,.8]){
 const g=M.geom(shape,dh,a,r);near(g.dh,4*g.A/g.P);assert(g.Po>50&&g.Po<97);const shapeR=M.geom(shape,1,a,r);near(g.Po,shapeR.Po);for(const re of [1,10,100,2299,2300,3000,3999,4000,10000,100000,1e6,1e8])for(const rr of [0,.001,.01,.05]){
 const rho=1000,mu=.001,U=re*mu/(rho*dh),p={rho,mu,U,L:20,eps:rr*dh,Kminor:2},s=M.solve(g,p);
 near(s.re,re,1e-9);assert(s.f.low>0&&s.f.high>=s.f.low);near(s.total[0],s.distributed[0]+s.minor);near(s.head[0]*rho*M.G,s.total[0]);near(s.power[0],s.Q*s.total[0]);
 if(re<2300-1e-6)near(s.f.low,g.Po/re);
 if(re>4000+1e-6){const x=1/Math.sqrt(s.f.low);near(x+2*Math.log10(rr/3.7+2.51*x/re),0);}
 for(const b of ['dh','area'])for(const other of M.compare(g,p,b,a,r)){near(other.Q,s.Q);near(b==='dh'?other.g.dh:other.g.A,b==='dh'?g.dh:g.A);}
 n++;
 }
}
near(M.geom('circle').Po,64);near(M.geom('square').Po,56.908307,1e-6);near(M.geom('triangle').Po,160/3);near(M.colebrook(1e5,0),.017989773084);near(M.colebrook(1e5,.01),.038503543527,1e-6);
for(const shape of M.SHAPES){const g=M.geom(shape,1,.4,.5);
 for(const regime of ['laminar','turbulent']){const p=M.profile(g,regime);let n=0,sum=0;for(let i=0;i<180;i++)for(let j=0;j<180;j++){const x=g.w*((i+.5)/180-.5),y=g.h*((j+.5)/180-(shape==='triangle'?1/3:.5));if(M.distances(g,x,y)>0){sum+=p(x,y);n++}}near(sum/n,1,.012);}
}
assert.equal(M.friction(.3,0,64).regime,'outside');assert.equal(M.friction(1e5,.1,64).regime,'outside');
console.log('PASS:',n,'conditions, conservation, geometric invariants, Colebrook residuals and independently integrated velocity profiles.');
