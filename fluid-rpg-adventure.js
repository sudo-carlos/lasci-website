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
/* HD-2D renderer: original pixel sprites, raised architectural surfaces and
   high-resolution lighting. All positions share the original collision grid. */
const roomBaseCache=new WeakMap();
function paint(canvas,i,room,objects,pos,visited,active,frame,calibrated,visualPos=pos,heading=1,walking=false){
 const output=canvas.getContext('2d'),[dark,floor,accent,light]=themes[D.missions[i].theme],scale=canvas.width/320;
 let ctx=output;
 ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=false;
 const R=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 const poly=(pts,c)=>{ctx.beginPath();pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=c;ctx.fill()};
 const grad=(x,y,w,h,a,b)=>{let g=ctx.createLinearGradient(x,y,x,y+h);g.addColorStop(0,a);g.addColorStop(1,b);R(x,y,w,h,g)};
 const glow=(x,y,r,c)=>{let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c);g.addColorStop(1,c.replace(/,[\d.]+\)$/,' ,0)'));ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)};
 const ellipse=(x,y,rx,ry,c)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
 const line=(pts,c,w=1)=>{ctx.beginPath();pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()};
 const rand=(x,y,n=0)=>((Math.sin(x*127.1+y*311.7+n*73.43+i*19.7)*43758.5453)%1+1)%1;
 const shadow=(x,y,w=20,h=5)=>{ctx.save();ctx.translate(x,y);ctx.scale(1,.32);let g=ctx.createRadialGradient(0,0,0,0,0,w*.74);g.addColorStop(0,'#030b11b8');g.addColorStop(1,'#030b1100');ctx.fillStyle=g;ctx.fillRect(-w,-w,w*2,w*2);ctx.restore();ellipse(x,y,w*.38,h*.38,'#030b1145')};
 // Only the unchanging flooring and back-wall panels are cached; moving
 // ocean particles, lighting, characters and furniture remain rendered as before.
 const baseKey=[i,canvas.width,canvas.height].join('|');
 let base=roomBaseCache.get(canvas);
 if(!base||base.key!==baseKey){
  const bitmap=base?.bitmap||document.createElement('canvas');bitmap.width=canvas.width;bitmap.height=canvas.height;
  ctx=bitmap.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=false;
 R(0,0,320,192,'#070e19');
 // Recessed steel flooring with subtle mottling, beveled tile seams and a central runner.
 grad(12,29,296,148,floor,dark);
 for(let y=32;y<176;y+=16)for(let x=16;x<304;x+=16){
  R(x,y,16,16,rand(x,y)>.5?'#bac7cf06':'#0b15280b');R(x,y,16,.45,'#d0e7e41c');R(x,y,0.5,16,'#d0e7e416');R(x,y+15.5,16,.5,'#0819257f');
  for(let j=0;j<6;j++){let xx=x+rand(x,y,j)*15,yy=y+rand(y,x,j+8)*15;R(Math.floor(xx),Math.floor(yy),1,.35,j%2?'#ffffff13':'#030e151b')}
  R(x+1,y+1,1,1,'#b6c7c633');R(x+14,y+14,1,1,'#0e202d55');
 }
 for(let y of [48,160]){R(17,y-1,286,2,'#07192755');R(17,y,286,.65,accent+'55');for(let x=24;x<296;x+=9)R(x,y+.8,4,.6,'#d4b98940')}
 // Architectural cutaway: tall back panels, side walls, rails, recessed ocean windows.
 grad(0,0,320,29,'#364c5c','#142631');R(0,0,320,3,'#5f7179');R(0,3,320,1,'#9daeb045');
 for(let x=0;x<320;x+=32){grad(x+1,5,30,21,'#425864','#203542');R(x,4,1,23,'#0a1a26');R(x+1,5,.6,21,'#899ca24d');R(x+3,6,26,.65,'#9eacaf39');R(x+2,24,28,1,'#0b1723');R(x+3,7,1,1,'#a3acaf');R(x+28,22,1,1,'#a3acaf')}
  base={key:baseKey,bitmap};roomBaseCache.set(canvas,base);ctx=output;
 }
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(base.bitmap,0,0);ctx.restore();
 for(let x of [24,100,196,268]){
  shadow(x+13,24,29);R(x-2,7,30,18,'#0c1723');grad(x-1,8,28,15,'#99acb1','#354a58');R(x+1,9,24,13,'#0c243e');
  let sea=ctx.createLinearGradient(0,9,0,22);sea.addColorStop(0,'#294f76');sea.addColorStop(.49,'#4e7896');sea.addColorStop(.55,'#163349');sea.addColorStop(1,'#12263a');R(x+2,10,22,11,sea);
  for(let j=0;j<13;j++){let rx=x+2+(rand(x,j)*23+frame*.045)%22,ry=10+rand(j,x)*10;line([[rx,ry],[rx-1.2,ry+2.2]],'#c9e5f34c',.26)}
  R(x+4,11,2,9,'#e3f3f32a');R(x+12,10,1,11,'#718e9a');R(x+1,21,24,1,'#9bb9bd');
  poly([[x+2,23],[x+24,23],[x+43,75],[x-15,75]],'#82c9dd08');glow(x+13,29,27,'rgba(96,181,216,.10)');
 }
 // Side structures with visible thickness, vents, cable conduits and peripheral depth.
 poly([[0,24],[13,30],[13,175],[0,190]],'#20313d');poly([[320,24],[307,30],[307,175],[320,190]],'#22333e');
 R(10,31,3,143,'#728790');R(11,31,1,143,'#c0d3d244');R(307,31,2,143,'#728790');R(308,31,1,143,'#0e1c28');
 for(let y=38;y<168;y+=28){for(let x of [3,312]){R(x,y,5,16,'#0e2130');R(x+1,y+1,3,14,'#3c5260');for(let j=0;j<5;j++)R(x+1,y+2+j*2,3,.6,'#0a1925')}}
 grad(13,175,294,17,'#54656a','#192934');R(13,175,294,1,'#8ba3a15f');R(13,180,294,2,'#162a35');for(let x=19;x<301;x+=12)poly([[x,176],[x+6,176],[x+3,179],[x-3,179]],'#ceac6359');
 // Low pools of warm safety light and cool reflections.
 for(let x of [52,160,272]){glow(x,40,47,'rgba(246,196,115,.12)');R(x-7,30,14,1.5,'#f1ca8f');glow(x,30,9,'rgba(255,205,121,.27)')}
 const box=(x,y,w,h,top='#7e9295',front='#40525a',dep=5)=>{
  shadow(x+w/2,y+h+dep,w*.92,5);R(x,y,w,h,'#12202a');grad(x+1,y+1,w-2,h-1,top,'#4b5d65');
  R(x+1,y+1,w-2,.8,'#e5e9db6d');R(x+1,y+1,.8,h-1,'#d2e5db4d');
  poly([[x,y+h],[x+w,y+h],[x+w,y+h+dep],[x,y+h+dep]],front);R(x,y+h,w,.7,'#0b1726');R(x,y+h+dep-.6,w,.6,'#152a36');
  poly([[x+w,y],[x+w+2,y+2],[x+w+2,y+h+dep],[x+w,y+h+dep]],'#192a36');
  for(let dx of [2,w-3])R(x+dx,y+2,.7,.7,'#d9ddd0');
 };
 const screen=(x,y,w,h,kind='chart')=>{
  R(x-1,y-1,w+2,h+2,'#10212b');grad(x,y,w,h,'#264a5b','#0b2d3c');R(x,y,w,.6,'#abdcd8a0');
  if(kind==='chart'){for(let j=1;j<4;j++){R(x+j*w/4,y,.3,h,'#5a969347');R(x,y+j*h/4,w,.3,'#5a969347')}
   line(Array.from({length:10},(_,j)=>[x+j*(w-1)/9,y+h*.55+Math.sin(j*.98+i)*h*.23]),accent,.65);R(x+1,y+1,w*.3,.6,'#e7f4d89b');
  }else{for(let j=0;j<4;j++){R(x+1,y+1+j*h/5,w*(.35+.45*rand(x,j)),.6,accent)}}
  glow(x+w/2,y+h/2,w*.8,'rgba(120,220,213,.10)');
 };
 const pipe=(pts,w=5)=>{line(pts,'#102331',w+2);line(pts,'#506d78',w);line(pts.map(([x,y])=>[x-.6,y-.8]),'#b8cccd',w*.24);line(pts.map(([x,y])=>[x+.75,y+1]),'#263e4d',w*.2)};
 function apparatus(x,y,w,h,type){
  box(x,y,w,h,'#819a9c','#30424c',4);
  const a=x+4,b=y+3,ww=w-8,hh=h-6;
  R(a,b,ww,hh,'#142e3d');
  if(['water','bubble','settling'].includes(type)){
   const g=ctx.createLinearGradient(0,b,0,b+hh);g.addColorStop(0,'#285a76');g.addColorStop(.38,'#518a9e');g.addColorStop(.42,'#2e7da0');g.addColorStop(1,'#174c6d');R(a+1,b+1,ww-2,hh-2,g);
   R(a+2,b+hh*.41,ww-4,.8,'#b7eef2');for(let j=0;j<8;j++){const bx=a+3+rand(x,j)*(ww-6),by=b+3+((rand(j,y)*hh-frame*.075+hh*100)%Math.max(1,hh-5));ellipse(bx,by,.8,.6,'#d5f4ef9b')}
   R(a+2,b+2,1.2,hh-4,'#c7e9ec8c');R(a+ww-4,b+2,1,hh-4,'#b3d8e35e');
  }else if(['pipe','pump','sensor'].includes(type)){
   pipe([[a+2,b+hh*.65],[a+ww*.3,b+hh*.65],[a+ww*.3,b+4],[a+ww-5,b+4],[a+ww-5,b+hh-3]],4);
   ellipse(a+ww*.54,b+hh*.53,6,5,'#122d39');ellipse(a+ww*.54,b+hh*.53,4.8,4.2,'#8ca3a7');ellipse(a+ww*.54,b+hh*.53,3,2.6,accent);line([[a+ww*.54,b+hh*.53],[a+ww*.54+2,b+hh*.53-2]],'#263e46',.7);
  }else if(type==='porous'){
   for(let yy=0;yy<Math.floor(hh/3.7);yy++)for(let xx=0;xx<Math.floor(ww/4);xx++){let xx0=a+2+xx*4,yy0=b+2+yy*3.7;ellipse(xx0,yy0,1.7,1.55,'#ad9878');ellipse(xx0-.4,yy0-.5,.7,.5,'#e1c89b')}
   line([[a+1,b+hh*.49],[a+ww*.3,b+hh*.36],[a+ww*.68,b+hh*.63],[a+ww-2,b+hh*.5]],'#9de5d3',.7);
  }else if(type==='chemical'||type==='cargo'){
   for(let j=0;j<Math.max(2,Math.floor(ww/9));j++){let xx=a+2+j*8;grad(xx,b+4,5,hh-6,j%2?light:accent,'#59696c');R(xx+1,b+2,3,2,'#b6c5b9');R(xx+.5,b+5,1,hh-8,'#f8eee287')}
  }else if(type==='erosion'){
   grad(a+2,b+hh*.6,ww-4,hh*.34,'#d5c4ae','#8e8582');for(let j=0;j<10;j++){let xx=a+3+rand(j,x)*(ww-6),yy=b+1+rand(j,y)*hh*.51;R(xx,yy,1,1,'#edbc7a');line([[xx-1,yy-1.8],[xx,yy]],'#e6ba7b70',.45)}
  }else screen(a+1,b+1,ww-2,hh-2);
  R(x+3,y+h+1,w*.23,2,'#0d2733');R(x+4,y+h+1.4,1.3,1.1,accent);R(x+7,y+h+1.4,1.3,1.1,'#e1c079');
 }
 function sprite(x,y,name,player=false){
  // Hand-built sixteen-bit character silhouettes. Lighting remains continuous
  // at subpixel coordinates while sprite pixels retain hard edges.
  const cs={Leo:['#efb985','#c37738','#e9b45c','#8d492c'],Maya:['#edba92','#8661a0','#bfe0c7','#544b78'],Ivo:['#b88155','#b4a55e','#536c68','#756342'],Nara:['#bd8a6a','#5076aa','#4d354c','#2d4f81'],Caio:['#ebbf9d','#5d9e80','#bc7748','#365f58']},[skin,coat,hair,shade]=cs[name]||cs.Leo;
  x=Math.round(x*4)/4;y=Math.round(y*4)/4;const bob=player&&walking?Math.sin(frame*.54)*.65:0,step=player&&walking?Math.round(Math.sin(frame*.55)*1.6):0;
  shadow(x,y+6,13,4);y+=bob;
  const p=(xx,yy,w,h,c)=>R(x+xx,y+yy,w,h,c);
  p(-5,1,4,6+step,'#172834');p(1,1,4,6-step,'#172834');p(-5,6+step,4,2,'#111d25');p(1,6-step,4,2,'#111d25');p(-4,5+step,3,1,'#8ba0a1');p(2,5-step,3,1,'#8ba0a1');
  p(-6,-8,12,12,'#122532');p(-5,-7,10,10,coat);p(-5,-6,3,8,shade);p(3,-6,2,8,'#ffffff21');p(-1,-6,2,9,'#1e3949');p(-6,-5,2,8,coat);p(5,-5,2,8,shade);p(-6,2,2,2,skin);p(5,2,2,2,skin);p(-3,0,6,1,'#dfc89d');p(-3,-4,2,2,'#eedda6');p(2,-4,2,1,'#e7d6a2');
  p(-5,-16,10,9,'#15222c');p(-4,-15,8,8,skin);p(-5,-15,2,4,hair);p(3,-15,2,4,hair);p(-4,-17,8,4,hair);p(-3,-18,6,2,hair);p(-3,-17,5,1,'#fff0c63e');p(-4,-13,2,2,hair);p(2,-14,2,1,hair);
  p(-3,-12,2,1,'#202b34');p(2,-12,1,1,'#202b34');p(-1,-10,2,1,'#9e6957');p(-3,-8,6,2,'#d39a79');p(-4,-6,3,1,'#cfd6bf');p(1,-6,3,1,'#cfd6bf');
  if(player){p(heading>0?5:-8,-4,3,6,'#e3bd75');p(heading>0?6:-7,-3,2,4,'#956a42');}
 }
 function furniture(o){let x=o.x*S+2,y=o.y*S+2,w=o.w*S-5,h=o.h*S-9;
  if(o.type==='apparatus'){apparatus(x,y,w,h,D.missions[i].theme);return;}
  if(o.type==='crates'){for(let j=0;j<o.w;j++){let xx=x+j*S;box(xx,y,12,h,'#a98a62','#66503c',4);R(xx+2,y+3,8,h-5,'#bca078');line([[xx+2,y+3],[xx+10,y+h-2]],'#7b634a',1.1);line([[xx+10,y+3],[xx+2,y+h-2]],'#7b634a',1.1);R(xx+4,y+h+1,5,1,'#c4b38f')}return;}
  if(o.type==='desk'){box(x,y,w,h,'#a8a28c','#555950',5);screen(x+4,y+3,11,Math.max(5,h-7));R(x+3,y+h-3,14,2,'#152a33');for(let j=0;j<6;j++)R(x+4+j*2,y+h-2,1,.6,'#a3b1aa');R(x+20,y+3,7,7,'#e4e1ca');for(let j=0;j<4;j++)R(x+21,y+4+j*1.3,5,.45,'#687e80');return;}
  box(x,y,w,h,'#a18c72','#5b544d',3);R(x+3,y+2,w-6,h-4,'#8eaaac');R(x+2,y+h+3,3,2,'#15232a');R(x+w-5,y+h+3,3,2,'#15232a');
 }
 function object(o){let x=o.pos[0]*S+8,y=o.pos[1]*S+8,done=visited.includes(o.id);
  if(o.type==='npc'){sprite(x,y,o.id==='crew'?D.missions[i].crew[0]:D.missions[i].crew[1]);}
  else if(o.type==='diagram'){box(x-11,y-10,22,13,'#afbab1','#53636b',3);R(x-8,y-7,16,9,'#e7e2cb');line([[x-6,y-3],[x-1,y-3],[x-1,y-5],[x+5,y-5],[x+5,y]],'#4b777d',.8);R(x-6,y,4,.65,'#728a8c');R(x+2,y-2,4,.7,'#b88b55');}
  else if(o.type==='locker'){box(x-10,y-14,20,18,'#72898e','#364d56',5);grad(x-8,y-12,16,14,'#a5b3ae','#6d827f');R(x-1,y-12,1,14,'#344a51');for(let dx of [-6,2]){for(let j=0;j<3;j++)R(x+dx,y-10+j*1.4,4,.55,'#455c61');R(x+dx+2,y-3,1,3,'#27373b')}R(x+6,y+2,2,1.5,done?'#8ce9aa':'#e7a668');}
  else if(o.type==='door'){box(x-11,y-20,22,24,'#8ba7a8','#344a56',3);grad(x-9,y-18,18,20,'#657b86','#334758');R(x-1,y-18,2,20,'#1b313f');for(let dx of [-8,3]){grad(x+dx,y-15,5,9,'#658d9e','#1c4560');R(x+dx+.5,y-14,.7,7,'#bfd9da75')}R(x+6,y-3,2.2,2.3,calibrated||room?'#86e3aa':'#f19e78');glow(x+7,y-2,5,calibrated||room?'rgba(113,250,168,.30)':'rgba(255,137,91,.26)');}
  else if(o.type==='terminal'){box(x-10,y-11,20,14,'#78959a','#3f585e',6);screen(x-7,y-8,14,9);R(x-6,y+3,8,1.5,'#101e29');for(let j=0;j<5;j++)R(x-5+j*1.4,y+3.2,.7,.5,'#b0c9b9');}
  else apparatus(x-11,y-10,22,14,D.missions[i].theme);
  if(active===o.id){const cy=y-22;poly([[x,cy-2],[x+2.4,cy],[x,cy+2.4],[x-2.4,cy]],'#f8df98');glow(x,cy,6,'rgba(250,217,132,.24)')}
 }
 // Sort foreground by ground-contact depth so Leo walks behind near objects.
 const layers=[...(objects.furniture||[]).map(o=>({y:(o.y+o.h)*S-3,draw:()=>furniture(o)})),...objects.map(o=>({y:o.pos[1]*S+14,draw:()=>object(o)})),{y:visualPos[1]*S+14,draw:()=>sprite(visualPos[0]*S+8,visualPos[1]*S+8,'Leo',true)}];
 layers.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
 // Atmosphere: light falloff and subtle mist over the physical scene, not the UI.
 ctx.save();ctx.globalCompositeOperation='screen';for(let x of [37,113,209,281])glow(x,36,39,'rgba(31,105,155,.10)');for(let x of [52,160,272])glow(x,34,19,'rgba(142,94,38,.11)');ctx.restore();
 let vignette=ctx.createRadialGradient(160,95,56,160,95,180);vignette.addColorStop(0,'#07101b00');vignette.addColorStop(.65,'#07101b0a');vignette.addColorStop(1,'#050a17a8');R(0,0,320,192,vignette);
 // Soft dust motes from the ceiling lights.
 for(let j=0;j<14;j++){let x=20+rand(j,i)*280,y=32+(rand(i,j)*99+frame*.025)%110;R(x,y,.5,.5,'#f4deb139')}
 ctx.setTransform(1,0,0,1,0,0);
}
function mount(container,opt){
 const i=opt.index,def=D.missions[i],chapter=M.chapters[i],lang=opt.language, tr=k=>D.t(k,lang), old=k=>T.get(k,lang).replaceAll('Lia','Maya'), fmt=(n,d=3)=>typeof n==='number'?new Intl.NumberFormat(opt.locale,{maximumFractionDigits:d}).format(n):n,txt=a=>D.get(a,lang);
 let s=D.clean(opt.data,i),pos=s.position.slice(),objs=layout(i,s.room),moving=[],timer=null,disposed=false,trial=null,dialog=null,openBench=false,active=null,frame=0,visual=pos.slice(),heading=1,anim=0,lastFrame=0,visible=typeof IntersectionObserver!=='function',paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const q=sel=>container.querySelector(sel),save=()=>{s.position=pos.slice();opt.save(JSON.parse(JSON.stringify(s)))};
 const names={crew:def.crew[0],partner:def.crew[1],diagram:tr('diagram'),locker:tr('locker'),terminal:tr('terminal'),door:tr(s.room?'backroom':'door'),shelf:tr('shelf'),bench:tr('bench')};
 if(!walkable(pos,objs))pos=[9,9];visual=pos.slice(); 
 container.innerHTML='<section class="adv-shell"><div class="adv-head"><div><h2>'+esc(txt(def.place))+'</h2><p id="adv-room-name">'+esc(tr(s.room?'workRoom':'chapterRoom'))+'</p></div><button type="button" class="rpg-btn adv-notebook-toggle" data-adv="notebook" aria-expanded="false" aria-controls="adv-journal">▤ '+esc(tr('evidence'))+' <b id="adv-count">0/4</b></button></div><div class="adv-layout"><div class="adv-playfield"><div class="adv-stage" role="group" aria-label="'+esc(tr('explore'))+'"><canvas id="adv-scene" width="1280" height="768" tabindex="0" aria-label="'+esc(tr('move'))+'"></canvas><div class="adv-hotspots"></div><div class="adv-room-tag" aria-hidden="true">NEREIDA / '+String(i+1).padStart(2,'0')+'-'+(s.room?'B':'A')+'</div><div class="adv-context" id="adv-context" hidden><button type="button" class="rpg-btn" data-adv="interact"><span id="adv-near"></span> <kbd>E</kbd></button></div></div><div class="adv-controls"><div class="adv-dpad"><button type="button" data-move="0,-1" aria-label="↑">▲</button><div><button type="button" data-move="-1,0" aria-label="←">◀</button><button type="button" data-move="0,1" aria-label="↓">▼</button><button type="button" data-move="1,0" aria-label="→">▶</button></div></div><button type="button" class="rpg-btn adv-mobile-action" data-adv="interact" disabled>'+esc(tr('interact'))+'</button><details class="adv-help"><summary aria-label="'+esc(tr('move'))+'">?</summary><p>'+esc(tr('move'))+'</p></details></div><div class="adv-dialog" id="adv-dialog" aria-live="polite" hidden></div><div id="adv-work"></div></div><aside class="adv-journal" id="adv-journal" hidden><div class="adv-notehead"><b>'+esc(tr('evidence'))+'</b><button type="button" class="rpg-btn adv-close" data-adv="notebook" aria-label="'+esc(tr('continue'))+'">×</button></div><div id="adv-notes"></div></aside></div></section>';
 const canvas=q('#adv-scene');
 function draw(){paint(canvas,i,s.room,objs,pos,s.seen,active,frame++,s.calibrated,visual,heading,!same(visual,pos));}
 function paintNow(){if(disposed)return;active=objs.find(o=>near(pos,o.pos))?.id||null;const context=q('#adv-context');context.hidden=!active;q('#adv-near').textContent=active?names[active]:'';container.querySelectorAll('[data-adv="interact"]').forEach(b=>b.disabled=!active);q('.adv-mobile-action').title=active?names[active]:tr('near');q('.adv-mobile-action').setAttribute('aria-label',active?tr('interact')+': '+names[active]:tr('interact'));
 if(active){context.style.left=clamp((pos[0]+.5)/W*100,16,84)+'%';context.style.top=clamp((pos[1]+.5)/H*100,15,82)+'%';}
 q('.adv-hotspots')?.querySelectorAll('button').forEach(b=>{b.classList.toggle('active',b.dataset.target===active);b.classList.toggle('visited',s.seen.includes(b.dataset.target))});
 if(paused||!anim){visual=pos.slice();if(visible)draw();}
 }
 function syncFrame(){if(!disposed&&!paused&&visible&&!document.hidden){if(!anim){lastFrame=0;anim=requestAnimationFrame(tick)}}else{if(anim)cancelAnimationFrame(anim);anim=0;lastFrame=0}}
 function tick(t){anim=0;if(disposed||paused||!visible||document.hidden)return;if(t-lastFrame>=45){let delta=Math.min(1,(t-lastFrame)/115);lastFrame=t;let dx=pos[0]-visual[0],dy=pos[1]-visual[1];if(Math.abs(dx)>.05)heading=Math.sign(dx);visual=[Math.abs(dx)<.03?pos[0]:visual[0]+dx*delta,Math.abs(dy)<.03?pos[1]:visual[1]+dy*delta];draw();}anim=requestAnimationFrame(tick);}
 function closeDialog(){dialog=null;q('#adv-dialog').hidden=true;q('#adv-dialog').innerHTML='';}
 function closeBench(){openBench=false;q('#adv-work').innerHTML='';trial=null;}
 function toggleNotebook(){let j=q('#adv-journal'),b=q('.adv-notebook-toggle');j.hidden=!j.hidden;b.setAttribute('aria-expanded',String(!j.hidden));if(!j.hidden)j.querySelector('button').focus({preventScroll:true});else b.focus({preventScroll:true});}
 function labels(){q('.adv-hotspots').innerHTML=objs.map(o=>'<button type="button" data-target="'+o.id+'" title="'+esc(names[o.id])+'" aria-label="'+esc(names[o.id])+'" style="left:'+((o.pos[0]+.5)/W*100)+'%;top:'+((o.pos[1]+.5)/H*100)+'%"><span>'+esc(o.type==='npc'?'…':o.id==='door'?'↗':'·')+'</span><span class="adv-tooltip">'+esc(names[o.id])+'</span></button>').join('')}
 function goals(){return M.solve(i,M.defaults(i)).goals.map(g=>'<li>'+esc(old(g.key))+' <b>'+esc(g.target)+' '+esc(g.unit)+'</b></li>').join('')}
 function notes(){q('#adv-count').textContent=s.seen.length+'/4';let parts=[];if(s.seen.includes('crew'))parts.push('<section><b>'+esc(tr('objective'))+' · '+esc(def.crew[0])+'</b><ul>'+goals()+'</ul></section>');if(s.seen.includes('partner'))parts.push('<section><b>'+esc(def.crew[1])+' · '+esc(tr('key'))+'</b><p>'+esc(txt(def.clue))+'</p></section>');if(s.seen.includes('diagram'))parts.push('<section><b>'+esc(tr('diagram'))+'</b><code>'+esc(def.formula)+(def.extra?'<br>'+esc(def.extra.formula):'')+'</code><p>'+esc(chapter.topic)+'</p></section>');if(s.seen.includes('locker'))parts.push('<section><b>'+esc(tr('readings'))+'</b><p>'+esc(def.reading)+(def.extra?' · '+esc(def.extra.reading):'')+'</p></section>');if(!parts.length)parts.push('<p>'+esc(tr('noClues'))+'</p>');if(s.seen.length<4)parts.push('<p class="adv-muted">'+esc(tr('missing'))+': '+(4-s.seen.length)+'</p>');if(s.calibrated)parts.push('<section class="adv-unlock">✓ '+esc(tr('calOK'))+'</section>');q('#adv-notes').innerHTML=parts.join('')}
 function say(name,content,action='',caption=''){dialog={name,content,action,caption};q('#adv-dialog').hidden=false;q('#adv-dialog').innerHTML='<div class="adv-dialog-top"><span class="adv-speaker">'+esc(name)+'</span><button type="button" class="adv-close" data-adv="dismiss" aria-label="'+esc(tr('continue'))+'">×</button></div><div class="adv-dialog-body">'+content+'</div>'+(action?'<button type="button" data-adv="'+action+'" class="rpg-btn primary">'+esc(caption)+'</button>':'');}
 const simple=(name,text)=>say(name,'<p>'+esc(text)+'</p>','close',tr('continue'));
 function collect(id){if(!s.seen.includes(id)){s.seen.push(id);root.NereidaMusic?.cue('clue');save()}notes();paintNow();}
 function interaction(id){if(disposed)return;closeBench();closeDialog();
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
   if(id==='bench'){if(!s.stock){say('Leo','<p>'+esc(tr('shelfText'))+'</p><div class="adv-item">↗ '+esc(tr('shelf'))+'</div>');return;}openBench=true;closeDialog();bench();q('.adv-bench button').focus({preventScroll:true});if(matchMedia('(max-width: 760px), (pointer: coarse), (max-height: 649px)').matches)q('.adv-bench').scrollIntoView({behavior:paused?'auto':'smooth',block:'nearest'});}
 }}
 function calibration(){say(tr('terminal'),'<p>'+esc(tr('calNote'))+'</p><label class="adv-cal-label">'+esc(tr('reference'))+' · '+esc(def.unit)+'<input id="adv-reading" type="text" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="24"></label>'+(def.extra?'<label class="adv-cal-label">'+esc(tr('secondary'))+' · '+esc(def.extra.unit)+'<input id="adv-reading-2" type="text" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="24"></label>':'')+'<button type="button" data-adv="cal" class="rpg-btn primary">'+esc(tr('submit'))+'</button><p role="status" id="adv-cal-feedback"></p>');q('#adv-reading').focus();}
 function changeRoom(r){s.room=r;pos=[9,9];visual=pos.slice();moving=[];clearTimeout(timer);objs=layout(i,r);names.door=tr(r?'backroom':'door');labels();notes();q('#adv-room-name').textContent=tr(r?'workRoom':'chapterRoom');q('.adv-room-tag').textContent='NEREIDA / '+String(i+1).padStart(2,'0')+'-'+(r?'B':'A');q('#adv-work').innerHTML='';simple('Leo',r?tr('shelfText'):tr('explore'));save();paintNow();canvas.focus({preventScroll:true});}
 function move(dx,dy){moving=[];clearTimeout(timer);closeDialog();closeBench();let n=[pos[0]+dx,pos[1]+dy];if(walkable(n,objs)){pos=n;paintNow();save();}}
 function travel(target,adj=false,done){clearTimeout(timer);closeDialog();closeBench();moving=path(pos,target,objs,adj);const step=()=>{if(disposed)return;if(moving.length){pos=moving.shift();paintNow();timer=setTimeout(step,120);}else{paintNow();save();if(done&&(!adj||near(pos,target)))done();}};step();}
 function bench(){q('#adv-work').innerHTML='<section class="adv-bench"><div class="adv-notehead"><b>'+esc(tr('assemble'))+'</b><button type="button" data-adv="closebench" class="adv-close" aria-label="'+esc(tr('continue'))+'">×</button></div><p>'+esc(tr('runNote'))+'</p><div class="adv-parts">'+chapter.controls.map((c,j)=>'<fieldset><legend>'+esc(old(c.key))+'</legend><div class="adv-options">'+def.values[j].map((v,k)=>'<button type="button" data-part="'+j+'" data-value="'+v+'" aria-pressed="'+(s.choices[c.key]===v)+'"><span class="adv-chip">'+String.fromCharCode(65+k)+'</span><strong>'+esc(fmt(v))+'</strong><small>'+esc(c.unit)+'</small></button>').join('')+'</div></fieldset>').join('')+'</div><button type="button" class="rpg-btn primary" data-adv="trial" '+(chapter.controls.every(c=>Number.isFinite(s.choices[c.key]))?'':'disabled')+'>'+esc(tr('run'))+'</button><div id="adv-trial"></div></section>';
 if(trial)report();}
 function report(){let r=trial;if(!r)return;const d=q('#adv-trial');d.innerHTML='<div class="adv-trial"><h3>'+esc(tr('trial'))+'</h3><canvas id="adv-sim" width="900" height="440" aria-label="'+esc(old(chapter.id+'Brief'))+'"></canvas><div class="adv-measure">'+r.goals.map(g=>'<div class="'+(g.pass?'pass':'fail')+'"><span aria-hidden="true">'+(g.pass?'✓':'×')+'</span><div>'+esc(old(g.key))+'<small>'+esc(g.target)+' '+esc(g.unit)+'</small></div><b>'+esc(typeof g.value==='number'?fmt(g.value,g.digits??2):g.value)+' '+esc(g.unit)+'</b></div>').join('')+'</div><p>'+esc(r.ok?tr('success'):old('fail'))+'</p><button type="button" class="rpg-btn '+(r.ok?'primary':'')+'" data-adv="'+(r.ok?'finish':'retry')+'">'+esc(r.ok?tr('finish'):tr('retry'))+'</button></div>';
 try{V.draw(q('#adv-sim'),i,s.choices,r,3400,opt.locale)}catch{}}
 const click=ev=>{let obj=ev.target.closest('[data-target]');if(obj){let o=objs.find(x=>x.id===obj.dataset.target);if(o)travel(o.pos,true,()=>interaction(o.id));return;}let mv=ev.target.closest('[data-move]');if(mv){let [dx,dy]=mv.dataset.move.split(',').map(Number);move(dx,dy);canvas.focus({preventScroll:true});return;}let part=ev.target.closest('[data-part]');if(part){let j=+part.dataset.part,v=+part.dataset.value;if(def.values[j]?.includes(v)){const sy=q('.adv-bench')?.scrollTop||0;s.choices[chapter.controls[j].key]=v;trial=null;save();bench();q('.adv-bench').scrollTop=sy;q('[data-part="'+j+'"][data-value="'+v+'"]')?.focus({preventScroll:true});}return;}let btn=ev.target.closest('[data-adv]');if(!btn)return;let a=btn.dataset.adv;
 if(a==='interact'){let o=objs.find(x=>near(pos,x.pos));if(o)interaction(o.id);}
 else if(a==='close'||a==='dismiss'){closeDialog();canvas.focus({preventScroll:true});}
 else if(a==='notebook'){toggleNotebook();}
 else if(a==='closebench'){closeBench();canvas.focus({preventScroll:true});}
 else if(a==='cal'){let value=Number(q('#adv-reading').value.replace(',','.').trim());if(q('#adv-reading').value.trim()==='')value=NaN;let second=def.extra?Number(q('#adv-reading-2').value.replace(',','.').trim()):0;if(def.extra&&q('#adv-reading-2').value.trim()==='')second=NaN;s.calAttempts++;if(Number.isFinite(value)&&Math.abs(value-def.value)<=def.tol&&(!def.extra||(Number.isFinite(second)&&Math.abs(second-def.extra.value)<=def.extra.tol))){s.calibrated=true;root.NereidaMusic?.cue('success');save();notes();paintNow();say(tr('terminal'),'<p>'+esc(tr('calOK'))+'</p><div class="adv-item">◆ '+esc(tr('transmission'))+'</div><p>'+esc(txt(def.fragment))+'</p>','close',tr('continue'));canvas.focus({preventScroll:true});}else{save();q('#adv-cal-feedback').textContent=tr('wrong');}}
 else if(a==='trial'&&chapter.controls.every(c=>Number.isFinite(s.choices[c.key]))){trial=M.solve(i,s.choices);s.attempts++;save();report();q('#adv-trial').scrollIntoView({behavior:paused?'auto':'smooth',block:'nearest'});}
 else if(a==='retry'){trial=null;bench();}
 else if(a==='finish'&&trial?.ok&&s.calibrated&&s.stock){opt.complete({...s.choices},trial,s.attempts);}
 };
 const key=ev=>{if(ev.key==='Escape'){if(!q('#adv-journal').hidden)toggleNotebook();else if(dialog)closeDialog();else if(openBench)closeBench();canvas.focus({preventScroll:true});return;}if(disposed||!container.isConnected||/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName))return;if(q('#adv-journal').contains(ev.target)||q('#adv-dialog').contains(ev.target)||q('#adv-work').contains(ev.target))return;let d={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[ev.key];if(d){ev.preventDefault();move(...d)}else if(ev.key.toLowerCase()==='e'){ev.preventDefault();let o=objs.find(x=>near(pos,x.pos));if(o)interaction(o.id)}};
 const pointer=ev=>{let rect=canvas.getBoundingClientRect(),p=[Math.floor((ev.clientX-rect.left)/rect.width*W),Math.floor((ev.clientY-rect.top)/rect.height*H)];if(walkable(p,objs))travel(p);};
 container.addEventListener('click',click);container.addEventListener('keydown',key);canvas.addEventListener('click',pointer);
 const submitKey=ev=>{if(['adv-reading','adv-reading-2'].includes(ev.target.id)&&ev.key==='Enter'){ev.preventDefault();q('[data-adv="cal"]')?.click()}};
 container.addEventListener('keydown',submitKey);
 labels();notes();paintNow();draw();syncFrame();if(!s.seen.length&&!s.room)simple('Leo',tr('noise'));canvas.focus({preventScroll:true});
 const watcher=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){visual=pos.slice();draw()}syncFrame()}):null;watcher?.observe(canvas);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),onMotion=()=>{paused=reduce.matches;if(paused){visual=pos.slice();draw()}syncFrame()};
 reduce.addEventListener?.('change',onMotion);document.addEventListener('visibilitychange',syncFrame);
 return()=>{disposed=true;cancelAnimationFrame(anim);clearTimeout(timer);watcher?.disconnect();reduce.removeEventListener?.('change',onMotion);document.removeEventListener('visibilitychange',syncFrame);container.removeEventListener('click',click);container.removeEventListener('keydown',key);container.removeEventListener('keydown',submitKey);canvas.removeEventListener('click',pointer)};
}
root.NereidaAdventure={mount,layout,path,walkable};if(typeof module==='object'&&module.exports)module.exports=root.NereidaAdventure;
})(typeof globalThis==='undefined'?this:globalThis);
