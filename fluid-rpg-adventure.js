/* Nereida: original top-down pixel-art exploration. Scenes, artwork and puzzles are drawn locally. */
(function(root){'use strict';
const D=root.NereidaAdventureData,M=root.FluidRPGModel,T=root.FluidRPGText,V=root.FluidRPGVisuals;
if(!D||!M||!T)return;
const W=20,H=12,S=16,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const themes={water:['#163f50','#254f59','#79c4df','#c6e3dc'],cargo:['#383e4a','#53535c','#e6b46c','#b3c8cf'],sensor:['#263955','#3b4d69','#7de4c9','#d7ebf4'],chemical:['#32344e','#4c4a69','#dca7e8','#bce7bc'],pipe:['#273b48','#415762','#ddaa7f','#dfd9c1'],pump:['#393d48','#505f64','#f2b66e','#9cdaa5'],wake:['#193d54','#2e5f70','#80c6e3','#b7dfd6'],settling:['#3e3d42','#5c5650','#dbbd7d','#b9dece'],erosion:['#493844','#655158','#ec9f77','#d6c9c0'],bubble:['#1c3d57','#2e526b','#83d7e5','#d4e9f4'],porous:['#2c4746','#476054','#b6dc86','#e1d4a8'],cfd:['#243249','#384961','#79e6d0','#98b8ff']};
function layout(i,room){
 // Distinct mirrored/rotated arrangements; all interaction targets have walkable approach tiles.
 const flip=i%2===1,swap=Math.floor(i/2)%2===1;
 const p=(x,y)=>[flip?19-x:x,y],o=[];
 const add=(id,x,y,type)=>o.push({id,pos:p(x,y),type});
 if(!room){add('crew',3,4,'npc');add('partner',16,7,'npc');add('diagram',swap?12:7,2,'diagram');add('locker',swap?7:13,2,'locker');add('terminal',12,8,'terminal');add('door',17,2,'door');}
 else {add('shelf',3,3,'locker');add('bench',13,5,'machine');add('partner',5,7,'npc');add('door',17,2,'door');}
 const furniture=[];
 const decor=(x,y,w,h,type)=>{let left=flip?19-x-w+1:x;let cells=[];for(let yy=y;yy<y+h;yy++)for(let xx=left;xx<left+w;xx++)cells.push([xx,yy]);if(cells.some(c=>o.some(z=>same(c,z.pos))||same(c,[9,9])))return;furniture.push({x:left,y,w,h,type,cells});};
 // Machines and furniture vary by chapter, and are true collision obstacles.
 if(!room){decor(8,4,4,2,'apparatus');decor(2,8,3,2,'crates');decor(14,3,2,2,'desk');decor(7,8,2,1,'cart');}
 else{decor(7,3,4,2,'apparatus');decor(2,8,3,2,'crates');decor(14,7,3,2,'desk');decor(12,2,2,1,'cart');}
 o.furniture=furniture;
 return o;
}
function walkable(p,objects){return p[0]>=1&&p[0]<=18&&p[1]>=2&&p[1]<=10&&!objects.some(o=>same(o.pos,p))&&!(objects.furniture||[]).some(o=>o.cells.some(c=>same(c,p)));}
function near(a,b){return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1;}
function path(start,goal,objects,adj=false){let q=[start],seen=new Set([start.join(',')]),prev=new Map(),end=null;while(q.length){let p=q.shift();if(adj?near(p,goal):same(p,goal)){end=p;break;}for(let d of [[1,0],[-1,0],[0,1],[0,-1]]){let n=[p[0]+d[0],p[1]+d[1]],key=n.join(',');if(walkable(n,objects)&&!seen.has(key)){seen.add(key);prev.set(key,p);q.push(n)}}}if(!end)return[];let seq=[];for(let p=end;!same(p,start);p=prev.get(p.join(',')))seq.unshift(p);return seq;}
function paint(canvas,i,room,objects,pos,visited,active,frame,calibrated){
 const ctx=canvas.getContext('2d'),[dark,floor,accent,light]=themes[D.missions[i].theme];ctx.imageSmoothingEnabled=false;
 const R=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
 R(0,0,320,192,'#0a1720');R(16,30,288,146,dark);
 for(let y=2;y<=10;y++)for(let x=1;x<=18;x++){R(x*S,y*S,S-1,S-1,((x+y)%2?floor:dark));R(x*S,y*S,S-1,1,'#ffffff10');if((x*17+y*13+i*7)%19===0)R(x*S+10,y*S+11,2,2,'#90c5ca30')}
 // paneled walls and inset window to the storm outside
 R(0,0,320,31,'#263a4b');R(0,0,320,5,'#54717a');R(0,26,320,5,'#091e28');
 for(let x=0;x<320;x+=32){R(x,7,2,17,'#1a2b37');R(x+2,8,27,1,'#5c727a')}
 for(let x of [27,101,195,267]){R(x,9,26,13,'#081d30');R(x+2,11,22,9,'#275779');R(x+5,12,12,1,'#9ac7d8');R(x+17,15,3,1,'#91d7da');}
 R(0,31,15,160,'#1a303b');R(304,31,16,160,'#1a303b');R(0,176,320,16,'#152831');R(0,174,320,3,'#6b7d7e');
 for(let y=37;y<175;y+=28){R(4,y,7,15,'#3a5661');R(309,y,7,15,'#3a5661')}
 // insulated utility stripes, warning paint, room numbers
 for(let x=25;x<295;x+=6)if(x%12<6)R(x,173,4,3,accent);
 R(21,30,278,1,'#9fb9b980');R(21,169,278,1,'#071b26'); 
 function shadow(x,y,w=22){R(x-w/2,y+6,w,4,'#10202980')}
 function device(x,y,type){const X=x-11,Y=y-13;shadow(x,y,25);R(X,Y,22,21,'#091c28');R(X+2,Y+2,18,17,'#52696c');R(X+3,Y+3,16,4,light);R(X+3,Y+9,16,9,'#243944');
 const a=accent,b=light;
 if(type==='water'||type==='settling'||type==='bubble'){R(X+5,Y+5,12,12,'#123747');R(X+6,Y+9,10,7,a);for(let j=0;j<3;j++)R(X+6+(j*4),Y+6+(j%2)*5,2,2,b);R(X+2,Y+4,3,12,'#b7d6d9');}
 else if(type==='cargo'){R(X+3,Y+6,8,10,'#a98050');R(X+12,Y+8,7,8,'#b89567');R(X+4,Y+8,5,1,'#f8e2b4');}
 else if(type==='pump'||type==='pipe'){R(X+4,Y+6,4,12,'#8accd1');R(X+4,Y+6,15,4,'#8accd1');R(X+11,Y+8,5,8,a);R(X+13,Y+10,2,4,'#ffe2a0');}
 else if(type==='erosion'){R(X+4,Y+12,15,5,'#c1a8ab');for(let j=0;j<4;j++)R(X+5+4*j,Y+5+j,2,2,a);}
 else if(type==='porous'){for(let j=0;j<4;j++)for(let k=0;k<3;k++)R(X+4+j*4,Y+6+k*4,3,3,(j+k)%2?a:b);}
 else if(type==='chemical'){R(X+3,Y+9,6,9,a);R(X+12,Y+6,6,12,b);R(X+5,Y+6,2,3,'#f5e1ef');}
 else{R(X+3,Y+3,16,11,'#10232e');for(let j=0;j<5;j++)R(X+5+j*3,Y+10-(j%3)*2,2,3+(j%3)*2,a);R(X+5,Y+16,4,1,b);R(X+14,Y+16,3,1,a);}
 }
 function sprite(x,y,name,player=false){const colors={Leo:['#ebaa70','#e28f42','#e2cb6c'],Maya:['#d9a887','#a95591','#a9d9cc'],Ivo:['#b77a49','#e3c97b','#78b5b3'],Nara:['#bc9074','#4f6fa2','#e2a6b8'],Caio:['#e6ba9b','#6bad8e','#f1b36a']},[skin,shirt,hair]=colors[name]||colors.Leo;shadow(x,y,12);
 R(x-4,y+4,3,5,'#092534');R(x+1,y+4,3,5,'#092534');R(x-6,y-4,12,9,shirt);R(x-2,y-1,4,5,'#293f49');R(x-6,y-13,12,8,'#192935');R(x-4,y-12,8,9,skin);R(x-5,y-15,10,4,hair);R(x-6,y-12,3,3,hair);R(x+3,y-12,3,3,hair);R(x-3,y-8,1,2,'#142935');R(x+2,y-8,1,2,'#142935');R(x-4,y+5,3,2,'#93a8a4');R(x+1,y+5,3,2,'#93a8a4');
 if(player){R(x-5,y-19,10,2,'#f7da80');R(x-3,y-21,6,2,'#f7da80');R(x+5,y-3,3,5,'#f5dd8c');}
 }
 // Extra scenery. Decorative props never cover a target or player.
 const props=room?[[6,2],[9,2],[2,10],[16,10]]:[[1,2],[9,2],[2,10],[16,10]];
 for(let [x,y] of props){if(!objects.some(o=>Math.abs(o.pos[0]-x)+Math.abs(o.pos[1]-y)<2)){let px=x*S+8,py=y*S+8;R(px-5,py-5,10,8,'#68797c');R(px-4,py-4,8,2,'#a6b3aa');R(px,py,3,2,accent)}}
 // Larger furnishings visually distinguish the rooms and create navigable corridors.
 function furniture(o){const x=o.x*S,y=o.y*S,w=o.w*S,h=o.h*S;
 R(x+3,y+h-3,w-1,6,'#071c2480');R(x+1,y+1,w-2,h-2,'#122832');R(x+3,y+3,w-6,h-6,'#3f5660');R(x+4,y+3,w-8,2,'#789091');
 if(o.type==='crates'){for(let j=0;j<o.w;j++){let xx=x+j*S+2;R(xx,y+4,14,h-7,'#5c4d42');R(xx+2,y+6,10,h-11,'#a68862');R(xx+2,y+6,10,2,'#dac6a0');R(xx+4,y+7,2,h-12,'#6c5943');R(xx+10,y+7,2,h-12,'#6c5943');R(xx+4,y+h-11,7,1,'#c7ae7c');}}
 else if(o.type==='desk'){R(x+4,y+4,w-8,h-11,'#8a8371');R(x+6,y+7,10,11,'#142f3c');R(x+7,y+8,8,6,accent);R(x+8,y+9,5,1,'#edf6d4');R(x+18,y+8,8,8,'#edf0d5');R(x+19,y+10,6,1,'#70796b');R(x+20,y+12,4,1,'#70796b');R(x+4,y+h-7,w-8,4,'#3b4c4f');}
 else if(o.type==='cart'){R(x+3,y+3,w-6,h-6,'#594e43');R(x+6,y+4,w-12,h-10,'#b6bbb0');R(x+4,y+h-3,4,2,'#050d16');R(x+w-9,y+h-3,4,2,'#050d16');}
 else {const type=D.missions[i].theme,px=x+7,py=y+7,cw=w-14,ch=h-16;
 R(px-2,py-2,cw+4,ch+5,'#091f28');R(px,py,cw,ch,'#789293');R(px,py+ch-4,cw,4,'#4e686b');
 if(['water','bubble','settling'].includes(type)){R(px+3,py+2,cw-6,ch-5,'#20485e');R(px+4,py+Math.floor(ch/2),cw-8,Math.floor(ch/2)-3,accent);R(px+4,py+3,2,ch-7,'#9cd8e4');R(px+cw-8,py+4,4,ch-8,'#b1dee0');for(let j=0;j<5;j++)R(px+8+j*7,py+ch/2+(j%3)*2,2,2,'#d3eddf');}
 else if(['pump','pipe','sensor'].includes(type)){R(px+2,py+5,cw-8,5,'#253c44');R(px+3,py+4,cw-9,3,accent);R(px+cw-10,py+5,5,ch-8,accent);R(px+13,py+3,11,ch-5,'#466b75');R(px+15,py+5,7,ch-10,light);R(px+27,py+8,4,ch-12,'#e6be79');R(px+2,py+8,4,4,'#91c2c3');}
 else if(type==='porous'){R(px+3,py+2,cw-6,ch-4,'#163941');for(let j=0;j<8;j++)for(let k=0;k<3;k++)R(px+4+j*5,py+4+k*4,4,3,(j+k)%2?accent:light);}
 else if(type==='cfd'||type==='wake'){R(px+2,py+2,cw-5,ch-5,'#0a2633');for(let j=0;j<7;j++){R(px+4+j*6,py+ch-6-(j%3)*2,3,3+(j%3)*2,accent);R(px+4+j*6,py+4,1,2,light);}}
 else if(type==='erosion'){R(px+4,py+ch-6,cw-8,4,'#b1ada1');for(let j=0;j<8;j++)R(px+4+j*5,py+3+j%4,2,3,accent);}
 else if(type==='chemical'){for(let j=0;j<5;j++){R(px+5+j*8,py+5,5,ch-8,j%2?accent:light);R(px+6+j*8,py+3,3,2,'#f2dfbf');}}
 else {R(px+2,py+2,cw-4,ch-5,'#4d4036');for(let j=0;j<4;j++){R(px+3+j*11,py+4,8,ch-10,'#c29a61');R(px+4+j*11,py+5,6,2,'#f3d198');}}
 for(let j=0;j<o.w*2-1;j++){R(x+5+j*7,y+h-5,4,2,j%2?accent:'#101e29');}
 }}
 for(let f of objects.furniture||[])furniture(f);
 for(let o of objects){let x=o.pos[0]*S+8,y=o.pos[1]*S+8,done=visited.includes(o.id);if(o.type==='npc'){const who=o.id==='crew'?D.missions[i].crew[0]:D.missions[i].crew[1];sprite(x,y,who)}
 else if(o.type==='diagram'){shadow(x,y,18);R(x-12,y-11,24,16,'#132632');R(x-10,y-9,20,13,'#e3dabe');R(x-7,y-6,13,2,'#6e989b');R(x-7,y-2,7,1,'#527f8c');R(x+3,y-3,4,6,accent);R(x-7,y+1,7,1,'#527f8c')}
 else if(o.type==='locker'){shadow(x,y);R(x-11,y-16,22,25,'#1a252e');R(x-9,y-14,18,21,'#9f8c71');R(x-1,y-14,2,21,'#453d41');R(x-7,y-10,4,2,'#c3baa3');R(x+3,y-10,4,2,'#c3baa3');R(x-3,y-4,2,4,done?'#afe1c1':'#f1b86b')}
 else if(o.type==='door'){R(x-11,y-19,22,26,'#12222c');R(x-9,y-17,18,22,'#657c80');R(x-1,y-17,2,22,'#303f47');R(x-8,y-14,5,8,'#244d61');R(x+3,y-14,5,8,'#244d61');R(x+7,y-3,2,3,calibrated||room?'#8ee0ab':'#ec9a80');}
 else device(x,y,o.type==='terminal'?'cfd':D.missions[i].theme);
 const highlight=active===o.id;if(highlight||!done&&o.type!=='door'){let color=highlight?'#fff0a4':'#c9d9ba';for(const [dx,dy] of [[-8,-18],[7,-18],[-8,9],[7,9]])R(x+dx,y+dy,2,2,color);}
 if(done){R(x+7,y-21,6,6,'#142a32');R(x+8,y-19,1,2,'#90e1b0');R(x+9,y-18,1,2,'#90e1b0');R(x+10,y-20,1,3,'#90e1b0');}
 }
 sprite(pos[0]*S+8,pos[1]*S+8,'Leo',true);
 R(18,181,45,3,'#f1c87b');R(65,181,15,3,accent);
 ctx.font='6px monospace';ctx.fillStyle='#adc9cf';ctx.fillText('NEREIDA / '+String(i+1).padStart(2,'0')+'-'+(room?'B':'A'),216,186);
}
function mount(container,opt){
 const i=opt.index,def=D.missions[i],chapter=M.chapters[i],lang=opt.language, tr=k=>D.t(k,lang), old=k=>T.get(k,lang).replaceAll('Lia','Maya'), fmt=(n,d=3)=>typeof n==='number'?new Intl.NumberFormat(opt.locale,{maximumFractionDigits:d}).format(n):n,txt=a=>D.get(a,lang);
 let s=D.clean(opt.data,i),pos=s.position.slice(),objs=layout(i,s.room),moving=[],timer=null,disposed=false,trial=null,dialog=null,openBench=false,active=null,frame=0;
 const q=sel=>container.querySelector(sel),save=()=>{s.position=pos.slice();opt.save(JSON.parse(JSON.stringify(s)))};
 const names={crew:def.crew[0],partner:def.crew[1],diagram:tr('diagram'),locker:tr('locker'),terminal:tr('terminal'),door:tr(s.room?'backroom':'door'),shelf:tr('shelf'),bench:tr('bench')};
 if(!walkable(pos,objs))pos=[9,9]; 
 container.innerHTML='<section class="adv-shell"><div class="adv-head"><div><p class="adv-kicker">NEREIDA · '+String(i+1).padStart(2,'0')+' / 12</p><h2>'+esc(txt(def.place))+'</h2><p id="adv-room-name">'+esc(tr(s.room?'workRoom':'chapterRoom'))+'</p></div><span class="adv-badge">◆ LEO</span></div><div class="adv-layout"><div><div class="adv-stage" role="group" aria-label="'+esc(tr('explore'))+'"><canvas id="adv-scene" width="320" height="192" tabindex="0" aria-label="'+esc(tr('move'))+'"></canvas><div class="adv-hotspots"></div><div class="adv-room-tag" aria-hidden="true">SECTOR '+String(i+1).padStart(2,'0')+' / '+(s.room?'B':'A')+'</div></div><div class="adv-controls"><div class="adv-dpad"><button type="button" data-move="0,-1" aria-label="↑">▲</button><div><button type="button" data-move="-1,0" aria-label="←">◀</button><button type="button" data-move="0,1" aria-label="↓">▼</button><button type="button" data-move="1,0" aria-label="→">▶</button></div></div><button type="button" class="rpg-btn primary adv-act" data-adv="interact">'+esc(tr('interact'))+' <kbd>E</kbd></button><p id="adv-near" role="status">'+esc(tr('near'))+'</p></div><p class="adv-help">'+esc(tr('move'))+'</p><div class="adv-dialog" id="adv-dialog" aria-live="polite"></div><div id="adv-work"></div></div><aside class="adv-journal"><div class="adv-notehead"><b>'+esc(tr('evidence'))+'</b><span id="adv-count">0/4</span></div><div id="adv-notes"></div><p class="adv-tiny">'+esc(old('note'))+'</p></aside></div></section>';
 const canvas=q('#adv-scene');
 function paintNow(){if(disposed)return;active=objs.find(o=>near(pos,o.pos))?.id||null;paint(canvas,i,s.room,objs,pos,s.seen,active,frame++,s.calibrated);q('#adv-near').textContent=active?names[active]:tr('near');q('[data-adv="interact"]').disabled=!active;}
 function labels(){q('.adv-hotspots').innerHTML=objs.map(o=>'<button type="button" data-target="'+o.id+'" title="'+esc(names[o.id])+'" aria-label="'+esc(names[o.id])+'" style="left:'+((o.pos[0]+.5)/W*100)+'%;top:'+((o.pos[1]+.5)/H*100)+'%"><span>'+esc(o.type==='npc'?'…':o.id==='door'?'↗':'◇')+'</span><span class="adv-tooltip">'+esc(names[o.id])+'</span></button>').join('')}
 function goals(){return M.solve(i,M.defaults(i)).goals.map(g=>'<li>'+esc(old(g.key))+' <b>'+esc(g.target)+' '+esc(g.unit)+'</b></li>').join('')}
 function notes(){q('#adv-count').textContent=s.seen.length+'/4';let parts=[];if(s.seen.includes('crew'))parts.push('<section><b>'+esc(tr('objective'))+' · '+esc(def.crew[0])+'</b><ul>'+goals()+'</ul></section>');if(s.seen.includes('partner'))parts.push('<section><b>'+esc(def.crew[1])+' · '+esc(tr('key'))+'</b><p>'+esc(txt(def.clue))+'</p></section>');if(s.seen.includes('diagram'))parts.push('<section><b>'+esc(tr('diagram'))+'</b><code>'+esc(def.formula)+(def.extra?'<br>'+esc(def.extra.formula):'')+'</code><p>'+esc(chapter.topic)+'</p></section>');if(s.seen.includes('locker'))parts.push('<section><b>'+esc(tr('readings'))+'</b><p>'+esc(def.reading)+(def.extra?' · '+esc(def.extra.reading):'')+'</p></section>');if(!parts.length)parts.push('<p>'+esc(tr('noClues'))+'</p>');if(s.seen.length<4)parts.push('<p class="adv-muted">'+esc(tr('missing'))+': '+(4-s.seen.length)+'</p>');if(s.calibrated)parts.push('<section class="adv-unlock">✓ '+esc(tr('calOK'))+'</section>');q('#adv-notes').innerHTML=parts.join('')}
 function say(name,content,action='',caption=''){dialog={name,content,action,caption};q('#adv-dialog').innerHTML='<div class="adv-dialog-top"><span class="adv-speaker">'+esc(name)+'</span><span class="adv-signal">● ● ○</span></div><div class="adv-dialog-body">'+content+'</div>'+(action?'<button type="button" data-adv="'+action+'" class="rpg-btn primary">'+esc(caption)+'</button>':'');}
 const simple=(name,text)=>say(name,'<p>'+esc(text)+'</p>');
 function collect(id){if(!s.seen.includes(id)){s.seen.push(id);save()}notes();paintNow();}
 function interaction(id){if(disposed)return;openBench=false;q('#adv-work').innerHTML='';trial=null;
 if(!s.room){
   if(id==='crew'){collect(id);say(def.crew[0],'<p>'+esc(old(chapter.id+'Brief'))+'</p><p>'+esc(tr('objective'))+':</p><ul class="adv-req">'+goals()+'</ul>','close',tr('continue'));}
   else if(id==='partner'){collect(id);say(def.crew[1],'<p>'+esc(txt(def.clue))+'</p><div class="adv-item">▣ '+esc(tr('key'))+'</div><p>'+esc(tr('keyText'))+'</p>','close',tr('continue'));}
   else if(id==='diagram'){collect(id);say(tr('diagram'),'<p class="adv-formula">'+esc(def.formula)+(def.extra?'<br>'+esc(def.extra.formula):'')+'</p><p>'+esc(chapter.topic)+'</p>','close',tr('continue'));}
   else if(id==='locker'){if(!s.seen.includes('partner')){simple('Leo',tr('lockerLocked'));return;}collect(id);say(tr('locker'),'<p>'+esc(tr('readings'))+'</p><div class="adv-formula">'+esc(def.reading)+(def.extra?' · '+esc(def.extra.reading):'')+'</div>','close',tr('continue'));}
   else if(id==='terminal'){if(s.calibrated){simple(tr('terminal'),tr('calOK'));return;}if(s.seen.length!==4){simple('Leo',tr('locked'));return;}calibration();}
   else if(id==='door'){if(!s.calibrated){simple('Leo',tr('doorLocked'));return;}changeRoom(1);}
 }else{
   if(id==='door'){changeRoom(0);return;}
   if(id==='shelf'){s.stock=true;save();say(tr('shelf'),'<p>'+esc(tr('shelfText'))+'</p><div class="adv-inventory">'+chapter.controls.map((c,j)=>'<div><b>'+esc(old(c.key))+'</b><span>'+esc(def.values[j].map(v=>fmt(v)).join(' / ')+' '+c.unit)+'</span></div>').join('')+'</div>','close',tr('continue'));return;}
   if(id==='partner'){say(def.crew[1],'<p>'+esc(old(chapter.id+'Hint'))+'</p><p>'+esc(tr('runNote'))+'</p>','close',tr('continue'));return;}
   if(id==='bench'){if(!s.stock){say('Leo','<p>'+esc(tr('shelfText'))+'</p><div class="adv-item">↗ '+esc(tr('shelf'))+'</div>');return;}openBench=true;simple(tr('bench'),tr('runNote'));bench();q('#adv-work').scrollIntoView({behavior:'smooth',block:'nearest'});}
 }}
 function calibration(){say(tr('terminal'),'<p>'+esc(tr('calNote'))+'</p><label class="adv-cal-label">'+esc(tr('reference'))+' · '+esc(def.unit)+'<input id="adv-reading" type="text" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="24"></label>'+(def.extra?'<label class="adv-cal-label">'+esc(tr('secondary'))+' · '+esc(def.extra.unit)+'<input id="adv-reading-2" type="text" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="24"></label>':'')+'<button type="button" data-adv="cal" class="rpg-btn primary">'+esc(tr('submit'))+'</button><p role="status" id="adv-cal-feedback"></p>');q('#adv-reading').focus();}
 function changeRoom(r){s.room=r;pos=[9,9];moving=[];clearTimeout(timer);objs=layout(i,r);names.door=tr(r?'backroom':'door');labels();notes();q('#adv-room-name').textContent=tr(r?'workRoom':'chapterRoom');q('.adv-room-tag').textContent='SECTOR '+String(i+1).padStart(2,'0')+' / '+(r?'B':'A');q('#adv-work').innerHTML='';simple('Leo',r?tr('shelfText'):tr('explore'));save();paintNow();canvas.focus({preventScroll:true});}
 function move(dx,dy){moving=[];clearTimeout(timer);let n=[pos[0]+dx,pos[1]+dy];if(walkable(n,objs)){pos=n;paintNow();}}
 function travel(target,adj=false,done){clearTimeout(timer);moving=path(pos,target,objs,adj);const step=()=>{if(disposed)return;if(moving.length){pos=moving.shift();paintNow();timer=setTimeout(step,75);}else{paintNow();if(done)done();}};step();}
 function bench(){q('#adv-work').innerHTML='<section class="adv-bench"><div class="adv-notehead"><b>'+esc(tr('assemble'))+'</b><span>◈</span></div><p>'+esc(tr('runNote'))+'</p><div class="adv-parts">'+chapter.controls.map((c,j)=>'<fieldset><legend>'+esc(old(c.key))+'</legend><div class="adv-options">'+def.values[j].map((v,k)=>'<button type="button" data-part="'+j+'" data-value="'+v+'" aria-pressed="'+(s.choices[c.key]===v)+'"><span class="adv-chip">'+String.fromCharCode(65+k)+'</span><strong>'+esc(fmt(v))+'</strong><small>'+esc(c.unit)+'</small></button>').join('')+'</div></fieldset>').join('')+'</div><button type="button" class="rpg-btn primary" data-adv="trial" '+(chapter.controls.every(c=>Number.isFinite(s.choices[c.key]))?'':'disabled')+'>'+esc(tr('run'))+'</button><div id="adv-trial"></div></section>';
 if(trial)report();}
 function report(){let r=trial;if(!r)return;const d=q('#adv-trial');d.innerHTML='<div class="adv-trial"><h3>'+esc(tr('trial'))+'</h3><canvas id="adv-sim" width="900" height="440" aria-label="'+esc(old(chapter.id+'Brief'))+'"></canvas><div class="adv-measure">'+r.goals.map(g=>'<div class="'+(g.pass?'pass':'fail')+'"><span aria-hidden="true">'+(g.pass?'✓':'×')+'</span><div>'+esc(old(g.key))+'<small>'+esc(g.target)+' '+esc(g.unit)+'</small></div><b>'+esc(typeof g.value==='number'?fmt(g.value,g.digits??2):g.value)+' '+esc(g.unit)+'</b></div>').join('')+'</div><p>'+esc(r.ok?tr('success'):old('fail'))+'</p><button type="button" class="rpg-btn '+(r.ok?'primary':'')+'" data-adv="'+(r.ok?'finish':'retry')+'">'+esc(r.ok?tr('finish'):tr('retry'))+'</button></div>';
 try{V.draw(q('#adv-sim'),i,s.choices,r,3400,opt.locale)}catch{}}
 const click=ev=>{let obj=ev.target.closest('[data-target]');if(obj){let o=objs.find(x=>x.id===obj.dataset.target);if(o)travel(o.pos,true,()=>interaction(o.id));return;}let mv=ev.target.closest('[data-move]');if(mv){let [dx,dy]=mv.dataset.move.split(',').map(Number);move(dx,dy);return;}let part=ev.target.closest('[data-part]');if(part){let j=+part.dataset.part,v=+part.dataset.value;if(def.values[j]?.includes(v)){s.choices[chapter.controls[j].key]=v;trial=null;save();bench();}return;}let btn=ev.target.closest('[data-adv]');if(!btn)return;let a=btn.dataset.adv;
 if(a==='interact'){let o=objs.find(x=>near(pos,x.pos));if(o)interaction(o.id);}
 else if(a==='close'){simple('Leo',tr('collected'));canvas.focus({preventScroll:true});}
 else if(a==='cal'){let value=Number(q('#adv-reading').value.replace(',','.').trim());if(q('#adv-reading').value.trim()==='')value=NaN;let second=def.extra?Number(q('#adv-reading-2').value.replace(',','.').trim()):0;if(def.extra&&q('#adv-reading-2').value.trim()==='')second=NaN;s.calAttempts++;if(Number.isFinite(value)&&Math.abs(value-def.value)<=def.tol&&(!def.extra||(Number.isFinite(second)&&Math.abs(second-def.extra.value)<=def.extra.tol))){s.calibrated=true;save();notes();paintNow();say(tr('terminal'),'<p>'+esc(tr('calOK'))+'</p><div class="adv-item">◆ '+esc(tr('transmission'))+'</div><p>'+esc(txt(def.fragment))+'</p>');canvas.focus({preventScroll:true});}else{save();q('#adv-cal-feedback').textContent=tr('wrong');}}
 else if(a==='trial'&&chapter.controls.every(c=>Number.isFinite(s.choices[c.key]))){trial=M.solve(i,s.choices);s.attempts++;save();report();}
 else if(a==='retry'){trial=null;bench();}
 else if(a==='finish'&&trial?.ok&&s.calibrated&&s.stock){opt.complete({...s.choices},trial,s.attempts);}
 };
 const key=ev=>{if(disposed||!container.isConnected||/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName))return;let d={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[ev.key];if(d){ev.preventDefault();move(...d)}else if(ev.key.toLowerCase()==='e'){ev.preventDefault();let o=objs.find(x=>near(pos,x.pos));if(o)interaction(o.id)}};
 const pointer=ev=>{let rect=canvas.getBoundingClientRect(),p=[Math.floor((ev.clientX-rect.left)/rect.width*W),Math.floor((ev.clientY-rect.top)/rect.height*H)];if(walkable(p,objs))travel(p);};
 container.addEventListener('click',click);container.addEventListener('keydown',key);canvas.addEventListener('click',pointer);
 container.addEventListener('keydown',ev=>{if(['adv-reading','adv-reading-2'].includes(ev.target.id)&&ev.key==='Enter'){ev.preventDefault();q('[data-adv="cal"]')?.click()}});
 labels();notes();paintNow();simple('Leo',s.room?tr('shelfText'):tr('noise'));canvas.focus({preventScroll:true});
 return()=>{disposed=true;clearTimeout(timer);container.removeEventListener('click',click);container.removeEventListener('keydown',key);canvas.removeEventListener('click',pointer)};
}
root.NereidaAdventure={mount,layout,path,walkable};if(typeof module==='object'&&module.exports)module.exports=root.NereidaAdventure;
})(typeof globalThis==='undefined'?this:globalThis);
