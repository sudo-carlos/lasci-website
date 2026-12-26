(()=>{'use strict';
const M=window.FluidRPGModel,T=window.FluidRPGText,V=window.FluidRPGVisuals,I=window.LaSCII18n,root=document.getElementById('fluid-game');
const A=window.NereidaAdventure,AD=window.NereidaAdventureData,Music=window.NereidaMusic;
if(!M||!T||!V||!I||!root||!A||!AD)return;
const KEY='lasci-nereida-expedition-v1',GUEST=KEY+':guest-session',TRANSFER=KEY+':guest-transfer',N=M.chapters.length,team=['Lia','Ivo','Nara','Nara','Lia','Caio','Ivo','Nara','Caio','Lia','Nara','Caio'];
const lang=()=>I.lang,L=k=>T.get(k,lang()).replaceAll('Lia','Maya'),loc=()=>I.locale();
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=2)=>typeof x==='number'?(Number.isFinite(x)?new Intl.NumberFormat(loc(),{maximumFractionDigits:d}).format(x):'—'):String(x);
const blank=()=>({version:1,name:'',started:false,selected:0,phase:'map',records:{},params:{},attempts:{},adventure:{},time:0});
let storageOK=true,notice='',raw=null,accountUid=null,cloud=null,cloudReadyState={ready:false,user:false,loading:true,rankProfile:{enabled:false,alias:''},rows:[],status:'loading'},rankState='loading',rankMessage='',rankLastRefresh=0;const CT=window.NereidaCloudText,C=window.NereidaCloud,CL=k=>CT.get(k,lang());
let erasureBusy=false,loginIntent=false,loginBusy=false,pendingExit=null,savingExit=false,finishingExit=false,allowLeave=false,unloadArmed=false,guestTransferUid=null;
try{guestTransferUid=sessionStorage.getItem(TRANSFER);raw=JSON.parse(sessionStorage.getItem(GUEST)||localStorage.getItem(KEY)||'null')}catch{storageOK=false}
function stars(r){return r.ok?1+Number(r.eff>=.50)+Number(r.eff>=.65):0}
function validated(obj){
 if(!obj||obj.version!==1||typeof obj.started!=='boolean'||typeof obj.name!=='string')return null;
 const s=blank();s.started=obj.started;s.name=obj.name.slice(0,35).trim();
 for(let i=0;i<N;i++){const rec=obj.records?.[i];if(!rec||!rec.params)break;const p=M.normalize(i,rec.params),r=M.solve(i,p);if(!r.ok)break;s.records[i]={params:p,stars:stars(r),attempts:Math.max(1,Math.min(9999,Math.floor(+rec.attempts||1)))};}
 for(let i=0;i<N;i++){if(obj.adventure?.[i])s.adventure[i]=AD.clean(obj.adventure[i],i);if(obj.params?.[i])s.params[i]=M.normalize(i,obj.params[i]);s.attempts[i]=Math.max(0,Math.min(9999,Math.floor(+obj.attempts?.[i]||0)));}
 const count=Object.keys(s.records).length;s.selected=Math.max(0,Math.min(N-1,count,Math.floor(+obj.selected||0)));s.phase=['map','mission','debrief','journal'].includes(obj.phase)?obj.phase:'map';
 if(s.phase==='debrief'&&!s.records[s.selected])s.phase='map';s.time=Number.isFinite(obj.time)?obj.time:0;return s;
}
let state=validated(raw)||blank();
let disposeAdventure=null,rankNode=null,rankSignature='',guestNode=null,guestSignature='';
const count=()=>Object.keys(state.records).length,totalStars=()=>Object.values(state.records).reduce((a,r)=>a+r.stars,0),unlocked=i=>i<=count();
function cacheKey(){return KEY+':account:'+accountUid}
function readAccount(){try{return validated(JSON.parse(localStorage.getItem(cacheKey())||'null'))}catch{return null}}
function readGuest(){try{return validated(JSON.parse(sessionStorage.getItem(GUEST)||localStorage.getItem(KEY)||'null'))}catch{return null}}
function clearGuest(){try{sessionStorage.removeItem(GUEST);sessionStorage.removeItem(TRANSFER)}catch{}try{localStorage.removeItem(KEY)}catch{}guestTransferUid=null}
function storeLocal(){try{if(accountUid)localStorage.setItem(cacheKey(),JSON.stringify(state));else{sessionStorage.setItem(GUEST,JSON.stringify(state));localStorage.removeItem(KEY)}storageOK=true}catch{storageOK=false}}
function shouldWarn(){return erasureBusy||state.started&&(!accountUid||cloudReadyState.dirty||cloudReadyState.syncing||cloudReadyState.loading||cloudReadyState.status==='offline'||cloudReadyState.status==='syncError')}
function nativeExit(ev){if(!allowLeave&&shouldWarn()){ev.preventDefault();ev.returnValue=''}}
function updateUnload(){const need=shouldWarn()&&!allowLeave;if(need&&!unloadArmed){window.addEventListener('beforeunload',nativeExit);unloadArmed=true}else if(!need&&unloadArmed){window.removeEventListener('beforeunload',nativeExit);unloadArmed=false}}
const save=()=>{if(erasureBusy)return;state.time=Date.now();storeLocal();if(accountUid&&cloud&&state.started)cloud.queue(state);updateUnload()};
if(state.started){storeLocal();updateUnload()}
function cloudButton(act,key,extra='',disabled=false){return '<button type="button" class="rpg-btn '+extra+'" data-cloud-action="'+act+'" '+(disabled?'disabled':'')+'>'+e(CL(key))+'</button>'}
function privacyHTML(){
 return '<details class="rpg-privacy-details"><summary>'+e(CL('privacyTitle'))+'</summary><p>'+e(CL('privacyGuest'))+'</p><p>'+e(CL('privacyAccount'))+'</p><p>'+e(CL('privacyRanking'))+'</p><p>'+e(CL('privacyDelete'))+'</p><p>'+e(CL('privacyContact'))+' <a href="mailto:carlosduarte@ufcat.edu.br">carlosduarte@ufcat.edu.br</a>.</p><p><a href="'+e((document.documentElement.dataset.localePage?lang()+'/':'')+'privacidade.html')+'">'+e(CL('privacyTitle'))+'</a></p></details>';
}
function deletionButtons(){
 const s=cloudReadyState,disabled=!s.ready||s.loading||s.syncing||s.erasing||!s.connected||erasureBusy;
 return '<div class="rpg-actions">'+cloudButton('erase','erase','',disabled)+cloudButton('eraseIdentity','eraseIdentity','',disabled)+'</div>';
}
function panelHTML(){
 const s=cloudReadyState,active=s.user&&!s.loading,ready=s.ready&&!s.loading;
 return '<section class="rpg-cloud-panel" aria-label="'+e(CL('cloudTitle'))+'"><div class="rpg-cloud-copy"><b>'+e(CL('cloudTitle'))+'</b><span role="status">'+e(CL(s.status||'loading'))+'</span><p>'+e(CL('googleNote'))+'</p></div><div class="rpg-cloud-actions">'+(s.user?cloudButton('sync','syncNow','',!active||s.syncing||s.erasing)+cloudButton('logout','logout','',!active||s.erasing):cloudButton('login','login','primary',!ready||loginBusy))+'</div>'+(s.user?deletionButtons():'')+'</section>';
}
function rankingHTML(){
 const s=cloudReadyState,p=s.rankProfile,done=count(),rows=(s.rows||[]).slice(0,15);
 let board=rankState==='unavailable'?'<p class="rpg-muted">'+e(CL('rankUnavailable'))+'</p>':rankState==='loading'?'<p class="rpg-muted">'+e(CL('loading'))+'</p>':rows.length?'<div class="rpg-rank-scroll"><table class="rpg-rank-table"><thead><tr><th>#</th><th>'+e(CL('rankName'))+'</th><th>'+e(CL('rankChapters'))+'</th><th>'+e(CL('rankStars'))+'</th><th>'+e(CL('rankScore'))+'</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr><td><span class="rpg-rank-medal">'+(i<3?['🥇','🥈','🥉'][i]:String(i+1))+'</span></td><td>'+e(r.alias)+'</td><td data-label="'+e(CL('rankChapters'))+'">'+r.chapters+'/12</td><td data-label="'+e(CL('rankStars'))+'">★ '+r.stars+'/36</td><td data-label="XP">'+fmt(r.stars*100,0)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="rpg-rank-empty">◇ '+e(CL('rankEmpty'))+'</p>';
 let opts=!s.user?'<div class="rpg-rank-invite"><p>'+e(CL('rankGuest'))+'</p>'+cloudButton('login',state.started?'saveGoogle':'login','rank-google',!s.ready||s.loading||loginBusy)+'</div>':!done?'<p class="rpg-muted">'+e(CL('rankHelp'))+'</p>':p.enabled?'<div class="rpg-rank-join"><p>'+e(CL('rankAlready'))+' <strong>'+e(p.alias)+'</strong></p>'+cloudButton('unpublish','rankDisable','',s.syncing||s.loading)+'</div>':'<div class="rpg-rank-join"><p>'+e(CL('rankConsent'))+'</p><div class="rpg-rank-inputs"><label>'+e(CL('rankName'))+'<input id="rpg-rank-alias" type="text" maxlength="24" autocomplete="off" placeholder="Vector-2042"></label><label class="rpg-rank-consent"><input type="checkbox" id="rpg-rank-consent">'+e(CL('rankConsentTitle'))+'</label>'+cloudButton('publish','rankEnable','primary',s.syncing||s.loading)+'</div></div>';
 return '<section class="rpg-panel rpg-ranking"><div class="rpg-quest-head"><div><p class="rpg-label">NEREIDA / TOP 15</p><h2><span aria-hidden="true">★</span> '+e(CL('ranking'))+'</h2></div>'+cloudButton('refresh','rankUpdate','',!s.ready)+'</div><p class="rpg-muted">'+e(CL('rankIntro'))+'</p>'+board+opts+'<p class="rpg-note">'+e(CL('rankCasual'))+'</p><p id="rpg-rank-msg" class="rpg-toast" role="status">'+e(rankMessage?CL(rankMessage):'')+'</p></section>';
}
function loginButtons(){const s=cloudReadyState;return '<div class="rpg-onboard-actions">'+cloudButton('login','login','google',!s.ready||s.loading||s.user||loginBusy)+'<button type="button" class="rpg-btn guest" data-action="start" '+(loginBusy||s.user&&s.loading?'disabled':'')+'>'+e(CL('playGuest'))+'</button></div><p class="rpg-login-state" role="status">'+e(loginBusy?CL('signingIn'):s.status==='loginError'||s.status==='unavailable'||s.status==='loading'?CL(s.status):'')+'</p>'}
function guestSaveHTML(){let s=cloudReadyState;const message=loginBusy?CL('signingIn'):['loginError','unavailable','loading'].includes(s.status)?CL(s.status):'';return cloudButton('login','saveGoogle','rpg-save-cta',!s.ready||s.loading||s.user||loginBusy)+(message?'<small class="rpg-guest-status" role="status">'+e(message)+'</small>':'')}
function soundHTML(welcome=false){const st=Music?.status||{enabled:false,state:'unavailable',supported:false},key=st.enabled?'soundOff':'soundOn';return '<button type="button" class="rpg-btn rpg-sound-toggle '+(welcome?'welcome-sound':'')+'" data-sound="toggle" aria-pressed="'+st.enabled+'" aria-label="'+e(CL(key))+'" title="'+e(CL(key))+'" '+(!st.supported?'disabled':'')+'><span aria-hidden="true">♪</span> <span class="rpg-sound-label">'+e(CL(welcome?key:'sound'))+'</span></button>'}
function soundStatusHTML(){const st=Music?.status;return st?.state==='loading'?CL('soundLoading'):st?.state==='unavailable'||!st?.supported?CL('soundUnavailable'):''}
function refreshSoundUI(){const st=Music?.status||{enabled:false,state:'unavailable',supported:false};root.dataset.audioState=st.state;root.dataset.audioScene=String(st.scene??-1);for(const b of root.querySelectorAll('[data-sound]')){const key=st.enabled?'soundOff':'soundOn';b.setAttribute('aria-pressed',String(st.enabled));b.setAttribute('aria-label',CL(key));b.title=CL(key);b.querySelector('.rpg-sound-label').textContent=CL(b.classList.contains('welcome-sound')?key:'sound');b.disabled=!st.supported}const status=qSoundStatus();if(status)status.textContent=soundStatusHTML()}
function qSoundStatus(){return root.querySelector('.rpg-sound-status')}
function refreshCloudUI(){
 let welcome=document.getElementById('rpg-login-options');if(welcome){let focused=document.activeElement?.dataset?.cloudAction==='login';welcome.innerHTML=loginButtons();if(focused)welcome.querySelector('[data-cloud-action="login"]:not(:disabled)')?.focus({preventScroll:true})}let mode=document.getElementById('rpg-mode');if(mode)mode.textContent=accountUid?CL(['synced','syncing','pending'].includes(cloudReadyState.status)?cloudReadyState.status:'account'):CL('temporary');
 const guest=document.getElementById('rpg-guest-save');
 if(guest){const sig=JSON.stringify([lang(),cloudReadyState.ready,cloudReadyState.loading,cloudReadyState.user,cloudReadyState.status,loginBusy]);if(guest!==guestNode||sig!==guestSignature){guestNode=guest;guestSignature=sig;guest.innerHTML=guestSaveHTML()}}
 let p=document.getElementById('rpg-cloud-panel');if(p)p.innerHTML=panelHTML();let q=document.getElementById('rpg-ranking');if(q){
  const s=cloudReadyState,sig=JSON.stringify([lang(),rankState,s.rows,s.rankProfile,s.user,s.ready,s.loading,s.syncing,loginBusy,count(),rankMessage,state.started]);
  if(q===rankNode&&sig===rankSignature)return;rankNode=q;rankSignature=sig;
  let alias=document.getElementById('rpg-rank-alias')?.value,consent=document.getElementById('rpg-rank-consent')?.checked;
  q.innerHTML=rankingHTML();if(alias&&document.getElementById('rpg-rank-alias'))document.getElementById('rpg-rank-alias').value=alias;if(consent&&document.getElementById('rpg-rank-consent'))document.getElementById('rpg-rank-consent').checked=true;
 }}
function realSyncStatus(s){
 if(s.status==='rank'){rankState='ready';s.status=cloudReadyState.status||'ready'}
 else if(s.status==='rankUnavailable'){rankState='unavailable';s.status=cloudReadyState.status||'ready'}
 else if(s.status==='unavailable'){rankState='unavailable'}
 cloudReadyState=s;refreshCloudUI();updateUnload();
 if(accountUid&&s.status==='synced'&&!s.dirty&&!s.syncing&&!s.loading){
  if(guestTransferUid===accountUid)clearGuest();
  if(savingExit&&pendingExit)finishExit();
 }else if(savingExit&&['offline','syncError','loginError','unavailable'].includes(s.status)){savingExit=false;showExitError();}
 if(pendingExit&&!savingExit&&!finishingExit){const status=document.querySelector('#rpg-exit-dialog .exit-status');if(status&&status.textContent===CL('loading')&&s.ready&&!s.loading)status.textContent='';refreshExitButtons();}
}
function refreshExitButtons(){
 const d=document.getElementById('rpg-exit-dialog');if(!d?.open)return;
 const saveBtn=d.querySelector('[data-exit="save"]'),leave=d.querySelector('[data-exit="discard"]');
 if(saveBtn){saveBtn.disabled=savingExit||finishingExit||loginBusy||!cloudReadyState.ready||cloudReadyState.loading;saveBtn.textContent=CL(accountUid?'saveExit':'saveGoogle')}
 if(leave){leave.hidden=!!accountUid;leave.disabled=savingExit||finishingExit||loginBusy}
 const stay=d.querySelector('[data-exit="stay"]');if(stay)stay.disabled=finishingExit||loginBusy;
}
function showExitError(){const d=document.getElementById('rpg-exit-dialog');if(d?.open){d.querySelector('.exit-status').textContent=CL('exitFailed');refreshExitButtons()}}
function setExitStatus(k){const d=document.getElementById('rpg-exit-dialog');if(d?.open){d.querySelector('.exit-status').textContent=CL(k);refreshExitButtons()}}
function closeExit(){const d=document.getElementById('rpg-exit-dialog');if(d){if(d.open)d.close();d.remove()}pendingExit=null;savingExit=false;finishingExit=false;}
function requestExit(destination=null){
 if(!state.started){if(destination)location.assign(destination);return}
 if(pendingExit)return;
 pendingExit={destination};let d=document.createElement('dialog');d.id='rpg-exit-dialog';d.className='rpg-exit-dialog';d.setAttribute('aria-labelledby','rpg-exit-title');
 d.innerHTML='<div class="rpg-exit-inner"><p class="rpg-label">NEREIDA</p><h2 id="rpg-exit-title">'+e(CL('exitTitle'))+'</h2><p>'+e(CL(accountUid?'exitAccount':'exitGuest'))+'</p><p class="exit-status" role="status"></p><div class="rpg-exit-actions"><button type="button" class="rpg-btn primary" data-exit="save">'+e(CL(accountUid?'saveExit':'saveGoogle'))+'</button><button type="button" class="rpg-btn" data-exit="stay">'+e(CL('stay'))+'</button>'+(!accountUid?'<button type="button" class="rpg-btn rpg-exit-discard" data-exit="discard">'+e(CL('leaveUnsaved'))+'</button>':'')+'</div></div>';
 document.body.append(d);d.addEventListener('cancel',ev=>{ev.preventDefault();if(!loginBusy&&!finishingExit)closeExit()});d.addEventListener('click',async ev=>{const a=ev.target.closest('[data-exit]')?.dataset.exit;
  if(a==='stay'){if(!finishingExit&&!loginBusy)closeExit();return}
  if(a==='discard'){if(accountUid||savingExit||loginBusy)return;let target=pendingExit.destination;clearGuest();state=blank();closeExit();updateUnload();if(target){allowLeave=true;updateUnload();location.assign(target)}else render(true);return}
  if(a==='save'){if(savingExit||finishingExit||loginBusy)return;savingExit=true;setExitStatus(accountUid?'exitSync':'signingIn');
   if(accountUid){if(!cloudReadyState.dirty&&!cloudReadyState.syncing&&cloudReadyState.status==='synced'){await finishExit();return}const ok=await cloud.flush();if(!ok&&pendingExit){if(cloudReadyState.syncing||cloudReadyState.loading)return;savingExit=false;showExitError()}}
   else await beginLogin(true);
  }
 });
 d.showModal();refreshExitButtons();if(!cloudReadyState.ready)setExitStatus(cloudReadyState.loading?'loading':'unavailable');d.querySelector('[data-exit="stay"]').focus();
}
async function beginLogin(fromExit=false){
 if(!cloud||!cloudReadyState.ready||cloudReadyState.loading||cloudReadyState.user||loginBusy){if(fromExit){savingExit=false;showExitError()}return}
 loginIntent=true;loginBusy=true;refreshCloudUI();refreshExitButtons();
 const ok=await cloud.login();loginBusy=false;
 if(!ok&&!accountUid){loginIntent=false;if(fromExit&&pendingExit){savingExit=false;showExitError()}}
 refreshCloudUI();refreshExitButtons();
}
async function finishExit(){
 if(!pendingExit||!savingExit||finishingExit||!accountUid)return;
 finishingExit=true;const target=pendingExit.destination;setExitStatus('exitSync');
 if(target){closeExit();allowLeave=true;updateUnload();location.assign(target);return}
 const uid=accountUid,ok=await cloud.logout();
 if(ok){try{localStorage.removeItem(KEY+':account:'+uid)}catch{}closeExit();updateUnload()}
 else{finishingExit=false;savingExit=false;showExitError()}
}
document.addEventListener('click',ev=>{
 if(ev.defaultPrevented||ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||!shouldWarn())return;
 const a=ev.target.closest('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
 const u=new URL(a.href,location.href);if(!['http:','https:'].includes(u.protocol))return;
 if(u.origin===location.origin&&u.pathname===location.pathname&&u.search===location.search)return;
 ev.preventDefault();requestExit(u.href);
},true);

const button=(action,key,extra='')=>'<button type="button" class="rpg-btn '+extra+'" data-action="'+action+'">'+e(L(key))+'</button>';
const selected=()=>M.chapters[state.selected],npc=()=>team[state.selected];
function status(i){return state.records[i]?'complete':unlocked(i)?'ready':'locked'}
function portrait(){return '<div class="rpg-person"><div class="rpg-portrait">'+V.npc[npc()]()+'</div><div><strong>'+(npc()==='Lia'?'Maya':npc())+'</strong><span>LaSCI / Nereida</span></div></div>'}
function setPhase(phase){state.phase=phase;save();render(true)}
function go(i){if(!unlocked(i)||i<0||i>=N)return;const before=V.coords[state.selected];state.selected=i;state.phase='map';save();render(false);const avatar=root.querySelector('.rpg-hero-avatar');if(avatar){avatar.style.transition='none';avatar.style.left=before[0]+'%';avatar.style.top=before[1]+'%';requestAnimationFrame(()=>requestAnimationFrame(()=>{avatar.style.transition='';avatar.style.left=V.coords[i][0]+'%';avatar.style.top=V.coords[i][1]+'%'}))}}
function mapArt(interactive=true){const done=count(),pos=V.coords[state.selected],nodes=interactive?M.chapters.map((c,i)=>{const p=V.coords[i],s=status(i);return '<button type="button" data-node="'+i+'" class="rpg-node '+(state.selected===i?'selected ':'')+(s==='complete'?'done':'')+'" style="left:'+p[0]+'%;top:'+p[1]+'%" aria-label="'+e((i+1)+'. '+L('m_'+c.id)+' · '+L(s))+'" title="'+e(L('m_'+c.id))+'" '+(!unlocked(i)?'disabled':'')+'>'+(s==='complete'?'✓':i+1)+'</button>'}).join(''):'';
 return '<div class="rpg-map" aria-label="'+e(L('map'))+'">'+V.mapSVG(done)+nodes+(interactive?'<div class="rpg-hero-avatar" aria-hidden="true" style="left:'+pos[0]+'%;top:'+pos[1]+'%">'+V.avatar()+'</div>':'')+'</div>'}
function toolbar(){return '<div class="rpg-toolbar"><div class="rpg-utility"><div class="rpg-stats"><span class="rpg-stat"><b>'+count()+'/'+N+'</b> · ★ '+totalStars()+'</span><span id="rpg-mode" class="rpg-mode">'+e(accountUid?CL(['synced','syncing','pending'].includes(cloudReadyState.status)?cloudReadyState.status:'account'):CL('temporary'))+'</span></div>'+(!accountUid?'<div class="rpg-guest-save" id="rpg-guest-save">'+guestSaveHTML()+'</div>':'')+soundHTML()+'</div><div class="rpg-tools">'+button('map','map')+button('journal','journal')+'<button type="button" class="rpg-btn rpg-exit" data-action="exit">'+e(CL('exitGame'))+'</button></div></div><p class="rpg-sound-status" role="status">'+e(soundStatusHTML())+'</p><p class="rpg-save" id="rpg-save" '+(storageOK?'hidden':'')+'>'+e(CL('storageLimited'))+'</p>'}
function accountTools(){return state.started&&accountUid?'<details class="rpg-account"><summary>◉ '+e(CL('cloudTitle'))+'</summary><div id="rpg-cloud-panel">'+panelHTML()+'</div></details>':''}
function rankBlock(){return '<div id="rpg-ranking" class="rpg-rank-visible">'+rankingHTML()+'</div>'}
function onboard(){return '<div class="rpg-onboard"><div class="rpg-panel"><p class="rpg-label">2042 · NEREIDA</p><h2>'+e(L('title'))+'</h2><p>'+e(AD.t('intro',lang()))+'</p><h3 class="rpg-mode-title">'+e(CL('chooseMode'))+'</h3><div id="rpg-login-options">'+loginButtons()+'</div><p class="rpg-note">'+e(CL('guestNotice'))+'</p><div class="rpg-sound-guide">'+soundHTML(true)+'<p>'+e(CL('soundGuide'))+'</p><p class="rpg-sound-status" role="status">'+e(soundStatusHTML())+'</p></div>'+privacyHTML()+'</div><div class="rpg-onboard-side">'+rankBlock()+'<div class="rpg-panel rpg-onboard-art">'+mapArt(false)+'<div class="rpg-person"><div class="rpg-portrait">'+V.avatar()+'</div><div><strong>Leo</strong><span>LaSCI / Nereida</span></div></div></div></div></div>'}
function board(){let c=selected(),s=status(state.selected),all=count()===N;
 return (all?'<div class="rpg-panel rpg-final"><h2>'+e(L('success'))+'</h2><p>'+e(L('final'))+'</p></div>':'')+
 '<div class="rpg-board"><div class="rpg-panel rpg-map-panel"><div class="rpg-map-title"><h2>'+e(L('map'))+'</h2><span class="rpg-status-pill">'+count()+'/'+N+'</span></div>'+mapArt(true)+'<details class="rpg-locations"><summary>'+e(L('map'))+' · '+N+'</summary><div class="rpg-location-list">'+M.chapters.map((c,i)=>'<button type="button" class="rpg-loc '+(state.selected===i?'selected ':'')+(state.records[i]?'done':'')+'" data-node="'+i+'" '+(!unlocked(i)?'disabled':'')+'><b>'+String(i+1).padStart(2,'0')+(state.records[i]?' ✓':'')+'</b><span>'+e(L('m_'+c.id))+'</span></button>').join('')+'</div></details></div><aside class="rpg-panel"><p class="rpg-label">'+e(L('chapter'))+' '+String(state.selected+1).padStart(2,'0')+' / '+N+'</p><span class="rpg-status-pill">'+e(L(s))+'</span><h2 style="margin-top:9px">'+e(L('m_'+c.id))+'</h2>'+portrait()+'<div class="rpg-dialogue">'+e(L(c.id+'Brief'))+'</div><div class="rpg-topic">'+e(c.topic)+'</div>'+(state.records[state.selected]?'<p class="rpg-stars">'+('★'.repeat(state.records[state.selected].stars)+'☆'.repeat(3-state.records[state.selected].stars))+'</p>':'')+'<div class="rpg-actions">'+button(state.records[state.selected]?'redo':'mission',state.records[state.selected]?'redo':'travel','primary')+'</div></aside></div><p class="rpg-note">'+e(L('how'))+'</p>'}
function mission(){return '<div id="rpg-adventure"></div>'}
function debrief(){const rec=state.records[state.selected];if(!rec){state.phase='map';return board()}
 return '<div class="rpg-panel rpg-debrief '+(count()===N?'rpg-final':'')+'"><p class="rpg-label">'+e(L('chapter'))+' '+String(state.selected+1).padStart(2,'0')+'</p><h2>'+e(L('success'))+'</h2><div class="rpg-stars" aria-label="'+e(L('merit')+' '+rec.stars+'/3')+'">'+('★'.repeat(rec.stars)+'☆'.repeat(3-rec.stars))+'</div><p class="rpg-muted">'+e(L('merit'))+' · '+rec.stars+'/3 · +'+(100*rec.stars)+' XP</p>'+portrait()+'<p class="rpg-dialogue">'+e(L(selected().id+'Done'))+'</p>'+'<div class="adv-recovered"><b>◆ '+e(AD.t('transmission',lang()))+'</b><p>'+e(AD.get(AD.missions[state.selected].fragment,lang()))+'</p></div>'+(count()===N?'<p>'+e(L('final'))+'</p>':'')+'<div class="rpg-actions">'+button('map','back')+button('redo','redo')+'<button type="button" class="rpg-btn share" data-share-index="'+state.selected+'">'+e(window.FluidRPGShare.L('share'))+'</button>'+(state.selected<N-1?button('next','next','primary'):'')+'</div></div>'}
function notebook(){return '<div class="rpg-notebook"><details><summary>'+e(L('references'))+'</summary><ul><li>Çengel, Y. A.; Cimbala, J. M. <i>Fluid Mechanics: Fundamentals and Applications.</i> · hydrostatics, buoyancy, continuity, Bernoulli, Reynolds, pipes and pumps.</li><li>Colebrook (1939). <i>Turbulent flow in pipes, with particular reference to the transition region between smooth and rough pipe laws.</i></li><li>Williamson (1996). <i>Vortex Dynamics in the Cylinder Wake.</i> · <a href="laboratorio-vortices-esteiras.html">LaSCI CFD 2D</a>.</li><li>Brown &amp; Lawler (2003). <i>Sphere Drag and Settling Velocity Revisited.</i> · <a href="laboratorio-sedimentacao-particulas.html">LaSCI · 02</a>.</li><li>Oka et al. (2005); Oka &amp; Yoshida (2005). <i>Practical estimation of erosion damage caused by solid particle impact.</i> · <a href="laboratorio-erosao-particulas.html">LaSCI · 03</a>.</li><li>Taitel &amp; Dukler (1976). <i>A model for predicting flow regime transitions in horizontal and near horizontal gas-liquid flow.</i> · <a href="laboratorio-escoamentos-bifasicos.html">LaSCI · 01</a>.</li><li>Ergun (1952). <i>Fluid Flow Through Packed Columns.</i> · <a href="laboratorio-meios-porosos.html">LaSCI · 06</a>.</li><li>LeVeque, R. J. (2002). <i>Finite Volume Methods for Hyperbolic Problems.</i> · upwind, periodic scalar advection, exact translation of a Gaussian.</li></ul><p class="rpg-note">'+e(L('note'))+'</p></details></div>'}
function journal(){return '<section class="rpg-panel"><div class="rpg-quest-head"><h2>'+e(L('journal'))+'</h2>'+button('map','back')+'</div>'+M.chapters.map((c,i)=>'<div class="rpg-journal-entry"><div><b>'+String(i+1).padStart(2,'0')+' · '+e(L('m_'+c.id))+'</b><p class="rpg-muted">'+e(state.records[i]?L(c.id+'Done'):L(status(i)))+'</p>'+(state.records[i]?'<p class="adv-journal-fragment">'+e(AD.get(AD.missions[i].fragment,lang()))+'</p>':'')+'</div><span>'+ (state.records[i]?'★'.repeat(state.records[i].stars)+'☆'.repeat(3-state.records[i].stars):'—')+'</span>'+(state.records[i]?'<button type="button" class="rpg-btn rpg-share-journal share" data-share-index="'+i+'">'+e(window.FluidRPGShare.L('share'))+'</button>':'')+'</div>').join('')+'<p class="rpg-note">'+e(accountUid?CL('googleNote'):CL('guestNotice'))+'</p><div class="rpg-actions">'+(accountUid?deletionButtons():'<button type="button" class="rpg-btn" data-action="exit">'+e(CL('exitGame'))+'</button>')+'</div></section>'}
function render(scroll=false){if(disposeAdventure){disposeAdventure();disposeAdventure=null;}document.getElementById('rpg-subtitle').textContent=L('subtitle');document.getElementById('rpg-count-label').textContent=L('chapters');document.querySelector('.rpg-campaign').textContent=L('campaign');
 document.querySelector('.rpg').classList.toggle('rpg-in-mission',state.phase==='mission'&&state.started);
 const inMission=state.started&&state.phase==='mission';Music?.setScene(state.started&&(state.phase==='mission'||state.phase==='debrief')?state.selected:-1);
 root.innerHTML='<div class="rpg-game '+(inMission?'adv-playing':'')+'">'+(state.started?toolbar():'')+'<div aria-live="polite" class="rpg-toast" id="rpg-notice">'+e(notice?L(notice):'')+'</div>'+(state.started?(state.phase==='mission'?mission():state.phase==='debrief'?debrief():state.phase==='journal'?journal():board()):onboard())+(state.started?rankBlock()+privacyHTML():'')+accountTools()+notebook()+'</div>';
 if(state.started&&state.phase==='mission'){
 const index=state.selected;const el=document.getElementById('rpg-adventure');if(el)disposeAdventure=A.mount(el,{index,language:lang(),locale:loc(),data:state.adventure[index],save:d=>{state.adventure[index]=AD.clean(d,index);save()},complete:(p,r,attempts)=>{if(state.selected!==index||!r.ok)return;Music?.cue('success');state.params[index]=M.normalize(index,p);state.attempts[index]=Math.max(state.attempts[index]||0,attempts);const rec={params:state.params[index],stars:stars(r),attempts:Math.max(1,attempts)};if(!state.records[index]||rec.stars>=state.records[index].stars)state.records[index]=rec;setPhase('debrief');}});
 }
 refreshSoundUI();if(scroll)root.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
root.addEventListener('click',async ev=>{if(erasureBusy)return;if(ev.target.closest('[data-sound="toggle"]')){await Music?.toggle();refreshSoundUI();return}const cb=ev.target.closest('[data-cloud-action]');if(cb){const action=cb.dataset.cloudAction;if(!cloud)return;rankMessage='';if(action==='login')await beginLogin();else if(action==='logout'){requestExit()}else if(action==='sync'){await cloud.flush()}else if(action==='refresh'){if(Date.now()-rankLastRefresh>30000){rankLastRefresh=Date.now();await cloud.refresh();}}else if(action==='publish'){let alias=document.getElementById('rpg-rank-alias')?.value.trim(),ok=document.getElementById('rpg-rank-consent')?.checked;if(!C.aliasOK(alias)||!ok){rankMessage='rankInvalid';refreshCloudUI();return;}rankMessage=await cloud.publish(alias)?'rankJoined':'rankFailed';refreshCloudUI();}else if(action==='unpublish'){rankMessage=await cloud.unpublish()?'rankRemoved':'rankFailed';refreshCloudUI();}else if(action==='erase'||action==='eraseIdentity'){
 if(erasureBusy||!cloudReadyState.connected||cloudReadyState.syncing||cloudReadyState.loading)return;
 const identity=action==='eraseIdentity';if(!confirm(CL(identity?'eraseIdentityConfirm':'eraseConfirm')))return;
 erasureBusy=true;root.inert=true;updateUnload();
 try{const result=await cloud.erase(identity);alert(CL(result.ok?(identity?'identityErased':'dataErased'):result.reason==='identity'?'identityFailed':result.reason==='signout'?'signoutFailed':'eraseFailed'))}
 finally{erasureBusy=false;root.inert=false;refreshCloudUI();updateUnload()}
 }return;}const share=ev.target.closest('[data-share-index]');if(share){const i=Number(share.dataset.shareIndex),r=state.records[i];if(r)window.FluidRPGShare.open({index:i,stars:r.stars,count:count(),name:accountUid&&cloudReadyState.rankProfile?.enabled?cloudReadyState.rankProfile.alias:''});return}const n=ev.target.closest('[data-node]');if(n){go(Number(n.dataset.node));return}const b=ev.target.closest('[data-action]');if(!b)return;const a=b.dataset.action;
 if(a==='start'){if(accountUid||loginBusy)return;state=blank();state.name='Leo';state.started=true;save();render(true)}
 else if(a==='exit'){requestExit()}
 else if(a==='map'||a==='journal'){setPhase(a)}
 else if(a==='mission'||a==='redo'){state.phase='mission';if(a==='redo'&&state.records[state.selected])state.adventure[state.selected]={...AD.clean(null,state.selected),generation:Date.now()};if(!state.params[state.selected])state.params[state.selected]=M.defaults(state.selected);save();render(true)}
 else if(a==='next'){if(state.selected<N-1&&unlocked(state.selected+1)){state.selected++;setPhase('map')}}

});
root.addEventListener('keydown',ev=>{if(ev.target.matches('.rpg-node')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();let step=['ArrowRight','ArrowDown'].includes(ev.key)?1:-1,i=Math.max(0,Math.min(count(),N-1,Number(ev.target.dataset.node)+step));go(i);root.querySelector('.rpg-node[data-node="'+i+'"]')?.focus()}});
Music?.subscribe(refreshSoundUI);window.addEventListener('lasci-language',()=>render(false));render(false);
if(C?.configured){
 cloud=C.create({language:()=>lang(),validate:validated,getState:()=>state,status:realSyncStatus,
 signedOut:()=>{if(accountUid){accountUid=null;loginIntent=false;state=readGuest()||blank();render(false);updateUnload()}},
 signedIn:(uid,remote,opts={})=>{let guest=(!accountUid?state:null)?.started?state:readGuest();const explicit=loginIntent;accountUid=uid;let cached=readAccount();
 // Remote absence may mean erasure on another device. Never restore an old
 // authenticated cache when the server explicitly has no record. Offline
 // access, by contrast, does not establish deletion.
 if(!opts.offline&&opts.remoteExists===false){cached=null;try{localStorage.removeItem(cacheKey())}catch{}
  if(guestTransferUid===uid){clearGuest();guest=null;}
 }
 let merged=C.mergeProgress(cached,remote,validated);
 if(guest?.started&&((guestTransferUid===uid)||(explicit&&confirm(CL('mergeGuest'))))){merged=C.mergeProgress(guest,merged,validated);guestTransferUid=uid;try{sessionStorage.setItem(TRANSFER,uid)}catch{}}
 loginIntent=false;state=merged||blank();if(!state.started){state.started=true;state.name='Leo';state.time=Date.now();}
 storeLocal();render(false);updateUnload();return state;},
 applyMerged:m=>{if(!m||!accountUid)return;const before=JSON.stringify({name:state.name,phase:state.phase,selected:state.selected,records:state.records,adventure:state.adventure});state=m;storeLocal();const after=JSON.stringify({name:state.name,phase:state.phase,selected:state.selected,records:state.records,adventure:state.adventure});if(before!==after)render(false);},
 remoteReset:()=>{alert(CL('remoteReset'))},
 erased:uid=>{try{localStorage.removeItem(KEY+':account:'+uid)}catch{}if(guestTransferUid===uid)clearGuest();state=blank();render(true);updateUnload()}
 });cloud.initialize();
}else{cloudReadyState={...cloudReadyState,loading:false,failed:true,status:'unavailable'};rankState='unavailable';refreshCloudUI();}

})();
