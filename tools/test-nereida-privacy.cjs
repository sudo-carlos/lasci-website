const assert=require('node:assert/strict');
global.NEREIDA_FIREBASE_CONFIG={apiKey:'mock',authDomain:'mock',projectId:'mock',appId:'mock',databaseURL:'mock'};
const C=require(require('node:fs').existsSync(require('node:path').join(__dirname,'../dist/fluid-rpg-cloud.js'))?'../dist/fluid-rpg-cloud.js':'../fluid-rpg-cloud.js');
const uid='mock-user',rankId='a9f2ff10-2a23-456a-abac-6af7bf7696ce',state={version:1,started:true,records:{0:{stars:2}},adventure:{},params:{},attempts:{},time:1};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const snap=v=>({exists:()=>v!=null,val:()=>v,forEach:()=>{}});
async function fixture(opts={}){
 const user={uid},auth={currentUser:user},events=[],db={};
 const paths={['saves/'+uid]:{version:1,saveJson:JSON.stringify(state),revision:1,rankId,rankEnabled:true,rankAlias:'Alias',chapters:1,stars:2},['owners/'+rankId]:uid,['leaderboard/'+rankId]:{alias:'Alias'}};
 let callback,status,erased=false,resolveRemove;let barrier=opts.barrier?new Promise(r=>resolveRemove=r):null;
 const A={getAuth:()=>auth,setPersistence:async()=>{},browserSessionPersistence:'mock',
 onAuthStateChanged:(a,cb)=>{callback=cb;cb(user)},GoogleAuthProvider:function(){this.setCustomParameters=()=>{}},
 reauthenticateWithPopup:async u=>{events.push('reauth');assert.equal(u,user);if(opts.reauthFail)throw Error('cancel')},
 deleteUser:async u=>{events.push('deleteIdentity');assert.equal(u,user);if(opts.identityFail)throw Error('denied');auth.currentUser=null;await callback(null)},
 signOut:async()=>{events.push('signout');auth.currentUser=null;await callback(null)}};
 const F={getDatabase:()=>db,ref:(_,p='')=>p,query:p=>p,orderByChild:x=>x,limitToLast:x=>x,serverTimestamp:()=>1,onValue:(p,cb)=>cb(snap(!opts.offline)),
 get:async p=>snap(paths[p]),update:async(p,patch)=>{assert.equal(p,'');events.push({patch});if(opts.fail)throw Error('rule denied');if(barrier)await barrier;for(const [k,v] of Object.entries(patch)){if(v===null)delete paths[k];else paths[k]=v}}};
 const c=C.create({language:()=> 'en',validate:x=>x,getState:()=>state,signedIn:async()=>null,
 status:x=>status=x,erased:x=>{assert.equal(x,uid);erased=true;events.push('cleared')}},[{initializeApp:()=>({})},A,F]);
 await c.initialize();await sleep(0);
 return {c,events,paths,get erased(){return erased},get status(){return status},resolveRemove};
}
(async()=>{
 let f=await fixture({barrier:true});
 f.c.queue(state,true);
 const doing=f.c.erase();
 await sleep(10);
 f.c.queue({...state,time:9},true);
 assert.equal(await f.c.flush(),false);
 assert.equal((await f.c.erase()).ok,false);
 f.resolveRemove();
 assert.deepEqual(await doing,{ok:true,identityRemoved:false});
 await sleep(70);
 assert.equal(f.events.filter(e=>e.patch).length,1);
 assert.deepEqual(f.events[0].patch,{['saves/'+uid]:null,['owners/'+rankId]:null,['leaderboard/'+rankId]:null});
 assert(f.erased);assert.deepEqual(Object.keys(f.paths),[]);
 f=await fixture();assert.deepEqual(await f.c.erase(true),{ok:true,identityRemoved:true});
 assert.equal(f.events[0],'reauth');assert.equal(f.events[2],'cleared');assert.equal(f.events[3],'deleteIdentity');
 f=await fixture({reauthFail:true});assert.equal((await f.c.erase(true)).ok,false);assert.equal(f.events.length,1);assert.equal(f.erased,false);
 f=await fixture({identityFail:true});let r=await f.c.erase(true);assert.equal(r.reason,'identity');assert.equal(r.dataRemoved,true);assert(f.erased);assert.equal(Object.keys(f.paths).length,0);
 f=await fixture({fail:true});r=await f.c.erase();assert.equal(r.ok,false);assert.equal(f.erased,false);assert.equal(Object.keys(f.paths).length,3);
 f=await fixture({offline:true});r=await f.c.erase();assert.equal(r.ok,false);assert.equal(f.events.length,0);
 f=await fixture();delete f.paths['saves/'+uid];delete f.paths['owners/'+rankId];delete f.paths['leaderboard/'+rankId];
 f.c.queue({...state,time:500},true);assert.equal(await f.c.flush(),false);assert(f.erased);assert.equal(f.events.filter(e=>e.patch).length,0);
 f=await fixture();f.paths['saves/'+uid]={...f.paths['saves/'+uid],rankId:'b9f2ff10-2a23-456a-abac-6af7bf7696ce'};
 f.c.queue({...state,time:500},true);assert.equal(await f.c.flush(),false);assert(f.erased);assert.equal(f.events.filter(e=>e.patch).length,0);
 console.log('PASS: eight scenarios (atomic own paths, race guard, identity deletion, cancelled re-authentication, partial identity failure, denied DB write, offline, remote absence/replacement guards)');
})().catch(e=>{console.error(e);process.exitCode=1});
