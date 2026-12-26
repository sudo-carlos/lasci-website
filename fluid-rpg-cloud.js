/* Optional account sync and recreational leaderboard. Firebase Spark, no analytics.
   This script initializes only when the owner has provided a public web app config. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.NereidaCloud=api;})(typeof globalThis==='undefined'?this:globalThis,root=>{
'use strict';
const LIMIT=15,SDK='https://www.gstatic.com/firebasejs/13.5.1/';
const config=root.NEREIDA_FIREBASE_CONFIG||null,validConfig=!!(config&&config.apiKey&&config.authDomain&&config.projectId&&config.appId&&config.databaseURL);
const clone=x=>JSON.parse(JSON.stringify(x));
function mergeProgress(local,remote,validate){const a=validate(local),b=validate(remote);if(!a)return b;if(!b)return a;const newer=Number(a.time)>=Number(b.time)?a:b,other=newer===a?b:a,merged=clone(newer);
 merged.records={};for(let i=0;i<12;i++){let x=a.records[i],y=b.records[i];if(!x&&!y)break;merged.records[i]=!x?y:!y?x:x.stars>y.stars?x:y.stars>x.stars?y:newer.records[i]||x;}
 merged.params={...other.params,...newer.params};merged.adventure={};for(let i=0;i<12;i++){const x=newer.adventure?.[i],y=other.adventure?.[i];if(!x&&!y)continue;if(!x||!y){merged.adventure[i]=x||y;continue;}if((x.generation||0)!==(y.generation||0)){merged.adventure[i]=(x.generation||0)>(y.generation||0)?x:y;continue;}merged.adventure[i]={...y,...x,seen:[...new Set([...(y.seen||[]),...(x.seen||[])])],calibrated:x.calibrated||y.calibrated,stock:x.stock||y.stock,choices:{...y.choices,...x.choices},attempts:Math.max(x.attempts||0,y.attempts||0),calAttempts:Math.max(x.calAttempts||0,y.calAttempts||0)};}merged.attempts={};for(let i=0;i<12;i++)merged.attempts[i]=Math.max(a.attempts?.[i]||0,b.attempts?.[i]||0);
 merged.started=a.started||b.started;merged.name=newer.name||other.name;merged.time=Math.max(a.time||0,b.time||0);let n=Object.keys(merged.records).length;
 if(!merged.started&&n)merged.started=true;if(merged.selected>n)merged.selected=Math.min(n,11);if(!merged.records[merged.selected]&&merged.phase==='debrief')merged.phase='map';
 return validate(merged);
}
function score(state){let chapters=Object.values(state?.records||{}).length,stars=Object.values(state?.records||{}).reduce((s,r)=>s+Number(r.stars||0),0);return{chapters,stars,score:chapters*100+stars}}
function aliasOK(s){return typeof s==='string'&&s.trim().length>=3&&s.trim().length<=24&&/^[\p{L}\p{N} _-]+$/u.test(s.trim())}
function publicRow(s){return{alias:s.rankAlias,chapters:s.chapters,stars:s.stars,score:s.chapters*100+s.stars}}
function normalizeRemote(doc,validate){if(!doc||doc.version!==1||typeof doc.saveJson!=='string'||doc.saveJson.length>100000)return null;try{return validate(JSON.parse(doc.saveJson))}catch{return null}}
function create(hooks,injectedSDK=null){let app,auth,db,A,F,ready=false,failed=false,current=null,rankProfile={enabled:false,alias:''},rows=[],timer=null,pending=null,syncing=false,dirty=false,queueVersion=0,initialized=false,loading=false,lastCloud=null,epoch=0,connected=false,erasing=false,blockedUid=null,lastStatus='loading',remoteUnknown=false;
 function update(status){lastStatus=status;hooks.status?.({ready,failed,user:!!current,loading,syncing,erasing,dirty,connected,rankProfile:{...rankProfile},rows:[...rows],status});}
 async function initialize(){if(initialized||!validConfig)return;initialized=true;loading=true;update('loading');try{
 const [appSdk,authSdk,fireSdk]=(injectedSDK||await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-database.js')]));A=authSdk;F=fireSdk;app=appSdk.initializeApp(config,'nereida');auth=A.getAuth(app);await A.setPersistence(auth,A.browserSessionPersistence);auth.languageCode=hooks.language();db=F.getDatabase(app);ready=true;loading=true;update('loading');F.onValue(F.ref(db,'.info/connected'),snap=>{connected=snap.val()===true;if(connected&&dirty&&current&&!syncing&&!loading)queue(hooks.getState(),true);else update(lastStatus);});
 A.onAuthStateChanged(auth,async user=>{const stamp=++epoch;clearTimeout(timer);syncing=false;pending=null;dirty=false;lastCloud=null;remoteUnknown=false;rankProfile={enabled:false,alias:''};current=user||null;if(!user){blockedUid=null;}if(!user){loading=false;hooks.signedOut?.();update('guest');return;}
 loading=true;update('loading');try{const ds=await F.get(saveRef(user.uid));if(stamp!==epoch||current?.uid!==user.uid)return;
 let raw=ds.exists()?ds.val():null;lastCloud=raw;rankProfile={enabled:!!raw?.rankEnabled,alias:raw?.rankAlias||''};const remote=normalizeRemote(raw,hooks.validate);let chosen=await hooks.signedIn(user.uid,remote,{remoteExists:!!raw});if(stamp!==epoch)return;loading=false;
 if(chosen)queue(chosen,true);else update('synced');await refresh();}catch(err){if(stamp!==epoch)return;loading=false;remoteUnknown=true;const recovered=await hooks.signedIn(user.uid,null,{offline:true});if(stamp!==epoch)return;if(recovered?.started){pending=clone(recovered);dirty=true;queueVersion++;}update('offline');if(connected&&dirty)queue(recovered);}
 });
 await refresh();
 }catch(err){ready=false;failed=true;loading=false;update('unavailable');}}
 const saveRef=uid=>F.ref(db,'saves/'+uid);
 const id=()=>root.crypto?.randomUUID?.()||Array.from(root.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 async function refresh(){if(!ready)return;try{
 let q=F.query(F.ref(db,'leaderboard'),F.orderByChild('score'),F.limitToLast(LIMIT)),snap=await F.get(q),data=[];snap.forEach(x=>{data.push(x.val())});
 rows=data.reverse().filter(x=>aliasOK(x.alias)&&Number.isInteger(x.chapters)&&x.chapters>=1&&x.chapters<=12&&Number.isInteger(x.stars)&&x.stars>=x.chapters&&x.stars<=x.chapters*3&&x.score===x.chapters*100+x.stars).map(x=>({alias:x.alias,chapters:x.chapters,stars:x.stars,score:x.score}));update('rank');
 }catch(err){update('rankUnavailable');}}
 function queue(state,immediate=false){if(!current||!ready||loading||erasing||blockedUid===current.uid||!state)return;pending=clone(state);queueVersion++;dirty=true;clearTimeout(timer);timer=setTimeout(()=>flush(),immediate?50:4500);update('pending');}
 async function flush(profileChange=null){if(!current||!ready||loading||erasing||blockedUid===current.uid)return false;if(!connected){update('offline');return false;}if(syncing){if(profileChange){return false;}return false;}
 const uid=current.uid,ticket=epoch,local=hooks.validate(pending||hooks.getState());if(!local)return false;
 const seq=queueVersion;clearTimeout(timer);syncing=true;update('syncing');
 try{
 let outcome=null;for(let retry=0;retry<2;retry++){
   const privateSnap=await F.get(saveRef(uid));const raw=privateSnap.exists()?privateSnap.val():null,remote=normalizeRemote(raw,hooks.validate);
   if(epoch!==ticket||current?.uid!==uid)return false;
   // An absent or replaced cloud save after an earlier authenticated read is
   // treated as remote deletion/recreation. Do not republish stale progress
   // from this device, including when the first read was offline.
   if((lastCloud&&(!raw||raw.rankId!==lastCloud.rankId))||(remoteUnknown&&!raw)){
    blockedUid=uid;pending=null;dirty=false;rankProfile={enabled:false,alias:''};lastCloud=null;remoteUnknown=false;queueVersion++;
    hooks.erased?.(uid);try{await A.signOut(auth)}catch{};hooks.remoteReset?.();return false;
   }
   remoteUnknown=false;
   const merged=mergeProgress(local,remote,hooks.validate);if(!merged)throw Error('invalid save');
   const summary=score(merged),rankId=raw?.rankId||id(),rankEnabled=profileChange?profileChange.enabled:!!raw?.rankEnabled,rankAlias=rankEnabled?(profileChange?.alias||raw?.rankAlias||''):'';
   if(rankEnabled&&(!aliasOK(rankAlias)||summary.chapters<1))throw Error('invalid leaderboard profile');
   const version=Number(raw?.revision||0)+1,now=F.serverTimestamp(),v={version:1,saveJson:JSON.stringify(merged),revision:version,updatedAt:now,rankId,rankEnabled,rankAlias,chapters:summary.chapters,stars:summary.stars};
   const changed=rankEnabled!==!!raw?.rankEnabled||rankAlias!==(raw?.rankAlias||'')||summary.chapters!==raw?.chapters||summary.stars!==raw?.stars;
   const patch={['saves/'+uid]:v};if(!raw)patch['owners/'+rankId]=uid;
   if(rankEnabled&&(changed||!raw))patch['leaderboard/'+rankId]={...publicRow(v),updatedAt:now};
   else if(raw?.rankEnabled&&!rankEnabled)patch['leaderboard/'+rankId]=null;
   try{await F.update(F.ref(db),patch);outcome={state:merged,profile:{enabled:rankEnabled,alias:rankAlias},changed,raw:v};break}catch(err){if(retry===1)throw err;const newer=await F.get(saveRef(uid));if((newer.val()?.revision||0)===(raw?.revision||0))throw err;}
 }
 if(!outcome)throw Error('sync conflict');
 if(epoch!==ticket||current?.uid!==uid)return false;
 lastCloud=outcome.raw;rankProfile=outcome.profile;
 const latest=hooks.validate(hooks.getState()),merged=mergeProgress(latest,outcome.state,hooks.validate);hooks.applyMerged?.(merged);
 if(queueVersion===seq){pending=null;dirty=false}else{pending=merged;dirty=true;clearTimeout(timer);timer=setTimeout(()=>flush(),4500)}
 syncing=false;update(dirty?'pending':'synced');if(outcome.changed||profileChange)refresh();return true;
 }catch(err){if(epoch===ticket){syncing=false;dirty=true;update('syncError');}return false;}finally{if(epoch===ticket)syncing=false;}}
 async function login(){if(!ready||loading||current)return false;try{const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});auth.languageCode=hooks.language();await A.signInWithPopup(auth,provider);return true;}catch(err){update(err?.code==='auth/popup-closed-by-user'||err?.code==='auth/cancelled-popup-request'?'guest':'loginError');return false}}
 async function logout(){if(!ready||!current||erasing)return false;if(dirty||syncing){if(syncing)return false;if(!await flush())return false;}try{await A.signOut(auth);return true}catch{return false}}
 async function publish(alias){if(!current||!aliasOK(alias)||score(hooks.getState()).chapters<1)return false;clearTimeout(timer);return flush({enabled:true,alias:alias.trim()})}
 async function unpublish(){if(!current)return false;clearTimeout(timer);return flush({enabled:false,alias:''})}
 // Delete only the authenticated user's data. Atomic database update precedes
 // optional deletion of the Firebase Auth identity; never deletes a Google account.
 async function erase(deleteIdentity=false){
  if(!current||!ready||loading||syncing||erasing||!connected)return {ok:false,reason:'busy'};
  const user=current,uid=user.uid,stamp=epoch;erasing=true;clearTimeout(timer);update('erasing');
  let removed=false;
  try{
   if(deleteIdentity){
    const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
    await A.reauthenticateWithPopup(user,provider);
   }
   if(stamp!==epoch||current?.uid!==uid)throw Error('auth changed');
   const old=await F.get(saveRef(uid));
   if(stamp!==epoch||current?.uid!==uid)throw Error('auth changed');
   if(old.exists()){
    const d=old.val();
    if(typeof d.rankId!=='string'||!/^[a-z0-9-]{16,80}$/i.test(d.rankId))throw Error('invalid rank ID');
    const patch={['saves/'+uid]:null,['owners/'+d.rankId]:null};
    if(d.rankEnabled)patch['leaderboard/'+d.rankId]=null;
    await F.update(F.ref(db),patch);
   }
   removed=true;blockedUid=uid;pending=null;dirty=false;rankProfile={enabled:false,alias:''};lastCloud=null;queueVersion++;
   hooks.erased?.(uid);
   if(deleteIdentity){
    try{await A.deleteUser(user);}catch{
     try{await A.signOut(auth);}catch{}
     refresh();return {ok:false,reason:'identity',dataRemoved:true};
    }
   }
   try{if(auth.currentUser?.uid===uid)await A.signOut(auth);}catch{
    refresh();return {ok:false,reason:'signout',dataRemoved:true};
   }
   refresh();return {ok:true,identityRemoved:deleteIdentity};
  }catch{
   if(stamp===epoch&&!removed){update('eraseFailed');if(dirty&&!blockedUid){timer=setTimeout(()=>flush(),4500);}}
   return {ok:false,reason:'failed',dataRemoved:removed};
  }finally{erasing=false;if(current?.uid===uid)update(removed?'erasedSignedIn':'eraseFailed');else update('guest');}
 }

 return{initialize,queue,flush,login,logout,publish,unpublish,erase,refresh,configured:validConfig};
}
return{create,mergeProgress,score,aliasOK,publicRow,normalizeRemote,configured:validConfig};
});
