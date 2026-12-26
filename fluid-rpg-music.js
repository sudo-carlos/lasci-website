/* NEREIDA: original, sample-free chiptune score.
   Original notes, rhythm, synthesis and percussion authored for LaSCI.
   No external music, recordings, samples or game soundtracks are used.
   Audio remains off until explicitly enabled by the player. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.NereidaMusic=api;})(typeof globalThis==='undefined'?this:globalThis,root=>{
'use strict';
const MODES={
 major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],
 dorian:[0,2,3,5,7,9,10],mixolydian:[0,2,4,5,7,9,10]
};
// Each row is a separately composed eight-bar motif. Eight more bars vary
// its harmony, orchestration and ending. A dash leaves breathing room.
const score=(title,bpm,root,mode,chords,melody,style)=>({title,bpm,root,mode,chords,melody:melody.split('/').map(b=>b.trim().split(/\s+/).map(x=>x==='-'?null:Number(x))),style});
const tracks=[
 score('Harbor lights',88,50,'dorian',[0,3,5,4,0,3,6,4],
  '2 - 4 5 - 4 2 - / 1 3 - 4 3 - 1 0 / 3 - 5 7 6 - 5 3 / 2 1 - 4 - 2 1 - / 2 4 - 5 7 - 4 2 / 3 - 1 3 - 4 6 - / 5 3 2 - 4 - 2 1 / 1 - 2 - 0 - - -','harbor'),
 score('Pressure gate',90,45,'minor',[0,5,3,4,0,6,5,4],
  '0 - 2 - 4 2 1 - / 3 5 - 4 - 2 3 - / 1 - 3 4 - 3 1 0 / 2 - 1 4 - 2 - - / 0 2 - 4 5 - 4 2 / 3 - 5 6 4 - 3 1 / 2 3 - 5 - 2 1 - / 4 - 2 1 - 0 - -','deep'),
 score('Floating lanterns',102,48,'major',[0,4,5,3,0,2,3,4],
  '0 2 - 4 5 - 4 2 / 4 - 2 1 - 3 4 - / 5 7 6 - 4 2 - 5 / 3 - 2 4 3 - 1 - / 0 4 2 - 5 6 - 4 / 2 - 4 5 - 2 3 4 / 3 5 - 4 2 - 1 3 / 4 - 3 1 - 0 - -','float'),
 score('The narrowing',106,52,'dorian',[0,2,3,4,0,5,3,4],
  '2 4 6 - 5 - 4 2 / 4 3 - 5 7 - 3 2 / 3 - 4 6 - 8 6 4 / 5 4 - 3 1 - 2 - / 2 6 4 - 5 7 - 5 / 3 5 - 6 4 - 2 1 / 4 - 6 8 7 - 5 3 / 4 2 1 - 0 - - -','tech'),
 score('Transition corridor',116,47,'mixolydian',[0,6,3,4,0,3,6,4],
  '0 0 2 4 - 3 2 - / 6 4 - 2 3 5 - 4 / 3 3 5 6 5 - 3 2 / 4 2 3 - 1 2 - 4 / 0 2 4 6 - 4 3 2 / 3 5 - 6 7 5 - 3 / 2 6 5 4 - 2 3 - / 4 - 2 1 0 - - -','motion'),
 score('Along the conduit',84,43,'minor',[0,3,6,4,0,5,3,4],
  '0 - - 2 4 - 3 2 / 3 - 5 - 4 3 - 1 / 2 - 4 6 - 5 3 - / 4 - 1 2 - 4 - - / 0 - 2 3 4 - 2 - / 3 5 - 4 - 6 5 3 / 2 - 3 5 4 - 2 1 / 4 - 2 - 0 - - -','deep'),
 score('Power returns',112,50,'major',[0,5,3,4,0,2,5,4],
  '0 2 4 - 2 4 7 - / 5 4 2 - 5 - 6 4 / 3 5 7 - 6 5 3 - / 4 - 2 4 6 - 4 2 / 0 2 4 7 6 - 4 2 / 2 4 5 - 6 4 2 - / 5 7 9 - 7 5 4 2 / 4 2 - 1 0 - - -','drive'),
 score('Alternating eddies',100,48,'dorian',[0,4,3,5,0,4,6,3],
  '2 - 4 6 - 5 3 1 / 1 4 - 5 7 - 6 4 / 3 5 4 - 6 5 - 3 / 5 - 3 4 2 - 1 - / 2 4 - 6 8 - 6 4 / 4 - 7 6 - 5 3 1 / 2 4 6 - 7 5 - 3 / 3 - 2 1 - 0 - -','swirl'),
 score('Slow settling',77,46,'major',[0,3,5,4,0,2,3,4],
  '4 - 2 - 0 - 1 2 / 3 - - 5 - 4 3 - / 5 - 4 - 2 1 - 0 / 4 - 3 2 - 1 - - / 4 - 5 6 - 4 2 0 / 2 - 4 - 3 2 1 - / 3 - 5 4 - 2 - 1 / 1 - 2 - 0 - - -','gentle'),
 score('A grain of sand',104,44,'minor',[0,6,5,4,0,3,6,4],
  '0 2 - 3 1 - 2 4 / 2 - 4 5 - 3 2 - / 3 5 6 - 4 3 - 1 / 4 - 2 1 4 - 2 - / 0 3 2 - 4 5 - 3 / 3 - 5 7 6 - 4 2 / 2 4 - 6 5 - 3 1 / 4 - 2 1 - 0 - -','tech'),
 score('Between phases',108,51,'mixolydian',[0,3,4,6,0,3,5,4],
  '0 2 4 - 7 5 - 4 / 3 - 5 6 4 - 3 2 / 4 6 - 7 5 4 - 2 / 2 - 4 6 3 - 2 1 / 0 - 4 5 7 6 - 4 / 3 5 7 - 6 - 4 3 / 5 - 4 2 3 5 - 4 / 4 2 1 - 0 - - -','float'),
 score('Paths through stone',82,49,'dorian',[0,5,3,4,0,6,3,4],
  '0 - 3 - 5 4 - 2 / 3 - 5 - 6 5 3 - / 1 3 - 4 - 3 2 1 / 4 - 2 - 1 4 - - / 0 - 2 4 - 6 5 3 / 2 - 4 - 5 3 - 1 / 3 5 - 7 5 - 3 2 / 4 - 2 1 - 0 - -','gentle'),
 score('The last calculation',120,50,'major',[0,3,5,4,0,2,3,4],
  '2 4 5 7 - 6 4 2 / 3 5 - 7 8 - 6 4 / 5 7 9 - 8 6 5 3 / 4 6 - 8 6 - 4 2 / 0 2 4 7 6 4 - 2 / 2 4 6 - 7 5 3 - / 3 5 7 9 - 8 6 4 / 4 2 - 1 0 - - -','finale')
];
const settings={
 harbor:{swing:.03,pulse:.7,bass:.75,arp:.68,drums:.45},
 deep:{swing:0,pulse:.68,bass:1,arp:.48,drums:.5},
 float:{swing:.09,pulse:.62,bass:.78,arp:.82,drums:.55},
 tech:{swing:0,pulse:.9,bass:.9,arp:.8,drums:.7},
 motion:{swing:0,pulse:1,bass:.9,arp:.88,drums:.82},
 drive:{swing:.015,pulse:.95,bass:1,arp:.82,drums:.8},
 swirl:{swing:.055,pulse:.78,bass:.8,arp:1,drums:.58},
 gentle:{swing:.035,pulse:.48,bass:.65,arp:.6,drums:.32},
 finale:{swing:0,pulse:.95,bass:.97,arp:1,drums:.87}
};
const midi=(d,t,oct=0)=>t.root+12*oct+12*Math.floor(d/7)+MODES[t.mode][(d%7+7)%7],freq=n=>440*Math.pow(2,(n-69)/12);
function getTrack(scene){return tracks[Math.max(0,Math.min(tracks.length-1,Number.isInteger(scene)?scene+1:0))]}
function arrangement(scene){
 const t=getTrack(scene),p=settings[t.style],beat=60/t.bpm,total=64,events=[];
 const add=(kind,b,d,n,v,pan=0)=>{if(b<total-.035&&d>0)events.push({kind,start:b*beat,duration:Math.min(d,total-b-.035)*beat,midi:n,velocity:v,pan})};
 const swing=j=>j*.5+(j%2?p.swing:0);
 for(let bar=0;bar<16;bar++){
  const bi=bar%8,section=bar>=8,base=bar*4,ch=t.chords[bi],notes=t.melody[bi];
  // Triangle bass and soft arpeggio. Alternate inversions in the second section.
  const bass=section&&bi%4===2?[ch,ch+4,ch,ch+2]:[ch,ch,ch+4,ch];
  [0,1.5,2,3.25].forEach((b,j)=>add('bass',base+b,j===0?.85:.57,midi(bass[j],t,-1),.085*p.bass));
  let arp=[ch,ch+2,ch+4,ch+7,ch+4,ch+2,ch+4,ch+2];
  if(section)arp=[ch+4,ch+7,ch+2,ch+4,ch+9,ch+4,ch+2,ch+7];
  arp.forEach((d,j)=>{if((t.style==='gentle'||t.style==='deep')&&j%2===1&&!(section&&bi%3===0))return;add('arp',base+swing(j),.33,midi(d,t,1),.024*p.arp,j%2?.36:-.36)});
  // Long quiet chord tones create a 16-bit console color beneath the square lead.
  if(bi%2===0||section){add('pad',base,.9,midi(ch+2,t,1),.019,-.4);add('pad',base+2,1.35,midi(ch+4,t,1),.017,.4)}
  for(let j=0;j<8;j++){
   let d=notes[j];if(d===null)continue;
   if(section&&bi===7&&j>=4)d=j===4?2:j===6?0:d;else if(section&&(bi===1||bi===5)&&j===4)d+=2;
   let duration=notes[j+1]===null?.77:.39;if(j===7)duration=.32;
   add('lead',base+swing(j),duration,midi(d,t,2),.054*p.pulse,-.08);
   if(section&&(bi%2===1)&&j%3===0&&d>1)add('echo',base+swing(j)+.13,.28,midi(d-2,t,2),.012*p.pulse,.44);
  }
  for(let j=0;j<8;j++){
   if((j%2===1||section&&bi%2===0)&&!(t.style==='gentle'&&j!==3&&j!==7))add('hat',base+swing(j),.105,0,.013*p.drums,j%2?.25:-.25);
  }
  add('kick',base,.21,0,.047*p.drums,0);if(t.style!=='gentle'||section)add('kick',base+2,.18,0,.038*p.drums,0);
  if(t.style!=='gentle'||section)add('snare',base+3,.13,0,.022*p.drums,.12);
  if(['motion','drive','finale'].includes(t.style)&&bi%2===1)add('kick',base+3.5,.13,0,.027*p.drums,0);
 }
 return{title:t.title,duration:total*beat,events};
}
const Audio=root.AudioContext||root.webkitAudioContext,Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
function panNode(c,p,dst){if(typeof c.createStereoPanner!=='function')return dst;let x=c.createStereoPanner();x.pan.value=p;x.connect(dst);return x}
function percussionNoise(c){const b=c.createBuffer(1,Math.ceil(c.sampleRate*.3),c.sampleRate),d=b.getChannelData(0);let s=0x334412ab;for(let j=0;j<d.length;j++){s^=s<<13;s^=s>>>17;s^=s<<5;d[j]=(s>>>0)/2147483648-1}return b}
function pulseWave(c,duty){let real=new Float32Array(20),imag=new Float32Array(20);for(let n=1;n<20;n++)imag[n]=2*Math.sin(Math.PI*n*duty)/(Math.PI*n);return c.createPeriodicWave(real,imag)}
function renderVoice(c,dest,event,pulse,noise){
 const {kind,start,duration,midi:note,velocity,pan}=event,end=start+duration;
 const g=c.createGain();g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(velocity,start+Math.min(.009,duration*.2));g.gain.exponentialRampToValueAtTime(Math.max(.00004,velocity*.42),start+duration*.72);g.gain.linearRampToValueAtTime(0,end);g.connect(panNode(c,pan,dest));
 let osc;
 if(kind==='hat'||kind==='snare'){
  osc=c.createBufferSource();osc.buffer=noise;const f=c.createBiquadFilter();f.type='highpass';f.frequency.value=kind==='hat'?5400:1900;osc.connect(f);f.connect(g);
 }else if(kind==='kick'){
  osc=c.createOscillator();osc.type='sine';osc.frequency.setValueAtTime(125,start);osc.frequency.exponentialRampToValueAtTime(44,end);osc.connect(g);
 }else{
  osc=c.createOscillator();osc.frequency.value=freq(note);
  if(kind==='lead'||kind==='arp'){osc.setPeriodicWave(pulse);let f=c.createBiquadFilter();f.type='lowpass';f.Q.value=.6;f.frequency.value=kind==='lead'?2900:2100;osc.connect(f);f.connect(g)}
  else{osc.type='triangle';osc.connect(g)}
 }
 osc.start(start);osc.stop(end);
}
async function renderTrack(scene){
 if(!Offline)throw Error('Offline audio unavailable');
 const data=arrangement(scene),rate=24000,ctx=new Offline(2,Math.ceil(data.duration*rate),rate),master=ctx.createGain();
 master.gain.setValueAtTime(0,0);master.gain.linearRampToValueAtTime(.9,.025);master.gain.setValueAtTime(.9,data.duration-.035);master.gain.linearRampToValueAtTime(0,data.duration);master.connect(ctx.destination);
 const pulse=pulseWave(ctx,.29),noise=percussionNoise(ctx);
 for(const event of data.events)renderVoice(ctx,master,event,pulse,noise);
 const buffer=await ctx.startRendering();
 // Normalize the original synthesized loops to a consistent, gentle background
 // level while reserving ample headroom for the discovery sounds and crossfades.
 let peak=0,power=0,samples=0;const channels=[];
 for(let c=0;c<buffer.numberOfChannels;c++){const d=buffer.getChannelData(c);channels.push(d);for(let j=0;j<d.length;j++){const x=d[j];peak=Math.max(peak,Math.abs(x));power+=x*x;samples++}}
 const gain=Math.min(.060/Math.max(.00001,Math.sqrt(power/samples)),.48/Math.max(.00001,peak));
 for(const d of channels)for(let j=0;j<d.length;j++)d[j]*=gain;
 return buffer;
}
let audio=null,volume=null,playing=null,enabled=false,scene=-1,serial=0,state='off',listener=()=>{},hidden=false;
const cache=new Map();
function update(v){state=v;try{listener({enabled,state,scene})}catch{}}
function getBuffer(i){if(cache.has(i)){const x=cache.get(i);cache.delete(i);cache.set(i,x);return x}const x=renderTrack(i);cache.set(i,x);while(cache.size>2)cache.delete(cache.keys().next().value);x.catch(()=>{if(cache.get(i)===x)cache.delete(i)});return x}
function retire(obj,duration=.24){if(!obj||!audio)return;try{let t=audio.currentTime;obj.gain.gain.cancelScheduledValues(t);obj.gain.gain.setValueAtTime(Math.max(0,obj.gain.gain.value),t);obj.gain.gain.linearRampToValueAtTime(0,t+duration);obj.source.stop(t+duration+.015)}catch{}}
async function start(){
 const ticket=++serial,i=scene;
 if(!enabled||hidden||!audio)return;
 if(playing?.scene===i){update('playing');return}
 update('loading');
 try{const buffer=await getBuffer(i);if(ticket!==serial||!enabled||hidden)return;
  if(audio.state!=='running')await audio.resume();
  if(ticket!==serial||!enabled||hidden)return;
  const source=audio.createBufferSource(),gain=audio.createGain(),t=audio.currentTime;
  source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(volume);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.22);
  const old=playing;playing={scene:i,source,gain};source.onended=()=>{try{source.disconnect();gain.disconnect()}catch{}};
  source.start(t);retire(old,.28);update('playing');
 }catch{if(ticket===serial){enabled=false;retire(playing,.1);playing=null;update('unavailable')}}
}
async function toggle(){
 if(enabled){enabled=false;serial++;retire(playing,.12);playing=null;update('off');const token=serial;root.setTimeout(()=>{if(!enabled&&serial===token&&audio?.state==='running')audio.suspend().catch(()=>{})},180);return false;}
 if(!Audio||!Offline){update('unavailable');return false}
 try{if(!audio){audio=new Audio();volume=audio.createGain();volume.gain.value=.72;volume.connect(audio.destination)}
  // Resume directly within the user's click, not after the asynchronous render.
  const resumed=audio.resume();enabled=true;hidden=!!root.document?.hidden;update('loading');await resumed;if(enabled&&!hidden)start();return true;
 }catch{enabled=false;update('unavailable');return false}
}
function setScene(i){const v=Number.isInteger(i)&&i>=-1&&i<12?i:-1;if(v===scene)return;scene=v;if(enabled&&!hidden)start()}
function cue(kind){if(!enabled||hidden||!audio||audio.state!=='running')return;try{let t=audio.currentTime,ns=kind==='success'?[76,81,83]:[72,77];for(let j=0;j<ns.length;j++){renderVoice(audio,volume,{kind:'echo',start:t+j*.076,duration:.135,midi:ns[j],velocity:.068,pan:0},null,null)}}catch{}}
function subscribe(fn){listener=typeof fn==='function'?fn:()=>{};listener({enabled,state,scene})}
if(root.document){root.document.addEventListener('visibilitychange',()=>{hidden=root.document.hidden;if(!enabled||!audio)return;if(hidden){serial++;retire(playing,.06);playing=null;audio.suspend().catch(()=>{});update('paused')}else{audio.resume().then(()=>{if(enabled&&!hidden)start()}).catch(()=>{enabled=false;update('unavailable')})}});
root.addEventListener('pagehide',()=>{serial++;retire(playing,.06);playing=null;if(audio)audio.suspend().catch(()=>{});if(enabled)update('paused')});
root.addEventListener('pageshow',()=>{hidden=root.document.hidden;if(enabled&&!hidden&&audio)audio.resume().then(start).catch(()=>{enabled=false;update('unavailable')})});}
return{tracks,arrangement,renderTrack,toggle,setScene,cue,subscribe,get status(){return{enabled,state,scene,supported:!!(Audio&&Offline)}}};
});
