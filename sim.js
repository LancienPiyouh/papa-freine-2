/* PAPA, FREINE ! 2 — simulation partagée (serveur Node + navigateur).
   Deux caddies : mode COURSE (chacun le sien) ou mode ENCHAÎNÉS (reliés par une chaîne).
   Difficulté progressive : trous, pièges rotatifs (spinner), obstacles mobiles (slider). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PapaSim=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const LENGTH=6000, DT=1/30, ROAD=10, CHAIN=5.5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const LANES=[-7,-3.5,0,3.5,7];
const ZONES=[
 {s:0,name:'LE PARKING',sub:'Échauffement ! Sautez les premiers trous.'},
 {s:600,name:'LA RUE DES PAVILLONS',sub:'Attention aux obstacles mobiles et aux trous !'},
 {s:1800,name:'LE MARCHÉ',sub:'Des pièges qui tournent ! Sautez au bon moment !'},
 {s:3000,name:'LA FORÊT EN CHANTIER',sub:'Troncs, gouffres et balayeuses rapides !'},
 {s:4400,name:'LE PORT DES PIRATES',sub:'Vitesse max et pièges partout ! Freinez au garage !'}
];
const DIM={
 grocery:{w:1.8},soda:{w:1.8},baguette:{w:1.8},repair:{w:1.9},ramp:{w:1.9},banana:{w:1.3},
 bin:{w:1.6,h:1.05,dmg:10,knock:true},cone:{w:1.4,h:.8,dmg:6,knock:true},car:{w:2.5,h:1.45,dmg:18,d:2.4,knock:true},
 crate:{w:1.6,h:1.05,dmg:10,knock:true},barrel:{w:1.5,h:1.05,dmg:12,knock:true},rock:{w:1.8,h:.95,dmg:14},
 barrier:{w:1.75,h:.9,dmg:12},log:{w:99,h:.75,dmg:12},sprinkler:{w:2,h:.5,wet:true},
 hole:{w:2.5,h:.15,dmg:14,d:2.2,hole:true},
 bighole:{w:99,h:.15,dmg:16,d:2.4,hole:true},
 spinner:{w:5.6,h:.95,dmg:14,d:5.6,spin:true},
 slider:{w:1.9,h:1.0,dmg:13,d:1.3,slide:true}
};
function random(seed){let a=seed>>>0;return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
function road(s){return {x:Math.sin(s*.005)*26+Math.sin(s*.013)*10,y:35-s*.09+Math.sin(s*.011)*3};}
function chapter(s){let c=0;for(let i=0;i<ZONES.length;i++)if(s>=ZONES[i].s)c=i;return c;}
const SHORTCUTS=[[1300,1560],[3600,3860],[5000,5260]];
function shortcut(s){return SHORTCUTS.some(([a,b])=>s>a&&s<b);}
function sliderX(o,t){return Math.sin(t*(o.spd||2)+(o.phase||0))*(o.amp||7.2);}
function course(seed=86){
 const r=random(seed);let objects=[];
 const add=(kind,s,x,extra={})=>objects.push({kind,s:Math.round(s*10)/10,x,active:true,...extra});
 const lane=()=>LANES[Math.floor(r()*5)];
 // Premiers mètres : ramasser, esquiver, sauter un tronc et un trou.
 add('grocery',50,-3.5);add('grocery',50,3.5);add('grocery',75,0);add('cone',105,-3.5);add('cone',105,3.5);
 add('grocery',130,-7);add('grocery',130,7);add('log',170,0);add('grocery',180,-3.5);add('grocery',180,3.5);
 add('hole',210,0);add('ramp',245,-3.5);add('ramp',245,3.5);add('baguette',275,-5);add('baguette',275,5);add('soda',295,0);
 const W=[
  {grocery:28,bin:8,cone:12,car:10,ramp:6,soda:5,baguette:5,banana:3,crate:4,hole:8},
  {grocery:26,bin:10,cone:6,car:10,ramp:7,soda:5,baguette:5,banana:4,sprinkler:6,hole:12,slider:8},
  {grocery:26,crate:10,banana:8,ramp:6,soda:6,baguette:6,bin:5,hole:12,slider:10,spinner:10},
  {grocery:24,cone:6,crate:6,ramp:8,soda:5,baguette:5,rock:10,hole:14,slider:12,spinner:14},
  {grocery:24,barrel:12,crate:8,ramp:9,soda:6,baguette:6,banana:4,hole:14,slider:14,spinner:16}
 ];
 const pick=w=>{let t=0;for(const k in w)t+=w[k];let v=r()*t;for(const k in w){v-=w[k];if(v<0)return k;}return 'grocery';};
 for(let s=320;s<LENGTH-140;){
  const z=chapter(s),diff=s/LENGTH;
  const w=W[z],k=pick(w),l=lane();
  if(k==='spinner'){
   const sx=LANES[1+Math.floor(r()*3)];
   add('spinner',s,sx,{spd:(1.8+diff*1.5)*(r()<.5?1:-1),phase:r()*6.28,len:4.8+diff*1.2});
  }else if(k==='slider'){
   add('slider',s,0,{spd:1.6+diff*1.6,phase:r()*6.28,amp:6.8});
  }else{
   add(k,s,l);
   if(r()<.48+diff*.22){const l2=lane();if(l2!==l){const k2=r()<.55?'grocery':pick(w);if(k2!=='spinner'&&k2!=='slider')add(k2,s+r()*4,l2);}}
  }
  const stepMin=16-diff*6,stepVar=8-diff*3;
  s+=stepMin+r()*stepVar;
 }
 const blocks=[];
 const gates=[900,2400,3300,4100,4900,5600];
 const logs=[3150,3450,4000,4700];
 const bigholes=[1650,2750,3750,4550,5350];
 for(const g of gates)blocks.push([g-10,g+70]);
 for(const l of logs)blocks.push([l-10,l+10]);
 for(const h of bigholes)blocks.push([h-11,h+11]);
 for(const [a,b] of SHORTCUTS)blocks.push([a,b,'side']);
 objects=objects.filter(o=>!blocks.some(([a,b,side])=>o.s>a&&o.s<b&&(!side||o.x>8)));
 for(const g of gates)for(let row=0;row<3;row++){
  const d=g+row*30,open=row%2?[-7,-3.5]:[3.5,7];
  for(const l of LANES)if(!open.includes(l))add('barrier',d,l);
  add('grocery',d+5,open[0]);add('grocery',d+5,open[1]);
 }
 for(const l of logs){add('log',l,0);add('grocery',l+8,lane());}
 for(const h of bigholes){add('bighole',h,0);add('grocery',h+8,lane());}
 for(const [a,b] of SHORTCUTS)for(let s=a+20;s<b-15;s+=24)add(Math.round((s-a)/24)%2?'grocery':'ramp',s,14.5);
 for(let s=520;s<LENGTH-200;s+=480)add('repair',s,lane());
 add('grocery',LENGTH-110,-3.5);add('grocery',LENGTH-110,3.5);add('grocery',LENGTH-80,0);
 objects.sort((a,b)=>a.s-b.s||a.x-b.x);objects.forEach((o,i)=>o.id=i);
 return objects;
}
function newCart(i){return {id:i,active:true,s:0,x:i?3.5:-3.5,vx:0,speed:0,y:0,vy:0,lean:0,spin:0,spinV:0,heat:0,overheat:0,turbo:0,sodas:1,ammo:3,hp:100,groceries:0,collisions:0,invincible:0,jumpCd:0,airTime:0,jumps:0,tricks:0,maxSpeed:0,braking:false,wet:0,cheer:0,done:null,finishTime:0,rank:0};}
function create(seed=86){return {seed,mode:'lobby',game:'race',setup:'online',resumeMode:'playing',countdown:0,elapsed:0,carts:[newCart(0),newCart(1)],objects:course(seed),events:[],eventId:0,result:null,finishers:0,doneTimer:0,lastYank:0,lastBump:0};}
function event(s,type,data={}){s.events.push({id:++s.eventId,type,...data});if(s.events.length>24)s.events.shift();}
function start(s,opts={}){
 if(!['lobby','results'].includes(s.mode))return false;
 const fresh=create(s.seed+1);Object.assign(s,fresh);
 s.game=opts.game==='chain'?'chain':'race';s.setup=['online','local','solo'].includes(opts.setup)?opts.setup:'online';
 if(s.setup==='solo'&&s.game==='race')s.carts[1].active=false;
 if(s.game==='chain'){s.carts[0].x=-2.6;s.carts[1].x=2.6;}
 s.mode='countdown';s.countdown=3.4;return true;
}
function pause(s){if(s.mode==='playing'||s.mode==='countdown'){s.resumeMode=s.mode;s.mode='paused';return true;}return false;}
function resume(s){if(s.mode==='paused'){s.mode=s.resumeMode||'playing';return true;}return false;}
function cartScore(c){return Math.max(0,Math.round(c.groceries*300+c.hp*10+c.tricks*250+c.jumps*20+(c.done==='garage'?1500:0)-c.collisions*60+(c.rank===1&&c.done==='garage'?1000:0)));}
function finish(s){
 const carts=s.carts.filter(c=>c.active);
 const scores=s.carts.map(c=>c.active?cartScore(c):0);
 let r;
 if(s.game==='chain'){
  const total=carts.reduce((n,c)=>n+c.groceries,0),garage=carts.every(c=>c.done==='garage'),win=garage&&total>=8;
  const broken=carts.some(c=>c.done==='broken'),salon=carts.some(c=>c.done==='salon');
  const coll=carts.reduce((n,c)=>n+c.collisions,0);
  r={win,total,scores,team:scores.reduce((a,b)=>a+b,0),stars:win?(coll<10?3:2):garage?1:0,
   reason:win?'garage':broken?'broken':salon?'salon':'empty',
   title:win?'LES COURSES SONT SAUVÉES !':broken?'LE CADDIE A DÉMISSIONNÉ.':salon?'LIVRAISON DANS LE SALON.':'ON A OUBLIÉ LE REPAS…'};
 }else{
  let winner=-1,best=-1;s.carts.forEach((c,i)=>{if(c.active&&scores[i]>best){best=scores[i];winner=i;}});
  const solo=carts.length===1,c=s.carts[winner];
  r={win:c.done==='garage',winner:solo?-1:winner,scores,stars:c.done==='garage'?(c.collisions<6?3:2):c.groceries>=5?1:0,
   reason:c.done,title:solo?(c.done==='garage'?'ARRIVÉE AU GARAGE !':c.done==='broken'?'LE CADDIE A DÉMISSIONNÉ.':'LIVRAISON DANS LE SALON.'):null};
 }
 s.mode='results';s.result=r;event(s,'finish',{});
}
function hitWindow(o,old,now){const d=(DIM[o.kind]&&DIM[o.kind].d)||1.2;return o.s>old-d&&o.s<now+d;}
function spinnerHit(o,c,t){
 const dx=c.x-o.x,dz=c.s-o.s,len=o.len||5;
 if(Math.hypot(dx,dz)<1.2)return true;
 const ang=t*(o.spd||2)+(o.phase||0),ca=Math.cos(ang),sa=Math.sin(ang);
 // Projection sur la barre rotative (de -len à +len)
 const along=dx*ca+dz*sa,perp=Math.abs(-dx*sa+dz*ca);
 return Math.abs(along)<len&&perp<1.1;
}
function stepCart(s,c,inp,dt){
 if(!c.active)return;
 if(c.done){c.speed=Math.max(0,c.speed-dt*20);c.s+=c.speed*dt;c.cheer=Math.max(c.cheer,c.done==='garage'?1:0);if(c.y>0||c.vy>0){c.vy-=dt*17;c.y=Math.max(0,c.y+c.vy*dt);if(!c.y)c.vy=0;}return;}
 c.invincible=Math.max(0,c.invincible-dt);c.turbo=Math.max(0,c.turbo-dt);c.jumpCd=Math.max(0,c.jumpCd-dt);c.wet=Math.max(0,c.wet-dt);c.cheer=Math.max(0,c.cheer-dt);c.overheat=Math.max(0,c.overheat-dt);
 const grounded=c.y<=0&&c.vy<=0,diff=clamp(c.s/LENGTH,0,1);
 if(inp.boost&&c.sodas>0&&c.turbo<=0){c.sodas--;c.turbo=3;event(s,'boost',{cart:c.id});}
 if(inp.throw&&c.ammo>0){
  c.ammo--;
  const t=s.objects.filter(o=>o.active&&DIM[o.kind]&&DIM[o.kind].dmg&&!['log','hole','bighole','spinner'].includes(o.kind)&&o.s>c.s&&o.s<c.s+80&&Math.abs((o.kind==='slider'?sliderX(o,s.elapsed):o.x)-c.x)<3.6).sort((a,b)=>a.s-b.s)[0];
  if(t){t.active=false;event(s,'smash',{cart:c.id,object:t.id,x:t.kind==='slider'?sliderX(t,s.elapsed):t.x,s:t.s});}else event(s,'throw',{cart:c.id});
 }
 const braking=!!inp.brake&&c.overheat<=0&&grounded;c.braking=braking;
 if(braking){c.heat=clamp(c.heat+dt*(c.speed>15?.2:.14),0,1);if(c.heat>=1){c.overheat=3;c.heat=.98;event(s,'overheat',{cart:c.id});}}
 else c.heat=Math.max(0,c.heat-dt*.22);
 const old=c.s,steer=clamp(Number(inp.steer)||0,-1,1);
 const desired=steer*(4.2+c.speed*.22)*(grounded?1:.62)*(c.wet>0?.7:1);
 c.vx+=(desired-c.vx)*Math.min(1,dt*(grounded?4.6:2.1));c.x+=c.vx*dt;
 c.lean+=(steer*.22-c.lean)*Math.min(1,dt*8);
 const inShortcut=shortcut(c.s)&&c.x>ROAD&&c.x<17.6;
 const offroad=Math.abs(c.x)>ROAD+.15&&!inShortcut;
 const outOfBounds=(!inShortcut&&Math.abs(c.x)>13.2)||(inShortcut&&c.x>18.2);
 const topSpeed=24+diff*7,boostSpeed=topSpeed+8;
 const acc=grounded?(2.4+diff*.9-c.speed*.038+(c.turbo>0?7.5:0)-(braking?12:0)-(offroad?6:0)):-c.speed*.01;
 c.speed=clamp(c.speed+acc*dt,0,c.turbo>0?boostSpeed:topSpeed);
 if(inp.jump&&grounded&&c.jumpCd<=0){c.vy=7.8;c.y=.01;c.jumps++;event(s,'jump',{cart:c.id});}
 if(c.y>0||c.vy>0){
  c.vy-=dt*17;c.y+=c.vy*dt;c.airTime+=dt;c.spin+=c.spinV*dt;
  if(c.y<=0){c.y=0;c.vy=0;c.jumpCd=.16;
   if(c.spinV){c.tricks++;c.cheer=1.2;event(s,'trick',{cart:c.id});}
   c.spin=0;c.spinV=0;event(s,'land',{cart:c.id});}
 }
 if(Math.abs(c.x)>17.8){c.x=clamp(c.x,-17.8,17.8);c.vx*=-.3;}
 c.s+=c.speed*dt;c.maxSpeed=Math.max(c.maxSpeed,c.speed);
 for(const o of s.objects){
  if(!o.active||o.s<old-6)continue;if(o.s>c.s+6)break;
  const d=DIM[o.kind];if(!d||!hitWindow(o,old,c.s))continue;
  const ox=d.slide?sliderX(o,s.elapsed):o.x;
  if(d.spin){
   if(c.y>d.h||!spinnerHit(o,c,s.elapsed))continue;
  }else if(Math.abs(ox-c.x)>d.w)continue;
  if(['grocery','soda','baguette','repair'].includes(o.kind)){
   if(c.y>2.6)continue;o.active=false;
   if(o.kind==='grocery')c.groceries++;if(o.kind==='soda')c.sodas=Math.min(5,c.sodas+1);if(o.kind==='baguette')c.ammo=Math.min(12,c.ammo+3);if(o.kind==='repair')c.hp=Math.min(100,c.hp+25);
   event(s,'pickup',{cart:c.id,kind:o.kind,object:o.id});
  }else if(o.kind==='ramp'){if(c.y<=.1&&c.vy<=0){c.vy=9.2+c.speed*.16;c.y=.05;c.spinV=Math.PI*2/(2*c.vy/17);event(s,'ramp',{cart:c.id});}}
  else if(o.kind==='banana'){if(c.y<=.1){o.active=false;c.vx+=(c.x<ox?-1:1)*9;event(s,'slip',{cart:c.id});}}
  else if(d.wet){if(c.y<=d.h&&c.wet<=0){c.wet=1.5;event(s,'splash',{cart:c.id});}}
  else if(d.hole){
   if(c.y<=d.h&&c.invincible<=0){
    c.collisions++;c.hp=Math.max(0,c.hp-d.dmg);const lost=Math.min(c.groceries,1);c.groceries-=lost;
    c.speed*=.35;c.vy=5.8;c.y=.05;c.invincible=1.2;event(s,'fall',{cart:c.id,lost});
   }
  }else if(c.y>d.h)continue;
  else if(c.invincible<=0){
   c.collisions++;c.hp=Math.max(0,c.hp-d.dmg);const lost=Math.min(c.groceries,o.kind==='car'||c.speed>18?2:1);c.groceries-=lost;
   c.speed*=.45;c.invincible=1.1;c.vx+=(c.x>ox?1:-1)*(d.spin?7.5:3.2);if(d.knock)o.active=false;
   event(s,d.spin?'spinhit':'crash',{cart:c.id,object:o.id,lost,kind:o.kind});
  }
 }
 if(outOfBounds){c.hp=0;c.done='broken';c.finishTime=s.elapsed;event(s,'out',{cart:c.id});return;}
 if(offroad&&c.invincible<=0){c.hp=Math.max(0,c.hp-12);c.invincible=.7;c.vx+=(c.x>0?-1:1)*5.5;c.speed*=.85;event(s,'edge',{cart:c.id});}
 if(c.hp<=0){c.done='broken';c.finishTime=s.elapsed;event(s,'broken',{cart:c.id});return;}
 if(c.s>=LENGTH&&c.s<LENGTH+28&&c.speed<3.5&&Math.abs(c.x)<7.5){c.done='garage';c.finishTime=s.elapsed;c.rank=++s.finishers;c.cheer=99;event(s,'garage',{cart:c.id,rank:c.rank});}
 else if(c.s>LENGTH+42){c.done='salon';c.finishTime=s.elapsed;event(s,'salon',{cart:c.id});}
}
function chainStep(s,dt){
 const [a,b]=s.carts;const dz=b.s-a.s,dx=b.x-a.x,d=Math.hypot(dz,dx)||.001;
 if(d>CHAIN){
  const k=(d-CHAIN)/d*.5;
  if(!a.done){a.s+=dz*k;a.x+=dx*k;}if(!b.done){b.s-=dz*k;b.x-=dx*k;}
  const ns=dz/d,nx=dx/d,rel=(b.speed-a.speed)*ns+(b.vx-a.vx)*nx;
  if(rel>0){
   const j=rel*.5;a.speed=Math.max(0,a.speed+j*ns);b.speed=Math.max(0,b.speed-j*ns);a.vx+=j*nx;b.vx-=j*nx;
   if(rel>6&&s.elapsed-(s.lastYank||0)>2){s.lastYank=s.elapsed;event(s,'yank',{});}
  }
 }
 if(d<2.4&&Math.abs(a.y-b.y)<1.2){const push=(2.4-d)*.5*(dx>=0?1:-1);a.x-=push;b.x+=push;}
 if(a.done==='broken'||b.done==='broken'){for(const c of s.carts)if(!c.done){c.done='broken';c.finishTime=s.elapsed;}}
}
function raceBump(s){
 const [a,b]=s.carts;if(!a.active||!b.active||a.done||b.done)return;
 const dz=b.s-a.s,dx=b.x-a.x;
 if(Math.abs(dz)<2.2&&Math.abs(dx)<2&&Math.abs(a.y-b.y)<1.2){
  const dir=dx>=0?1:-1,push=(2-Math.abs(dx))*.5;a.x-=push*dir;b.x+=push*dir;
  const v=(a.vx-b.vx);a.vx-=v*.8+dir*2;b.vx+=v*.8+dir*2;
  if(s.elapsed-(s.lastBump||0)>.7){s.lastBump=s.elapsed;event(s,'cartbump',{s:(a.s+b.s)/2,x:(a.x+b.x)/2});}
 }
}
function step(s,inputs,dt=DT){
 if(s.mode==='countdown'){s.countdown-=dt;if(s.countdown<=0){s.mode='playing';event(s,'go');}return;}
 if(s.mode!=='playing')return;
 s.elapsed+=dt;
 s.carts.forEach((c,i)=>stepCart(s,c,(inputs&&inputs[i])||{},dt));
 if(s.game==='chain')chainStep(s,dt);else raceBump(s);
 if(s.carts.every(c=>!c.active||c.done)){
  s.doneTimer=(s.doneTimer||0)+dt;if(s.doneTimer>2.2)finish(s);
 }
}
return {LENGTH,DT,ROAD,CHAIN,LANES,ZONES,DIM,SHORTCUTS,road,chapter,shortcut,sliderX,course,create,start,step,pause,resume,clamp,random,cartScore};
});
