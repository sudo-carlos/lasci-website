/* Test-only adapter: uses real merge/score logic, never connects to Firebase. */
(function(){
 const real=window.NereidaCloud;
 let rows=[],remote=null,profile={enabled:false,alias:''},mode='success',uid='qa-nereida-test-20261226',state=null,hook=null,user=false,dirty=false,syncing=false,version=0;
 const status=(s)=>hook.status({ready:true,failed:false,user,loading:false,syncing,dirty,rankProfile:profile,rows,status:s});
 const stub={...real,configured:true,create(h){hook=h;return {initialize(){status('guest')},queue(s){state=structuredClone(s);dirty=true;status('pending');},async flush(change){if(!user)return false;if(mode==='offline'){dirty=true;status('offline');return false}syncing=true;status('syncing');await Promise.resolve();remote=real.mergeProgress(state||hook.getState(),remote,hook.validate);if(change)profile=change;dirty=false;syncing=false;version++;hook.applyMerged(remote);status('synced');return true;},async login(){if(mode==='cancel'){status('guest');return false}if(mode==='fail'){status('loginError');return false}user=true;status('loading');state=hook.signedIn(uid,remote);dirty=true;status('pending');if(mode==='offline'){status('offline');return true}await this.flush();return true;},async logout(){if(dirty&&!(await this.flush()))return false;user=false;hook.signedOut();status('guest');return true;},async refresh(){status('rank')},async publish(alias){return this.flush({enabled:true,alias})},async unpublish(){return this.flush({enabled:false,alias:''})},async erase(){remote=null;hook.erased();status('synced');return true}}}};
 window.NereidaCloud=stub;
 window.__qaCloud={setRows:v=>{rows=v;status('rank')},mode:v=>{mode=v},get:()=>({remote,version,user,dirty,profile,uid}),setRemote:v=>{remote=v}};
 const orig=window.setTimeout.bind(window);window.setTimeout=(cb,ms,...a)=>orig(cb,ms===120?1:ms,...a);
 // Reduce continuous graphics work during mass layout checks; scene is still painted.
 const mm=window.matchMedia.bind(window);window.matchMedia=q=>q==='(prefers-reduced-motion: reduce)'?{matches:true,media:q,addEventListener(){},removeEventListener(){}}:mm(q);
})();
