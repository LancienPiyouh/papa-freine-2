'use strict';
(()=>{
const $=id=>document.getElementById(id);let world;
try{world=new CartWorld($('world'));}catch(e){$('fatal').hidden=false;$('fataltext').textContent=e.message;return;}
let ws=null,connected=false,offline=false,localSim=null,localPending=[{},{}],localLast=[{},{}];
let role=0,host=false,players=[],urls=[],game=null,lastMode='',seed=0,lastEvent=0;
let lastFrame=0,clock=0,calloutTime=0,toastTime=0,bannerTime=0,muted=false,joining=false,selectedGame='race';
const keys=new Set(),touch={left:false,right:false,jump:false,brake:false,boost:false,throw:false};
const isTouch=()=>'ontouchstart' in window||navigator.maxTouchPoints>0||window.matchMedia?.('(pointer: coarse)').matches;
const chosenName=()=>$('name').value.trim()||'L’Ancien';
let token='';try{token=localStorage.getItem('papa-token')||'';}catch{}
const emptyIn=()=>({steer:0,brake:false,throw:false,boost:false,jump:false});
let input1=emptyIn(),input2=emptyIn();

let ac,master,engine,engineGain,beat=0,nextBeat=0;
function audio(){try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=muted?0:.2;master.connect(ac.destination);engine=ac.createOscillator();engine.type='triangle';engineGain=ac.createGain();engineGain.gain.value=0;engine.connect(engineGain);engineGain.connect(master);engine.start();}ac.resume().catch(()=>{});}catch{}}
function tone(f,d=.15,type='triangle',volume=.2,end){if(!ac||muted)return;const o=ac.createOscillator(),v=ac.createGain(),now=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,now);if(end)o.frequency.exponentialRampToValueAtTime(end,now+d);v.gain.setValueAtTime(volume,now);v.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(v);v.connect(master);o.start();o.stop(now+d+.02);}
function soundEvent(e){
 if(e.type==='pickup'){tone(660,.12,'sine',.4);setTimeout(()=>tone(990,.15,'sine',.25),70);}
 else if(e.type==='crash'||e.type==='bump'||e.type==='cartbump'||e.type==='spinhit'||e.type==='edge'||e.type==='out')tone(95,.28,'sawtooth',.24,35);
 else if(e.type==='fall')tone(220,.4,'sine',.28,55);
 else if(e.type==='jump')tone(260,.2,'sine',.28,580);
 else if(e.type==='ramp')tone(220,.35,'sine',.32,760);
 else if(e.type==='trick'){tone(523,.12,'triangle',.3);setTimeout(()=>tone(659,.12,'triangle',.3),80);setTimeout(()=>tone(1046,.22,'triangle',.35),160);}
 else if(e.type==='smash'||e.type==='throw')tone(320,.18,'square',.12,75);
 else if(e.type==='overheat')tone(660,.45,'square',.08,330);
 else if(e.type==='boost')tone(180,.55,'sawtooth',.12,520);
 else if(e.type==='yank')tone(150,.2,'square',.14,90);
 else if(e.type==='go')tone(880,.45,'sine',.4);
 else if(e.type==='garage'||e.type==='finish'){tone(523,.18,'triangle',.35);setTimeout(()=>tone(659,.18,'triangle',.35),140);setTimeout(()=>tone(784,.4,'triangle',.4),280);}
}
function music(){
 if(!ac)return;const active=game?.mode==='playing'&&!muted;
 const sp=game?.carts?Math.max(game.carts[0]?.speed||0,game.carts[1]?.speed||0):0;
 engine.frequency.setTargetAtTime(38+sp*3,ac.currentTime,.1);engineGain.gain.setTargetAtTime(active?.035:0,ac.currentTime,.1);
 if(!active||clock<nextBeat)return;nextBeat=clock+.26;
 const bass=[130.81,164.81,174.61,146.83];tone(bass[Math.floor(beat/8)%4]/2,.2,'triangle',.075);
 if(beat%2===0)tone([523.25,659.25,783.99,659.25,587.33,698.46,880,698.46][Math.floor(beat/2)%8],.11,'sine',.04);
 if(beat%4===0)tone(90,.1,'sine',.09,30);beat++;
}

function toast(text){$('toast').textContent=text;$('toast').style.display='block';toastTime=4;}
function callout(text){$('callout').textContent=text;calloutTime=2.2;}
function banner(text,duration=3){$('banner').textContent=text;bannerTime=duration;}
function localSnap(){const {objects,...rest}=localSim;return {...rest,objects:objects.filter(o=>!o.active).map(o=>o.id),players};}
function startOffline(){
 offline=true;connected=true;joining=false;host=true;role=/piyouh/i.test(chosenName())?1:0;
 players=[{name:role===0?chosenName():'L’Ancien',role:0,connected:true,host:true},{name:role===1?chosenName():'Piyouh',role:1,connected:true,host:false}];
 localSim=PapaSim.create(86);world.objects=localSim.objects;seed=localSim.seed;
 $('entry').hidden=true;$('lobby').hidden=false;$('connect').disabled=false;
 receive(localSnap());updateLobby();
}
function send(data){
 if(offline){
  if(data.type==='input'){
   const take=(q,k)=>{q=q||{};for(const e of ['throw','boost','jump'])if(q[e]&&!localLast[k][e])localPending[k][e]=true;localLast[k]={...q};};
   take(data.input,0);take(data.input2,1);
  }else if(data.type==='action'){
   if(data.action==='start'){PapaSim.start(localSim,{game:data.game,setup:data.setup==='online'?'solo':data.setup});world.objects=localSim.objects;seed=localSim.seed;world.lastEvent=0;world.fx=[];world.projectiles=[];lastEvent=0;oldChapter=0;finalWarning=false;localPending=[{},{}];localLast=[{},{}];receive(localSnap());}
   else if(data.action==='pause'){PapaSim.pause(localSim);receive(localSnap());}
   else if(data.action==='resume'){PapaSim.resume(localSim);receive(localSnap());}
   else if(data.action==='lobby'){localSim=PapaSim.create(localSim.seed);world.objects=localSim.objects;seed=localSim.seed;receive(localSnap());}
   else if(data.action==='swap'){players.reverse();updateLobby();}
  }
  return;
 }
 if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data));
}
function action(act,extra={}){send({type:'action',action:act,...extra});}
function clearInput(){keys.clear();for(const k in touch)touch[k]=false;input1=emptyIn();input2=emptyIn();send({type:'input',input:input1,input2});}
function pname(i){return players[i]?.name||(i===0?'L’Ancien':'Piyouh');}

function openConnection(){
 if(joining||connected)return;audio();
 if(offline||location.protocol==='file:'||/github\.io|netlify\.app|vercel\.app|itch\.io/i.test(location.hostname)){startOffline();return;}
 joining=true;$('connectionerror').textContent='';$('connect').disabled=true;
 ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);
 ws.onopen=()=>send({type:'join',name:chosenName(),token});
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}
  if(m.type==='welcome'){
   connected=true;joining=false;role=m.role;host=m.host;token=m.token;urls=m.urls;try{localStorage.setItem('papa-token',token);}catch{}
   if(Array.isArray(m.course)){seed=m.state.seed;world.objects=m.course;}
   $('entry').hidden=true;$('lobby').hidden=false;$('connect').disabled=false;receive(m.state);updateLobby();
  }else if(m.type==='course'){seed=m.seed;world.objects=m.objects;world.lastEvent=0;world.fx=[];world.projectiles=[];lastEvent=0;oldChapter=0;finalWarning=false;}
  else if(m.type==='players'){players=m.players;urls=m.urls;updateLobby();}
  else if(m.type==='state')receive(m.state);
  else if(m.type==='role'){role=m.role;host=m.host;clearInput();updateLobby();}
  else if(m.type==='error'){toast(m.message);$('connectionerror').textContent=m.message;joining=false;$('connect').disabled=false;}
 };
 ws.onclose=()=>{
  if(offline)return;
  const was=connected;connected=false;joining=false;$('connect').disabled=false;clearInput();
  if(!was){startOffline();return;}
  toast('Connexion coupée. Reconnexion…');setTimeout(openConnection,1800);
 };
 ws.onerror=()=>{};
}

function updateLobby(){
 if(!players.length&&game)players=game.players||[];
 $('crew').replaceChildren();
 for(let i=0;i<2;i++){
  const p=players[i],el=document.createElement('div');el.className='crewmember'+(!p?.connected?' empty':'');
  el.innerHTML=`<svg><use href="#face-${i?'piyouh':'ancien'}"/></svg><div><small>${i?'CADDIE 02 · PIYOUH':'CADDIE 01 · L’ANCIEN'}</small><strong><i></i></strong></div>`;
  el.querySelector('strong').append(document.createTextNode(p?(p.name+(p.connected?'':' · absent')):'Place libre'));
  $('crew').append(el);
 }
 const both=players.filter(p=>p?.connected).length===2;
 const joinBox=document.querySelector('.joinbox');
 if(offline){
  $('start').hidden=false;$('start').disabled=false;$('start').innerHTML='JOUER EN SOLO <span>↗</span>';
  $('local').hidden=isTouch()&&window.innerWidth<820;$('local').disabled=false;$('local').innerHTML='2 JOUEURS · 1 CLAVIER <span>↗</span>';
  $('practice').hidden=true;if(joinBox)joinBox.hidden=true;
  $('waiting').textContent=isTouch()?'Mode mobile activé : boutons tactiles à l’écran !':'Version navigateur : joue en solo ou à 2 sur le même clavier.';
 }else{
  $('local').hidden=false;$('local').disabled=!host;$('start').disabled=!host||!both;
  $('local').innerHTML=host?'2 JOUEURS · 1 CLAVIER <span>↗</span>':'L’HÔTE CHOISIT LE MODE…';
  $('start').innerHTML=host?(both?'2 PC EN RÉSEAU <span>↗</span>':'EN ATTENTE DU 2ᵉ PC…'):'L’HÔTE LANCE LA COURSE…';
  $('waiting').textContent=both?'Les deux PC sont connectés ! Choisissez Course ou Enchaînés.':'Jouez à 2 sur ce clavier, ou ouvrez l’adresse ci-dessous sur le PC de Piyouh.';
  $('practice').hidden=!host;if(joinBox)joinBox.hidden=false;
 }
 $('swap').disabled=$('swapend').disabled=!host||!both;
 $('joinurl').textContent=urls[0]||location.origin;
 $('resume').disabled=!host;$('resume').textContent=host?'ON REPART ↗':'L’HÔTE RELANCE LA PARTIE…';
 $('back').hidden=!host;$('again').disabled=!host;$('again').textContent=host?'REVANCHE ! ↗':'L’HÔTE PRÉPARE LA REVANCHE…';$('backend').hidden=!host;
}

let oldChapter=0,finalWarning=false;
function receive(s){
 if(s.seed!==seed){seed=s.seed;world.objects=PapaSim.course(seed);world.lastEvent=0;world.fx=[];world.projectiles=[];lastEvent=0;oldChapter=0;finalWarning=false;}
 game=s;players=s.players||players;
 for(const e of s.events||[]){if(e.id<=lastEvent)continue;lastEvent=e.id;soundEvent(e);
  const who=e.cart!==undefined?pname(e.cart).toUpperCase():'';
  if(e.type==='pickup')callout(e.kind==='grocery'?`${who} : +1 COURSE !`:e.kind==='soda'?`${who} : +1 SODA TURBO !`:e.kind==='repair'?`${who} : +25% CADDIE !`:`${who} : +3 BAGUETTES !`);
  else if(e.type==='crash'){callout(`${who} A TAPÉ UN OBSTACLE !${e.lost?` −${e.lost} COURSE${e.lost>1?'S':''}`:''}`);$('flash').style.opacity='.22';setTimeout(()=>$('flash').style.opacity='0',140);}
  else if(e.type==='fall'){callout(`${who} EST TOMBÉ DANS UN TROU !`);$('flash').style.opacity='.26';setTimeout(()=>$('flash').style.opacity='0',160);}
  else if(e.type==='spinhit'){callout(`${who} S’EST FAIT BALAYER PAR LE PIÈGE !`);$('flash').style.opacity='.26';setTimeout(()=>$('flash').style.opacity='0',160);}
  else if(e.type==='edge'){callout(`${who} TOUCHE LE BORD ! −12%`);$('flash').style.opacity='.2';setTimeout(()=>$('flash').style.opacity='0',120);}
  else if(e.type==='out'){callout(`${who} EST SORTI DE LA ROUTE !`);$('flash').style.opacity='.35';setTimeout(()=>$('flash').style.opacity='0',220);}
  else if(e.type==='trick')callout(`${who} : SUPER FIGURE ! +250 PTS`);
  else if(e.type==='yank')callout('LA CHAÎNE TIRE ! SYNCHRONISEZ-VOUS !');
  else if(e.type==='overheat')callout(`${who} : LE FREIN SURCHAUFFE !`);
  else if(e.type==='smash')callout(`${who} A CASSÉ L’OBSTACLE À LA BAGUETTE !`);
  else if(e.type==='slip')callout(`${who} GLISSE SUR UNE BANANE !`);
  else if(e.type==='boost')callout(`${who} : TURBO SODA !`);
  else if(e.type==='garage')callout(`${who} EST ARRIVÉ AU GARAGE !`);
 }
 world.consume(s.events);
 if(s.mode!==lastMode){
  clearInput();lastMode=s.mode;const menu=s.mode==='lobby';
  const split=!menu&&s.mode!=='results'&&s.setup==='local'&&s.game==='race';
  document.body.classList.toggle('menu-mode',menu);document.body.classList.toggle('play-mode',!menu);
  document.body.classList.toggle('split',split);$('splitline').hidden=!split;
  $('menu').hidden=$('keyshelp').hidden=!menu;$('hud').hidden=menu||s.mode==='results';
  $('touchui').hidden=!isTouch()||menu||s.mode==='results'||s.mode==='paused';
  $('pause').hidden=s.mode!=='paused';$('results').hidden=s.mode!=='results';
  if(s.mode==='countdown'){banner('',0);callout('');calloutTime=0;updateKeyHints();}
  if(s.mode==='playing'&&s.elapsed<1)banner(s.game==='chain'?'MODE ENCHAÎNÉS !\nRamenez 8 courses ensemble jusqu’au garage !':'LA GRANDE COURSE !\nSautez les obstacles et freinez dans le garage !',4);
  if(s.mode==='paused')$('pausetext').textContent=players.filter(p=>p?.connected).length<2&&s.setup==='online'?'Un pilote est déconnecté. On l’attend avant de repartir.':'Les œufs attendront.';
  if(s.mode==='results')showResults();
  updateLobby();
 }
 updateHUD();
}

function updateKeyHints(){
 if(!game)return;
 const local=game.setup==='local';
 $('p0').querySelector('.keys1').textContent=local?'Q/D diriger · Z/ESPACE saut · S frein · MAJ soda · E baguette':'Q/D ou ←/→ diriger · Z/↑/ESPACE saut · S/↓ frein';
 $('p1').querySelector('.keys1').textContent=local?'←/→ diriger · ↑ saut · ↓ frein · MAJ D soda · ENTRÉE baguette':'En réseau sur son PC';
}

function updateHUD(){
 if(!game||!game.carts)return;const s=game;
 const active=s.carts.filter(c=>c.active);
 const leadS=Math.max(...active.map(c=>c.s));
 const ch=PapaSim.chapter(leadS),z=PapaSim.ZONES[ch];
 $('chapter').textContent=`0${ch+1} / ${z.name}`;
 $('distance').textContent=Math.max(0,Math.ceil(PapaSim.LENGTH-leadS))+' M';
 if(ch!==oldChapter&&s.mode==='playing'){oldChapter=ch;banner(`${z.name}\n${z.sub}`,3.8);}
 if(leadS>PapaSim.LENGTH-150&&!finalWarning&&s.mode==='playing'){finalWarning=true;banner('LE GARAGE EST EN VUE !\nFreinez sous 13 km/h dans la zone jaune !',4.5);}
 $('teambox').hidden=s.game!=='chain';
 if(s.game==='chain')$('teamgro').textContent=s.carts[0].groceries+s.carts[1].groceries;
 $('timer').textContent=`${String(Math.floor(s.elapsed/60)).padStart(2,'0')}:${String(Math.floor(s.elapsed%60)).padStart(2,'0')}`;
 $('countdown').textContent=s.mode==='countdown'?Math.max(1,Math.ceil(s.countdown)):'';
 s.carts.forEach((c,i)=>{
  const card=$('p'+i),mk=$('m'+i);
  card.hidden=!c.active;mk.hidden=!c.active;if(!c.active)return;
  mk.style.left=PapaSim.clamp(c.s/PapaSim.LENGTH,0,1)*100+'%';
  card.querySelector('.nm').textContent=pname(i).toUpperCase();
  card.querySelector('.tag').textContent=c.done==='garage'?'ARRIVÉ !':c.done==='broken'?'CASSÉ':c.done==='salon'?'DANS LE SALON':c.overheat>0?'SURCHAUFFE !':c.turbo>0?'TURBO !':'';
  card.classList.toggle('done',c.done==='garage');card.classList.toggle('broken',c.done==='broken');
  const hp=card.querySelector('.hp');hp.style.width=c.hp+'%';hp.style.background=c.hp<35?'#e8424f':'#5fd07a';
  card.querySelector('.hpn').textContent=Math.ceil(c.hp);
  const hb=card.querySelector('.heatb');hb.style.width=c.heat*100+'%';hb.style.background=c.overheat>0?'#e8424f':'#ffb050';
  card.querySelector('.gro').textContent=c.groceries;card.querySelector('.sod').textContent=c.sodas;
  card.querySelector('.amm').textContent=c.ammo;card.querySelector('.spd b').textContent=Math.round(c.speed*3.6);
 });
}

function showResults(){
 const s=game,r=s.result;if(!r)return;
 $('resultkind').textContent=s.game==='chain'?'BILAN · MODE ENCHAÎNÉS':'BILAN · LA GRANDE COURSE';
 $('stars').textContent='★'.repeat(r.stars)+'☆'.repeat(3-r.stars);
 if(s.game==='chain'){
  $('resulttitle').textContent=r.title;
  $('resultquip').textContent=r.win?`${r.total} courses ramenées ensemble ! Score d’équipe : ${r.team} pts.`:r.reason==='broken'?'Un des caddies a rendu l’âme en route…':r.reason==='salon'?'Le garage était juste avant le salon !':'Il fallait au moins 8 courses à vous deux.';
 }else if(r.winner>=0){
  $('resulttitle').textContent=`${pname(r.winner).toUpperCase()} GAGNE !`;
  $('resultquip').textContent=`Victoire avec ${r.scores[r.winner]} points !`;
 }else{
  $('resulttitle').textContent=r.title||'FIN DE LA DESCENTE';
  $('resultquip').textContent=r.win?'Beau pilotage en solo !':'Encore un essai pour maîtriser le garage.';
 }
 $('resultstats').innerHTML=s.carts.map((c,i)=>c.active?`<div class="rescol${r.winner===i?' win':''}"><span class="crown">${r.winner===i?'👑':''}</span><svg><use href="#face-${i?'piyouh':'ancien'}"/></svg><h3>${pname(i)}</h3><dl><dt>Arrivée</dt><dd>${c.done==='garage'?'Garage ✓':c.done==='salon'?'Salon':'Cassé'}</dd><dt>Courses</dt><dd>${c.groceries}</dd><dt>Sauts / Figures</dt><dd>${c.jumps} / ${c.tricks}</dd><dt>Chocs</dt><dd>${c.collisions}</dd><dt>Vitesse max</dt><dd>${Math.round(c.maxSpeed*3.6)} km/h</dd></dl><div class="total">${r.scores[i]} PTS</div></div>`:'').join('');
}

function readInput(){
 const local=game?.setup==='local';
 if(local){
  input1={steer:(keys.has('KeyD')||touch.right?1:0)-(keys.has('KeyA')||touch.left?1:0),jump:keys.has('KeyW')||keys.has('Space')||touch.jump,brake:keys.has('KeyS')||touch.brake,boost:keys.has('ShiftLeft')||touch.boost,throw:keys.has('KeyE')||touch.throw};
  input2={steer:(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0),jump:keys.has('ArrowUp'),brake:keys.has('ArrowDown'),boost:keys.has('ShiftRight'),throw:keys.has('Enter')||keys.has('NumpadEnter')};
 }else{
  input1={steer:(keys.has('KeyD')||keys.has('ArrowRight')||touch.right?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')||touch.left?1:0),jump:keys.has('KeyW')||keys.has('ArrowUp')||keys.has('Space')||touch.jump,brake:keys.has('KeyS')||keys.has('ArrowDown')||touch.brake,boost:keys.has('ShiftLeft')||keys.has('ShiftRight')||touch.boost,throw:keys.has('KeyE')||keys.has('Enter')||keys.has('NumpadEnter')||touch.throw};
  input2=emptyIn();
 }
}
const gameKeys=['KeyA','KeyD','KeyW','KeyS','KeyE','Space','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','NumpadEnter'];
document.addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement){if(e.code==='Enter'&&!connected)openConnection();return;}
 if(gameKeys.includes(e.code)&&game&&game.mode!=='lobby'){e.preventDefault();keys.add(e.code);readInput();send({type:'input',input:input1,input2});}
 if(e.code==='Escape'&&!e.repeat){if(game?.mode==='playing'||game?.mode==='countdown')action('pause');else if(game?.mode==='paused'&&host)action('resume');}
});
document.addEventListener('keyup',e=>{keys.delete(e.code);readInput();if(connected)send({type:'input',input:input1,input2});});
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
document.querySelectorAll('.tbtn').forEach(btn=>{
 const k=btn.dataset.t;
 const set=(on,e)=>{if(e)e.preventDefault();touch[k]=on;btn.classList.toggle('active',on);readInput();if(connected)send({type:'input',input:input1,input2});};
 btn.addEventListener('pointerdown',e=>set(true,e));
 btn.addEventListener('pointerup',e=>set(false,e));
 btn.addEventListener('pointercancel',e=>set(false,e));
 btn.addEventListener('pointerleave',e=>set(false,e));
});
setInterval(()=>{
 if(connected&&game&&['playing','countdown'].includes(game.mode)){readInput();send({type:'input',input:input1,input2});}
 if(offline&&localSim&&['playing','countdown'].includes(localSim.mode)){
  const ins=[0,1].map(i=>({...localLast[i],throw:!!localPending[i].throw,boost:!!localPending[i].boost,jump:!!localPending[i].jump||!!localLast[i].jump}));
  PapaSim.step(localSim,ins,PapaSim.DT);localPending=[{},{}];receive(localSnap());
 }
},1000/30);

$('connect').onclick=openConnection;
$('local').onclick=()=>{audio();action('start',{game:selectedGame,setup:'local'});};
$('start').onclick=()=>{audio();action('start',{game:selectedGame,setup:offline?'solo':'online'});};
$('practice').onclick=()=>{audio();action('start',{game:selectedGame,setup:'solo'});};
$('swap').onclick=$('swapend').onclick=()=>action('swap');
$('again').onclick=()=>{audio();action('start',{game:game?.game||selectedGame,setup:game?.setup||(offline?'solo':'local')});};
$('pausebutton').onclick=()=>{clearInput();action('pause');};
$('resume').onclick=()=>{audio();action('resume');};
$('back').onclick=$('backend').onclick=()=>action('lobby');
document.querySelectorAll('.preset').forEach(b=>b.onclick=()=>{document.querySelectorAll('.preset').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('name').value=b.dataset.name;});
document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{document.querySelectorAll('.mode').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');selectedGame=b.dataset.mode;});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('joinurl').textContent);toast('Adresse copiée ! Envoie-la à Piyouh.');}catch{toast('Sélectionne et copie l’adresse avec Ctrl+C.');}};
$('sound').onclick=()=>{audio();muted=!muted;if(master)master.gain.value=muted?0:.2;$('sound').textContent='SON : '+(muted?'NON':'OUI');};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Le plein écran n’est pas disponible ici.');}};
fetch('/api/info').then(r=>{if(!r.ok)throw 0;return r.json();}).then(d=>{urls=d.urls;$('joinurl').textContent=urls[0]||location.origin;}).catch(()=>{offline=true;});

function views(){
 if(!game||game.mode==='lobby'||game.mode==='results')return [];
 if(game.setup==='solo')return [{cart:0,rect:[0,0,1,1],key:'solo'}];
 if(game.setup==='local'){
  if(game.game==='chain')return [{cart:'mid',rect:[0,0,1,1],key:'mid'}];
  return [{cart:0,rect:[0,0,.5,1],key:'p0'},{cart:1,rect:[.5,0,.5,1],key:'p1'}];
 }
 return [{cart:role,rect:[0,0,1,1],key:'p'+role}];
}
function frame(t){
 const dt=Math.min(.05,(t-(lastFrame||t))/1000);lastFrame=t;clock+=dt;
 if(calloutTime>0&&(calloutTime-=dt)<=0)$('callout').textContent='';
 if(toastTime>0&&(toastTime-=dt)<=0)$('toast').style.display='none';
 if(bannerTime>0&&(bannerTime-=dt)<=0)$('banner').textContent='';
 world.draw(game,dt,views());music();requestAnimationFrame(frame);
}
window.PapaDebug=Object.freeze({snapshot:()=>({connected,offline,role,host,state:game,rendererError:world.gl.getError(),instances:Object.values(world.batches).reduce((n,b)=>n+b.n,0)})});
requestAnimationFrame(frame);
})();
