const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(process.argv[2]||path.join(__dirname,'../../..'));
const music=require(path.join(base,'fluid-rpg-music.js')),signatures=new Set();
assert.equal(music.tracks.length,13);
for(let i=-1;i<12;i++){
 const t=music.tracks[i+1],a=music.arrangement(i);
 assert.equal(t.melody.length,8);assert(t.melody.every(b=>b.length===8));
 assert(a.duration>=30&&a.duration<60);assert(a.events.length>250);
 for(const ev of a.events){assert(Number.isFinite(ev.start)&&ev.duration>0&&ev.start>=0&&ev.start+ev.duration<=a.duration);assert(ev.midi>=0&&ev.midi<=127);assert(ev.velocity>0&&ev.velocity<.2);}
 const sig=JSON.stringify(a.events);assert(!signatures.has(sig));signatures.add(sig);
 console.log(t.title,a.events.length,a.duration.toFixed(1)+' s');
}
assert.equal(signatures.size,13);console.log('PASS: 13 original scores, bounded notes and duration.');
