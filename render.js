/* PAPA, FREINE ! 2 — moteur WebGL2 instancié, low-poly, 100% hors-ligne. */
'use strict';
(function(){
const hex=c=>{if(Array.isArray(c))return c;const n=parseInt(c.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const PALETTES=[
 {top:'#3f8fe0',hor:'#cfeaf8',fog:'#cfe3ee',grass:'#7cc457',tarmac:'#4f5669',sun:'#fff3d6',sky:'#bfe0ff',ground:'#7a8a5a',sunDir:[-.45,.8,.35]},
 {top:'#3a8ce6',hor:'#dff1f6',fog:'#d6eaf0',grass:'#6cbf4a',tarmac:'#545b6e',sun:'#fff0cc',sky:'#c6e4ff',ground:'#6d8a50',sunDir:[-.5,.75,.4]},
 {top:'#5a95dc',hor:'#f8e2b5',fog:'#f2dcc0',grass:'#9fc456',tarmac:'#9a8268',sun:'#ffe2a8',sky:'#ffe6c4',ground:'#8a7a50',sunDir:[-.6,.6,.3]},
 {top:'#2f7aa8',hor:'#c4e6cf',fog:'#a9cdb8',grass:'#4c9a42',tarmac:'#6a5848',sun:'#fff0c0',sky:'#b5e0c8',ground:'#3d5a30',sunDir:[-.4,.7,.5]},
 {top:'#2e2466',hor:'#ff9a5c',fog:'#e89a7a',grass:'#d9bf7c',tarmac:'#7d5a3e',sun:'#ffb070',sky:'#c890c0',ground:'#6a4a40',sunDir:[-.3,.35,-.85]}
].map(p=>{const o={};for(const k in p)o[k]=k==='sunDir'?p[k]:hex(p[k]);return o;});
const CHAR={
 ancien:{v:'#7b3fb5',vd:'#56288a'},
 piyouh:{v:'#a65fe2',vd:'#7a3cb5'}
};
window.CartWorld=class CartWorld{
 constructor(canvas){
  this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 est indisponible. Active l’accélération graphique du navigateur.');
  const vs=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal;
  layout(location=2) in mat4 aModel; layout(location=6) in vec3 aColor;
  uniform mat4 uVP; out vec3 vColor; out vec3 vN; out vec3 vW;
  void main(){vec4 w=aModel*vec4(aPos,1.);vN=mat3(aModel)*aNormal;vW=w.xyz;vColor=aColor;gl_Position=uVP*w;}`;
  const fs=`#version 300 es
  precision highp float;in vec3 vColor;in vec3 vN;in vec3 vW;out vec4 color;
  uniform vec3 uEye,uSun,uSunCol,uSky,uGround,uFog;uniform vec2 uFogR;
  void main(){vec3 n=normalize(vN);float d=max(dot(n,normalize(uSun)),0.);
   vec3 hemi=mix(uGround,uSky,n.y*.5+.5);
   vec3 c=vColor*(hemi*.62+uSunCol*d*.72);
   vec3 v=normalize(uEye-vW);float rim=pow(1.-max(dot(n,v),0.),3.);c+=rim*uSky*.16*vColor;
   float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.12);
   float f=smoothstep(uFogR.x,uFogR.y,distance(vW,uEye));color=vec4(mix(c,uFog,f),1.);}`;
  const svs=`#version 300 es
  precision highp float;out vec2 vP;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;vP=p;gl_Position=vec4(p,.999,1.);}`;
  const sfs=`#version 300 es
  precision highp float;in vec2 vP;out vec4 color;uniform vec3 uTop,uHor,uFog,uSunCol;uniform float uH;uniform vec2 uSunP;uniform float uAspect;
  void main(){float t=clamp((vP.y-uH)*1.1,0.,1.);vec3 c=mix(uHor,uTop,pow(t,.7));if(vP.y<uH)c=mix(uHor,uFog,clamp((uH-vP.y)*3.,0.,1.));
   vec2 d=vP-uSunP;d.x*=uAspect;float g=length(d);c+=uSunCol*(smoothstep(.13,.1,g)*.6+exp(-g*3.5)*.35);color=vec4(c,1.);}`;
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=(a,b)=>{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,a));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,b));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Échec du moteur 3D.');return p;};
  this.program=program(vs,fs);this.sky=program(svs,sfs);this.skyVao=gl.createVertexArray();
  this.u={};for(const n of ['uVP','uEye','uSun','uSunCol','uSky','uGround','uFog','uFogR'])this.u[n]=gl.getUniformLocation(this.program,n);
  this.su={};for(const n of ['uTop','uHor','uFog','uSunCol','uH','uSunP','uAspect'])this.su[n]=gl.getUniformLocation(this.sky,n);
  this.batches={};this.mesh('box',this.box());this.mesh('cylinder',this.cylinder(.5,10));this.mesh('cone',this.cylinder(0,8));this.mesh('sphere',this.sphere());this.mesh('roof',this.roof());
  for(const n of ['tarmac','grass','water','dirt'])this.mesh(n,[]);
  this.time=0;this.vis=[{s:0,x:-3.5,y:0,speed:0,lean:0,spin:0},{s:0,x:3.5,y:0,speed:0,lean:0,spin:0}];this.fx=[];this.projectiles=[];this.lastEvent=0;this.shake=0;this.quality=1;this.cams={};
  this.rng=PapaSim.random(341);this.decor=[];
  const r=PapaSim.random(99);for(let s=-60;s<PapaSim.LENGTH+120;s+=11+r()*6)for(const side of [-1,1])this.decor.push({s:s+r()*5,side,type:r(),r:r(),c:r(),z:PapaSim.chapter(Math.max(0,s))});
  this.resize();gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
 }
 triangle(d,a,b,c){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],l=Math.hypot(...n)||1;n=n.map(v=>v/l);for(const p of [a,b,c])d.push(...p,...n);}
 box(){const d=[],p=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];for(const [a,b,c,e] of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]]){this.triangle(d,p[a],p[b],p[c]);this.triangle(d,p[a],p[c],p[e]);}return d;}
 cylinder(top,n){const d=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;const p=[Math.cos(a)*.5,-.5,Math.sin(a)*.5],q=[Math.cos(b)*.5,-.5,Math.sin(b)*.5],r=[Math.cos(b)*top,.5,Math.sin(b)*top],s=[Math.cos(a)*top,.5,Math.sin(a)*top];if(top)this.triangle(d,p,s,r);this.triangle(d,p,r,q);this.triangle(d,[0,-.5,0],p,q);if(top)this.triangle(d,[0,.5,0],r,s);}return d;}
 sphere(){const d=[],n=10,m=6,p=(a,b)=>[Math.sin(b)*Math.cos(a)*.5,Math.cos(b)*.5,Math.sin(b)*Math.sin(a)*.5];for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=p(i/n*6.283,j/m*Math.PI),b=p((i+1)/n*6.283,j/m*Math.PI),c=p((i+1)/n*6.283,(j+1)/m*Math.PI),e=p(i/n*6.283,(j+1)/m*Math.PI);if(j>0)this.triangle(d,a,b,c);if(j<m-1)this.triangle(d,a,c,e);}return d;}
 roof(){const d=[],p=[[-.5,-.5,-.5],[.5,-.5,-.5],[0,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[0,.5,.5]];for(const t of [[0,2,1],[3,4,5],[0,3,5],[0,5,2],[1,2,5],[1,5,4],[0,1,4],[0,4,3]])this.triangle(d,...t.map(i=>p[i]));return d;}
 mesh(name,data){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);}const instances=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,instances);for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,76,i*16);gl.vertexAttribDivisor(2+i,1);}gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,3,gl.FLOAT,false,76,64);gl.vertexAttribDivisor(6,1);this.batches[name]={vao,vbo,instances,count:data.length/6,buf:new Float32Array(19*512),n:0};}
 dynamic(name,data,color){const gl=this.gl,b=this.batches[name];gl.bindBuffer(gl.ARRAY_BUFFER,b.vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);b.count=data.length/6;if(b.count)this.add(name,0,0,0,1,1,1,color);}
 resize(){const scale=Math.min(window.devicePixelRatio||1,1.6)*this.quality,w=Math.round(this.canvas.clientWidth*scale),h=Math.round(this.canvas.clientHeight*scale);if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}}
 add(kind,x,y,z,sx,sy,sz,color,ry=0,rx=0,rz=0){
  const b=this.batches[kind];if((b.n+1)*19>b.buf.length){const nb=new Float32Array(b.buf.length*2);nb.set(b.buf);b.buf=nb;}
  const a=Math.cos(ry),s=Math.sin(ry),c=Math.cos(rx),d=Math.sin(rx),e=Math.cos(rz),f=Math.sin(rz),col=hex(color),o=b.n*19,m=b.buf;
  m[o]=(a*e+s*d*f)*sx;m[o+1]=c*f*sx;m[o+2]=(-s*e+a*d*f)*sx;m[o+3]=0;
  m[o+4]=(-a*f+s*d*e)*sy;m[o+5]=c*e*sy;m[o+6]=(s*f+a*d*e)*sy;m[o+7]=0;
  m[o+8]=s*c*sz;m[o+9]=-d*sz;m[o+10]=a*c*sz;m[o+11]=0;m[o+12]=x;m[o+13]=y;m[o+14]=z;m[o+15]=1;m[o+16]=col[0];m[o+17]=col[1];m[o+18]=col[2];b.n++;
 }
 at(s,x=0,y=0){const p=PapaSim.road(s);return [p.x+x,p.y+y,-s];}
 put(kind,s,x,y,sx,sy,sz,color,ry=0,rx=0,rz=0){const p=PapaSim.road(s);this.add(kind,p.x+x,p.y+y,-s,sx,sy,sz,color,ry,rx,rz);}
 yaw(s){const a=PapaSim.road(s-2),b=PapaSim.road(s+2);return -Math.atan2(b.x-a.x,4);}
 palette(s){const Z=PapaSim.ZONES;let i=PapaSim.chapter(Math.max(0,s));const p=PALETTES[i];if(i+1<Z.length){const t=Math.max(0,Math.min(1,(s-(Z[i+1].s-150))/150));if(t>0){const q=PALETTES[i+1],o={};for(const k in p)o[k]=mix(p[k],q[k],t);return o;}}return p;}
 // ---------- Route ----------
 road(s){
  const from=Math.max(-80,Math.floor((s-50)/6)*6),to=Math.min(PapaSim.LENGTH+90,s+270),T=[],G=[],W=[],D=[],R=PapaSim.ROAD;
  const quad=(arr,a,b,p,x1,x2,y)=>{const l=[a.x+x1,a.y+y,-p+3],r=[a.x+x2,a.y+y,-p+3],rr=[b.x+x2,b.y+y,-p-3],ll=[b.x+x1,b.y+y,-p-3];this.triangle(arr,l,r,rr);this.triangle(arr,l,rr,ll);};
  for(let p=from;p<to;p+=6){
   const a=PapaSim.road(p-3),b=PapaSim.road(p+3),yaw=-Math.atan2(b.x-a.x,6),pitch=Math.atan2(b.y-a.y,6),z=PapaSim.chapter(Math.max(0,p));
   quad(T,a,b,p,-R,R,.07);
   const port=z===4&&p<PapaSim.LENGTH-40;
   if(port){quad(W,a,b,p,-140,-R-3,-1.4);quad(G,a,b,p,-R-3,-R,-.25);this.put('box',p,-R-3,-.7,.5,1.4,6.2,'#5a3a26',yaw,pitch);if(p%12===0)this.put('cylinder',p,-R-3.2,-.3,.5,2.2,.5,'#4a2e1e');}
   else quad(G,a,b,p,-80,-R,-.25);
   quad(G,a,b,p,R,80,-.25);
   if(PapaSim.shortcut(p))quad(D,a,b,p,R+.6,R+8,-.18);
   // Bordures rouges et blanches façon circuit.
   for(const side of [-1,1])this.put('box',p,side*(R+.35),.05,.7,.32,6.05,(Math.floor(p/6)%2)?'#e8433f':'#f4efe6',yaw,pitch);
   if(p%12===0){for(const l of [-5.25,-1.75,1.75,5.25])this.put('box',p,l,.09,.14,.02,3,'#f2e7c4',yaw,pitch);}
   if(z===2&&p%12===6)for(let i=-8;i<=8;i+=4)this.put('box',p,i,.08,1.8,.02,.1,'#8a7258',yaw,pitch);
  }
  const pal=this.pal;this.dynamic('tarmac',T,pal.tarmac);this.dynamic('grass',G,pal.grass);this.dynamic('water',W,'#2f7fb8');this.dynamic('dirt',D,'#b08a5a');
 }
 // ---------- Décor ----------
 pine(s,x,k=1,c='#3f8a5c'){this.put('cylinder',s,x,1.2*k,.5*k,2.4*k,.5*k,'#7a5640');this.put('cone',s,x,3*k,3.6*k,3.4*k,3.6*k,c);this.put('cone',s,x,4.6*k,2.7*k,2.8*k,2.7*k,'#4f9a68');this.put('cone',s,x,5.9*k,1.7*k,2*k,1.7*k,'#62ad74');}
 roundTree(s,x,k=1){this.put('cylinder',s,x,1.3*k,.45*k,2.6*k,.45*k,'#8a6244');this.put('sphere',s,x,3.4*k,3.4*k,3*k,3.4*k,'#5fae4f');this.put('sphere',s+.6*k,x+.7*k,4.3*k,2*k,1.8*k,2*k,'#79c25c');}
 house(s,x,color,k=1){
  const yaw=this.yaw(s)+(x<0?Math.PI/2:-Math.PI/2),f=x<0?1:-1;
  this.put('box',s,x,2.6*k,7*k,5.2*k,8*k,color,yaw);this.put('roof',s,x,6.4*k,8.4*k,2.8*k,9*k,['#c0504d','#7a5ea8','#3f7a9a'][Math.floor(Math.abs(s))%3],yaw);
  for(const off of [-2.2,2.2]){this.put('box',s+off*k,x+f*3.52*k,3.1*k,.1,1.6*k,1.4*k,'#bfe8f5');this.put('box',s+off*k,x+f*3.6*k,3.1*k,.08,.1,1.6*k,'#ffffff');}
  this.put('box',s,x+f*3.55*k,1.2*k,.1,2.4*k,1.3*k,'#7a4a34');this.put('box',s-2*k,x+1.6*k,7.6*k,1*k,2*k,1*k,'#b08070');
 }
 car(s,x,color='#ed9c82',yaw=0){
  yaw+=this.yaw(s);this.put('box',s,x,.75,2.65,.8,4.4,color,yaw);this.put('box',s-.15,x,1.42,2.3,.75,2.3,color,yaw);
  this.put('box',s+.16,x,1.5,2.36,.48,1.9,'#3a4a63',yaw);this.put('box',s+.15,x,1.86,2.4,.12,2.2,color,yaw);
  for(const side of [-1,1])for(const f of [-1.3,1.3])this.put('cylinder',s+f,x+side*1.3,.45,.8,.3,.8,'#22262f',yaw,0,Math.PI/2);
  this.put('box',s-2.21,x,.8,1.9,.18,.06,'#fff6c8',yaw);this.put('box',s+2.21,x,.8,1.9,.16,.06,'#e0404e',yaw);
 }
 stall(s,x,c){const y=this.yaw(s);this.put('box',s,x,.9,3.4,1.1,2.2,'#a8774d',y);for(let i=0;i<4;i++)this.put('box',s-.9+i*.6,x,1.55,.5,.2,1.6,['#f0503c','#f5c43c','#7cc25a','#f08a2a'][(i+Math.floor(c*4))%4],y);for(const a of [-1.6,1.6])this.put('box',s+a,x,1.7,.12,3.4,.12,'#6a4a30',y);
  const col=['#e8433f','#2f8fd8','#3fae5a','#f0a020'][Math.floor(c*4)];for(let i=0;i<5;i++)this.put('box',s-1.4+i*.7,x,3.45,.7,.15,2.8,i%2?'#ffffff':col,y,0,.0);}
 rock(s,x,k=1){this.put('sphere',s,x,.5*k,2.2*k,1.6*k,1.9*k,'#8a8c90');this.put('sphere',s+.6*k,x+.5*k,.4*k,1.2*k,1*k,1.2*k,'#a2a4a8');}
 palm(s,x,k=1){for(let i=0;i<5;i++)this.put('cylinder',s,x+i*.18*k,(.7+i*1.3)*k,.5*k,1.4*k,.5*k,i%2?'#9a7048':'#8a6040',0,0,-.06);const tx=x+.9*k,ty=6.8*k;for(let i=0;i<6;i++){const a=i/6*Math.PI*2;this.put('box',s+Math.sin(a)*1.4*k,tx+Math.cos(a)*1.4*k,ty-.3*k,.5*k,.12*k,3*k,i%2?'#3f9a4a':'#56b45a',a,.35,0);}this.put('sphere',s,tx,ty-.4*k,.5*k,.5*k,.5*k,'#6a4a2a');}
 barrelProp(s,x){this.put('cylinder',s,x,.6,1.1,1.2,1.1,'#8a5a32');this.put('cylinder',s,x,.25,1.14,.1,1.14,'#3a3a3a');this.put('cylinder',s,x,.95,1.14,.1,1.14,'#3a3a3a');}
 flag(s,x,col='#141018'){this.put('cylinder',s,x,3,.15,6,.15,'#6a4a30');const w=Math.sin(this.time*5+s)*.15;this.put('box',s,x+(x<0?1:-1)*.9,5.3,1.8,1.1,.05,col,0,0,w);this.put('sphere',s-.04,x+(x<0?1:-1)*.9,5.4,.4,.38,.06,'#f2e6c8');}
 ship(s,x){const y=this.yaw(s)+Math.PI/2,b=Math.sin(this.time*.8)*.3;this.put('box',s,x,.2+b,6,2.4,18,'#5a3420',y);this.put('box',s,x,1.5+b,6.4,.4,18.6,'#e7a93a',y);this.put('box',s+6,x,2.4+b,5,2,5,'#4a2a18',y);
  for(const [o,h] of [[-4,12],[3,14]]){this.put('cylinder',s+o,x,h/2+b,.4,h,.4,'#5a3a22');this.put('box',s+o,x,h*.62+b,.2,h*.45,h*.55,'#1a141c',y);this.put('sphere',s+o-.12,x,h*.66+b,.2,2,2,'#f2e6c8',y);this.put('box',s+o,x,h+.6+b,.05,.8,1.4,'#c8283f',y);}}
 bunting(s,side){for(let i=0;i<7;i++){const x=side*(PapaSim.ROAD+1.5)-side*i*.0;this.put('cone',s-3+i,x,4.6-Math.sin(i/6*Math.PI)*.6,.5,.7,.06,['#e8433f','#f5c43c','#2f8fd8','#3fae5a'][i%4],0,Math.PI,0);}this.put('cylinder',s-3.5,side*(PapaSim.ROAD+1.5),2.4,.15,4.8,.15,'#6a4a30');}
 lamp(s,x){this.put('cylinder',s,x,2.8,.18,5.6,.18,'#4a5060');this.put('box',s,x-(x>0?.7:-.7),5.6,1.6,.2,.4,'#4a5060');this.put('sphere',s,x-(x>0?1.3:-1.3),5.45,.5,.3,.5,'#fff3b0');}
 sign(s,x,col){this.put('cylinder',s,x,1.4,.12,2.8,.12,'#6a6a6a');this.put('roof',s,x,3.1,1.4,1.2,.12,col,0,0,0);this.put('box',s-.07,x,3,.25,.6,.06,'#1a1a1a');}
 arch(s,label){
  const W=PapaSim.ROAD+1.2;for(const side of [-1,1]){this.put('box',s,side*W,3.5,1.2,7,1.2,'#2a2030');this.put('box',s,side*W,7.2,1.5,.4,1.5,'#e7a93a');}
  for(let i=0;i<14;i++)for(let j=0;j<2;j++)this.put('box',s,-W+.8+i*(2*W-1.6)/13,6.3+j*.7,(2*W-1.6)/13,.7,.4,(i+j)%2?'#141414':'#f5f5f5');
  if(label==='start')for(const side of [-1,1])this.flag(s+1,side*(W+1.5),'#c8283f');
 }
 scenery(s){
  const Z=PapaSim.ZONES,L=PapaSim.LENGTH;
  for(const d of this.decor){if(d.s<s-50||d.s>s+250)continue;const R=PapaSim.ROAD,x=d.side*(R+5+d.r*14),z=d.z;
   if(z===0){if(d.type>.45)this.car(d.s,x,['#c2b2dd','#f6c677','#91bdc4','#e86a5a','#5a8ad8'][Math.floor(d.c*5)],Math.PI/2);else if(d.type>.2)this.roundTree(d.s,x,.8+d.r*.4);if(d.type<.25)this.lamp(d.s,d.side*(R+2));}
   else if(z===1){if(d.type>.5)this.house(d.s,d.side*(R+12+d.r*6),['#f4d1b5','#e2e0bc','#d8c6ec','#f6dea8','#bfe0d8'][Math.floor(d.c*5)],.85+d.r*.35);else this.roundTree(d.s,x,.8+d.r*.6);
    for(let i=0;i<2;i++)this.put('sphere',d.s+i*3,d.side*(R+2.2),.6,2,1.2,2,'#5fa858');if(d.type<.2)this.put('sphere',d.s+1.5,d.side*(R+2.2),1.2,.4,.4,.4,d.c>.5?'#f06a8a':'#ffd040');}
   else if(z===2){if(d.type>.35)this.stall(d.s,d.side*(R+3.5),d.c);else this.roundTree(d.s,x+d.side*4,.9);if(d.type<.3)this.bunting(d.s,d.side);if(d.type>.85)this.put('box',d.s,d.side*(R+2),.5,1,1,1,'#b0804a');}
   else if(z===3){this.pine(d.s,x,.9+d.r*.8);this.pine(d.s+5,x+d.side*6,1+d.c*.6,'#357a4e');if(d.type<.3)this.rock(d.s+2,d.side*(R+3),.7+d.r*.5);if(d.type>.85)this.sign(d.s,d.side*(R+1.6),'#f0b020');}
   else{if(d.side>0){if(d.type>.5)this.palm(d.s,x,.9+d.r*.4);else if(d.type>.25)this.barrelProp(d.s,d.side*(R+2.5));else this.house(d.s,d.side*(R+12),['#e8c890','#d8a878','#c89870'][Math.floor(d.c*3)],.9);}
    if(d.type<.3)this.flag(d.s,d.side*(R+1.6));}
  }
  // Montagnes et nuages.
  for(let i=0;i<8;i++){const ss=Math.floor(s/220)*220+150+i*45,pal=['#7a9ab0','#8aa8a8','#9a8aa8'][i%3];if(PapaSim.chapter(Math.max(0,ss))===4&&i%2===0)continue;this.put('cone',ss,(i%2?1:-1)*(90+i*9),-6,95,50+i*6,95,pal);}
  for(let i=0;i<7;i++){const ss=s+70+i*34,x=Math.sin(i*8.3+Math.floor(s/400))*110;this.put('sphere',ss,x,40+i%3*7,20,6,10,'#ffffff');this.put('sphere',ss+3,x+6,42+i%3*7,10,7,8,'#fdf8f0');}
  for(let i=0;i<3;i++){const ss=Math.floor(s/300)*300+120+i*300;if(PapaSim.chapter(ss)===4)this.ship(ss,-60-i*12);}
  if(s<160){this.put('box',-40,-34,6,50,12,20,'#efe2cc');this.put('box',-29.8,-34,4,30,7,.3,'#5aa0c8');this.put('box',-29.5,-34,10.5,40,2,.5,'#e8433f');this.put('box',-29.3,-34,10.5,26,1.2,.5,'#ffffff');
   for(let i=0;i<6;i++)this.put('box',-28,-24+i*1.2,.9,1,1.2,1.6,'#b8c4c8');this.arch(10,'start');}
  if(s>L-300){this.arch(L-2,'end');const g=L+20;this.put('box',g,0,-.02,18,.12,46,'#d1c6ab');this.put('box',g+4,0,4,18,8,12,'#f2cd9b');this.put('box',g-2.05,0,3,13,6,.15,'#2a2a30');this.put('roof',g+4,0,9.5,19,3.5,13,'#c0504d');
   for(let i=0;i<6;i++)this.put('box',L+i*4,0,.1,15,.02,.5,i%2?'#f5d040':'#1a1a1a');this.put('box',L+12,0,.1,15,.02,24,'#f6db8d');this.house(g+6,22,'#f0d4ac',1.2);}
 }
 // ---------- Objets ----------
 object(o,t){
  const s=o.s,x=o.x,bob=Math.sin(t*2.6+o.id)*.15,spin=t*1.5+o.id;
  const glow=(c)=>{this.put('cylinder',s,x,.1,2.2,.04,2.2,c);};
  if(o.kind==='grocery'){glow('#ffe48a');this.put('box',s,x,1.1+bob,1.15,1.3,.85,'#d9a868',spin);this.put('box',s,x,1.78+bob,1.17,.06,.87,'#b8864a',spin);this.put('sphere',s,x-.2,1.95+bob,.55,.55,.55,'#e8433f');this.put('cone',s,x+.25,2.1+bob,.4,.9,.4,'#f08a2a');this.put('cylinder',s,x+.05,2.05+bob,.35,.7,.35,'#ffffff');}
  else if(o.kind==='repair'){glow('#ffb0a0');this.put('box',s,x,1.2+bob,1.3,.9,.8,'#e8433f',spin);this.put('box',s,x,1.2+bob,.9,.22,.84,'#ffffff',spin);this.put('box',s,x,1.2+bob,.22,.7,.84,'#ffffff',spin);}
  else if(o.kind==='barrier'){this.put('box',s,x,.85,3,.6,.25,'#f08030');for(let i=-2;i<=2;i++)this.put('box',s-.13,x+i*.55,.85,.18,.56,.03,'#ffffff',0,0,-.5);for(const side of [-1,1]){this.put('box',s,x+side*1.1,.45,.18,.9,.25,'#3a3a44');this.put('sphere',s,x+side*1.1,1.25,.28,.28,.28,Math.sin(t*8)>0?'#fff060':'#c88040');}}
  else if(o.kind==='bin'){this.put('box',s,x,.9,1.4,1.7,1.3,'#3f8a6c');this.put('box',s,x,1.82,1.6,.2,1.5,'#2f6a54',0,0,.08);}
  else if(o.kind==='cone'){this.put('box',s,x,.1,1.4,.2,1.4,'#f06a2a');this.put('cone',s,x,.9,.9,1.6,.9,'#ff7a30');this.put('cylinder',s,x,.95,.62,.22,.62,'#ffffff');}
  else if(o.kind==='car')this.car(s,x,['#c6b1d6','#e4b27d','#8cb6b0','#e86a5a'][o.id%4]);
  else if(o.kind==='crate'){this.put('box',s,x,.55,1.2,1.1,1.2,'#c08a50',.3);this.put('box',s,x,.55,1.24,.15,1.24,'#8a5a30',.3);this.put('sphere',s,x+.2,1.25,.4,.4,.4,'#e8433f');this.put('sphere',s,x-.25,1.2,.4,.4,.4,'#f5c43c');}
  else if(o.kind==='barrel'){this.barrelProp(s,x);this.put('sphere',s-.56,x,.65,.3,.3,.05,'#f2e6c8');}
  else if(o.kind==='rock')this.rock(s,x,.75);
  else if(o.kind==='log'){const R=PapaSim.ROAD;this.put('cylinder',s,0,.45,.9,2*R,.9,'#7a5236',0,0,Math.PI/2);for(const side of [-1,1])this.put('cylinder',s,side*R,.45,.75,.05,.75,'#d8b080',0,0,Math.PI/2);for(let i=-3;i<=3;i++)this.put('box',s,i*2.6,.95,.4,.15,.3,'#4f8a3a');}
  else if(o.kind==='ramp'){this.put('box',s,x,.42,3.2,.22,4.4,'#f5c43c',0,-.25);for(let i=0;i<4;i++)this.put('box',s-1.5+i*1,x,.15+i*.27,3.22,.04,.3,'#141414',0,-.25);this.put('box',s+1.7,x,.4,3,.8,.5,'#8a5a30');for(const k of [-1.4,1.4])this.put('cone',s-2.6,x+k,.5,.4,1,.4,'#ff7a30');}
  else if(o.kind==='soda'){glow('#a8e8ff');this.put('cylinder',s,x,1.3+bob,.75,1.4,.75,'#2f8fd8',spin);this.put('cylinder',s,x,2.05+bob,.78,.1,.78,'#d8e0e8');this.put('box',s,x,1.3+bob,.78,.4,.78,'#ffffff',spin);}
  else if(o.kind==='baguette'){glow('#ffe0a0');this.put('box',s,x,1.3+bob,.42,2.2,.42,'#e8b060',spin,0,-.4);}
  else if(o.kind==='banana'){for(const k of [-1,0,1])this.put('box',s+k*.2,x+k*.35,.15,.8,.12,.35,'#ffe040',k*.8);}
  else if(o.kind==='sprinkler'){this.put('cylinder',s,x,.3,.5,.6,.5,'#5a8ad8');for(let i=0;i<8;i++){const a=t*3+i*.8;this.put('sphere',s+Math.sin(a)*2,x+Math.cos(a)*2,1.2+Math.sin(a*2)*.4,.18,.18,.18,'#a8e8ff');}}
  else if(o.kind==='hole'){
   this.put('cylinder',s,x,.1,5.2,.04,4.6,'#110c14');this.put('cylinder',s,x,.08,5.8,.03,5.2,'#f5c43c');
   for(let i=0;i<8;i++){const a=i/8*Math.PI*2;this.put('box',s+Math.sin(a)*2.5,x+Math.cos(a)*2.8,.12,.6,.05,.4,i%2?'#141414':'#e8433f',a);}
  }else if(o.kind==='bighole'){
   const R=PapaSim.ROAD;this.put('box',s,0,.1,R*2,.04,4.6,'#110c14');
   for(const edge of [-2.45,2.45])for(let i=-4;i<=4;i++)this.put('box',s+edge,i*2.1,.12,1.9,.06,.4,Math.abs(i)%2?'#141414':'#f5c43c');
  }else if(o.kind==='spinner'){
   const ang=t*(o.spd||2)+(o.phase||0),len=o.len||5;
   this.put('cylinder',s,x,.8,1.5,1.6,1.5,'#2a2234');this.put('cylinder',s,x,1.65,1.6,.2,1.6,'#efb03c');this.put('sphere',s,x,1.9,.9,.6,.9,'#e8424f');
   this.put('box',s,x,.75,len*2,.38,.42,'#e8424f',ang);
   for(const side of [-1,1])for(let k=1;k<=3;k++){
    const d=side*(k/3)*len*.92,px=x+Math.cos(ang)*d,ps=s+Math.sin(ang)*d;
    this.put('cone',ps,px,1.08,.35,.55,.35,'#f5c43c');
   }
  }else if(o.kind==='slider'){
   const sx=PapaSim.sliderX(o,t);
   this.put('box',s,0,.1,15.6,.06,.35,'#3a3a44');
   this.put('box',s,sx,.65,2.8,.95,1.1,'#e8424f');
   for(let i=-1;i<=1;i++){this.put('box',s-.57,sx+i*.8,.65,.45,.8,.05,'#f5c43c',0,0,.45);this.put('cone',s,sx+i*.8,1.35,.32,.5,.32,'#f5c43c');}
  }
 }
 // ---------- Gobelins ----------
 goblin(part,who,o){
  const A=who===0,sc=A?.6:.56,C=A?CHAR.ancien:CHAR.piyouh,V=C.v,VD=C.vd,red='#d02a42',gold='#efb03c',bone='#f2e3c2',dark='#1c141f',leather='#6a4028';
  const hy=o.headYaw||0,hp=A?1.95:1.8,ch=Math.cos(hy),sh=Math.sin(hy);
  const P=(k,x,y,z,a,b,c,col,ry=0,rx=0,rz=0)=>part(k,x*sc,y*sc+o.oy,z*sc+o.oz,a*sc,b*sc,c*sc,col,ry,rx,rz);
  const H=(k,x,y,z,a,b,c,col,ry=0,rx=0,rz=0)=>{const nx=x*ch-z*sh,nz=x*sh+z*ch;P(k,nx,y+o.nod,nz,a,b,c,col,ry+hy,rx,rz);};
  const cheer=o.cheer;
  for(const side of [-1,1]){P('box',side*.25,.18,-.05,.36,.34,.5,dark);P('box',side*.25,.26,-.31,.2,.12,.04,gold);P('box',side*.25,.55,0,.34,.45,.36,A?'#3a2b3c':'#4b3778');}
  if(A){
   const coat='#2a2030';
   P('sphere',0,1.12,0,1.05,1.05,.82,coat);P('box',0,.72,.2,1,.55,.5,coat,0,.3);P('box',0,.5,.36,.95,.1,.22,red,0,.3);
   P('sphere',0,1.18,-.24,.46,.6,.34,'#5d2a80');for(const side of [-1,1])P('box',side*.25,1.1,-.38,.07,.95,.07,gold,0,0,side*.1);
   P('box',0,.8,0,1,.16,.84,leather);P('box',0,.8,-.43,.26,.2,.06,gold);P('box',0,1.1,-.4,.12,.9,.06,red,0,0,.6);
   P('sphere',0,1.33,-.43,.2,.2,.1,bone);for(const k of [-1,1])P('box',k*.14,1.45,-.4,.18,.04,.04,gold,0,0,k*.6);
   for(const k of [-1,1])for(const y of [1.0,1.25])P('sphere',k*.36,y,-.35,.12,.12,.06,bone);
  }else{
   P('sphere',0,1.0,0,.78,.82,.62,'#3a2a3a');P('sphere',0,1.02,-.18,.5,.55,.34,'#5a2f7a');
   P('box',0,.78,0,.8,.13,.66,leather);P('box',0,.78,-.34,.2,.16,.05,gold);
   for(const k of [-1,1]){P('box',k*.12,1.05,-.31,.08,.75,.06,leather,0,0,k*.55);P('box',k*.08,1.0,-.34,.12,.1,.04,gold);}
   P('roof',0,1.25,-.26,.62,.34,.14,red,0,0,Math.PI);
  }
  // Bras : agrippés au caddie, ou poing levé quand ça célèbre.
  for(const side of [-1,1]){
   const up=side===1?cheer:cheer*.35,sx=side*(A?.6:.47),arm=A?'#2a2030':V;
   const ux=sx+side*.1*up,uy=(A?1.3:1.12)+up*.45,uz=-.25+up*.2;
   P('sphere',ux,uy,uz,A?.42:.3,A?.6:.45,A?.42:.3,arm,0,-.8*(1-up));
   const gx=sx+side*.15*up,gy=(A?1.05:.95)*(1-up)+up*(A?2.15:1.85),gz=-.5*(1-up);
   if(A){P('box',gx,gy,gz,.38,.38,.38,dark);P('cylinder',gx,gy+(up?-.12:0),gz,.42,.1,.42,gold);for(const k of [-1,1])P('cone',gx+k*.2,gy,gz,.09,.18,.09,gold,0,0,-k*1.4);}
   else P('box',gx,gy-.05,gz,.24,.14,.24,dark);
   P('sphere',gx,gy+(up?.25:-.1),gz-(up?0:.15),A?.34:.26,A?.34:.26,A?.34:.26,V);
  }
  // Tête
  if(A){
   H('sphere',0,1.98,0,.84,.74,.74,V);H('sphere',0,1.8,-.24,.72,.44,.52,V);
   H('box',0,1.76,-.47,.52,.26,.1,'#4a1424');H('sphere',0,1.68,-.46,.3,.1,.08,'#e06b7a');
   for(let i=-2;i<=2;i++)H('cone',i*.1,1.86,-.52,.08,.12,.04,'#f6ead0',0,Math.PI,0);
   for(const i of [-1.5,-.5,.5,1.5])H('cone',i*.11,1.65,-.52,.07,.1,.04,'#f6ead0');
   H('sphere',0,1.99,-.38,.22,.15,.16,VD);
   H('sphere',-.18,2.09,-.32,.22,.22,.1,'#ffd23a');H('sphere',-.18,2.08,-.37,.07,.13,.03,dark);
   H('sphere',.18,2.09,-.33,.26,.24,.1,dark);H('box',.18,2.09,-.39,.17,.04,.02,red,0,0,.78);H('box',.18,2.09,-.39,.17,.04,.02,red,0,0,-.78);
   for(const k of [-1,1])H('box',k*.18,2.23,-.33,.26,.07,.06,VD,0,0,k*.4);
   for(const k of [-1,1])H('cone',k*.62,2.02,0,.2,.62,.14,V,0,0,-k*1.3);
   H('cylinder',0,2.27,0,.86,.12,.78,red);H('box',.2,2.15,.42,.12,.34,.06,red,0,.4,.3);H('box',.32,2.12,.42,.1,.3,.06,red,0,.4,.6);
   H('cylinder',0,2.4,0,1.4,.07,1.05,'#1e1622');H('cylinder',0,2.38,0,1.45,.04,1.1,gold);H('sphere',0,2.55,0,.92,.5,.82,'#1e1622');
   H('roof',0,2.66,-.38,1.15,.5,.12,'#1e1622');H('box',0,2.45,-.44,1.15,.05,.06,gold);
   H('sphere',0,2.66,-.46,.24,.22,.06,bone);for(const k of [-1,1])H('box',k*.06,2.68,-.49,.06,.06,.02,dark);
   for(const k of [-1,1]){H('cone',k*.72,2.62,0,.24,.55,.24,'#6b3f2a',0,0,-k*1.0);H('cone',k*.96,2.98,0,.15,.45,.15,'#7d4c32',0,0,-k*.2);}
  }else{
   H('sphere',0,1.82,0,1.1,.96,.96,V);H('sphere',0,1.63,-.3,.8,.46,.56,V);
   H('box',0,1.58,-.56,.6,.28,.1,'#4a1424');H('sphere',0,1.5,-.55,.36,.1,.08,'#e06b7a');
   for(let i=-2.5;i<=2.5;i+=1)H('cone',i*.1,1.69,-.61,.08,.12,.04,'#f6ead0',0,Math.PI,0);
   for(const i of [-1.5,-.5,.5,1.5])H('cone',i*.11,1.46,-.61,.07,.1,.04,'#f6ead0');
   H('sphere',0,1.82,-.47,.18,.13,.12,VD);
   for(const k of [-1,1]){H('sphere',k*.24,1.99,-.37,.36,.4,.18,'#ffffff');H('sphere',k*.22,1.98,-.46,.19,.21,.04,'#6d2bb0');H('sphere',k*.22,1.98,-.48,.09,.11,.03,dark);H('sphere',k*.18,2.03,-.49,.04,.04,.02,'#ffffff');
    H('box',k*.26,2.24,-.38,.24,.05,.05,VD,0,0,-k*.25);
    H('cone',k*.8,1.92,0,.26,.88,.18,V,0,0,-k*1.15);H('cone',k*.78,1.93,-.06,.12,.6,.05,'#d79af5',0,0,-k*1.15);}
   H('cone',0,2.42,.02,.22,.48,.22,V);for(const k of [-1,1])H('cone',k*.28,2.34,.06,.18,.4,.18,V,0,0,-k*.4);
   H('cylinder',0,2.15,0,1.02,.14,.92,red);H('box',.2,2.05,.48,.12,.34,.06,red,0,.4,.3);H('box',.32,2.02,.47,.1,.3,.06,red,0,.4,.6);
  }
 }
 cart(i,c,t,braking,turbo,menu){
  const s=c.s,x=c.x,yaw=this.yaw(s)-c.lean*.6+(c.spin||0),c0=Math.cos(yaw),s0=Math.sin(yaw);
  const base=this.at(s,x,c.y+.06+Math.sin(t*15+i)*Math.min(.03,c.speed*.002)),roll=c.lean*.35,cr=Math.cos(roll),sr=Math.sin(roll);
  const part=(k,lx,ly,lz,sx,sy,sz,col,ry=0,rx=0,rz=0)=>{const xx=lx*cr-ly*sr,yy=lx*sr+ly*cr;this.add(k,base[0]+xx*c0+lz*s0,base[1]+yy,base[2]-xx*s0+lz*c0,sx,sy,sz,col,yaw+ry,rx,rz+roll);};
  this.put('sphere',s,x,.04,2.8,.06,3.4,'#2a3a2a');
  const metal='#c8d2d8',accent=i?'#e8424f':'#efb03c',dk='#2a2e38';
  for(const side of [-1,1]){
   for(const z of [-.75,.78]){part('cylinder',side*.8,.36,z,.6,.24,.6,dk,0,0,Math.PI/2);part('cylinder',side*.93,.36,z,.28,.04,.28,accent,0,0,Math.PI/2);part('box',side*.8,.65,z,.08,.4,.1,metal);}
   part('box',side*.68,.8,0,.08,.08,1.95,metal);part('box',side*.78,1.4,0,.08,.08,1.9,metal);part('box',side*.78,1.75,0,.09,.09,1.9,accent);
   for(let z=-.8;z<=.8;z+=.27)part('box',side*.78,1.32,z,.04,.8,.04,metal);
   part('box',side*.76,1.95,.95,.07,.5,.07,metal);
  }
  part('box',0,1.0,0,1.5,.08,1.9,metal);
  for(const z of [-.95,.95]){part('box',0,1.75,z,1.6,.09,.09,accent);for(let k=-.6;k<=.6;k+=.3)part('box',k,1.35,z,.04,.75,.04,metal);}
  part('box',0,2.2,1.0,1.7,.13,.13,braking?'#ff3a30':dk);part('box',0,1.4,.98,1.3,.32,.03,accent);
  // Drapeau pirate à l’arrière.
  part('cylinder',.68,2.6,.9,.07,2.2,.07,'#5a3a22');const wv=Math.sin(t*9+i)*.2;
  part('box',.68,3.3,1.45,.04,.75,1.05,i?'#c8283f':'#141018',wv);part('sphere',.66,3.35,1.4,.05,.32,.32,'#f2e6c8',wv);
  // Courses dans le panier.
  part('box',-.4,1.35,-.6,.4,.45,.35,'#d9a868');part('sphere',.38,1.3,-.6,.38,.38,.38,'#e8433f');part('cone',.05,1.5,-.62,.25,.6,.25,'#f08a2a');
  const cheer=Math.min(1,c.cheer||0),turn=this.front?0:cheer*Math.PI*.9;
  this.goblin(part,i,{oy:1.05+Math.abs(Math.sin(t*8+i))*Math.min(.06,c.speed*.005),oz:.15,headYaw:turn,nod:c.hurt?Math.sin(t*30)*.05:0,cheer:Math.max(cheer,c.y>.6?.6:0,menu?(Math.sin(t*2+i*2)>.3?1:0):0)});
  if(braking)for(let k=0;k<2;k++)this.fxAdd(s+1,x+(k?.8:-.8),.3,(this.rng()-.5)*2,1,2,'#ffb050',.35,.2);
  if(turbo&&this.rng()<.8){this.fxAdd(s+1.4,x+(this.rng()-.5),1,(this.rng()-.5)*2,1,6,'#7fd8ff',.4,.25);}
  if(c.speed>12&&c.y<=0&&this.rng()<.3)this.fxAdd(s+1.2,x+(this.rng()-.5)*1.6,.2,(this.rng()-.5),1,1,'#d8cfc0',.5,.3);
 }
 chain(a,b,t){
  const pa=this.at(a.s,a.x,a.y+1.75),pb=this.at(b.s,b.x,b.y+1.75),d=Math.hypot(pb[0]-pa[0],pb[2]-pa[2]),sag=Math.max(0,PapaSim.CHAIN-d)*.35+.15,N=18;
  for(let k=0;k<=N;k++){const u=k/N,x=pa[0]+(pb[0]-pa[0])*u,y=pa[1]+(pb[1]-pa[1])*u-Math.sin(u*Math.PI)*sag,z=pa[2]+(pb[2]-pa[2])*u,yaw=Math.atan2(pb[0]-pa[0],pb[2]-pa[2]);this.add('box',x,y,z,.12,.2,.34,k%2?'#8a939d':'#b8c0c8',yaw,0,k%2?Math.PI/2:0);}
 }
 fxAdd(s,x,y,vx,vy,vz,color,life=1,size=.18){if(this.fx.length<900)this.fx.push({s,x,y,vx,vy,vz,color,life,size});}
 consume(events){for(const e of events||[]){if(e.id<=this.lastEvent)continue;this.lastEvent=e.id;
  const c=this.vis[e.cart??0]||this.vis[0];
  if(['crash','bump','cartbump','fall','spinhit'].includes(e.type)){this.shake=Math.max(this.shake,e.type==='bump'?.25:.55);if(e.cart!==undefined)c.hurtT=.7;}
  if(e.type==='land')this.shake=Math.max(this.shake,.15);
  if(e.type==='smash'||e.type==='throw')this.projectiles.push({s:c.s,x:c.x,ts:e.s??c.s+40,tx:e.x??c.x,t:0});
  const burst=(n,col,sp=8,y=1.2)=>{for(let k=0;k<n;k++)this.fxAdd(c.s,c.x,y,(this.rng()-.5)*sp,3+this.rng()*5,(this.rng()-.5)*sp,Array.isArray(col)?col[k%col.length]:col,1.1,.2);};
  if(e.type==='pickup')burst(14,e.kind==='grocery'?['#ffe48a','#ffffff','#f5c43c']:e.kind==='soda'?['#7fd8ff','#ffffff']:e.kind==='repair'?['#ff8a80','#ffffff']:['#ffe0a0']);
  if(e.type==='crash'||e.type==='spinhit'||e.type==='fall')burst(22,e.type==='fall'?['#141414','#f5c43c','#a0a0a0']:['#d8cfc0','#a0a0a0','#ffb050']);
  if(e.type==='land')for(let k=0;k<10;k++)this.fxAdd(c.s,c.x+(this.rng()-.5)*2,.2,(this.rng()-.5)*6,1.5,(this.rng()-.5)*3,'#e8dccb',.6,.25);
  if(e.type==='trick'||e.type==='garage')burst(e.type==='garage'?120:40,['#e8433f','#f5c43c','#2f8fd8','#3fae5a','#ffffff','#b060f0'],e.type==='garage'?14:9,2);
  if(e.type==='splash')burst(20,['#a8e8ff','#ffffff']);
  if(e.type==='boost')burst(16,['#7fd8ff','#2f8fd8']);
  if(e.type==='cartbump')burst(18,['#ffd060','#ffffff']);
 }}
 // Construit la scène autour d’un point, puis dessine dans un rectangle de l’écran.
 build(state,center,dt){
  for(const b of Object.values(this.batches))b.n=0;
  this.pal=this.palette(center);this.road(center);this.scenery(center);
  const simT=state.elapsed||this.time;
  const gone=this.gone;for(const o of this.objects||[]){if(o.s<center-15)continue;if(o.s>center+230)break;if(!gone.has(o.id))this.object(o,simT);}
  const carts=state.carts;
  carts.forEach((c,i)=>{if(c.active)this.cart(i,{...this.vis[i],cheer:this.vis[i].cheer,hurt:this.vis[i].hurtT>0},this.time,!!c.braking,c.turbo>0,this.menu);});
  if(state.game==='chain'&&carts[0].active&&carts[1].active)this.chain(this.vis[0],this.vis[1],this.time);
  for(const p of this.projectiles){const t=Math.min(1,p.t);this.put('box',p.s+(p.ts-p.s)*t,p.x+(p.tx-p.x)*t,1.8+Math.sin(t*Math.PI)*4,.24,1.6,.24,'#e8b060',this.time*5,Math.PI/2+this.time*3);}
  for(const p of this.fx)this.put('box',p.s,p.x,Math.max(.1,p.y),p.size,p.size,p.size,p.color,p.s*3+this.time*4,p.x);
 }
 render(rect,eye,look){
  const gl=this.gl,W=this.canvas.width,H=this.canvas.height,x=Math.round(rect[0]*W),y=Math.round(rect[1]*H),w=Math.round(rect[2]*W),h=Math.round(rect[3]*H);
  gl.viewport(x,y,w,h);gl.enable(gl.SCISSOR_TEST);gl.scissor(x,y,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const aspect=w/h,vp=this.multiply(this.perspective(aspect),this.view(eye,look)),pal=this.pal;
  const proj=p=>{const v=[0,1,2,3].map(r=>vp[r]*p[0]+vp[4+r]*p[1]+vp[8+r]*p[2]+vp[12+r]);return [v[0]/v[3],v[1]/v[3],v[3]];};
  const fwd=[look[0]-eye[0],0,look[2]-eye[2]],fl=Math.hypot(fwd[0],fwd[2])||1;
  const hz=proj([eye[0]+fwd[0]/fl*2000,eye[1],eye[2]+fwd[2]/fl*2000]);const sd=pal.sunDir,sp=proj([eye[0]+sd[0]*2000,eye[1]+sd[1]*2000,eye[2]+sd[2]*2000]);
  gl.disable(gl.DEPTH_TEST);gl.useProgram(this.sky);gl.bindVertexArray(this.skyVao);
  gl.uniform3fv(this.su.uTop,pal.top);gl.uniform3fv(this.su.uHor,pal.hor);gl.uniform3fv(this.su.uFog,pal.fog);gl.uniform3fv(this.su.uSunCol,pal.sun);gl.uniform1f(this.su.uH,hz[1]);gl.uniform2f(this.su.uSunP,sp[2]>0?sp[0]:9,sp[2]>0?sp[1]:9);gl.uniform1f(this.su.uAspect,aspect);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
  gl.useProgram(this.program);gl.uniformMatrix4fv(this.u.uVP,false,new Float32Array(vp));gl.uniform3fv(this.u.uEye,eye);
  gl.uniform3fv(this.u.uSun,sd);gl.uniform3fv(this.u.uSunCol,pal.sun);gl.uniform3fv(this.u.uSky,pal.sky);gl.uniform3fv(this.u.uGround,pal.ground);gl.uniform3fv(this.u.uFog,pal.fog);gl.uniform2f(this.u.uFogR,90,265);
  for(const b of Object.values(this.batches)){if(!b.n||!b.count)continue;gl.bindVertexArray(b.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b.instances);gl.bufferData(gl.ARRAY_BUFFER,b.buf.subarray(0,b.n*19),gl.STREAM_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,b.count,b.n);}
  gl.disable(gl.SCISSOR_TEST);
 }
 view(eye,target){const sub=(a,b)=>a.map((v,i)=>v-b[i]),norm=a=>{let l=Math.hypot(...a);return a.map(v=>v/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];}
 multiply(a,b){const r=new Array(16).fill(0);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r;}
 perspective(aspect){const f=1/Math.tan(1.0/2),n=.2,far=420;return [f/aspect,0,0,0,0,f,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0];}
 camera(key,target,dt,opts={}){
  const p=PapaSim.road(target.s),ahead=PapaSim.road(target.s+16),back=11+(opts.spread||0)*.8+(opts.turbo?2:0),up=6.2+(opts.spread||0)*.35;
  const wantEye=[p.x+target.x*.7,p.y+up+target.y*.35,-target.s+back],wantLook=[ahead.x+target.x*.5,ahead.y+1.5+target.y*.3,-target.s-16];
  let c=this.cams[key];if(!c||Math.abs(c.eye[2]-wantEye[2])>30)c=this.cams[key]={eye:wantEye.slice(),look:wantLook.slice()};
  const k=1-Math.exp(-dt*7);for(let i=0;i<3;i++){c.eye[i]+=(wantEye[i]-c.eye[i])*k;c.look[i]+=(wantLook[i]-c.look[i])*(k*1.4>1?1:k*1.4);}
  const e=c.eye.slice();if(this.shake>0){e[0]+=(this.rng()-.5)*this.shake;e[1]+=(this.rng()-.5)*this.shake;}
  return [e,c.look];
 }
 draw(state,dt,views){
  this.resize();this.time+=dt;
  const st=state&&state.carts?state:{carts:[{active:true,s:40,x:-3.5,y:0,lean:0,speed:0},{active:true,s:40,x:3.5,y:0,lean:0,speed:0}],game:'race',mode:'lobby',objects:[]};
  this.menu=st.mode==='lobby';const results=st.mode==='results';this.front=this.menu||results;
  const lerp=1-Math.exp(-dt*12);
  st.carts.forEach((c,i)=>{const v=this.vis[i];const tgt=this.menu?{s:40,x:i?3.2:-3.2,y:0,speed:0,lean:0,spin:0}:c;
   if(Math.abs(v.s-tgt.s)>20){v.s=tgt.s;v.x=tgt.x;v.y=tgt.y;}
   for(const k of ['s','x','y','speed','lean'])v[k]+=(tgt[k]-v[k])*lerp;v.spin=tgt.spin||0;
   v.cheer=Math.max((v.cheer||0)-dt,results||c.done==='garage'?1:0,Math.min(1,c.cheer||0));v.hurtT=Math.max(0,(v.hurtT||0)-dt);});
  for(const p of this.projectiles)p.t+=dt*1.9;this.projectiles=this.projectiles.filter(p=>p.t<1);
  for(const p of this.fx){p.x+=p.vx*dt;p.s+=p.vz*dt;p.y+=p.vy*dt;p.vy-=dt*12;p.life-=dt;}this.fx=this.fx.filter(p=>p.life>0);
  this.shake=Math.max(0,this.shake-dt);
  this.gone=new Set(st.objects||[]);
  const gl=this.gl;gl.clearColor(0,0,0,1);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
  if(this.menu||results){
   const act=st.carts.map((c,i)=>c.active?this.vis[i]:null).filter(Boolean),cs=act.reduce((n,v)=>n+v.s,0)/act.length,cx=act.reduce((n,v)=>n+v.x,0)/act.length;
   this.build(st,cs,dt);const p=PapaSim.road(cs),sw=Math.sin(this.time*.3);
   const eye=[p.x+cx+sw*4,p.y+3.2,-cs-9.5],look=[p.x+cx,p.y+2,-cs];
   this.render(this.menu?[0,0,1,1]:[0,0,1,1],eye,look);return;
  }
  for(const v of views){
   let target,spread=0;
   if(v.cart==='mid'){const a=this.vis[0],b=this.vis[1];target={s:(a.s+b.s)/2,x:(a.x+b.x)/2,y:(a.y+b.y)/2};spread=Math.min(14,Math.hypot(a.s-b.s,a.x-b.x));}
   else target=this.vis[v.cart];
   const cam=this.camera(v.key||String(v.cart),target,dt,{spread,turbo:st.carts[v.cart]?.turbo>0});
   this.build(st,target.s,dt);this.render(v.rect,cam[0],cam[1]);
  }
 }
};
})();
