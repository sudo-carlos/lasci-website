/* LaSCI CFD Studio: state, worker orchestration, geometry editing and result export. */
(()=>{
'use strict';
const I=window.LaSCII18n,$=id=>document.getElementById(id),tr=(pt,en)=>I.t(pt,en);
const canvas=$('studioCanvas');if(!canvas||!window.CFDStudioRender)return;
const renderer=new CFDStudioRender.Renderer(canvas);
const interfaceCases=new Set(['dam-break','bubble','stratified','droplet','hysing1','waves','interaction','rayleigh-taylor','kelvin-helmholtz','impact']);const supported=new Set(['channel','cavity','obstacle','step','free','wind',...interfaceCases]);
let worker=null,revision=0,snapshot=null,config=null,caseId='channel',family='classic',obstacles=[],selected=-1,probe=null,drag=null;
let running=false,busy=false,ready=false,failed=false,stepCount=1,sendAt=0,clock=0,paintFrame=0;
let analysis=null,endTime=Infinity,lastThermalMode='off',oscHistory=[],hysHistory=[],waveHistory=[],interactionHistory=[],rtHistory=[],khHistory=[],impactHistory=[],savedVof=null;
let zoomRenderer=null,zoomVisible=false,zoomSource=null,zoomCrop=null,lastZoom=0,dpmLastSnapshot=null,dpmLastField='';
let studyWorker=null,studyResults=[],studyStatus='',studyProgress=0;
let phase='draft',messageKey='draftInitial',pendingScroll=false,activeStage='setup',visualVisible=false,lastUI=0,lastVisual=0,forcePaint=false;
const phaseText=()=>({
 draft:tr('Não preparado','Not prepared'),
 initializing:tr('Preparando o solver…','Preparing the solver…'),
 ready:tr('Pronto para simular','Ready to simulate'),
 running:tr('Calculando','Solving'),
 paused:tr('Pausado','Paused'),
 hidden:tr('Pausado (aba inativa)','Paused (inactive tab)'),
 invalid:tr('Configuração inválida','Invalid configuration'),
 unstable:tr('Simulação interrompida','Simulation stopped'),capillaryGuard:tr('Interface sub-resolvida','Under-resolved interface'),
 error:tr('Solver indisponível','Solver unavailable')
}[phase]||'—');
const messages=()=>({
 draftInitial:tr('Prepare o caso para começar.','Prepare the case to begin.'),
 draftChanged:tr('Configuração alterada. Prepare a simulação para aplicar as alterações.','Setup changed. Prepare the simulation to apply your changes.'),
 prepared:tr('Caso preparado. Execute o cálculo na etapa 2.','Case prepared. Run the calculation in step 2.'),
 initial:tr('Configure o caso e clique em Executar para iniciar o cálculo.','Configure the case and click Run to start the calculation.'),
 reset:tr('Caso reiniciado. Os resultados anteriores foram descartados.','Case reset. Previous results were discarded.'),
 changed:tr('Configuração alterada: o cálculo recomeça em t = 0.','Configuration changed: the calculation restarts at t = 0.'),
 running:tr('O solver avança no tempo físico; a velocidade de exibição depende do dispositivo.','The solver advances in physical time; display speed depends on the device.'),
 paused:tr('Simulação pausada. Você pode analisar os campos e exportar os resultados.','Simulation paused. You can inspect fields and export results.'),
 hidden:tr('O cálculo foi pausado para poupar recursos. Clique em Executar para continuar.','The calculation was paused to save resources. Click Run to continue.'),
 invalid:tr('Verifique densidade, viscosidade, velocidade e resolução. O limite didático de Re é 200.','Check density, viscosity, speed and resolution. The teaching limit for Re is 200.'),
 geometry:tr('A configuração não é válida nesta malha. Verifique as condições físicas e a geometria.','The configuration is not valid on this mesh. Check physical conditions and geometry.'),
 capillaryGuard:tr('A curvatura não está suficientemente resolvida nesta malha. Reduza a deformação ou escolha outra malha.','Curvature is insufficiently resolved on this grid. Reduce deformation or choose another grid.'),
 unstable:isInterface()?tr('O solver bifásico interrompeu o cálculo. Verifique as propriedades e tente uma malha mais grossa ou uma condição inicial menos intensa.','The two-phase solver stopped. Check the properties and try a coarser mesh or less intense initial condition.'):tr('O solver detectou um problema numérico. Reduza Re, refine a malha ou reinicie o caso.','The solver detected a numerical problem. Reduce Re, refine the mesh or reset the case.'),
 unavailable:tr('Não foi possível inicializar o solver no navegador. Recarregue a página ou use um navegador atualizado.','The solver could not initialize in this browser. Reload the page or use a current browser.'),
 editing:tr('Solte o obstáculo para aplicar a nova geometria e reiniciar o caso.','Release the obstacle to apply the new geometry and reset the case.'),
 limit:tr('É possível usar até oito obstáculos por caso.','Up to eight obstacles may be used per case.'),
 probe:tr('Sonda posicionada na célula selecionada.','Probe placed in the selected cell.'),
 interactionGuard:tr('Cálculo encerrado no limite de resolução do filme; não ocorreu uma previsão de coalescência física.','Calculation stopped at the film resolution limit; physical coalescence has not been predicted.'),
 capillaryHorizon:tr('Limite de tempo verificado deste caso atingido. O solver não avança além dele; capture o resultado ou reinicie.','This case has reached its verified time limit. The solver does not advance past it; capture the result or restart.'),
 target:tr('Tempo final atingido. Capture o caso ou aumente o tempo para continuar.','End time reached. Capture the case or increase the time to continue.'),
 dpmInvalid:tr('Verifique a faixa de diâmetros, a vazão, a restituição, o material e U ≥ 0,05 m/s.','Check the diameter range, mass flow, restitution, erodent material, and U ≥ 0.05 m/s.'),
 dpmLoading:tr('Carga mássica nominal maior que 0,1. Reduza a vazão de partículas ou aumente a vazão do fluido.','Nominal mass loading above 0.1. Reduce particle mass flow or increase carrier flow.'),
 physicsInvalid:tr('Verifique as propriedades térmicas e das partículas. Na convecção natural: Ra ≤ 10000, βΔT ≤ 0,1 e Re de referência ≤ 200.','Check thermal and particle properties. For natural convection: Ra ≤ 10000, βΔT ≤ 0.1 and reference Re ≤ 200.'),
 vofInvalid:tr('Verifique as massas específicas, viscosidades, gravidade e geometria inicial. O líquido deve ser mais denso que o gás; razão de massas específicas ≤ 1000.','Check phase densities, viscosities, gravity and initial geometry. The liquid must be denser than the gas; density ratio ≤ 1000.'),
 targetInvalid:tr('Informe um tempo final válido, maior que o tempo atual, ou deixe o campo vazio.','Enter a valid end time greater than the current time, or leave the field empty.'),
 targetAboveLimit:tr('O tempo informado excede o limite do caso. Ajuste o valor ou deixe o campo vazio para executar até o limite.','The requested time exceeds the case limit. Adjust the value or leave it blank to run up to the limit.'),
 targetRange:tr('Informe um tempo final de até 1 bilhão de segundos.','Enter an end time of at most one billion seconds.')
}[messageKey]||'');
const shapeNames=()=>({circle:tr('Círculo','Circle'),rectangle:tr('Retângulo','Rectangle'),triangle:tr('Triângulo','Triangle')});
const setText=(id,value)=>{const node=$(id);if(node&&node.textContent!==String(value))node.textContent=String(value);};
const setVal=(id,value)=>{const node=$(id);if(node)node.value=String(value);};
const disable=(id,flag)=>{const node=$(id);if(node)node.disabled=!!flag;};
const val=id=>{const input=$(id);return input&&input.value.trim()!==''?Number(input.value):NaN;},clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(x,n=4)=>Number.isFinite(x)?I.formatNumber(x,{maximumSignificantDigits:n}):'—';
const exp=x=>Number.isFinite(x)?(x===0?'0':x.toExponential(2).replace('.',I.decimalMark())):'—';
const allControls=['studioShape','studioShapeWidth','studioShapeHeight','studioShapeX','studioShapeY','studioApplyShape','studioSelection','studioRemoveShape','studioClearShapes'];
const WORKER_URL=new URL('cfd-studio-worker.js?v=6.1.1',document.baseURI).href;
const configFields=['studioMesh','studioDensity','studioViscosity','studioInlet','studioInletProfile'];
function cfgTransport(){return $('studioVOFTransport')?.value||'algebraic'}
function fixedBenchmark(id){return id==='hysing1'||id==='waves'||id==='interaction'||id==='rayleigh-taylor'||id==='kelvin-helmholtz'||id==='impact'}
function isInterface(){return family==='vof'}
function isLagrangian(){return family==='dpm'}
const lagrangianCases=new Set(['channel','cavity','obstacle','step','free']);
function domain(){return caseId==='wind'?[2.2,.41]:caseId==='impact'?[.036,.024]:caseId==='kelvin-helmholtz'?[1,.5]:caseId==='rayleigh-taylor'?[.012,.012]:caseId==='interaction'?[.048,.024]:caseId==='waves'?[.04,.02]:caseId==='droplet'?[.04,.04]:caseId==='cavity'?[1,1]:(caseId==='bubble'||caseId==='hysing1')?[1,2]:[2,1]}
function ownShapes(){return caseId==='obstacle'||caseId==='free'||caseId==='step';}
function snapshotOptions(){
 return{field:$('studioField')?.value||'speed',vectors:!!$('studioVectors')?.checked,streamlines:!!$('studioStreamlines')?.checked,tracers:!!$('studioTracers')?.checked,inertial:!!$('studioInertial')?.checked,interfaceLine:!!$('studioInterfaceLine')?.checked,obstacles,selected,paused:!running,probe};
}
function stage(id){activeStage=id;for(const [key,node] of Object.entries({setup:'studioNavSetup',run:'studioNavRun',analysis:'studioNavAnalysis'})){if(key===id)$(node)?.setAttribute('aria-current','step');else $(node)?.removeAttribute('aria-current');}}
function scrollToExecution(){stage('run');const node=$('studioExecution');node?.scrollIntoView({behavior:'auto',block:'start'});$('studioRun')?.focus({preventScroll:true});}
function geometrySketch(){
 const svg=$('studioGeometryPreview');if(!svg)return;
 const ns='http://www.w3.org/2000/svg';svg.replaceChildren();const add=(tag,attrs)=>{const node=document.createElementNS(ns,tag);for(const[k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node);};
 add('rect',{x:5,y:5,width:190,height:90,rx:5,fill:'#25494c',stroke:'#c4dbcf','stroke-width':1.6});
 for(let i=0;i<obstacles.length;i++){const o=obstacles[i],cx=5+190*o.x,cy=5+90*(1-o.y),w=190*o.w,h=90*o.h,color=i===selected?'#e7c38a':'#8cbdac',a={fill:color,stroke:'#103d3b','stroke-width':1.4};
 if(o.shape==='circle')add('ellipse',{...a,cx,cy,rx:w/2,ry:h/2});else if(o.shape==='triangle')add('polygon',{...a,points:cx+','+(cy-h/2)+' '+(cx-w/2)+','+(cy+h/2)+' '+(cx+w/2)+','+(cy+h/2)});else add('rect',{...a,x:cx-w/2,y:cy-h/2,width:w,height:h});}
}
let lastMethodContext='';
function updateMethodContext(){
 const vof=isInterface(),thermal=$('studioThermalMode')?.value||'off',transport=cfgTransport(),sigma=caseId==='droplet'?val('studioSigma'):(config?.caseId===caseId?config.vof?.sigma:0);
 const capillary=vof&&Number.isFinite(sigma)&&sigma>0;
 const tokens=new Set(['common',caseId,vof?'vof':'classic']);
 if(vof){tokens.add(transport==='plic'?'plic':'algebraic');tokens.add(capillary?'capillary':'vof-no-capillary');}
 if(caseId==='droplet'){tokens.add(capillary?'droplet-capillary':'droplet-no-sigma');if(capillary&&val('studioDeformation')>0)tokens.add('droplet-osc');}
 if(caseId==='wind')tokens.add($('studioWindShape')?.value==='circle'?'wind-circle':'wind-exploratory');
 if(caseId==='impact')tokens.add($('studioImpactStage')?.value==='approach'?'impact-approach':'impact-post');
 if(!vof&&caseId!=='wind'&&thermal!=='off'){tokens.add('thermal');tokens.add(thermal);}
 if(isLagrangian()){tokens.add('particles');if(dpmEnabled()){tokens.add('dpm');if($('studioDPMOka').checked)tokens.add('dpm-oka');}}
 if(caseId==='cavity'&&thermal!=='natural')tokens.add('cavity-driven');
 const label=document.querySelector('['+(isLagrangian()?'data-dpm-case':'data-studio-case')+'="'+caseId+'"] strong')?.textContent||caseId;
 const signature=[...tokens].sort().join('|')+'|'+I.lang+'|'+label;
 if(signature===lastMethodContext)return;
 lastMethodContext=signature;setText('studioMethodCase',label);
 const section=$('studioMethodTitle')?.closest('.studio-method');
 for(const el of section?.querySelectorAll('[data-context]')||[])el.hidden=!el.dataset.context.split(/\s+/).some(key=>tokens.has(key));
 // Also keep the configuration note contextual, matching the foundations.
 if(vof)setText('studioVofCapillaryNote',capillary?tr('Neste caso, a tensão superficial é considerada quando σ > 0. Não há modelo de ângulo de contato.','In this case, surface tension is included when σ > 0. There is no contact-angle model.'):tr('Neste caso, a tensão superficial é nula; a interface é transportada pelo campo de velocidades.','In this case, surface tension is zero; the interface is transported by the velocity field.'));
}
function buttons(){
 const wind=caseId==='wind',vof=isInterface(),hys=caseId==='hysing1',wave=caseId==='waves',interaction=caseId==='interaction',rt=caseId==='rayleigh-taylor',kh=caseId==='kelvin-helmholtz',impact=caseId==='impact';canvas.dataset.editable=String(ownShapes());
 for(const [id,hidden] of Object.entries({studioSingleCases:vof||isLagrangian(),studioInterfaceCases:!vof,studioDPMCases:!isLagrangian(),studioParticleCard:!isLagrangian(),studioInertialOverlay:!isLagrangian(),studioClassicFluid:vof||wind,studioClassicBoundary:vof||wind,studioClassicAdvanced:vof||wind,studioOptionalHint:vof||wind,studioWindSettings:!wind,studioWindPanel:!wind,studioWindZoom:!wind,studioVofSettings:!vof,studioVofWave:caseId!=='stratified',studioCapillarySettings:caseId!=='droplet',studioHysingSettings:!hys,studioWaveSettings:!wave,studioWavePanel:!wave,studioInteractionSettings:!interaction,studioInteractionPanel:!interaction,studioRTSettings:!rt,studioRTPanel:!rt,studioKHSettings:!kh,studioKHPanel:!kh,studioImpactSettings:!impact,studioImpactPanel:!impact,studioHysingPanel:!hys,studioCapillaryMetrics:caseId!=='droplet',studioInterfaceDiagnostics:!vof,studioInterfaceOverlay:!vof,studioPhaseKey:!vof||$('studioField')?.value!=='liquid',studioReMetric:vof})){if($(id))$(id).hidden=hidden;}
 $('studioModeClassic')?.setAttribute('aria-pressed',String(family==='classic'));$('studioModeDPM')?.setAttribute('aria-pressed',String(isLagrangian()));$('studioModeInterface')?.setAttribute('aria-pressed',String(vof));$('studioGeneralGrid')?.setAttribute('data-vof',String(vof));
 const liquidField=$('studioField')?.querySelector('option[value=liquid]');if(liquidField){liquidField.disabled=!vof;if(liquidField.selected&&!vof)setVal('studioField','speed');}
 disable('studioGravity',caseId==='droplet'||hys||wave||interaction||rt||kh||impact);for(const id of ['studioRhoL','studioRhoG','studioMuL','studioMuG','studioVofFill','studioVOFTransport'])disable(id,hys||wave||interaction||rt||kh||impact);updateTimeControl();
 if($('studioVofFill')?.closest('label'))$('studioVofFill').closest('label').hidden=interaction;
 setText('studioVofFillLabel',caseId==='droplet'?tr('Diâmetro equivalente da gota (%)','Equivalent drop diameter (%)'):(caseId==='bubble'||hys)?tr('Diâmetro da bolsa de gás (%)','Gas pocket diameter (%)'):tr('Altura inicial do líquido (%)','Initial liquid height (%)'));
 if($('studioVofFill')){$('studioVofFill').min=hys?50:caseId==='droplet'?35:caseId==='bubble'?8:10;$('studioVofFill').max=hys?50:caseId==='droplet'?65:caseId==='bubble'?40:90;}
 setText('studioVofCaseHint',!vof||hys||wave||interaction||rt||kh||impact?'':caseId==='droplet'?tr('Tanque quadrado de 4 cm. Diâmetro relativo ao lado do tanque; gravidade nula. Deformação inicial preserva a área.','4 cm square tank. Diameter relative to the tank side; zero gravity. Initial deformation preserves area.'):caseId==='bubble'?tr('Percentual da menor dimensão do tanque. A bolsa de gás começa no interior do líquido.','Percentage of the smaller tank dimension. Gas pocket starts below the liquid surface.'):caseId==='dam-break'?tr('A coluna inicial ocupa 30% da largura do tanque.','The initial column occupies 30% of the tank width.'):tr('Zero produz uma superfície horizontal em repouso. Uma perturbação gera ondas.','Zero gives a horizontal surface at rest. A perturbation generates waves.'));
 if($('studioFrontMetric'))$('studioFrontMetric').hidden=caseId!=='dam-break';if($('studioCentroidMetric'))$('studioCentroidMetric').hidden=caseId!=='bubble'&&!hys;
 setText('studioReNote',wind?tr('No túnel, Re = UD/ν, com D = 0,1 m e U igual à velocidade média de entrada.','In the tunnel, Re = UD/ν, with D = 0.1 m and U the mean inlet speed.'):vof?tr('O escoamento gás–líquido usa projeção com massa específica variável. Acompanhe a conservação do líquido, limites de α, resíduo de pressão e divergência. Este modelo não possui fechamento de turbulência.','Gas–liquid flow uses a variable-density projection. Monitor liquid conservation, α bounds, pressure residual and divergence. This model has no turbulence closure.'):tr('O número de Reynolds é Re = UH/ν, com H igual à altura do domínio. A bancada limita Re a 200. Os indicadores não garantem, por si só, uma solução convergida.','The Reynolds number is Re = UH/ν, with H equal to the domain height. The bench limits Re to 200. These indicators alone do not guarantee a converged solution.'));
 disable('studioRun',!!studyWorker||!ready||running||busy||failed||snapshot?.time>=capillaryHorizon()-1e-12);
 disable('studioPause',!running);disable('studioStopTime',running||busy);
 disable('studioStep',!!studyWorker||!ready||running||busy||failed||snapshot?.time>=capillaryHorizon()-1e-12);
 disable('studioReset',!!studyWorker||!ready&&phase!=='unstable');
 disable('studioPrepare',!config||(phase==='initializing'&&busy));
 setText('studioPrepareLabel',ready&&!failed?tr('Ir para a simulação','Go to simulation'):tr('Preparar simulação','Prepare simulation'));
 if($('studioCanvasEmpty'))$('studioCanvasEmpty').hidden=!!snapshot;
 if($('studioGeometryPanel'))$('studioGeometryPanel').hidden=!ownShapes();if($('studioMeshHint'))$('studioMeshHint').hidden=caseId!=='cavity';
 for(const b of document.querySelectorAll('[data-studio-case],[data-dpm-case]')){const x=String((isLagrangian()?b.dataset.dpmCase:b.dataset.studioCase)===caseId);if(b.getAttribute('aria-pressed')!==x)b.setAttribute('aria-pressed',x);}
 const summary=config?config.nx+' × '+config.ny+' · '+(config.vof?'ρL/ρG = '+fmt(config.vof.rhoL/config.vof.rhoG):'Re = '+fmt(config.U*(config.wind ? .1:config.ly)/config.nu))+' · '+fmt(config.lx,3)+' × '+fmt(config.ly,3)+' m':'—';
 setText('studioSetupSummary',summary);
 const setupStatus=phase==='initializing'?phaseText():phase==='invalid'||phase==='error'?messages():ready?tr('Caso preparado. Execute o cálculo na etapa 2.','Case prepared. Run the calculation in step 2.'):messages();
 setText('studioSetupStatus',setupStatus);$('studioPrepare')?.parentElement?.setAttribute('data-state',phase);

 disable('studioExportCsv',!snapshot||!snapshot.stable||snapshot.step===0);disable('studioExportJson',!snapshot||!snapshot.stable||snapshot.step===0);
 disable('studioInletProfile',caseId==='cavity'||vof);
 const thermalMode=$('studioThermalMode')?.value||'off',thermalOn=!wind&&!vof&&thermalMode!=='off',natural=!wind&&!vof&&thermalMode==='natural',particleOn=isLagrangian();
 disable('studioInlet',natural);if($('studioThermalSettings'))$('studioThermalSettings').hidden=!thermalOn;if($('studioNaturalSettings'))$('studioNaturalSettings').hidden=!natural;if($('studioParticleSettings'))$('studioParticleSettings').hidden=!particleOn;if($('studioPhysicsDiagnostics'))$('studioPhysicsDiagnostics').hidden=!thermalOn&&!particleOn;
 if($('studioThermalMetrics'))$('studioThermalMetrics').hidden=!thermalOn;if($('studioParticleMetrics'))$('studioParticleMetrics').hidden=!particleOn;setText('studioPhysicsKicker',thermalOn&&particleOn?tr('DIAGNÓSTICOS TÉRMICOS E DE PARTÍCULAS','THERMAL AND PARTICLE DIAGNOSTICS'):particleOn?tr('DIAGNÓSTICOS DE PARTÍCULAS','PARTICLE DIAGNOSTICS'):tr('DIAGNÓSTICOS TÉRMICOS','THERMAL DIAGNOSTICS'));
 disable('studioInertial',!particleOn);disable('studioExportParticles',!snapshot?.particles||!snapshot.step);updateDPMControls();
 const temperature=$('studioField')?.querySelector('option[value=temperature]');if(temperature){temperature.disabled=!thermalOn;if(!thermalOn&&temperature.selected)setVal('studioField','speed');}
 setText('studioInletLabel',natural?tr('Velocidade de referência U','Reference velocity U'):tr('Velocidade de entrada ou tampa U','Inlet or lid velocity U'));
 const cavityOption=$('studioPreset')?.querySelector('option[value=cavity]');if(cavityOption)cavityOption.textContent=natural?tr('Cavidade quadrada','Square cavity'):tr('Cavidade com tampa móvel','Lid-driven cavity');setText('studioCardTitle-cavity',natural?tr('Cavidade quadrada','Square cavity'):tr('Cavidade com tampa móvel','Lid-driven cavity'));
 setText('studioThermalBCHint',!thermalOn?'':natural?tr('Paredes laterais quente/fria; paredes horizontais adiabáticas. Todas as paredes fixas.','Hot/cold side walls; adiabatic horizontal walls. All walls stationary.'):caseId==='cavity'?tr('Paredes laterais quente/fria; paredes horizontais adiabáticas. Tampa móvel.','Hot/cold side walls; adiabatic horizontal walls. Moving lid.'):tr('Entrada fria, parede inferior quente; superior e obstáculos adiabáticos.','Cold inlet, hot bottom wall; top wall and obstacles adiabatic.'));

 disable('studioBoundary',true);
 disable('studioAddShape',!ownShapes()||obstacles.length>=8);
 for(const id of allControls)disable(id,!ownShapes()||(id==='studioClearShapes'?obstacles.length===0:id==='studioSelection'?obstacles.length===0:id==='studioShape'?false:selected<0));
 // A circle has one physical diameter; width determines the matching vertical fraction.
 if(selected>=0&&obstacles[selected]?.shape==='circle')disable('studioShapeHeight',true);
 disable('studioClearProbe',!probe);
 analysis?.controls(snapshot,config,busy,ready);if(wind)studyUI();updateMethodContext();
 $('studioStatus')?.setAttribute('data-state',phase);
 $('studioCanvas')?.setAttribute('aria-busy',String(busy&&!ready));
}
function updateLabels(){setText('studioStatus',phaseText());$('studioStatus')?.setAttribute('data-stop-reason',messageKey);setText('studioMessage',messages());buttons();}
function updateDiagnostics(){
 const s=snapshot,c=config;updateDPM(s);updateOscillation(s);updateHysing(s);updateWave(s);updateInteraction(s);updateRT(s);updateKH(s);updateImpact(s);updateWind(s);
 if(c){const ref=c.wind ? .1:c.ly;setText('studioRe',isInterface()?'—':fmt(c.U*ref/c.nu));setText('studioDomain',fmt(c.lx,3)+' × '+fmt(c.ly,3)+' m · '+c.nx+' × '+c.ny);}else{setText('studioRe','—');setText('studioDomain','—');}
 const solved=s&&s.step>0;const fields={studioTime:s?fmt(s.time,5):'—',studioIterations:s?fmt(s.step,8):'—',studioDt:solved?exp(s.dt):'—',studioCfl:solved?fmt(s.cfl):'—',studioResidual:solved?exp(s.pressureResidual):'—',studioPressureIterations:solved?fmt(s.pressureIterations,6):'—',studioDivergenceRms:solved?exp(s.divRms):'—',studioDivergenceMax:solved?exp(s.divMax):'—',studioMassImbalance:solved&&caseId!=='cavity'&&!isInterface()?(Math.abs(s.massImbalance)*100<.001?exp(Math.abs(s.massImbalance)*100):fmt(Math.abs(s.massImbalance)*100,4))+'%':'—'};
 for(const[id,value] of Object.entries(fields))setText(id,value);if($('studioTime'))$('studioTime').dataset.seconds=s?String(s.time):'';
 const t=s?.thermal,p=s?.particleStats,f=s?.interfaceStats;
 setText('studioLiquidArea',f?fmt(f.liquidVolume,7):'—');setText('studioLiquidError',f?exp(f.volumeError*100)+'%':'—');setText('studioAlphaBounds',f?(f.alphaMin>0&&f.alphaMin<1e-4?exp(f.alphaMin):fmt(f.alphaMin,5))+' — '+fmt(f.alphaMax,5):'—');setText('studioInterfaceCells',f?fmt(f.interfaceCells,7):'—');setText('studioVolumeRepair',f?exp(f.roundoffRepair):'—');setText('studioDensityRatio',f?fmt(f.densityRatio,6):'—');setText('studioPLICAcceptance',Number.isFinite(f?.geometricAcceptance)?fmt(100*f.geometricAcceptance,5)+'%':'—');if($('studioPLICMetric'))$('studioPLICMetric').hidden=cfgTransport()!=='plic';setText('studioFrontX',f?fmt(f.frontX,6):'—');setText('studioGasCentroid',f?fmt(f.gasCentroidY,6):'—');
 setText('studioPressureJump',fmt(f?.pressureJump,6));setText('studioLaplaceReference',fmt(f?.laplaceReference,6));setText('studioLaplaceError',Number.isFinite(f?.laplaceError)?fmt(100*f.laplaceError,5)+'%':'—');setText('studioSpuriousVelocity',exp(f?.spuriousVelocity));setText('studioHF',Number.isFinite(f?.hfCoverage)?fmt(100*f.hfCoverage,4)+'%':'—');setText('studioShapeRatio',fmt(f?.shapeRatio,5));setText('studioCapillaryDt',exp(f?.capillaryDt));
 setText('studioPr',t?fmt(t.pr):'—');setText('studioRaValue',t?fmt(t.ra,5):'—');setText('studioNuHot',t?fmt(t.nuHot,5):'—');setText('studioNuCold',t?fmt(t.nuCold,5):'—');
 setText('studioTemperatureRange',t?fmt(t.minTemperature,5)+' – '+fmt(t.maxTemperature,5)+' K':'—');
 if(c?.thermal?.mode==='natural')setText('studioBeta',fmt(c.thermal.beta)+' K⁻¹');else setText('studioBeta','—');
 for(const[k,id] of Object.entries({active:'studioParticlesActive',deposited:'studioParticlesDeposited',escaped:'studioParticlesEscaped',invalid:'studioParticlesInvalid',maxRe:'studioParticleRe',tau:'studioParticleTau'}))setText(id,p?fmt(p[k],5):'—');

}
function updateProbe(){
 if(!probe||!snapshot){setText('studioProbeReadout',tr('Clique em uma célula fluida para posicionar a sonda.','Click a fluid cell to place the probe.'));return}
 const s=snapshot,i=clamp(Math.floor(probe.x*s.nx),0,s.nx-1),j=clamp(Math.floor(probe.y*s.ny),0,s.ny-1),k=j*s.nx+i;
 if(s.mask[k]){setText('studioProbeReadout',tr('A sonda está dentro de um sólido.','The probe is inside a solid.'));return}
 setText('studioProbeReadout','x = '+fmt((i+.5)*s.lx/s.nx)+' m · y = '+fmt((j+.5)*s.ly/s.ny)+' m · u = '+fmt(s.u[k])+' m/s · v = '+fmt(s.v[k])+' m/s · p = '+fmt(s.p[k])+' Pa'+(s.temperature?' · T = '+fmt(s.temperature[k],5)+' K':'')+(s.liquid?' · α = '+fmt(s.liquid[k],5):''));
}
function draw(force=true){
 forcePaint=forcePaint||force===true||typeof force==='object';if(paintFrame)return;
 paintFrame=requestAnimationFrame(now=>{
  paintFrame=0;const forced=forcePaint;forcePaint=false;
  if(snapshot&&visualVisible&&(forced||now-lastVisual>=($('studioStreamlines')?.checked&&running?65:32))){lastVisual=now;
   try{
    const options=snapshotOptions();if($('studioPhaseKey'))$('studioPhaseKey').hidden=!isInterface()||options.field!=='liquid';const legend=renderer.draw(snapshot,options);
    if(legend){setText('studioLegendMin',fmt(legend.min));setText('studioLegendMax',fmt(legend.max));setText('studioLegendUnits',legend.units||'');const ramp=$('studioLegendRamp');if(ramp)ramp.dataset.field=options.field;}
   }catch(error){console.error('CFD Studio renderer',error);running=false;phase='error';messageKey='unavailable';updateLabels();}
  }else if(!snapshot){renderer.clear();}
  if(caseId==='wind'&&zoomVisible&&(forced||now-lastZoom>=85)){lastZoom=now;drawWindZoom();}
  if(forced||now-lastUI>=90){lastUI=now;updateDiagnostics();updateProbe();}
 });
}
function drawWindZoom(){
 const c=$('studioWindZoomCanvas');if(!c||!window.CFDStudioRender)return;
 if(!zoomRenderer)zoomRenderer=new CFDStudioRender.Renderer(c);
 if(!snapshot?.wind){zoomRenderer.clear();zoomSource=null;zoomCrop=null;return;}
 const s=snapshot,field=$('studioField')?.value||'vorticity';
 if(zoomSource!==s){const nx=Math.round(.9/s.lx*s.nx),crop={...s,nx,lx:nx*s.lx/s.nx};for(const f of ['u','v','p','omega','mask']){const a=s[f],b=new a.constructor(nx*s.ny);for(let j=0;j<s.ny;j++)b.set(a.subarray(j*s.nx,j*s.nx+nx),j*nx);crop[f]=b;}zoomSource=s;zoomCrop=crop;}
 setText('studioWindZoomExtent','x = 0–'+fmt(zoomCrop.lx,3)+' m');
 zoomRenderer.draw(zoomCrop,{field,range:renderer.lastSnapshot===s&&renderer.lastStats?.field===field?renderer.lastStats:CFDStudioRender.fieldRange(s,field),vectors:false,streamlines:false,paused:true});
}
function hysingConfig(meshIndex){const nx=[48,48,80][meshIndex]??48,ny=2*nx;return{caseId:'hysing1',nx,ny,lx:1,ly:2,rho:1000,nu:.01,U:Math.sqrt(1.96),obstacles:[],inlet:'uniform',vof:{rhoL:1000,rhoG:100,muL:10,muG:1,gravity:.98,sigma:24.5,fill:.5,perturbation:0,transport:'plic'}};}
const wavePhysical={gravity:[9.81,0],capillary:[0,.072],combined:[9.81,.072]};
function waveHorizon(kind){const [g,sigma]=wavePhysical[kind]||wavePhysical.combined,k=2*Math.PI/.04;return 1.15*2*Math.PI/Math.sqrt(((998.2-1.204)*g*k+sigma*k**3)/((998.2+1.204)/Math.tanh(k*.01)));}
function waveConfig(meshIndex,kind){const nx=[48,96,160][meshIndex]??48,ny=nx/2,[gravity,sigma]=wavePhysical[kind]||wavePhysical.combined;return{caseId:'waves',nx,ny,lx:.04,ly:.02,rho:998.2,nu:.001002/998.2,U:Math.max(Math.sqrt(gravity*.02),.01),obstacles:[],inlet:'uniform',vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity,sigma,fill:.5,perturbation:.025,transport:'plic',wavePreset:kind}};}
function applyWavePreset(){const v=waveConfig($('studioMesh')?.selectedIndex,$('studioWavePreset')?.value).vof;for(const [id,n] of Object.entries({studioRhoL:v.rhoL,studioRhoG:v.rhoG,studioMuL:v.muL,studioMuG:v.muG,studioGravity:v.gravity,studioSigma:v.sigma,studioVofFill:50,studioVofPerturbation:2.5,studioVOFTransport:'plic',studioStopTime:waveHorizon(v.wavePreset)}))setVal(id,n);}
function interactionPlanned(kind){return kind==='bubbles'?.12:.06}
function interactionHorizon(){return snapshot?.interfaceStats?.interaction?.horizonS??interactionPlanned(config?.vof?.interactionPreset??$('studioInteractionPreset')?.value)}
function interactionConfig(meshIndex,kind){const nx=[96,96,160][meshIndex]??96,ny=nx/2;return{caseId:'interaction',nx,ny,lx:.048,ly:.024,rho:1000,nu:.005/1000,U:.08,inlet:'uniform',obstacles:[],vof:{rhoL:1000,rhoG:100,muL:.005,muG:.0005,gravity:0,sigma:.072,fill:5/12,perturbation:0,transport:'plic',interactionPreset:kind,impulseSpeed:.08}};}
function applyInteractionPreset(){const v=interactionConfig($('studioMesh')?.selectedIndex,$('studioInteractionPreset')?.value).vof;for(const[k,n] of Object.entries({studioRhoL:v.rhoL,studioRhoG:v.rhoG,studioMuL:v.muL,studioMuG:v.muG,studioGravity:0,studioSigma:v.sigma,studioVofFill:100*v.fill,studioVOFTransport:'plic',studioStopTime:interactionPlanned(v.interactionPreset)}))setVal(k,n);}
function rtPlanned(kind,perturbation=.01){return kind==='stabilized'?.10022108823948761:.06}
function rtHorizon(){return snapshot?.interfaceStats?.rayleighTaylor?.horizonS??rtPlanned(config?.vof?.rtPreset??$('studioRTPreset')?.value,config?.vof?.perturbation)}
function rtConfig(meshIndex,kind,perturbation=.01){const nx=[48,96,128][meshIndex]??96;return{caseId:'rayleigh-taylor',nx,ny:nx,lx:.012,ly:.012,rho:998.2,nu:.001002/998.2,U:Math.sqrt(9.81*.012),obstacles:[],inlet:'uniform',vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:9.81,sigma:kind==='stabilized'?.072:0,fill:.5,perturbation,transport:'plic',rtPreset:kind}};}
function applyRTPreset(){const v=rtConfig($('studioMesh')?.selectedIndex,$('studioRTPreset')?.value,Number($('studioRTAmplitudeChoice')?.value||.01)).vof;for(const[k,n] of Object.entries({studioRhoL:v.rhoL,studioRhoG:v.rhoG,studioMuL:v.muL,studioMuG:v.muG,studioGravity:v.gravity,studioSigma:v.sigma,studioVofFill:50,studioVofPerturbation:100*v.perturbation,studioVOFTransport:'plic',studioStopTime:rtPlanned(v.rtPreset,v.perturbation)}))setVal(k,n);}
function khHorizon(){return snapshot?.interfaceStats?.kh?.horizonS??2.5}
function khConfig(meshIndex,kind){const nx=[48,96,160][meshIndex]??96,ny=nx/2;return{caseId:'kelvin-helmholtz',nx,ny,lx:1,ly:.5,rho:1000,nu:.0001,U:1,obstacles:[],inlet:'periodic',vof:{rhoL:1000,rhoG:500,muL:.1,muG:.05,gravity:kind==='gravity'?9.81:0,sigma:0,fill:.5,perturbation:.01,transport:'plic',khPreset:kind,shearVelocityJump:1,shearThicknessM:.06,seedVelocity:.012}};}
function applyKHPreset(){const v=khConfig($('studioMesh')?.selectedIndex,$('studioKHPreset')?.value).vof;for(const[k,n] of Object.entries({studioRhoL:v.rhoL,studioRhoG:v.rhoG,studioMuL:v.muL,studioMuG:v.muG,studioGravity:v.gravity,studioSigma:0,studioVofFill:50,studioVofPerturbation:1,studioVOFTransport:'plic',studioStopTime:2.5}))setVal(k,n);}
function impactPlanned(stage){return stage==='approach'?.03:.05}
function impactHorizon(){return snapshot?.interfaceStats?.impact?.horizonS??impactPlanned(config?.vof?.impactStage??$('studioImpactStage')?.value)}
function impactConfig(meshIndex,stage,speed){const nx=[72,96,144][meshIndex]??96;return{caseId:'impact',nx,ny:nx*2/3,lx:.036,ly:.024,rho:998.2,nu:.001002/998.2,U:speed,obstacles:[],inlet:'uniform',vof:{rhoL:998.2,rhoG:1.204,muL:.001002,muG:.0000181,gravity:9.81,sigma:.072,fill:.375,perturbation:0,transport:'plic',impactStage:stage,impactSpeed:speed}};}
function applyImpactPreset(){const v=impactConfig($('studioMesh')?.selectedIndex,$('studioImpactStage')?.value,Number($('studioImpactSpeed')?.value||.5)).vof;for(const[k,n] of Object.entries({studioRhoL:v.rhoL,studioRhoG:v.rhoG,studioMuL:v.muL,studioMuG:v.muG,studioGravity:v.gravity,studioSigma:v.sigma,studioVofFill:37.5,studioVofPerturbation:0,studioVOFTransport:'plic',studioStopTime:impactPlanned(v.impactStage)}))setVal(k,n);}
function windConfig(){return CFDStudioWind.config($('studioMesh')?.selectedIndex??1,$('studioWindShape')?.value||'circle',Number($('studioWindRe')?.value||20))}
function applyWindPreset(){const c=windConfig();obstacles=c.obstacles.map(o=>({...o}));selected=-1;setVal('studioStopTime',CFDStudioWind.horizon(c.U*100));setVal('studioField','vorticity');}
function readConfig(){
 if(caseId==='wind')return windConfig();
 if(caseId==='impact')return impactConfig($('studioMesh')?.selectedIndex,$('studioImpactStage')?.value,Number($('studioImpactSpeed')?.value||.5));
 if(caseId==='kelvin-helmholtz')return khConfig($('studioMesh')?.selectedIndex,$('studioKHPreset')?.value);
 if(caseId==='rayleigh-taylor')return rtConfig($('studioMesh')?.selectedIndex,$('studioRTPreset')?.value,Number($('studioRTAmplitudeChoice')?.value||.01));
 if(caseId==='interaction')return interactionConfig($('studioMesh')?.selectedIndex,$('studioInteractionPreset')?.value);
 if(caseId==='hysing1')return hysingConfig($('studioMesh')?.selectedIndex);
 if(caseId==='waves')return waveConfig($('studioMesh')?.selectedIndex,$('studioWavePreset')?.value);
 let mesh=($('studioMesh')?.value||'96x48').split('x').map(Number),nx=caseId==='bubble'?mesh[1]:(caseId==='cavity'||caseId==='droplet')?Math.min(mesh[0],128):mesh[0],ny=caseId==='bubble'?mesh[0]:(caseId==='cavity'||caseId==='droplet')?nx:mesh[1];
 if(![24,48,80,96,128,160].includes(nx)||![24,48,80,96,128,160].includes(ny))throw Error('mesh');
 if(isInterface()){
  const [lx,ly]=domain(),rhoL=val('studioRhoL'),rhoG=val('studioRhoG'),muL=val('studioMuL'),muG=val('studioMuG'),drop=caseId==='droplet',gravity=drop?0:val('studioGravity'),sigma=drop?val('studioSigma'):0,deformation=drop?val('studioDeformation')/100:0,fill=val('studioVofFill')/100,perturbation=caseId==='stratified'?val('studioVofPerturbation')/100:0;
  if(![rhoL,rhoG,muL,muG,gravity,fill,perturbation,sigma,deformation].every(Number.isFinite)||rhoL<1||rhoL>20000||rhoG<.1||rhoG>20000||rhoL<=rhoG||rhoL/rhoG>1000+1e-10||muL<1e-6||muG<1e-6||muL>10||muG>10||gravity<0||gravity>20||sigma<0||sigma>.2||deformation<0||deformation>.3||fill<(drop?.35:caseId==='bubble'?.08:.1)||fill>(drop?.65:caseId==='bubble'?.4:.9)||perturbation<0||perturbation>.1||(perturbation>0&&perturbation>=Math.min(fill,1-fill)))throw Error('vof');
  return{caseId,nx,ny,lx,ly,rho:rhoL,nu:muL/rhoL,U:Math.max(Math.sqrt(gravity*ly),drop?Math.sqrt(sigma/(rhoL*.5*fill*lx)):.01,.01),obstacles:[],inlet:'uniform',vof:{rhoL,rhoG,muL,muG,gravity,sigma,fill,perturbation,...(drop?{deformation}:{}),...(cfgTransport()==='plic'?{transport:'plic'}:{})}};
 }

 // Use a bounded mobile-compatible resolution; a fine square cavity is capped at 128².
 const [lx,ly]=domain(),rho=val('studioDensity'),nu=val('studioViscosity');let U=val('studioInlet');
 const mode=$('studioThermalMode')?.value||'off',rawRa=val('studioRayleigh');let thermal=null,particle=null;
 if(mode!=='off'){const alpha=val('studioAlpha'),cold=val('studioCold'),hot=val('studioHot'),beta=mode==='natural'?rawRa*nu*alpha/(9.81*ly**3*(hot-cold)):0;
  if(![alpha,cold,hot,beta].every(Number.isFinite)||alpha<1e-10||alpha>10||cold<200||cold>500||hot>600||hot<=cold||hot-cold>100||beta<0||beta>.02||(mode==='natural'&&(!Number.isFinite(rawRa)||rawRa<0||rawRa>10000||beta*(hot-cold)>.1||caseId!=='cavity')))throw Error('physics');
  if(mode==='natural'){U=Math.max(Math.sqrt(9.81*beta*(hot-cold)*ly),nu/ly,1e-7);setVal('studioInlet',+U.toPrecision(7))}
  thermal={mode,alpha,cold,hot,beta};
 }
 if(isLagrangian()){const diameter=val('studioParticleDiameter')*1e-6,density=val('studioParticleDensity'),gravity=!!$('studioParticleGravity')?.checked;
  if(dpmEnabled()){if(U<.05)throw Error('dpm');try{particle=CFDStudioDPM.normalize({enabled:true,mode:'dpm',diameter,density,gravity,rate:val('studioDPMRate'),massFlow:val('studioDPMMassFlow')/1000,spread:val('studioDPMSpread')/100,wall:$('studioDPMWall').value,en:val('studioDPMEn'),et:val('studioDPMEt'),erosion:$('studioDPMOka').checked?{erodent:$('studioDPMErodent').value,material:$('studioDPMMaterial').value}:null});}catch{throw Error('dpm');}}
  else{if(!Number.isFinite(diameter)||diameter<1e-6||diameter>.005||!Number.isFinite(density)||density<.01||density>20000)throw Error('physics');particle={enabled:true,diameter,density,gravity,count:64};}}


 if(![rho,nu,U].every(Number.isFinite)||rho<=0||rho>20000||nu<1e-12||U<1e-7||U>5||U*ly/nu>200+1e-9)throw Error('parameters');
 return{nx,ny,lx,ly,rho,nu,U,caseId,obstacles:obstacles.map(o=>({...o})),inlet:$('studioInletProfile')?.value==='uniform'?'uniform':'parabolic',...(thermal?{thermal}:{}),...(particle?{particle}:{})};
}
function stopTimer(){if(clock){clearTimeout(clock);clock=0;}}
function scheduleStep(){
 stopTimer();if(!running||busy||!ready||failed||document.hidden)return;
 clock=setTimeout(()=>{clock=0;requestStep(stepCount);},0);
}
function handleWorker(event){
 const msg=event.data||{};if(msg.revision!==revision)return;
 const oldPhase=phase,oldStep=snapshot?.step??0;busy=false;
 if(msg.type==='error'){ready=false;failed=true;running=false;phase='invalid';messageKey=msg.message?.includes('mass loading')?'dpmLoading':'geometry';pendingScroll=false;updateLabels();console.warn('CFD Studio solver:',msg.message);return}
 if(msg.type!=='ready'&&msg.type!=='snapshot')return;
 snapshot=msg.snapshot;sampleOsc(snapshot);sampleHysing(snapshot);sampleWave(snapshot);sampleInteraction(snapshot);sampleRT(snapshot);sampleKH(snapshot);sampleImpact(snapshot);ready=true;failed=snapshot.stable===false;
 if(failed){running=false;phase='unstable';messageKey=snapshot.reason==='capillary curvature coverage too low'?'capillaryGuard':'unstable';}
 else if(msg.type==='ready'){phase='ready';messageKey='prepared';}
 else if(snapshot.time>=capillaryHorizon()-1e-12){running=false;phase='paused';messageKey=(snapshot.interfaceStats?.interaction?.contactGuard||snapshot.interfaceStats?.impact?.contactGuard)?'interactionGuard':'capillaryHorizon';}
 else if(Number.isFinite(endTime)&&snapshot.time>=endTime-1e-12*Math.max(1,endTime)){running=false;phase='paused';messageKey='target';}
 else if(!running){phase=oldPhase==='hidden'?'hidden':'paused';messageKey=phase;}
 else{phase='running';const elapsed=performance.now()-sendAt;stepCount=clamp(Math.round(stepCount*55/Math.max(5,elapsed)),1,24);}
 analysis?.sample(snapshot,config,probe);
 const changed=oldPhase!==phase||oldStep===0||!running;if(changed){updateDiagnostics();updateProbe();updateLabels();}draw(changed);if(msg.type==='ready'&&pendingScroll){pendingScroll=false;scrollToExecution();}scheduleStep();
}
function markDirty(initial=false){
 stopStudy(true);
 running=false;busy=false;ready=false;failed=false;stopTimer();pendingScroll=false;
 if(worker){worker.terminate();worker=null;}snapshot=null;oscHistory=[];hysHistory=[];waveHistory=[];interactionHistory=[];rtHistory=[];khHistory=[];impactHistory=[];probe=null;endTime=Infinity;drag=null;analysis?.reset();revision++;
 phase='draft';messageKey=initial?'draftInitial':'draftChanged';
 try{config=readConfig()}catch(error){config=null;phase='invalid';messageKey=error?.message==='vof'?'vofInvalid':error?.message==='physics'?'physicsInvalid':error?.message==='dpm'?'dpmInvalid':'invalid';}
 zoomSource=null;zoomCrop=null;if(zoomRenderer)zoomRenderer.clear();stage('setup');geometrySketch();updateDiagnostics();draw();updateLabels();
}
function prepare(){
 if(ready&&!failed){scrollToExecution();return;}
 if(!config){updateLabels();return;}pendingScroll=true;resetSimulation('initial');
}
function resetSimulation(reason='reset'){
 running=false;busy=false;ready=false;failed=false;stopTimer();
 if(worker){worker.terminate();worker=null;}
 snapshot=null;oscHistory=[];hysHistory=[];waveHistory=[];interactionHistory=[];rtHistory=[];khHistory=[];impactHistory=[];probe=null;endTime=Infinity;analysis?.reset();revision++;phase='initializing';messageKey=reason;
 try{config=readConfig();}
 catch(error){config=null;phase='invalid';messageKey=error?.message==='vof'?'vofInvalid':error?.message==='physics'?'physicsInvalid':error?.message==='dpm'?'dpmInvalid':'invalid';pendingScroll=false;failed=true;draw();updateLabels();return;}
 updateDiagnostics();draw();updateLabels();
 if(typeof Worker!=='function'){phase='error';messageKey='unavailable';failed=true;pendingScroll=false;updateLabels();return;}
 try{
  worker=new Worker(WORKER_URL);worker.onmessage=handleWorker;
  const currentWorker=worker;
  const workerFailed=()=>{if(worker!==currentWorker)return;currentWorker.terminate();worker=null;stopTimer();pendingScroll=false;ready=false;running=false;busy=false;failed=true;phase='error';messageKey='unavailable';updateLabels();};
  worker.onerror=workerFailed;worker.onmessageerror=workerFailed;
  busy=true;worker.postMessage({type:'init',revision,config});updateLabels();
 }catch{if(worker){worker.terminate();worker=null;}phase='error';messageKey='unavailable';failed=true;busy=false;pendingScroll=false;updateLabels();}
}
// Keep the UI horizon identical to the strictly gated solver benchmark.
function oscEligible(c){const v=c?.vof;return c?.caseId==='droplet'&&c.lx===.04&&c.ly===.04&&c.nx===c.ny&&[48,96,128].includes(c.nx)&&v?.transport==='plic'&&v.rhoL===998.2&&v.rhoG===1.204&&v.muL===.001002&&v.muG===.0000181&&v.gravity===0&&v.sigma===.072&&v.fill===.5&&v.deformation===.05;}
function capillaryHorizon(){return config?.caseId==='impact'?impactHorizon():config?.caseId==='kelvin-helmholtz'?khHorizon():config?.caseId==='rayleigh-taylor'?rtHorizon():config?.caseId==='interaction'?interactionHorizon():config?.caseId==='waves'?(snapshot?.interfaceStats?.wave?.horizonS??waveHorizon(config.vof.wavePreset)):config?.caseId==='hysing1'?3:config?.caseId==='droplet'?(snapshot?.interfaceStats?.oscillation?.horizonS??(oscEligible(config)?.35:config.vof.deformation>0?.05:.2)):Infinity}
function loadOscBenchmark(){if(caseId!=='droplet')return;for(const [id,value] of Object.entries({studioRhoL:998.2,studioRhoG:1.204,studioMuL:.001002,studioMuG:.0000181,studioGravity:0,studioSigma:.072,studioVofFill:50,studioDeformation:5,studioVOFTransport:'plic',studioMesh:'48x24',studioStopTime:.35,studioField:'liquid'}))setVal(id,value);markDirty();}
function sampleOsc(s){const o=s?.interfaceStats?.oscillation;if(!o?.benchmarkEligible||!Number.isFinite(o.quadrupole)||!(o.initialQuadrupole>0))return;const prior=oscHistory.at(-1);if(prior&&s.time<=prior.t)return;oscHistory.push({t:s.time,q:o.quadrupole,q0:o.initialQuadrupole});if(oscHistory.length>2048)oscHistory=oscHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function updateOscillation(s){
 const o=s?.interfaceStats?.oscillation,eligible=oscEligible(config);if($('studioOscillationPanel'))$('studioOscillationPanel').hidden=!eligible;
 const has=o?.benchmarkEligible&&o.initialQuadrupole>0;
 const fields={studioOscFrequencyRef:has?fmt(o.referenceFrequencyHz,6):'—',studioOscFrequency:has?fmt(o.measuredFrequencyHz,6):'—',studioOscPeriod:has?fmt(o.measuredPeriodS,6):'—',studioOscError:has&&Number.isFinite(o.measuredFrequencyHz)?fmt(Math.abs(o.measuredFrequencyHz/o.referenceFrequencyHz-1)*100,4)+'%':'—',studioOscDecay:has?fmt(o.effectiveDamping,5):'—',studioOscQ:has?fmt(o.quadrupole/o.initialQuadrupole,5):'—'};
 for(const [id,v] of Object.entries(fields))setText(id,v);
 for(const [id,t] of [['studioOscTick1',.1],['studioOscTick2',.2],['studioOscTick3',.3],['studioOscTick4',.35]])setText(id,fmt(t,2));
 const line=$('studioOscComputed'),ref=$('studioOscReference'),point=$('studioOscPoint');
 const xy=(t,q)=>[43+303*t/.35,98-71*q],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 if(!has){line?.removeAttribute('d');ref?.removeAttribute('d');if(point)point.style.display='none';disable('studioOscExport',true);return;}
 const measured=oscHistory.map(v=>xy(v.t,v.q/v.q0)),reference=Array.from({length:141},(_,i)=>{const t=.35*i/140;return xy(t,Math.cos(2*Math.PI*o.referenceFrequencyHz*t));});
 line?.setAttribute('d',path(measured));ref?.setAttribute('d',path(reference));
 if(point&&measured.length){const [x,y]=measured.at(-1);point.removeAttribute('hidden');point.style.display='';point.setAttribute('cx',x);point.setAttribute('cy',y);}disable('studioOscExport',oscHistory.length<2);
}
function exportOscillation(){const o=snapshot?.interfaceStats?.oscillation;if(!o?.benchmarkEligible||oscHistory.length<2)return;const csv=['time_s,quadrupole,normalized_quadrupole,inviscid_reference',...oscHistory.map(v=>[v.t,v.q,v.q/v.q0,Math.cos(2*Math.PI*o.referenceFrequencyHz*v.t)].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-capillary-oscillation.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}

function sampleWave(s){const w=s?.interfaceStats?.wave;if(!w||!Number.isFinite(w.amplitudeM)||!(w.initialAmplitudeM>0))return;const prev=waveHistory.at(-1);if(prev&&s.time<=prev.t)return;waveHistory.push({t:s.time,a:w.amplitudeM,a0:w.initialAmplitudeM});if(waveHistory.length>2048)waveHistory=waveHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function updateWave(s){const active=caseId==='waves',w=s?.interfaceStats?.wave;if($('studioWavePanel'))$('studioWavePanel').hidden=!active;if(!active)return;
 const has=w&&w.initialAmplitudeM>0,horizon=w?.horizonS??waveHorizon($('studioWavePreset')?.value),v=config?.vof??waveConfig(0,$('studioWavePreset')?.value).vof,k=2*Math.PI/.04,grav=(v.rhoL-v.rhoG)*v.gravity*k,cap=v.sigma*k**3;
 setText('studioWaveParameters','g = '+fmt(v.gravity,5)+' m/s² · σ = '+fmt(v.sigma,5)+' N/m');
 const referenceF=Math.sqrt((grav+cap)/((v.rhoL+v.rhoG)/Math.tanh(k*.01)))/(2*Math.PI);
 const metrics={FrequencyRef:w?.referenceFrequencyHz??referenceF,Frequency:w?.measuredFrequencyHz,Period:w?.measuredPeriodS,Error:Number.isFinite(w?.measuredFrequencyHz)?100*Math.abs(w.measuredFrequencyHz/w.referenceFrequencyHz-1):null,Amplitude:has?w.amplitudeM/w.initialAmplitudeM:null,Decay:w?.effectiveDamping,GravityShare:100*grav/(grav+cap),CapillaryShare:100*cap/(grav+cap)};
 for(const [name,n] of Object.entries(metrics))setText('studioWave'+name,fmt(n,5));
 for(let j=1;j<=4;j++)setText('studioWaveTick'+j,fmt(horizon*j/4,3));
 const line=$('studioWaveComputed'),ref=$('studioWaveReference'),pt=$('studioWavePoint'),xy=(t,a)=>[43+303*t/horizon,98-71*a],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 if(!has){line?.removeAttribute('d');ref?.removeAttribute('d');if(pt)pt.style.display='none';disable('studioWaveExport',true);return;}
 const current=waveHistory.map(p=>xy(p.t,p.a/p.a0)),reference=Array.from({length:161},(_,i)=>{const t=horizon*i/160;return xy(t,Math.cos(2*Math.PI*w.referenceFrequencyHz*t));});line?.setAttribute('d',path(current));ref?.setAttribute('d',path(reference));if(pt&&current.length){const [x,y]=current.at(-1);pt.style.display='';pt.setAttribute('cx',x);pt.setAttribute('cy',y);}disable('studioWaveExport',waveHistory.length<2);
}
function exportWave(){const w=snapshot?.interfaceStats?.wave;if(!w||waveHistory.length<2)return;const csv=['time_s,amplitude_m,normalized_amplitude,inviscid_reference',...waveHistory.map(p=>[p.t,p.a,p.a/p.a0,Math.cos(2*Math.PI*w.referenceFrequencyHz*p.t)].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-wave-'+w.preset+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function sampleInteraction(s){const o=s?.interfaceStats?.interaction;if(!o||!Number.isFinite(o.gapM))return;const last=interactionHistory.at(-1);if(last&&s.time<=last.t)return;interactionHistory.push({t:s.time,gap:o.gapM,separation:o.centroidSeparationM,left:o.leftMeanVelocity,right:o.rightMeanVelocity,area:o.phaseAreaM2,symmetry:o.symmetryError});if(interactionHistory.length>2048)interactionHistory=interactionHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function updateInteraction(s){const active=caseId==='interaction',o=s?.interfaceStats?.interaction;if($('studioInteractionPanel'))$('studioInteractionPanel').hidden=!active;if(!active)return;
 const c=config?.caseId==='interaction'?config:interactionConfig($('studioMesh')?.selectedIndex,$('studioInteractionPreset')?.value),v=c.vof;setText('studioInteractionParameters','D = 10 mm · δ₀ = 6 mm · |U₀| = 0.08 m/s · σ = '+fmt(v.sigma,4)+' N/m · g = 0 m/s²');
 const planned=o?.plannedHorizonS??interactionPlanned(v.interactionPreset),limit=o?.resolutionLimitM??3*c.lx/c.nx,yMax=Math.max(.006,o?.initialGapM??0,...interactionHistory.map(row=>row.gap))*1.15;
 const metrics={Gap:o?.gapM*1000,MinGap:o?.minimumGapM*1000,Separation:o?.centroidSeparationM*1000,Resolution:limit*1000,LeftVelocity:o?.leftMeanVelocity,RightVelocity:o?.rightMeanVelocity,Area:o?.phaseAreaM2*1e6,Symmetry:o?.symmetryError*100};
 for(const [key,value] of Object.entries(metrics))setText('studioInteraction'+key,fmt(value,5));
 for(let j=1;j<=4;j++)setText('studioInteractionTick'+j,fmt(planned*j/4,3));setText('studioInteractionGapMax',fmt(yMax*1000,3));setText('studioInteractionGapMid',fmt(yMax*500,3));
 const xy=(t,g)=>[52+294*t/planned,183-169*g/yMax],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' '),limY=xy(0,limit)[1],region=$('studioInteractionUnresolved');region?.setAttribute('y',limY);region?.setAttribute('height',183-limY);$('studioInteractionLimit')?.setAttribute('d',path([xy(0,limit),xy(planned,limit)]));const line=$('studioInteractionGapCurve'),pt=$('studioInteractionPoint');
 const data=interactionHistory.map(row=>xy(row.t,row.gap));if(data.length){line?.setAttribute('d',path(data));const [x,y]=data.at(-1);if(pt){pt.style.display='';pt.setAttribute('cx',x);pt.setAttribute('cy',y);}}else{line?.removeAttribute('d');if(pt)pt.style.display='none';}
 setText('studioInteractionState',o?.contactGuard?tr('Limite de resolução atingido. As interfaces não foram artificialmente fundidas.','Resolution limit reached. The interfaces have not been artificially merged.'):o?tr('Acompanhe a evolução do filme entre as interfaces.','Track the evolution of the film between the interfaces.'):'');disable('studioInteractionExport',interactionHistory.length<2);
}
function exportInteraction(){const o=snapshot?.interfaceStats?.interaction;if(!o||interactionHistory.length<2)return;const csv=['time_s,gap_m,centroid_separation_m,left_mean_u_m_s,right_mean_u_m_s,dispersed_area_m2,symmetry_error',...interactionHistory.map(p=>[p.t,p.gap,p.separation,p.left,p.right,p.area,p.symmetry].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-interaction-'+o.preset+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function sampleRT(s){const o=s?.interfaceStats?.rayleighTaylor;if(!o||!Number.isFinite(o.amplitudeM)||!(o.initialAmplitudeM>0))return;const last=rtHistory.at(-1);if(last&&s.time<=last.t)return;rtHistory.push({t:s.time,a:o.amplitudeM,a0:o.initialAmplitudeM,ref:o.referenceAmplitudeM});if(rtHistory.length>2048)rtHistory=rtHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function updateRT(s){const active=caseId==='rayleigh-taylor',o=s?.interfaceStats?.rayleighTaylor;if($('studioRTPanel'))$('studioRTPanel').hidden=!active;if(!active)return;
 const c=config?.caseId==='rayleigh-taylor'?config:rtConfig($('studioMesh')?.selectedIndex,$('studioRTPreset')?.value,Number($('studioRTAmplitudeChoice')?.value||.01)),v=c.vof,unstable=v.rtPreset==='unstable',k=2*Math.PI/c.lx,denom=(v.rhoL+v.rhoG)/Math.tanh(k*c.ly*.5),gamma2=((v.rhoL-v.rhoG)*v.gravity*k-v.sigma*k**3)/denom;
 setText('studioRTParameters','λ = '+fmt(1000*c.lx,4)+' mm · a₀ = '+fmt(1000*c.ly*v.perturbation,4)+' mm · σ = '+fmt(v.sigma,4)+' N/m');
 const amplitude=o&&o.initialAmplitudeM>0?o.amplitudeM/o.initialAmplitudeM:NaN,metrics={ReferenceGrowth:unstable?(o?.referenceGrowthRate??Math.sqrt(gamma2)):null,MeasuredGrowth:o?.measuredGrowthRate,ReferenceFrequency:unstable?null:(o?.referenceFrequencyHz??Math.sqrt(-gamma2)/(2*Math.PI)),MeasuredFrequency:o?.measuredFrequencyHz,Amplitude:amplitude,CriticalSigma:o?.criticalSurfaceTension??(v.rhoL-v.rhoG)*v.gravity/k**2,Atwood:o?.atwoodNumber??(v.rhoL-v.rhoG)/(v.rhoL+v.rhoG),Error:unstable?(Number.isFinite(o?.measuredGrowthRate)?100*Math.abs(o.measuredGrowthRate/o.referenceGrowthRate-1):null):(Number.isFinite(o?.measuredFrequencyHz)?100*Math.abs(o.measuredFrequencyHz/o.referenceFrequencyHz-1):null)};
 for(const [key,value] of Object.entries(metrics)){setText('studioRT'+key,fmt(value,5));const row=$('studioRT'+key)?.closest('div');if(row&&['ReferenceGrowth','MeasuredGrowth','ReferenceFrequency','MeasuredFrequency'].includes(key))row.hidden=unstable?key.endsWith('Frequency'):key.endsWith('Growth');}
 const total=o?.horizonS??rtPlanned(v.rtPreset,v.perturbation),linear=o?.linearReferenceHorizonS??(unstable?.025:total),referenceValue=t=>unstable?Math.cosh(Math.sqrt(gamma2)*t):Math.cos(Math.sqrt(-gamma2)*t),refPts=Array.from({length:121},(_,i)=>{const t=linear*i/120;return [t,referenceValue(t)]}),upper=unstable?Math.max(1.2,...rtHistory.map(p=>p.a/p.a0),...refPts.map(p=>p[1]))*1.10:1.2,lower=unstable?0:-1.2,xy=(t,a)=>[49+297*t/total,183-169*(a-lower)/(upper-lower)],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 for(let j=1;j<=4;j++)setText('studioRTTick'+j,fmt(total*j/4,3));setText('studioRTYMax',fmt(upper,3));setText('studioRTYMid',fmt((lower+upper)/2,3));setText('studioRTYMin',fmt(lower,3));$('studioRTZero')?.setAttribute('d',path([xy(0,0),xy(total,0)]));$('studioRTReference')?.setAttribute('d',path(refPts.map(p=>xy(...p))));const line=$('studioRTComputed'),pt=$('studioRTPoint'),data=rtHistory.map(p=>xy(p.t,p.a/p.a0));if(data.length){line?.setAttribute('d',path(data));const [x,y]=data.at(-1);if(pt){pt.style.display='';pt.setAttribute('cx',x);pt.setAttribute('cy',y);}}else{line?.removeAttribute('d');if(pt)pt.style.display='none';}
 setText('studioRTState',unstable?tr('A referência de crescimento é limitada ao intervalo linear; a evolução posterior é exploratória.','The growth reference is restricted to the linear interval; subsequent evolution is exploratory.'):tr('A tensão superficial estabiliza o modo espacial selecionado. Outros modos podem ser instáveis.','Surface tension stabilizes the selected spatial mode. Other modes can be unstable.'));disable('studioRTExport',rtHistory.length<2);
}
function exportRT(){const o=snapshot?.interfaceStats?.rayleighTaylor;if(!o||rtHistory.length<2)return;const csv=['time_s,mode_amplitude_m,normalized_amplitude,linear_reference_amplitude_m',...rtHistory.map(p=>[p.t,p.a,p.a/p.a0,p.ref??''].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-rayleigh-taylor-'+o.preset+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function sampleKH(s){const o=s?.interfaceStats?.kh;if(!o||!Number.isFinite(o.normalizedAmplitude)||!(o.initialAmplitudeM>0))return;const last=khHistory.at(-1);if(last&&s.time<=last.t)return;khHistory.push({t:s.time,a:o.amplitudeM,a0:o.initialAmplitudeM,amp:o.normalizedAmplitude,fit:o.fit?.rate,momentum:o.relativeHorizontalMomentumError});if(khHistory.length>2048)khHistory=khHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function updateKH(s){const active=caseId==='kelvin-helmholtz',o=s?.interfaceStats?.kh;if($('studioKHPanel'))$('studioKHPanel').hidden=!active;if(!active)return;
 const c=config?.caseId==='kelvin-helmholtz'?config:khConfig($('studioMesh')?.selectedIndex,$('studioKHPreset')?.value),v=c.vof,shear=v.khPreset==='shear';
 setText('studioKHParameters','ΔU = 1 m/s · δ = 0.06 m · g = '+fmt(v.gravity,4)+' m/s²');
 const metrics={Amplification:o?.normalizedAmplitude,Maximum:o?.maximumNormalizedAmplitude,Growth:shear?o?.fit?.rate:null,Fit:shear?o?.fit?.r2:null,Momentum:Number.isFinite(o?.relativeHorizontalMomentumError)?100*Math.abs(o.relativeHorizontalMomentumError):null,Seam:o?.seamError,Overturn:o?.overturnColumns};
 for(const [key,value] of Object.entries(metrics)){setText('studioKH'+key,(key==='Momentum'||key==='Seam')?exp(value):fmt(value,5));const row=$('studioKH'+key)?.closest('div');if(row&&(key==='Growth'||key==='Fit'))row.hidden=!shear;}
 const total=o?.horizonS??2.5,upper=Math.max(1.5,...khHistory.map(p=>p.amp))*1.12,xy=(t,a)=>[49+297*t/total,183-169*a/upper],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 for(let j=1;j<=4;j++)setText('studioKHTick'+j,fmt(total*j/4,3));setText('studioKHYMax',fmt(upper,3));setText('studioKHYMid',fmt(upper/2,3));$('studioKHInitial')?.setAttribute('d',path([xy(0,1),xy(total,1)]));const line=$('studioKHComputed'),pt=$('studioKHPoint'),data=khHistory.map(p=>xy(p.t,p.amp));if(data.length){line?.setAttribute('d',path(data));const [x,y]=data.at(-1);if(pt){pt.style.display='';pt.setAttribute('cx',x);pt.setAttribute('cy',y);}}else{line?.removeAttribute('d');if(pt)pt.style.display='none';}disable('studioKHExport',khHistory.length<2);
}
function exportKH(){const o=snapshot?.interfaceStats?.kh;if(!o||khHistory.length<2)return;const csv=['time_s,mode_amplitude_m,normalized_amplitude,measured_growth_rate_s_1,relative_horizontal_momentum_error',...khHistory.map(p=>[p.t,p.a,p.amp,p.fit??'',p.momentum].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-kelvin-helmholtz-'+o.preset+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
// Published case-1 target samples from Hysing et al. Table XII (three finest solutions).
let hysTP2D=null,hysRefRequest=null,hysRefFailed=false;
const hysRefs={Y:[[3,1.0813],[3,1.0799],[3,1.0817]],V:[[.9213,.2417],[.9313,.2421],[.9239,.2417]],C:[[1.9041,.9013],[1.875,.9011],[1.9,.9013]]};
function sampleHysing(s){const h=s?.interfaceStats?.hysing;if(!h)return;const prior=hysHistory.at(-1);if(prior&&s.time<=prior.t)return;const row={t:s.time,Y:h.centroidY,V:h.meanRiseVelocity,C:h.circularity,area:s.interfaceStats.gasVolume};if(![row.t,row.Y,row.V,row.C,row.area].every(Number.isFinite))return;hysHistory.push(row);if(hysHistory.length>2048)hysHistory=hysHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function sampleImpact(s){const o=s?.interfaceStats?.impact,v=config?.vof;if(!o||!v)return;const last=impactHistory.at(-1);if(last&&s.time<=last.t)return;impactHistory.push({t:s.time,gap:o.gapM,depth:o.centerCavityDepthM,peak:o.maximumCavityDepthM,cy:o.dropCentroidYM,velocity:o.dropMeanVelocityY,error:o.volumeError});if(impactHistory.length>2048)impactHistory=impactHistory.filter((_,i,a)=>i%2===0||i===a.length-1);}
function windDownload(name,rows){const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function studyUI(){
 const active=!!studyWorker;disable('studioWindStudy',active||!config||config.caseId!=='wind'||running||busy);disable('studioWindCancel',!active);disable('studioWindStudyExport',!studyResults.some(Boolean)||active);
 const progress=$('studioWindProgress');if(progress){progress.hidden=!active&&studyProgress===0;progress.value=studyProgress}
 const labels={running:tr('Comparando malhas: cálculo local em andamento.','Comparing grids: local calculation in progress.'),done:tr('Comparação concluída. Examine as diferenças entre malhas.','Comparison complete. Examine the differences between grids.'),cancel:tr('Comparação interrompida. Resultados concluídos foram preservados.','Comparison stopped. Completed results have been preserved.'),error:tr('Comparação interrompida por instabilidade numérica.','Comparison stopped due to numerical instability.')};
 setText('studioWindStudyStatus',(labels[studyStatus]||'')+(active?' '+fmt(studyProgress/3*100,3)+'%':''));
 const rows=$('studioWindStudyRows')?.rows;
 if(rows)for(let i=0;i<3;i++){const item=studyResults[i],m=item?.metrics;for(const [j,x] of [[1,m?.cdMean],[2,m?.clMean],[3,m?.st],[4,item?.time]])rows[i].cells[j].textContent=fmt(x,5);}
}
function stopStudy(clear=false){
 if(studyWorker){studyWorker.terminate();studyWorker=null;studyStatus='cancel';}
 if(clear){studyResults=[];studyProgress=0;studyStatus='';}
 studyUI();
}
function startStudy(){
 if(studyWorker||caseId!=='wind'||!config||busy||running)return;
 studyResults=[];studyProgress=0;studyStatus='running';const c=windConfig();
 try{const w=new Worker(new URL('cfd-studio-wind-study.js?v=6.1.1',document.baseURI));studyWorker=w;
 w.onmessage=({data:m})=>{if(w!==studyWorker)return;if(m.type==='progress')studyProgress=m.index+m.t/m.end;else if(m.type==='result'){studyResults[m.index]=m.result;studyProgress=m.index+1;}else if(m.type==='done'||m.type==='error'){studyStatus=m.type==='done'?'done':'error';w.terminate();studyWorker=null;}studyUI();buttons();};
 w.onerror=()=>{if(w!==studyWorker)return;w.terminate();studyWorker=null;studyStatus='error';studyUI();buttons();};w.postMessage({shape:c.wind.shape,re:c.U*100});
 }catch{studyWorker=null;studyStatus='error';}
 studyUI();buttons();
}
function updateWind(s){
 if(caseId!=='wind')return;const c=config?.wind?config:windConfig(),re=c.U*100,h=s?.wind?.history||[],m=CFDStudioWind.statistics(h,re),o=s?.wind;
 setText('studioWindParameters','U = '+fmt(c.U)+' m/s · ν = 0.001 m²/s · ρ = 1 kg/m³ · Re = '+re);
 for(const [key,v] of Object.entries({CD:s?.step?o?.cd:null,CL:s?.step?o?.cl:null,CDMean:m?.cdMean,CLMean:m?.clMean,St:m?.st,Frequency:m?.frequency,CDPressure:s?.step?o?.cdWall:null,CDViscous:s?.step?o?.clWall:null}))setText('studioWind'+key,fmt(v,5));
 setText('studioWindCondition',m?.steady?tr('Forças aproximadamente estacionárias na janela final.','Approximately steady forces in the final window.'):m?.periodic?tr('Periodicidade consistente detectada na sustentação.','Consistent lift periodicity detected.'):tr('Aguardando resposta estacionária ou ciclos consistentes.','Waiting for steady response or consistent cycles.'));
 setText('studioWindReference',c.wind.shape!=='circle'?tr('A referência DFG não se aplica a esta geometria.','The DFG reference does not apply to this geometry.'):re===20?tr('Referência DFG: CD = 5,579535; CL = 0,010619.','DFG reference: CD = 5.579535; CL = 0.010619.')+(m?.steady?' · '+tr('Erro de arrasto','Drag error')+' = '+fmt(Math.abs(m.cdMean-5.579535)/5.579535*100,3)+'% · |ΔCL| = '+fmt(Math.abs(m.clMean-.010619),3):''):tr('Referência DFG para estado periódico desenvolvido: St ≈ 0,302.','DFG reference for developed periodic flow: St ≈ 0.302.')+(m?.periodic?' · |ΔSt| = '+fmt(Math.abs(m.st-.30188),3):''));
 const horizon=Math.max(CFDStudioWind.horizon(re),s?.time||0),recent=h.filter(p=>p.t>=.10),data=recent.length?recent:h,vals=data.flatMap(p=>[p.cd,p.cl]),hi=vals.length?Math.max(1,Math.max(...vals)*1.07):6,lo=vals.length?Math.min(-.25,Math.min(...vals)*1.07):-2;
 const X=t=>49+297*t/horizon,Y=v=>183-169*(v-lo)/(hi-lo),path=k=>data.map((p,i)=>(i?'L':'M')+X(p.t).toFixed(2)+' '+Y(p[k]).toFixed(2)).join(' ');
 $('studioWindCDPath')?.setAttribute('d',path('cd'));$('studioWindCLPath')?.setAttribute('d',path('cl'));$('studioWindZero')?.setAttribute('d','M49 '+Y(0)+'H346');$('studioWindGrid')?.setAttribute('d','M49 98.5H346 M123.25 14V183 M197.5 14V183 M271.75 14V183');
 for(const [key,v] of [['High',hi],['Mid',(hi+lo)/2],['Low',lo]])setText('studioWind'+key,fmt(v,3));for(let i=1;i<=4;i++)setText('studioWindT'+i,fmt(horizon*i/4,3));
 disable('studioWindExport',h.length<2);studyUI();
}
function updateImpact(s){
 const active=caseId==='impact',o=s?.interfaceStats?.impact;if($('studioImpactPanel'))$('studioImpactPanel').hidden=!active;if(!active)return;
 const c=config?.caseId==='impact'?config:impactConfig($('studioMesh')?.selectedIndex,$('studioImpactStage')?.value,Number($('studioImpactSpeed')?.value||.5)),v=c.vof,approach=v.impactStage==='approach',speed=v.impactSpeed;
 const mm=x=>Number.isFinite(x)?1000*x:null;
 setText('studioImpactParameters','D = 6 mm · H = 9 mm · We = '+fmt(998.2*speed**2*.006/.072,4));
 const metrics={Gap:mm(o?.gapM),Resolution:mm(o?.resolutionLimitM),Centroid:mm(o?.dropCentroidYM),Velocity:o?.dropMeanVelocityY,Depth:mm(o?.centerCavityDepthM),Maximum:mm(o?.maximumCavityDepthM),PeakTime:Number.isFinite(o?.maximumCavityDepthTimeS)?1000*o.maximumCavityDepthTimeS:null,Error:o?.volumeError,Symmetry:o?.symmetryError};
 for(const[key,value] of Object.entries(metrics)){setText('studioImpact'+key,key==='Error'||key==='Symmetry'?exp(value):fmt(value,5));const row=$('studioImpact'+key)?.closest('div[data-impact-stage]');if(row)row.hidden=row.dataset.impactStage!==(approach?'approach':'post-contact');}
 if($('studioImpactGuardNote'))$('studioImpactGuardNote').hidden=!approach;setText('studioImpactChartLabel',approach?tr('Espessura mínima do filme de gás (mm)','Minimum gas-film thickness (mm)'):tr('Profundidade da cavidade central (mm)','Central cavity depth (mm)'));
 const total=impactPlanned(v.impactStage),upper=approach?6.5:5.5,xy=(t,a)=>[49+297*t/total,183-169*a/upper],path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 for(let j=1;j<=4;j++)setText('studioImpactTick'+j,fmt(total*j/4*1000,4));setText('studioImpactYMax',fmt(upper,3));setText('studioImpactYMid',fmt(upper/2,3));
 const line=$('studioImpactComputed'),pt=$('studioImpactPoint'),guard=$('studioImpactGuard'),data=impactHistory.filter(p=>Number.isFinite(approach?p.gap:p.depth)).map(p=>xy(p.t,1000*(approach?p.gap:p.depth)));
 if(approach){const lim=o?.resolutionLimitM??3*c.ly/c.ny;guard?.setAttribute('d',path([xy(0,1000*lim),xy(total,1000*lim)]));}else guard?.removeAttribute('d');
 if(data.length){line?.setAttribute('d',path(data));const[x,y]=data.at(-1);if(pt){pt.style.display='';pt.setAttribute('cx',x);pt.setAttribute('cy',y);}}else{line?.removeAttribute('d');if(pt)pt.style.display='none';}
 setText('studioImpactState',approach?(o?.contactGuard?tr('Limite de resolução atingido. A gota e o banho permanecem separados.','Resolution limit reached. Drop and pool remain separated.'):tr('O cálculo termina antes que o filme de gás fique sub-resolvido.','The calculation stops before the gas film becomes under-resolved.')):tr('Esta configuração pós-contato é independente da aproximação e usa um impulso inicial localizado.','This post-contact configuration is independent of the approach and uses an initial localized impulse.'));
 disable('studioImpactExport',impactHistory.length<2);
}
function exportImpact(){const o=snapshot?.interfaceStats?.impact;if(!o||impactHistory.length<2)return;const csv=['time_s,gap_m,central_cavity_depth_m,maximum_cavity_depth_m,drop_centroid_y_m,drop_mean_velocity_y_m_s,relative_volume_error',...impactHistory.map(p=>[p.t,p.gap??'',p.depth??'',p.peak??'',p.cy??'',p.velocity??'',p.error].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-impact-'+o.preset+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function loadHysingReference(){if(hysRefRequest)return;const url=new URL('hysing1-reference-tp2d.csv?v=6.1.1',document.baseURI);
 hysRefRequest=fetch(url).then(r=>{if(!r.ok)throw Error('reference response');return r.text()}).then(text=>{const rows=text.trim().split(/\r?\n/).slice(1).map(line=>line.split(',').map(Number));if(rows.length!==121||rows.some((r,i)=>r.length!==5||!r.every(Number.isFinite)||Math.abs(r[0]-.025*i)>1e-8))throw Error('reference data');hysTP2D=rows.map(([t,area,C,Y,V])=>({t,Y,V,C,area}));if(caseId==='hysing1')updateHysing(snapshot);}).catch(()=>{hysRefFailed=true;if(caseId==='hysing1')updateHysing(snapshot);});}
function updateHysing(s){
 const active=caseId==='hysing1',h=s?.interfaceStats?.hysing;if($('studioHysingPanel'))$('studioHysingPanel').hidden=!active;if(!active)return;loadHysingReference();if($('studioHysingRefError'))$('studioHysingRefError').hidden=!hysRefFailed;
 const f=s?.interfaceStats;
 const done=!!h&&s?.stable&&s.time>=3-1e-10;
 const vals={studioHysingCentroid:h?.centroidY,studioHysingRise:h?.meanRiseVelocity,studioHysingCircularity:h?.circularity,studioHysingArea:f?.gasVolume,studioHysingMaxV:h?.maxRiseVelocity,studioHysingMinC:h?.minCircularity,studioHysingFinalY:done?(h.finalCentroidY??h.centroidY):null,studioHysingFinalV:done?h.maxRiseVelocity:null,studioHysingFinalC:done?h.minCircularity:null};
 for(const [id,v] of Object.entries(vals))setText(id,fmt(v,6));setText('studioHysingGasError',Number.isFinite(h?.gasVolumeError)?exp(100*h.gasVolumeError)+'%':'—');setText('studioHysingHF',Number.isFinite(h?.hfCoverage)?fmt(100*h.hfCoverage,4)+'%':'—');
 for(const [key,range] of Object.entries({Y:[.4,1.2],V:[0,.28],C:[.85,1.02]})){
  let lo=range[0],hi=range[1];for(const p of hysHistory){if(p[key]<lo)lo=p[key]-.01;if(p[key]>hi)hi=p[key]+.01;}
  const xy=(t,q)=>[55+249*t/3,159-145*(q-lo)/(hi-lo)],points=hysHistory.map(p=>xy(p.t,p[key]));
  const path=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
  $('studioHysing'+key+'Curve')?.setAttribute('d',path(points));$('studioHysing'+key+'ReferenceCurve')?.setAttribute('d',path((hysTP2D||[]).map(v=>xy(v.t,v[key]))));
  for(const [key2,v] of [['YMax',hi],['YMid',(lo+hi)/2],['YMin',lo]])setText('studioHysing'+key+key2,fmt(v,3));
  const ref=$('studioHysing'+key+'Ref')?.children||[];hysRefs[key].forEach(([t,q],i)=>{const [x,y]=xy(t,q);ref[i]?.setAttribute('cx',x);ref[i]?.setAttribute('cy',y)});
 }
 disable('studioHysingExport',hysHistory.length<2);
}
function exportHysing(){if(caseId!=='hysing1'||hysHistory.length<2)return;const csv=['time_s,centroid_y_m,mean_rise_velocity_m_s,circularity,bubble_area_m2',...hysHistory.map(p=>[p.t,p.Y,p.V,p.C,p.area].join(','))].join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='lasci-hysing-I.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
// The entered time is absolute physical time, not an additional duration.
function timeTarget(){
 const input=$('studioStopTime'),raw=input?.value.trim()||'',limit=capillaryHorizon(),now=snapshot?.time??0;
 if(input?.validity.badInput)return {error:'targetInvalid'};
 if(raw==='')return {value:Infinity};
 const value=Number(raw);
 if(!Number.isFinite(value)||value<=now+1e-12*Math.max(1,Math.abs(now)))return {error:'targetInvalid'};
 if(value>1e9)return {error:'targetRange'};
 // Do not silently truncate an explicit user target. A blank input may run up
 // to the case's verified horizon, or until a numerical/contact guard fires.
 if(value>limit+1e-12*Math.max(1,Math.abs(limit)))return {error:'targetAboveLimit'};
 return {value:Math.min(value,limit)};
}
function updateTimeControl(){
 const input=$('studioStopTime');if(!input)return;
 const limit=capillaryHorizon(),bounded=Number.isFinite(limit);
 input.max=String(bounded?limit:1e9);
 input.placeholder=bounded?fmt(limit,7):'∞';
 const stopped=bounded&&snapshot&&snapshot.time>=limit-1e-12*Math.max(1,Math.abs(limit));
 const error=stopped?null:timeTarget().error;
 input.setAttribute('aria-invalid',String(!!error&&(error!=='targetInvalid'||messageKey==='targetInvalid')));
 setText('studioTimeFeedback',error&&['targetInvalid','targetRange','targetAboveLimit'].includes(messageKey)?messages():'');
 setText('studioTimeHint',bounded?I.format('Limite deste caso: {0} s (aprox.). Vazio: execute até esse limite; a proteção numérica pode interromper antes.','Case limit: about {0} s. Blank: run up to this limit; numerical safeguards may stop earlier.',[fmt(limit,7)]):tr('Sem limite predefinido. Vazio: execução contínua. O valor é o tempo físico total, não um intervalo adicional.','No preset time limit. Blank: continuous run. Enter the total physical time, not an additional interval.'));
}
function acceptTimeTarget(){
 const target=timeTarget();if(target.error){messageKey=target.error;updateLabels();$('studioStopTime')?.focus();return false;}
 endTime=target.value;return true;
}
function requestStep(count){
 if(!worker||!ready||busy||failed||snapshot?.time>=capillaryHorizon()-1e-12)return;
 busy=true;sendAt=performance.now();
 const target=Math.min(endTime,capillaryHorizon());
 worker.postMessage({type:'step',revision,count,endTime:Number.isFinite(target)?target:null});if(!running)buttons();
}
function run(){if(studyWorker||!ready||busy||failed||!acceptTimeTarget())return;running=true;messageKey='running';phase='running';stepCount=1;updateLabels();scheduleStep();}
function singleStep(){if(studyWorker||!ready||busy||failed||!acceptTimeTarget())return;phase='paused';messageKey='paused';requestStep(1);updateLabels();}
function pause(hidden=false){running=false;stopTimer();if(ready){phase=hidden?'hidden':'paused';messageKey=hidden?'hidden':'paused';}draw();updateLabels();}
function getPresetShapes(id){
 if(id==='wind')return windConfig().obstacles;
 if(id==='obstacle')return[{shape:'circle',x:.36,y:.5,w:.15,h:.3}];
 // The step preset is defined as a solid lower-left block in the solver; pass
 // an explicit matching mask description so it can be edited/replaced.
 if(id==='step')return[{shape:'rectangle',x:.18,y:.2,w:.36,h:.4}];
 return[];
}
function preset(id,initial=false,mode=null){
 const previous=caseId,previousFamily=family;
 family=interfaceCases.has(id)?'vof':(mode==='dpm'||mode===null&&previousFamily==='dpm')&&lagrangianCases.has(id)?'dpm':'classic';const vofIds=['studioRhoL','studioRhoG','studioMuL','studioMuG','studioGravity','studioSigma','studioVOFTransport'];if(fixedBenchmark(id)&&!fixedBenchmark(previous))savedVof=Object.fromEntries(vofIds.map(k=>[k,$(k)?.value]));if(fixedBenchmark(previous)&&!fixedBenchmark(id)){for(const[k,v]of Object.entries(savedVof||{studioRhoL:998.2,studioRhoG:1.204,studioMuL:.001002,studioMuG:.0000181,studioGravity:9.81,studioSigma:.072,studioVOFTransport:'algebraic'}))setVal(k,v);savedVof=null;setVal('studioStopTime','');}caseId=supported.has(id)?id:'channel';const wasInterface=interfaceCases.has(previous),vof=isInterface();if(caseId!=='cavity'&&$('studioThermalMode')?.value==='natural'){setVal('studioThermalMode','off');lastThermalMode='off';}
 setVal('studioPreset',caseId);obstacles=getPresetShapes(caseId);selected=obstacles.length?0:-1;
 setVal('studioBoundary',caseId==='cavity'||vof?'cavity':'inlet-outlet');
 if(vof){setVal('studioThermalMode','off');lastThermalMode='off';setVal('studioField','liquid');if(!initial||!wasInterface){setVal('studioMesh','48x24');setVal('studioVofFill',caseId==='bubble'?25:caseId==='dam-break'?60:50);setVal('studioVofPerturbation',0);}}else if(wasInterface)setVal('studioField','speed');
 if(caseId==='wind'){setVal('studioWindShape','circle');setVal('studioWindRe',20);setVal('studioMesh',matchMedia('(max-width:820px)').matches?'48x24':'96x48');setVal('studioThermalMode','off');lastThermalMode='off';applyWindPreset();}else if(previous==='wind'){setVal('studioStopTime','');setVal('studioField',vof?'liquid':'speed');}
 if(caseId==='hysing1'){for(const[k,v] of Object.entries({studioRhoL:1000,studioRhoG:100,studioMuL:10,studioMuG:1,studioGravity:.98,studioSigma:24.5,studioVofFill:50,studioVOFTransport:'plic',studioStopTime:3,studioMesh:'96x48'}))setVal(k,v);}else if(caseId==='impact'){setVal('studioImpactStage','approach');setVal('studioImpactSpeed',.5);setVal('studioMesh','96x48');applyImpactPreset();}else if(caseId==='kelvin-helmholtz'){setVal('studioKHPreset','shear');setVal('studioMesh','96x48');applyKHPreset();}else if(caseId==='rayleigh-taylor'){setVal('studioRTPreset','unstable');setVal('studioRTAmplitudeChoice',.01);setVal('studioMesh','96x48');applyRTPreset();}else if(caseId==='interaction'){setVal('studioInteractionPreset','drops');setVal('studioMesh','96x48');applyInteractionPreset();}else if(caseId==='waves'){setVal('studioWavePreset','combined');setVal('studioMesh','48x24');applyWavePreset();}else if(caseId==='droplet'){setVal('studioGravity',0);setVal('studioSigma',.072);setVal('studioDeformation',0);setVal('studioStopTime',.2)}else if(previous==='droplet'){setVal('studioGravity',9.81);setVal('studioStopTime','')}
 updateMeshOptions();
 if(!initial&&!vof){
  setVal('studioDensity',1);setVal('studioInlet',1);
  setVal('studioViscosity',caseId==='cavity'?.01:caseId==='channel'?.02:.015);
  setVal('studioInletProfile',caseId==='channel'?'parabolic':'uniform');
 }
 if(isLagrangian()){setLagrangianDefaults();}else if(previousFamily==='dpm'&&!fixedBenchmark(caseId)&&caseId!=='wind'&&caseId!=='droplet'){setVal('studioStopTime','');}
 if(caseId==='free'&&$('studioGeometryPanel'))$('studioGeometryPanel').open=true;else if(previous!==caseId&&$('studioGeometryPanel'))$('studioGeometryPanel').open=false;
 redrawShapeControls();markDirty(initial);
}
function normalizedShape(s){
 let shape=['circle','rectangle','triangle'].includes(s.shape)?s.shape:'rectangle';
 let w=clamp(Number(s.w)||.15,.04,.64),h=clamp(Number(s.h)||.2,.04,.7);
 if(shape==='circle'){const[lx,ly]=domain();w=Math.min(w,.68*ly/lx);h=w*lx/ly;}
 let x=clamp(Number.isFinite(+s.x)?+s.x:.5,w/2,1-w/2),y=clamp(Number.isFinite(+s.y)?+s.y:.5,h/2,1-h/2);
 return{shape,x,y,w,h};
}
function updateMeshOptions(){
 const options=$('studioMesh')?.options;if(!options)return;options[0].hidden=caseId==='hysing1'||caseId==='interaction';options[0].disabled=caseId==='hysing1'||caseId==='interaction';if((caseId==='hysing1'||caseId==='interaction')&&$('studioMesh').selectedIndex===0)$('studioMesh').selectedIndex=1;
 const translations=[
  ['48 × 24 · Rápida','48 × 24 · Fast','48 × 24','48 × 48'],
  ['96 × 48 · Intermediária','96 × 48 · Medium','96 × 48','96 × 96'],
  ['160 × 80 · Fina','160 × 80 · Fine','160 × 80','128 × 128']
 ];
 for(let i=0;i<translations.length;i++){
  const [pt,en,old,closed]=translations[i];const label=tr(pt,en);
  if(options[i])options[i].textContent=caseId==='wind'?label.replace(old,['110 × 41','220 × 41','330 × 82'][i]):caseId==='impact'?label.replace(old,['72 × 48','96 × 64','144 × 96'][i]):(caseId==='bubble'||caseId==='hysing1')?label.replace(old,['24 × 48','48 × 96','80 × 160'][i]):(caseId==='cavity'||caseId==='droplet'||caseId==='rayleigh-taylor')?label.replace(old,closed):label;
 }
}
function redrawShapeControls(){
 const select=$('studioSelection');if(select){
  select.replaceChildren();
  if(!obstacles.length){const o=document.createElement('option');o.value='-1';o.textContent=tr('Nenhum obstáculo','No obstacle');select.append(o);}
  const names=shapeNames();obstacles.forEach((s,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=String(i+1)+' · '+names[s.shape];select.append(o)});
  select.value=String(selected);
 }
 if(selected>=0&&obstacles[selected]){const o=obstacles[selected];setVal('studioShape',o.shape);setVal('studioShapeWidth',+o.w.toFixed(3));setVal('studioShapeHeight',+o.h.toFixed(3));setVal('studioShapeX',+o.x.toFixed(3));setVal('studioShapeY',+o.y.toFixed(3));}
 geometrySketch();buttons();draw();
}
function addShape(){
 if(!ownShapes())return;
 if(obstacles.length>=8){messageKey='limit';updateLabels();return;}
 const shape=$('studioShape')?.value||'circle',n=obstacles.length;
 const o=normalizedShape({shape,x:clamp(.47+.09*(n%3),.3,.75),y:clamp(.35+.16*(n%3),.25,.75),w:.12,h:.24});
 obstacles.push(o);selected=obstacles.length-1;redrawShapeControls();markDirty();
}
function applyShape(){
 if(selected<0||!ownShapes())return;
 for(const id of ['studioShapeWidth','studioShapeHeight','studioShapeX','studioShapeY']){const field=$(id);if(field&&!field.disabled&&(!field.value.trim()||!field.checkValidity())){field.reportValidity();return;}}
 const o=normalizedShape({shape:$('studioShape')?.value,x:val('studioShapeX'),y:val('studioShapeY'),w:val('studioShapeWidth'),h:val('studioShapeHeight')});
 obstacles[selected]=o;redrawShapeControls();markDirty();
}
function removeShape(){if(selected<0)return;obstacles.splice(selected,1);selected=Math.min(selected,obstacles.length-1);redrawShapeControls();markDirty();}
function clearShapes(){obstacles=[];selected=-1;redrawShapeControls();markDirty();}
function hit(p){for(let i=obstacles.length-1;i>=0;i--){const o=obstacles[i];if(Math.abs(p.x-o.x)<=o.w/2&&Math.abs(p.y-o.y)<=o.h/2)return i}return -1;}
canvas.addEventListener('pointerdown',event=>{
 if(event.button!==0||!snapshot||!ready)return;const p=renderer.point(event);if(!p)return;
 const n=ownShapes()?hit(p):-1;
 if(n>=0){selected=n;const o=obstacles[n];drag={id:event.pointerId,dx:o.x-p.x,dy:o.y-p.y,original:{...o},moved:false};canvas.setPointerCapture?.(event.pointerId);pause();redrawShapeControls();event.preventDefault();}
 else{probe=p;analysis?.setProbe(probe,snapshot,config);messageKey='probe';updateLabels();draw();}
});
canvas.addEventListener('pointermove',event=>{
 if(!drag||event.pointerId!==drag.id)return;const p=renderer.point(event);if(!p)return;
 const o=obstacles[selected];let x=p.x+drag.dx,y=p.y+drag.dy;
 if(drag.moved||Math.abs(x-o.x)+Math.abs(y-o.y)>.005){drag.moved=true;obstacles[selected]=normalizedShape({...o,x,y});messageKey='editing';updateLabels();draw();}
});
function endDrag(event,cancel=false){
 if(!drag||drag.id!==event.pointerId)return;const d=drag;drag=null;
 if(cancel){obstacles[selected]=d.original;redrawShapeControls();return;}
 if(d.moved){redrawShapeControls();resetSimulation('changed');}
}
canvas.addEventListener('pointerup',event=>endDrag(event));canvas.addEventListener('pointercancel',event=>endDrag(event,true));
function exportFile(format){
 if(!snapshot||!config||!snapshot.stable||snapshot.step===0)return;
 const s=snapshot,meta={version:1,config,time:s.time,step:s.step,dt:s.dt,cfl:s.cfl,divRms:s.divRms,divMax:s.divMax,pressureResidual:s.pressureResidual,massImbalance:s.massImbalance,units:{position:'m',velocity:'m/s',pressure:'Pa',vorticity:'1/s',temperature:'K'},rowOrder:'j increases upward from y=0; index=j*nx+i; mask=1 solid'};
 let result,type;
 if(format==='json'){result=JSON.stringify({...meta,fields:Object.fromEntries(['u','v','p','omega','mask','temperature','liquid'].filter(k=>s[k]).map(k=>[k,Array.from(s[k])])),...(s.thermal?{thermal:s.thermal}:{}),...(s.interfaceStats?{interfaceStats:s.interfaceStats}:{}),...(s.particles?{particleStats:s.particleStats,particleColumns:['x_m','y_m','u_m_s','v_m_s','state'],particles:Array.from(s.particles)}:{}),...(s.dpm?{dpm:{faceColumns:DPM_FACE_HEADERS,faces:Array.from(s.dpm.faces),eventColumns:DPM_EVENT_HEADERS,recent:Array.from(s.dpm.recent),particleMetaColumns:['parcel_id','diameter_m','parcel_mass_kg','impacts','injection_time_s'],particleMeta:Array.from(s.dpm.meta)}}:{})});type='application/json';}
 else{const rows=['x_m,y_m,u_m_s,v_m_s,speed_m_s,p_Pa,vorticity_s_1,solid'+(s.temperature?',temperature_K':'')+(s.liquid?',liquid_fraction':'')];for(let j=0;j<s.ny;j++)for(let i=0;i<s.nx;i++){const k=j*s.nx+i;rows.push([(i+.5)*s.lx/s.nx,(j+.5)*s.ly/s.ny,s.mask[k]?'':s.u[k],s.mask[k]?'':s.v[k],s.mask[k]?'':Math.hypot(s.u[k],s.v[k]),s.mask[k]?'':s.p[k],s.mask[k]?'':s.omega[k],s.mask[k],...(s.temperature?[s.mask[k]?'':s.temperature[k]]:[]),...(s.liquid?[s.liquid[k]]:[])].join(','));}result=rows.join('\n');type='text/csv';}
 const url=URL.createObjectURL(new Blob([result],{type})),a=document.createElement('a');a.href=url;a.download='lasci-cfd-'+caseId+'-'+s.step+'.'+format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const DPM_FACE_HEADERS=['face_id','x1_m','y1_m','x2_m','y2_m','nx','ny','area_m2','impact_count','incident_mass_kg','incident_kinetic_energy_J','mass_times_speed','mass_times_angle_deg','oka_volume_mm3','outside_oka_count'];
const DPM_EVENT_HEADERS=['time_s','parcel_id','face_id','x_m','y_m','diameter_m','speed_m_s','angle_deg','parcel_mass_kg','incident_kinetic_energy_J','oka_volume_mm3','outside_oka_range'];
function dpmEnabled(){return isLagrangian()&&caseId!=='cavity'&&$('studioParticleMode')?.value==='dpm'}
function syncErodent(){if(dpmEnabled()&&$('studioDPMOka').checked){const e=ErosionModel.ERODENTS[$('studioDPMErodent').value];if(e)setVal('studioParticleDensity',e.rho)}}
function setLagrangianDefaults(){
 const cavity=caseId==='cavity';setVal('studioParticleMode',cavity?'batch':'dpm');$('studioParticleGravity').checked=true;$('studioDPMOka').checked=!cavity;
 for(const [id,value] of Object.entries({studioParticleDensity:cavity?2500:2600,studioParticleDiameter:2000,studioDPMRate:64,studioDPMMassFlow:1,studioDPMSpread:20,studioDPMWall:'stick',studioDPMEn:.65,studioDPMEt:.9,studioDPMErodent:'silica',studioDPMMaterial:'steel',studioStopTime:4,studioDPMMapField:'mass'}))setVal(id,value);
 syncErodent();
}
function updateDPMControls(){
 const active=dpmEnabled(),oka=active&&$('studioDPMOka').checked;
 $('studioDPMSettings').hidden=!active;$('studioParticleLegacyNote').hidden=active;$('studioDPMRestitution').hidden=!active||$('studioDPMWall').value!=='bounce';$('studioDPMOkaFields').hidden=!oka;$('studioDPMPanel').hidden=!active;
 const option=$('studioParticleMode').querySelector('option[value=dpm]');option.disabled=caseId==='cavity';disable('studioParticleMode',caseId==='cavity');disable('studioParticleDensity',oka);
 const map=$('studioDPMMapField').querySelector('option[value=oka]');map.disabled=!oka;if(map.selected&&!oka)setVal('studioDPMMapField','mass');
 const e=ErosionModel.ERODENTS[$('studioDPMErodent').value],m=ErosionModel.MATERIALS[$('studioDPMMaterial').value];
 setText('studioDPMMaterialNote',oka?I.format('Faixa original de velocidade: {0}–{1} m/s. Dureza Vickers: {2} GPa. Fora da faixa, apenas extrapolação.','Original test speed range: {0}–{1} m/s. Vickers hardness: {2} GPa. Outside the range, extrapolation only.',[fmt(e.vmin),fmt(e.vmax),fmt(m.h)]):'');
 disable('studioDPMExportFaces',!snapshot?.dpm?.faces.length);disable('studioDPMExportHits',!snapshot?.dpm?.recent.length);
}
const dpmColors=[[50,107,158],[100,177,161],[240,202,98],[197,76,61]];
function dpmColor(v){const x=clamp(v,0,1)*3,i=Math.min(2,Math.floor(x)),a=x-i;return 'rgb('+dpmColors[i].map((c,k)=>Math.round(c+(dpmColors[i+1][k]-c)*a)).join(',')+')'}
function dpmFaceValue(f,i,t,field){if(!(t>0))return 0;const area=f[i+7];return field==='oka'?.0036*f[i+13]/(area*t):field==='energy'?f[i+10]/(area*t):f[i+9]/(area*t)}
function dpmNumber(v){return !Number.isFinite(v)?'—':v!==0&&Math.abs(v)<.001?exp(v):fmt(v,5)}
function updateDPM(s){
 const d=s?.dpm,q=d?.stats,active=dpmEnabled();if(!active)return;
 const data={'studioDPMInjected':q?.injected,'studioDPMRejected':q?.rejected,'studioDPMImpactCount':q?.impacts,'studioDPMRested':q?.settledByGuard,'studioDPMInjectedMass':q?.injectedMass*1000,'studioDPMImpactMass':q?.impactMass*1000,'studioDPMMeanSpeed':q?.meanImpactSpeed,'studioDPMMeanAngle':q?.meanImpactAngle,'studioDPMBalance':q?.massError,'studioDPMLoading':q?.nominalMassLoading,'studioDPMOkaVolume':d?.erosion?q?.volume:null,'studioDPMExtrap':d?.erosion&&q?.impacts?100*q.extrapolated/q.impacts:null};
 for(const [id,v] of Object.entries(data))setText(id,dpmNumber(v));
 const warning=$('studioDPMWarning'),oka=$('studioDPMOka')?.checked;
 warning.hidden=!oka;setText('studioDPMWarning',oka?tr('Oka: estimativa exploratória. As velocidades laminares típicas estão abaixo da faixa experimental; não use o mapa para previsão industrial de desgaste.','Oka: exploratory estimate. Typical laminar speeds are below the experimental range; do not use this map for industrial wear prediction.'):'');
 const paintKey=$('studioDPMMapField').value+'|'+I.lang;if(s===dpmLastSnapshot&&paintKey===dpmLastField)return;dpmLastSnapshot=s;dpmLastField=paintKey;
 const canvas=$('studioDPMMap'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#f1f7f4';ctx.fillRect(0,0,w,h);
 const field=$('studioDPMMapField').value,units=field==='oka'?'mm/h':field==='energy'?'W/m²':'kg/m²/s';
 let max=0,hot=null;const f=d?.faces;
 if(f)for(let i=0;i<f.length;i+=d.faceStride){const v=dpmFaceValue(f,i,s.time,field);if(v>max){max=v;hot=i}}
 if(s&&d){
  const scale=Math.min((w-32)/s.lx,(h-32)/s.ly),ox=(w-scale*s.lx)/2,oy=(h-scale*s.ly)/2,X=x=>ox+scale*x,Y=y=>h-oy-scale*y,dx=s.lx/s.nx,dy=s.ly/s.ny;
  ctx.fillStyle='#e4efea';ctx.fillRect(X(0),Y(s.ly),s.lx*scale,s.ly*scale);ctx.fillStyle='#294e51';
  for(let j=0;j<s.ny;j++)for(let i=0;i<s.nx;i++)if(s.mask[j*s.nx+i])ctx.fillRect(X(i*dx),Y((j+1)*dy),dx*scale+.2,dy*scale+.2);
  ctx.strokeStyle='#859a92';ctx.lineWidth=2;ctx.strokeRect(X(0),Y(s.ly),s.lx*scale,s.ly*scale);
  ctx.lineWidth=5.5;ctx.lineCap='butt';
  for(let i=0;i<f.length;i+=d.faceStride){const v=dpmFaceValue(f,i,s.time,field);if(v<=0)continue;ctx.strokeStyle=dpmColor(v/max);ctx.beginPath();ctx.moveTo(X(f[i+1]),Y(f[i+2]));ctx.lineTo(X(f[i+3]),Y(f[i+4]));ctx.stroke()}
 }
 setText('studioDPMMaxMap',dpmNumber(max)+' '+units);setText('studioDPMMapNote',hot!==null?I.format('Máximo local: {0} {1} em x ≈ {2} m, y ≈ {3} m.','Local maximum: {0} {1} at x ≈ {2} m, y ≈ {3} m.',[dpmNumber(max),units,fmt(.5*(f[hot+1]+f[hot+3]),4),fmt(.5*(f[hot+2]+f[hot+4]),4)]):tr('Ainda não há impactos para esta grandeza.','No impacts yet for this quantity.'));
 const bars=$('studioDPMAngleBars'),ns='http://www.w3.org/2000/svg';bars.replaceChildren();const bins=q?.angleMass||Array(9).fill(0),sum=bins.reduce((a,b)=>a+b,0),frac=bins.map(v=>sum?100*v/sum:0),top=Math.max(10,...frac);
 frac.forEach((v,i)=>{const rect=document.createElementNS(ns,'rect');rect.setAttribute('x',String(35+i*35+2));rect.setAttribute('y',String(100-90*v/top));rect.setAttribute('width','31');rect.setAttribute('height',String(90*v/top));rect.setAttribute('fill','#16756e');const t=document.createElementNS(ns,'title');t.textContent=(i*10)+'–'+((i+1)*10)+'°: '+fmt(v,4)+'%';rect.append(t);bars.append(rect)});setText('studioDPMAngleMax',fmt(top,3)+'%');
 disable('studioDPMExportFaces',!f?.length);disable('studioDPMExportHits',!d?.recent.length);
}
function exportDPMFaces(){const d=snapshot?.dpm;if(!d?.faces.length)return;const f=d.faces,t=snapshot.time,rows=[[...DPM_FACE_HEADERS,'time_s','mass_flux_kg_m2_s','kinetic_flux_W_m2','oka_depth_rate_mm_h','mean_impact_speed_m_s','mean_impact_angle_deg'].join(',')];for(let i=0;i<f.length;i+=d.faceStride)rows.push([...f.slice(i,i+d.faceStride),t,dpmFaceValue(f,i,t,'mass'),dpmFaceValue(f,i,t,'energy'),d.erosion?dpmFaceValue(f,i,t,'oka'):'',f[i+11]/f[i+9],f[i+12]/f[i+9]].join(','));windDownload('lasci-dpm-wall-faces.csv',rows);}
function exportDPMHits(){const d=snapshot?.dpm;if(!d?.recent.length)return;const rows=[DPM_EVENT_HEADERS.join(',')];for(let i=0;i<d.recent.length;i+=d.eventStride)rows.push([...d.recent.slice(i,i+d.eventStride)].join(','));windDownload('lasci-dpm-recent-impacts.csv',rows);}
const bind=(id,fn,event='click')=>$(id)?.addEventListener(event,fn);
bind('studioWindShape',()=>{applyWindPreset();markDirty();},'change');bind('studioWindRe',()=>{applyWindPreset();markDirty();},'change');bind('studioWindExport',()=>{const h=snapshot?.wind?.history;if(h?.length)windDownload('lasci-wind-forces.csv',['time_s,CD_momentum,CL_momentum,CD_wall,CL_wall,CD_wall_pressure,CD_wall_viscous',...h.map(p=>[p.t,p.cd,p.cl,p.cdWall,p.clWall,p.cdPressure,p.cdViscous].join(','))]);});bind('studioWindStudy',startStudy);bind('studioWindCancel',()=>{stopStudy();buttons();});bind('studioWindStudyExport',()=>{if(studyResults.some(Boolean))windDownload('lasci-wind-grid-comparison.csv',['shape,Re,nx,ny,time_s,CD_mean,CL_mean,St,div_RMS,wall_time_s',...studyResults.filter(Boolean).map(r=>[config.wind.shape,config.U*100,r.nx,r.ny,r.time,r.metrics?.cdMean,r.metrics?.clMean,r.metrics?.st??'',r.div,r.seconds].join(','))]);});
bind('studioImpactExport',exportImpact);bind('studioImpactStage',()=>{applyImpactPreset();markDirty();},'change');bind('studioImpactSpeed',()=>{applyImpactPreset();markDirty();},'change');bind('studioKHExport',exportKH);bind('studioKHPreset',()=>{applyKHPreset();markDirty();},'change');bind('studioRTExport',exportRT);bind('studioRTPreset',()=>{applyRTPreset();markDirty();},'change');bind('studioRTAmplitudeChoice',()=>{applyRTPreset();markDirty();},'change');bind('studioInteractionExport',exportInteraction);bind('studioInteractionPreset',()=>{applyInteractionPreset();markDirty();},'change');bind('studioWaveExport',exportWave);bind('studioWavePreset',()=>{applyWavePreset();markDirty();},'change');bind('studioHysingExport',exportHysing);bind('studioOscPreset',loadOscBenchmark);bind('studioOscExport',exportOscillation);bind('studioPrepare',prepare);bind('studioRun',run);bind('studioPause',()=>pause());bind('studioStep',singleStep);bind('studioStopTime',()=>{if(['targetInvalid','targetRange','targetAboveLimit'].includes(messageKey))messageKey=ready?(snapshot?.step?'paused':'prepared'):'draftChanged';updateLabels();},'input');bind('studioReset',()=>resetSimulation('reset'));
bind('studioPreset',()=>preset($('studioPreset').value),'change');
 bind('studioModeClassic',()=>{if(family!=='classic')preset('channel',false,'classic');});bind('studioModeInterface',()=>{if(!isInterface())preset('dam-break',false,'vof');});bind('studioModeDPM',()=>{if(!isLagrangian())preset('obstacle',false,'dpm');});
 for(const id of ['studioRhoL','studioRhoG','studioMuL','studioMuG','studioGravity','studioVofFill','studioVofPerturbation','studioSigma','studioDeformation','studioVOFTransport'])bind(id,()=>{markDirty();if(caseId==='droplet'&&config)setVal('studioStopTime',capillaryHorizon());},'change');
for(const b of document.querySelectorAll('[data-studio-case]'))b.addEventListener('click',()=>{const mode=interfaceCases.has(b.dataset.studioCase)?'vof':'classic';if(b.dataset.studioCase!==caseId||family!==mode)preset(b.dataset.studioCase,false,mode);});
for(const b of document.querySelectorAll('[data-dpm-case]'))b.addEventListener('click',()=>{if(b.dataset.dpmCase!==caseId||!isLagrangian())preset(b.dataset.dpmCase,false,'dpm');});
for(const link of document.querySelectorAll('.studio-workspace a[data-local-route]')){const target={ '#studioSetup':'setup','#studioExecution':'run','#studioAnalysis':'analysis'}[link.dataset.localRoute];if(target)link.addEventListener('click',()=>{if(target==='setup'&&running)pause();stage(target);});}
 if(typeof IntersectionObserver==='function'){const sectionObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){const key={studioSetup:'setup',studioExecution:'run',studioAnalysis:'analysis'}[e.target.id];if(key)stage(key)}},{rootMargin:'-15% 0px -72% 0px'});for(const id of ['studioSetup','studioExecution','studioAnalysis'])sectionObserver.observe($(id));}

for(const id of configFields)bind(id,()=>markDirty(),'change');
bind('studioSelection',()=>{selected=Number($('studioSelection').value);redrawShapeControls();},'change');
bind('studioShape',()=>{if(selected>=0)disable('studioShapeHeight',$('studioShape').value==='circle');},'change');
bind('studioAddShape',addShape);bind('studioRemoveShape',removeShape);bind('studioClearShapes',clearShapes);bind('studioApplyShape',applyShape);
for(const id of ['studioField','studioVectors','studioStreamlines','studioTracers','studioInertial','studioInterfaceLine'])bind(id,draw,'change');
bind('studioThermalMode',()=>{const mode=$('studioThermalMode').value;if(mode==='natural'&&lastThermalMode!=='natural'){setVal('studioMesh','48x24');setVal('studioViscosity',.006);setVal('studioAlpha',.006/.71);setVal('studioRayleigh',1000);lastThermalMode=mode;setVal('studioField','temperature');if(caseId!=='cavity'){preset('cavity',true);return;}}else if(lastThermalMode==='natural'&&mode!=='natural'){setVal('studioInlet',1);}lastThermalMode=mode;if(mode!=='off')setVal('studioField','temperature');markDirty();},'change');
 for(const id of ['studioAlpha','studioCold','studioHot','studioRayleigh','studioParticleDiameter','studioParticleDensity','studioParticleGravity','studioDPMRate','studioDPMMassFlow','studioDPMSpread','studioDPMWall','studioDPMEn','studioDPMEt','studioDPMMaterial'])bind(id,()=>markDirty(),'change');
 bind('studioParticleMode',()=>{syncErodent();markDirty();},'change');bind('studioDPMErodent',()=>{syncErodent();markDirty();},'change');bind('studioDPMOka',()=>{syncErodent();markDirty();},'change');bind('studioDPMMapField',()=>updateDPM(snapshot),'change');bind('studioDPMExportFaces',exportDPMFaces);bind('studioDPMExportHits',exportDPMHits);
 bind('studioExportParticles',()=>{if(!snapshot?.particles||!snapshot.step)return;const a=snapshot.particles,d=snapshot.dpm,rows=[d?'parcel_id,x_m,y_m,u_m_s,v_m_s,state,time_s,diameter_m,parcel_mass_kg,impacts,injection_time_s':'particle_id,x_m,y_m,u_m_s,v_m_s,state,time_s'];for(let i=0;i<a.length;i+=5)rows.push([d?d.meta[i]:i/5,...a.slice(i,i+5),snapshot.time,...(d?d.meta.slice(i+1,i+5):[])].join(','));const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),link=document.createElement('a');link.href=url;link.download='lasci-particles-'+snapshot.step+'.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);});
 bind('studioClearProbe',()=>{probe=null;analysis?.setProbe(null,snapshot,config);draw();buttons();});
analysis=window.CFDStudioAnalysis?.create({getState:()=>({snapshot,config,probe,running,busy,ready}),loadConfig:(c,designEnd)=>{
 pause();setVal('studioStopTime','');caseId=c.caseId;family=c.vof?'vof':c.particle?'dpm':'classic';setVal('studioPreset',caseId);obstacles=c.obstacles.map(o=>({...o}));selected=obstacles.length?0:-1;
 setVal('studioBoundary',caseId==='cavity'||isInterface()?'cavity':'inlet-outlet');
 setVal('studioMesh',(caseId==='bubble'||caseId==='hysing1')?(c.nx===24?'48x24':c.nx===48?'96x48':'160x80'):(c.nx===48||c.nx===72)?'48x24':c.nx===96?'96x48':'160x80');setVal('studioDensity',c.rho);setVal('studioViscosity',c.nu);setVal('studioInlet',c.U);setVal('studioInletProfile',c.inlet);
 setVal('studioThermalMode',c.thermal?.mode||'off');setVal('studioField',c.vof?'liquid':c.thermal?'temperature':'speed');if(c.vof){for(const [id,key] of Object.entries({studioRhoL:'rhoL',studioRhoG:'rhoG',studioMuL:'muL',studioMuG:'muG',studioGravity:'gravity'}))setVal(id,c.vof[key]);setVal('studioVofFill',+(100*c.vof.fill).toPrecision(12));setVal('studioVofPerturbation',+(100*c.vof.perturbation).toPrecision(12));setVal('studioVOFTransport',c.vof.transport||'algebraic');setVal('studioSigma',c.vof.sigma);setVal('studioDeformation',100*(c.vof.deformation||0));if(caseId==='impact'){setVal('studioImpactStage',c.vof.impactStage);setVal('studioImpactSpeed',c.vof.impactSpeed);}if(caseId==='interaction')setVal('studioInteractionPreset',c.vof.interactionPreset);if(caseId==='waves')setVal('studioWavePreset',c.vof.wavePreset);if(caseId==='kelvin-helmholtz')setVal('studioKHPreset',c.vof.khPreset);if(caseId==='rayleigh-taylor'){setVal('studioRTPreset',c.vof.rtPreset);setVal('studioRTAmplitudeChoice',c.vof.perturbation);}setVal('studioStopTime',caseId==='impact'?impactPlanned(c.vof.impactStage):caseId==='kelvin-helmholtz'?2.5:caseId==='rayleigh-taylor'?rtPlanned(c.vof.rtPreset,c.vof.perturbation):caseId==='interaction'?interactionPlanned(c.vof.interactionPreset):caseId==='waves'?waveHorizon(c.vof.wavePreset):caseId==='hysing1'?3:caseId==='droplet'?(c.vof.deformation>0?.05:.2):'');}lastThermalMode=c.thermal?.mode||'off';if(c.thermal){setVal('studioAlpha',c.thermal.alpha);setVal('studioCold',c.thermal.cold);setVal('studioHot',c.thermal.hot);setVal('studioRayleigh',+(c.thermal.beta*9.81*(c.thermal.hot-c.thermal.cold)*c.ly**3/(c.nu*c.thermal.alpha)).toPrecision(12));}
 if(caseId==='wind'){setVal('studioWindShape',c.wind.shape);setVal('studioWindRe',c.U*100);$('studioMesh').selectedIndex=CFDStudioWind.grids.findIndex(([x,y])=>x===c.nx&&y===c.ny);applyWindPreset();}
 if(c.particle){const q=c.particle;setVal('studioParticleDiameter',q.diameter*1e6);setVal('studioParticleDensity',q.density);$('studioParticleGravity').checked=q.gravity;setVal('studioParticleMode',q.mode==='dpm'?'dpm':'batch');if(q.mode==='dpm'){for(const [id,v] of Object.entries({studioDPMRate:q.rate,studioDPMMassFlow:q.massFlow*1000,studioDPMSpread:100*q.spread,studioDPMWall:q.wall,studioDPMEn:q.en,studioDPMEt:q.et}))setVal(id,v);$('studioDPMOka').checked=!!q.erosion;if(q.erosion){setVal('studioDPMErodent',q.erosion.erodent);setVal('studioDPMMaterial',q.erosion.material);}syncErodent();}}
 if($('studioAdvanced'))$('studioAdvanced').open=!!c.thermal;if($('studioGeometryPanel'))$('studioGeometryPanel').open=ownShapes();
 updateMeshOptions();redrawShapeControls();markDirty();if(caseId==='droplet'&&config)setVal('studioStopTime',capillaryHorizon());if(c.particle?.mode==='dpm'&&[4,6,8].includes(designEnd)){setVal('studioStopTime',designEnd);updateLabels();}
}});
bind('studioExportCsv',()=>exportFile('csv'));bind('studioExportJson',()=>exportFile('json'));
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running)pause(true);if(studyWorker){stopStudy();buttons();}}});
window.addEventListener('pagehide',event=>{stopStudy();pause(true);if(!event.persisted){if(worker){worker.terminate();worker=null;}ready=false;}});
window.addEventListener('pageshow',event=>{if(event.persisted&&worker){draw();updateLabels();}else if(event.persisted)markDirty(true);});
window.addEventListener('lasci-language',()=>{updateMeshOptions();redrawShapeControls();updateLabels();draw();analysis?.refresh();});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>draw(true)).observe(canvas);else window.addEventListener('resize',()=>draw(true));
if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{visualVisible=entries[0].isIntersecting;if(visualVisible)draw(true);},{rootMargin:'160px'}).observe(canvas);else visualVisible=true;
if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{zoomVisible=entries[0].isIntersecting;if(zoomVisible)draw(true);},{rootMargin:'40px'}).observe($('studioWindZoomCanvas'));else zoomVisible=true;
if(matchMedia('(max-width:820px)').matches)setVal('studioMesh','48x24');
preset($('studioPreset')?.value||'channel',true);
})();
