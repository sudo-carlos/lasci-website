/* LaSCI: NEREIDA — educational deterministic engineering puzzles. SI internally.
   Numerical values are fictional station targets, not engineering recommendations. */
(function(root,factory){const m=factory(typeof module==='object'&&module.exports?{
 Pipe:require('./pipe-model.js'),Settle:require('./settling-model.js'),Erosion:require('./erosion-model.js'),Flow:require('./flow-regime-model.js'),Porous:require('./porous-model.js')
}:{Pipe:root.PipeModel,Settle:root.SettlingModel,Erosion:root.ErosionModel,Flow:root.FlowRegimeModel,Porous:root.PorousModel});
if(typeof module==='object'&&module.exports)module.exports=m;else root.FluidRPGModel=m;
})(typeof globalThis==='undefined'?this:globalThis,({Pipe,Settle,Erosion,Flow,Porous})=>{

const rho=998.2,mu=.001002,g=9.81,A=d=>Math.PI*d*d/4,clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const ctrl=(key,min,max,step,initial,unit)=>({key,min,max,step,initial,unit});
const met=(key,value,unit,pass,target,digits=2)=>({key,value,unit,pass:!!pass,target,digits});
const result=(goals,eff,raw)=>({goals,ok:goals.every(x=>x.pass),eff:clamp(eff,0,1),raw});
const chapters=[
 {id:'pressure', icon:'◉',topic:'p = ρgh · F = pA',controls:[ctrl('height',2,12,.5,10,'m'),ctrl('gate',.2,1.2,.05,.9,'m²')],calc:({height,gate})=>{const p=rho*g*height/1000,F=p*gate;return result([met('pressure',p,'kPa',p>=45&&p<=65,'45–65'),met('force',F,'kN',F<=30,'≤ 30'),met('openingArea',gate,'m²',gate>=.4,'≥ 0.40')],1-Math.abs(p-50)/25,{p,F,height,gate})}},
 {id:'buoyancy',icon:'◇',topic:'Fᵦ = ρgV · Archimedes',controls:[ctrl('volume',.6,1.6,.05,.65,'m³'),ctrl('cargo',0,300,10,250,'kg')],calc:({volume,cargo})=>{const mass=430+cargo,frac=mass/(rho*volume),reserve=rho*volume-mass;return result([met('payload',cargo,'kg',cargo>=140,'≥ 140',0),met('draft',100*frac,'%',frac>=.55&&frac<=.8,'55–80'),met('reserve',reserve,'kg',reserve>=150,'≥ 150',0)],clamp(cargo/250,0,1),{frac,volume,cargo,reserve})}},
 {id:'venturi',icon:'⟷',topic:'Q = AU · Δp = ρ(U₂² − U₁²)/2',controls:[ctrl('flow',3,18,.5,5,'L/s'),ctrl('throat',40,95,5,85,'mm')],calc:({flow,throat})=>{const u1=flow/1000/A(.1),u2=flow/1000/A(throat/1000),dp=rho*(u2*u2-u1*u1)/2000;return result([met('flow',flow,'L/s',flow>=9,'≥ 9'),met('speed',u2,'m/s',u2>=2&&u2<=4,'2–4'),met('deltaP',dp,'kPa',dp>=2&&dp<=7,'2–7')],1-Math.abs(dp-4)/5,{u1,u2,dp,throat})}},
 {id:'reynolds',icon:'≋',topic:'Re = ρUD/μ · Re < 2300',controls:[ctrl('speed',.1,.7,.05,.65,'m/s'),ctrl('viscosity',1,15,1,1,'mPa·s')],calc:({speed,viscosity})=>{const D=.02,Re=rho*speed*D/(viscosity/1000),Q=speed*A(D)*1000;return result([met('reynolds',Re,'',Re<=2000,'≤ 2000',0),met('flow',Q,'L/s',Q>=.12,'≥ 0.12'),met('viscosity',viscosity,'mPa·s',viscosity<=10,'≤ 10',0)],1-(viscosity-4)/14,{Re,Q,speed,viscosity})}},
 {id:'pipeline',icon:'⤴',topic:'Darcy–Weisbach · Colebrook · L = 65 m, ε = 0.15 mm',controls:[ctrl('diameter',40,120,5,50,'mm'),ctrl('flow',6,18,1,14,'L/s')],calc:({diameter,flow})=>{const geo=Pipe.geom('circle',diameter/1000),U=flow/1000/geo.A;
 const p=Pipe.solve(geo,{U,L:65,rho,mu,eps:.00015,Kminor:3});const H=p.head?Math.max(...p.head):Infinity;return result([met('flow',flow,'L/s',flow>=10,'≥ 10'),met('headLoss',H,'m',H<=5,'≤ 5'),met('diameter',diameter,'mm',diameter<=100,'≤ 100',0)],1-H/10,{U,H,diameter,flow,Re:p.re})}},
 {id:'pump',icon:'⚙',topic:'Hₚ = 18s² − 0.055Q² · Hₛ = 4 + RQ²',controls:[ctrl('rpm',50,125,5,65,'%'),ctrl('valve',20,100,5,35,'%')],calc:({rpm,valve})=>{const s=rpm/100,R=.018+.12*(1-valve/100)**2,Q=Math.sqrt(Math.max(0,(18*s*s-4)/(.055+R))),H=4+R*Q*Q,P=rho*g*(Q/1000)*H/.72/1000;return result([met('flow',Q,'L/s',Q>=10,'≥ 10'),met('head',H,'m',H>=5,'≥ 5'),met('power',P,'kW',P<=1.5,'≤ 1.50')],1-P/2.5,{Q,H,P,rpm,valve,R})}},
 {id:'wake',icon:'∞',topic:'St ≈ 0.20 · f = St U/D (cylinder, subcritical)',controls:[ctrl('diameter',40,150,10,50,'mm'),ctrl('speed',.4,1.4,.1,1.2,'m/s')],calc:({diameter,speed})=>{const Re=rho*speed*(diameter/1000)/mu,frequency=.2*speed/(diameter/1000);return result([met('speed',speed,'m/s',speed>=.7,'≥ 0.70'),met('frequency',frequency,'Hz',frequency<=1.6,'≤ 1.60'),met('reynolds',Re,'',Re>=1e3&&Re<2e5,'10³–2×10⁵',0)],1-frequency/3,{Re,frequency,diameter,speed})}},
 {id:'settling',icon:'↓',topic:'Brown–Lawler · η = min(1, wₛ A/Q) · dₚ = 70 μm',controls:[ctrl('surface',1,5,.25,1,'m²'),ctrl('flow',4,14,.5,12,'L/s')],calc:({surface,flow})=>{const sol=Settle.terminal('bl',{d:70e-6,rhoP:2650,rhoF:rho,mu}),ws=sol.v;const capture=Math.min(1,ws*surface/(flow/1000));return result([met('flow',flow,'L/s',flow>=8,'≥ 8'),met('capture',capture*100,'%',capture>=.95,'≥ 95'),met('surface',surface,'m²',surface<=4,'≤ 4')],clamp(capture-((surface-1)/20),0,1),{ws,capture,surface,flow})}},
 {id:'erosion',icon:'✦',topic:'Oka et al. (2005) · E = E₉₀g(α) · dₚ = 225 μm',controls:[ctrl('impact',50,110,5,105,'m/s'),ctrl('angle',10,90,5,60,'°'),ctrl('hardness',1,7.5,.5,2,'GPa')],calc:({impact,angle,hardness})=>{const e=Erosion.compute({erodent:'silica',v:impact,alpha:angle,d:225,h:hardness,rho:7800,flow:1,area:10,mode:'engineering'});return result([met('impact',impact,'m/s',impact>=70,'≥ 70',0),met('erosionRate',e.E,'mm³/kg',e.valid&&e.E<=25,'≤ 25'),met('hardness',hardness,'GPa',hardness<=6,'≤ 6')],1-e.E/55,{impact,angle,hardness,E:e.E})}},
 {id:'twoPhase',icon:'◌',topic:'Taitel & Dukler (1976) · horizontal, D = 60 mm',controls:[ctrl('gas',.1,10,.1,5,'m/s'),ctrl('liquid',.03,.3,.01,.2,'m/s')],calc:({gas,liquid})=>{const f=Flow.calculate('horizontal',gas,liquid,60,128);const stable=['SS','SW'].includes(f.id);const sens=Flow.nearTransition('horizontal',gas,liquid,60,128);
 return result([met('liquid',liquid,'m/s',liquid>=.06,'≥ 0.06'),met('gas',gas,'m/s',gas>=.3,'≥ 0.30'),met('regime',f.id,'',stable,'SS / SW',0),met('stableMargin',sens?'~':'✓','',!sens,'✓',0)],stable&&!sens?clamp(.8+liquid,0,1):.2,{gas,liquid,regime:f.id})}},
 {id:'filter',icon:'⬡',topic:'Ergun (1952) · L = 0.25 m · water',controls:[ctrl('porosity',.32,.5,.02,.34,''),ctrl('grain',.4,1.6,.1,.5,'mm'),ctrl('speed',.005,.035,.005,.025,'m/s')],calc:({porosity,grain,speed})=>{const r=Porous.solveBed({e:porosity,d:grain/1000,L:.25,rho,mu,U:speed});return result([met('speed',speed,'m/s',speed>=.015,'≥ 0.015',3),met('deltaP',r.dp/1000,'kPa',r.valid&&r.dp<=12e3,'≤ 12'),met('grain',grain,'mm',grain<=1.2,'≤ 1.20')],1-r.dp/24000,{...r,grain,speed})}},
 {id:'cfd',icon:'▦',topic:'Finite volume · first-order upwind · CFL = UΔt/Δx',controls:[ctrl('cells',20,200,10,30,''),ctrl('cfl',.2,1.4,.1,1.3,'')],calc:({cells,cfl})=>{const sim=transport(cells,cfl);return result([met('cfl',cfl,'',cfl<=.9,'≤ 0.90'),met('cells',cells,'',cells>=60,'≥ 60',0),met('error',sim.error*100,'%',sim.stable&&sim.error<=.22,'≤ 22',1),met('work',sim.work,'',sim.work<=40000,'≤ 40000',0)],sim.stable?clamp(1-sim.error,0,1):0,{...sim,cells,cfl})}}
];
function transport(N,C){N=Math.round(N);const dx=1/N,U=1,T=.5,dt=C*dx/U,steps=Math.ceil(T/dt),actual=T/steps*U/dx;
 const gauss=x=>.15+.85*Math.exp(-Math.pow((((x-.25+.5)%1+1)%1-.5)/.07,2));
 let q=Array.from({length:N},(_,i)=>gauss((i+.5)/N));
 const exact=Array.from({length:N},(_,i)=>gauss((((i+.5)/N-T)%1+1)%1));
 if(C>1+1e-9)return{stable:false,error:1,work:N*steps,q,exact,actual};
 for(let t=0;t<steps;t++)q=q.map((v,i)=>v-actual*(v-q[(i+N-1)%N]));
 const error=Math.sqrt(q.reduce((a,v,i)=>a+(v-exact[i])**2,0)/exact.reduce((a,v)=>a+v*v,0));
 return {stable:true,error,work:N*steps,q,exact,actual};
}
function defaults(i){return Object.fromEntries(chapters[i].controls.map(c=>[c.key,c.initial]));}
function normalize(i,params){return Object.fromEntries(chapters[i].controls.map(c=>{let x=Number(params?.[c.key]);if(!Number.isFinite(x))x=c.initial;return[c.key,+clamp(c.min+c.step*Math.round((x-c.min)/c.step),c.min,c.max).toFixed(8)]}));}
function solve(i,params){return chapters[i].calc(normalize(i,params));}
return{chapters,defaults,normalize,solve,transport};
});
