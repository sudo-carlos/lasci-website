/* Nereida social cards: local generation, explicit visitor-controlled sharing only.
   No access tokens, external SDKs, personal-data transmission, or posting on behalf of a player. */
(function(root){
'use strict';
const PUBLIC='https://sudo-carlos.github.io/lasci-website/jogo-nereida.html';
const langs=['pt','en','fr','es','de','zh','ja'];
const strings=`
share|Compartilhar conquista|Share achievement|Partager la réussite|Compartir logro|Erfolg teilen|分享成就|達成を共有
close|Fechar|Close|Fermer|Cerrar|Schließen|关闭|閉じる
title|Conquista de Nereida|Nereida achievement|Réussite Nereida|Logro de Nereida|Nereida-Erfolg|涅瑞伊得成就|ネレイダ達成記録
achieved|MISSÃO CUMPRIDA|MISSION ACCOMPLISHED|MISSION ACCOMPLIE|MISIÓN CUMPLIDA|MISSION ERFÜLLT|任务完成|ミッションクリア
include|Incluir meu codinome no cartão|Include my call sign on the card|Inclure mon indicatif sur la carte|Incluir mi nombre en clave|Meinen Rufnamen auf der Karte anzeigen|在卡片上显示我的代号|カードにコールサインを表示
png|Baixar cartão PNG|Download PNG card|Télécharger la carte PNG|Descargar tarjeta PNG|PNG-Karte herunterladen|下载 PNG 卡片|PNGカードを保存
copy|Copiar legenda|Copy caption|Copier la légende|Copiar texto|Text kopieren|复制文案|キャプションをコピー
copied|Legenda copiada.|Caption copied.|Légende copiée.|Texto copiado.|Text kopiert.|文案已复制。|キャプションをコピーしました。
manual|Selecione e copie a legenda abaixo.|Select and copy the caption below.|Sélectionnez et copiez la légende ci-dessous.|Selecciona y copia el texto.|Text unten markieren und kopieren.|选择并复制下方文案。|下の文章を選択してコピーしてください。
caption|Legenda sugerida|Suggested caption|Légende proposée|Texto sugerido|Vorgeschlagener Text|建议文案|推奨キャプション
image|Cartão da conquista|Achievement card|Carte de réussite|Tarjeta de logro|Erfolgskarte|成就卡片|達成カード
mobile|Instagram / compartilhar imagem|Instagram / share image|Instagram / partager l’image|Instagram / compartir imagen|Instagram / Bild teilen|Instagram / 分享图片|Instagram / 画像を共有
saved|Imagem salva. No Instagram, selecione o PNG em uma publicação ou story.|Image saved. On Instagram, select the PNG for a post or story.|Image enregistrée. Sur Instagram, ajoutez le PNG à une publication ou une story.|Imagen guardada. En Instagram, selecciona el PNG para una publicación o historia.|Bild gespeichert. Wähle in Instagram das PNG für einen Beitrag oder eine Story.|图片已保存。在 Instagram 中选择 PNG 发布帖子或快拍。|画像を保存しました。Instagramの投稿またはストーリーでPNGを選んでください。
help|LinkedIn e Facebook abrem o compositor com o link público do jogo. Copie a legenda e anexe o PNG se desejar. Para Instagram, use o menu de compartilhamento do celular, se disponível, ou baixe a imagem.|LinkedIn and Facebook open the composer with the public game link. Copy the caption and attach the PNG if you wish. For Instagram, use your device's share menu if available, or download the image.|LinkedIn et Facebook ouvrent le compositeur avec le lien public du jeu. Copiez la légende et joignez le PNG si vous le souhaitez. Pour Instagram, utilisez le partage de l’appareil ou téléchargez l’image.|LinkedIn y Facebook abren el editor con el enlace público del juego. Copia el texto y adjunta el PNG si deseas. Para Instagram, usa el menú de compartir del dispositivo o descarga la imagen.|LinkedIn und Facebook öffnen den Beitragseditor mit dem öffentlichen Spiellink. Kopiere den Text und füge das PNG auf Wunsch an. Für Instagram teile über das Gerät oder lade das Bild herunter.|LinkedIn 和 Facebook 打开含游戏公开链接的发布编辑器。可复制文案并自行附上 PNG。Instagram 请使用设备分享菜单或下载图片。|LinkedInとFacebookでは公開ゲームリンク付きの投稿画面が開きます。必要なら文章をコピーしてPNGを添付してください。Instagramは端末の共有メニューまたは画像保存を利用します。
noAuto|Nada é publicado automaticamente. O cartão é criado no seu aparelho; o codinome é opcional.|Nothing posts automatically. The card is generated on your device; the call sign is optional.|Rien n’est publié automatiquement. La carte est générée sur votre appareil ; l’indicatif est facultatif.|Nada se publica automáticamente. La tarjeta se genera en tu dispositivo; el nombre en clave es opcional.|Nichts wird automatisch veröffentlicht. Die Karte entsteht auf deinem Gerät; der Rufname ist optional.|不会自动发布任何内容。卡片在设备上生成；代号可选。|自動投稿は行われません。カードは端末内で生成され、コールサインは任意です。
preview|O link público funcionará quando esta versão do jogo estiver publicada.|The public link will work once this version of the game is published.|Le lien public fonctionnera lorsque cette version sera publiée.|El enlace público funcionará cuando se publique esta versión del juego.|Der öffentliche Link funktioniert, sobald diese Spielversion veröffentlicht ist.|此版本发布后，公开链接才会生效。|公開版の配信後にリンクが機能します。
unavailable|Não foi possível gerar a imagem. Tente novamente.|Could not generate the image. Please try again.|Impossible de générer l’image. Réessayez.|No se pudo generar la imagen. Inténtalo de nuevo.|Das Bild konnte nicht erzeugt werden. Bitte erneut versuchen.|无法生成图片，请重试。|画像を生成できませんでした。再試行してください。
text|Concluí uma missão no Nereida, o RPG de mecânica dos fluidos e CFD do LaSCI/UFCAT!|I completed a mission in Nereida, the LaSCI/UFCAT fluid mechanics and CFD RPG!|J’ai terminé une mission de Nereida, le RPG de mécanique des fluides et CFD du LaSCI/UFCAT !|¡Completé una misión de Nereida, el RPG de mecánica de fluidos y CFD de LaSCI/UFCAT!|Ich habe eine Mission in Nereida abgeschlossen, dem Strömungsmechanik- und CFD-RPG des LaSCI/UFCAT!|我完成了 LaSCI/UFCAT 流体力学与 CFD 角色扮演游戏涅瑞伊得的一项任务！|LaSCI/UFCATの流体力学・CFD RPG「ネレイダ」のミッションをクリアしました！
`;
const D=Object.fromEntries(strings.trim().split('\n').map(l=>{const [k,...v]=l.split('|');if(v.length!==7)throw Error(k);return[k,v]}));
const I=root.LaSCII18n,T=root.FluidRPGText,V=root.FluidRPGVisuals;
const language=()=>I?.lang||'pt',L=k=>D[k]?.[Math.max(0,langs.indexOf(language()))]??k;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const social=(base,param='url')=>base+'?'+param+'='+encodeURIComponent(PUBLIC);
const image=src=>new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});
function drawStar(ctx,cx,cy,R,filled){ctx.save();ctx.beginPath();for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,r=i%2?R*.44:R;let x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fillStyle=filled?'#f6cf87':'#244652';ctx.fill();ctx.lineWidth=5;ctx.strokeStyle=filled?'#fce4ab':'#79988f';ctx.stroke();ctx.restore();}
function wrap(ctx,s,max){let arr=[],chunk='',words=s.includes(' ')?s.split(/\s+/):Array.from(s),sep=s.includes(' ')?' ':'';for(const word of words){let test=chunk?chunk+sep+word:word;if(ctx.measureText(test).width>max&&chunk){arr.push(chunk);chunk=word}else chunk=test}if(chunk)arr.push(chunk);return arr;}
function canvasText(ctx,s,x,y,size,color,weight=600,align='left'){ctx.font=weight+' '+size+'px system-ui, "Noto Sans CJK SC", "Noto Sans CJK JP", sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y);}
async function draw(canvas,{index,stars,count,name,include=false}){
 let ctx=canvas.getContext('2d');const W=1080,H=1080;canvas.width=W;canvas.height=H;
 let grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#0d2839');grad.addColorStop(1,'#184b4d');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 ctx.lineWidth=1;ctx.strokeStyle='#87bdc11b';for(let j=0;j<W;j+=46){ctx.beginPath();ctx.moveTo(j,0);ctx.lineTo(j,H);ctx.stroke();ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(W,j);ctx.stroke()}
 ctx.strokeStyle='#d1ab72';ctx.lineWidth=3;ctx.strokeRect(26,26,1028,1028);ctx.strokeStyle='#719c99';ctx.lineWidth=1;ctx.strokeRect(40,40,1000,1000);
 let uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(V.mapSVG(count));
 const [map,logo]=await Promise.all([image(uri),image('images/website_logo.svg')]);
 ctx.save();ctx.globalAlpha=.24;ctx.drawImage(map,64,176,952,542);ctx.restore();
 ctx.fillStyle='#0d2939e6';ctx.beginPath();ctx.roundRect(61,245,958,590,22);ctx.fill();
 ctx.fillStyle='#f1f4e8';ctx.beginPath();ctx.roundRect(74,73,126,126,19);ctx.fill();ctx.drawImage(logo,89,88,96,96);
 canvasText(ctx,'LaSCI',220,126,43,'#edf4e8',800);canvasText(ctx,'UFCAT · 2042',222,169,23,'#b9ddd1',550);
 canvasText(ctx,'NEREIDA',1000,125,38,'#f3d49a',800,'right');canvasText(ctx,'RPG · CFD',1000,164,22,'#b9ddd1',650,'right');
 canvasText(ctx,L('achieved'),540,304,30,'#efc989',800,'center');
 canvasText(ctx,T.get('chapter',language())+' '+String(index+1).padStart(2,'0')+' / 12',540,353,24,'#d0e4d9',550,'center');
 const title=T.get('m_'+root.FluidRPGModel.chapters[index].id,language());let sz=58,lines=[];do{ctx.font='800 '+sz+'px system-ui, "Noto Sans CJK SC", "Noto Sans CJK JP", sans-serif';lines=wrap(ctx,title,870);if(lines.length<=3)break;sz-=4;}while(sz>30);
 let pos=430+(3-lines.length)*30;for(let j=0;j<lines.length;j++)canvasText(ctx,lines[j],540,pos+j*(sz+10),sz,'#f4f0d7',800,'center');
 const starY=680;for(let i=0;i<3;i++)drawStar(ctx,420+i*120,starY,51,i<stars);
 canvasText(ctx,stars+' / 3 ★ · '+count+' / 12',540,770,27,'#f9d591',700,'center');
 if(include&&name){ctx.font='650 28px system-ui, sans-serif';let ss=name.slice(0,35);while(ctx.measureText(ss).width>890&&ss.length>2)ss=ss.slice(0,-2)+'…';canvasText(ctx,'◈ '+ss,540,884,28,'#c5f2dc',650,'center');}
 canvasText(ctx,'sudo-carlos.github.io/lasci-website',540,973,25,'#c1dfd1',550,'center');
}
function open(data){
 if(document.getElementById('nereida-share-dialog'))return;
 const dialog=document.createElement('dialog');dialog.id='nereida-share-dialog';dialog.className='rpg-share-dialog';dialog.setAttribute('aria-labelledby','nereida-share-title');
 const ctitle=T.get('m_'+root.FluidRPGModel.chapters[data.index].id,language());
 const caption=L('text')+'\n'+T.get('chapter',language())+' '+(data.index+1)+': '+ctitle+' · '+'★'.repeat(data.stars)+'☆'.repeat(3-data.stars)+'\n'+PUBLIC;
 dialog.innerHTML='<div class="rpg-share-header"><h2 id="nereida-share-title">'+escape(L('title'))+'</h2><button type="button" class="rpg-share-close" aria-label="'+escape(L('close'))+'">×</button></div><div class="rpg-share-grid"><div><canvas id="nereida-achievement-card" width="1080" height="1080" aria-label="'+escape(L('image'))+'" role="img"></canvas><label class="rpg-share-include" '+(data.name?'':'hidden')+'><input type="checkbox" id="nereida-include-name"> '+escape(L('include'))+'</label></div><div><p>'+escape(L('help'))+'</p><div class="rpg-share-actions"><a class="rpg-share-social linkedin" rel="noopener noreferrer" target="_blank" href="'+escape(social('https://www.linkedin.com/sharing/share-offsite/'))+'">LinkedIn</a><a class="rpg-share-social facebook" rel="noopener noreferrer" target="_blank" href="'+escape(social('https://www.facebook.com/sharer/sharer.php','u'))+'">Facebook</a><button class="rpg-share-social instagram" id="nereida-native-share" disabled>'+escape(L('mobile'))+'</button><button class="rpg-share-social download" id="nereida-card-download" disabled>'+escape(L('png'))+'</button></div><label class="rpg-share-caption">'+escape(L('caption'))+'<textarea id="nereida-share-caption" readonly rows="4">'+escape(caption)+'</textarea></label><button type="button" class="rpg-share-copy">'+escape(L('copy'))+'</button><p class="rpg-share-msg" role="status" id="nereida-share-msg"></p><p class="rpg-share-privacy">'+escape(L('noAuto'))+'</p>'+(location.origin!=='https://sudo-carlos.github.io'?'<p class="rpg-share-privacy">'+escape(L('preview'))+'</p>':'')+'</div></div>';
 document.body.append(dialog);const canvas=dialog.querySelector('canvas'),download=dialog.querySelector('#nereida-card-download'),native=dialog.querySelector('#nereida-native-share'),msg=dialog.querySelector('#nereida-share-msg'),include=dialog.querySelector('#nereida-include-name');let file=null,rev=0;
 const close=()=>dialog.close();dialog.querySelector('.rpg-share-close').onclick=close;dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 async function build(){let claim=++rev;download.disabled=native.disabled=true;file=null;try{await draw(canvas,{...data,include:include.checked});const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('png');if(claim!==rev||!dialog.isConnected)return;file=new File([blob],'nereida-capitulo-'+String(data.index+1).padStart(2,'0')+'.png',{type:'image/png'});download.disabled=native.disabled=false;}catch{msg.textContent=L('unavailable');}}
 function saveFile(){if(!file)return;let u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
 include.addEventListener('change',build);download.onclick=saveFile;
 native.onclick=async()=>{if(!file)return;const payload={files:[file],title:'NEREIDA · LaSCI'};try{if(navigator.share&&navigator.canShare?.(payload)){await navigator.share(payload);return}}catch(err){if(err?.name==='AbortError')return}saveFile();msg.textContent=L('saved');};
 dialog.querySelector('.rpg-share-copy').onclick=async()=>{try{await navigator.clipboard.writeText(caption);msg.textContent=L('copied')}catch{let t=dialog.querySelector('textarea');t.focus();t.select();msg.textContent=L('manual')}};
 try{dialog.showModal()}catch{dialog.setAttribute('open','')};build();
}
root.FluidRPGShare={open,L,publicURL:PUBLIC,draw,strings:D};
})(window);
