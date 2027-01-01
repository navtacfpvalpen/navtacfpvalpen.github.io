// NAVTAC FPV website: the live 3D sea. The ships, the bridge and the crew are the game's own models.
import * as THREE from 'three';
import {GLTFLoader} from './lib/addons/loaders/GLTFLoader.js';
const V3=THREE.Vector3,C=(h)=>new THREE.Color(h),{sin,cos,PI,min,max,abs,hypot,sqrt,exp}=Math;
export const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp=(a,b,k)=>a+(b-a)*k,clamp=(x,a,b)=>min(b,max(a,x)),rnd=(a=1,b=0)=>b+Math.random()*(a-b),ease=x=>x*x*(3-2*x);

// ---------- Weather and light ----------
export const MOODS={
 dusk:{zen:'#8d6a72',hor:'#f0b48a',sun:'#ffb070',sd:[.45,.085,-.89],si:4.2,sky:'#e0a595',gnd:'#5d3b48',hi:1.15,deep:'#33202e',scat:'#6a4552',cl:'#d39a86',cc:.35,A:.32,fog:.00016,rain:0,star:0,cab:1,exp:.95},
 day:{zen:'#3f78ad',hor:'#c3d9e4',sun:'#fff0d6',sd:[-.5,.55,-.45],si:3.4,sky:'#bcd8ee',gnd:'#4b6272',hi:1.5,deep:'#0b2f45',scat:'#1f6679',cl:'#ffffff',cc:.5,A:.6,fog:.00014,rain:0,star:0,cab:1,exp:.92},
 storm:{zen:'#4b555c',hor:'#8d989c',sun:'#c9d3d6',sd:[.2,.5,-.7],si:.7,sky:'#aab6bb',gnd:'#3a454a',hi:1.6,deep:'#141f25',scat:'#3d5358',cl:'#59646a',cc:1,A:3,fog:.0011,rain:1,star:0,cab:1,exp:.85},
 night:{zen:'#050812',hor:'#1b2638',sun:'#9fb6dc',sd:[-.35,.35,-.85],si:1.1,sky:'#4d648f',gnd:'#1a2434',hi:1.7,deep:'#03060b',scat:'#0b1826',cl:'#121a28',cc:.45,A:.4,fog:.0003,rain:0,star:1,cab:.6,exp:1.05}};
const COLS=['zen','hor','sun','sky','gnd','deep','scat','cl'],NUMS=['si','hi','cc','A','fog','rain','star','cab','exp'];
const mood=n=>{const m=MOODS[n],o={name:n,sd:new V3(...m.sd).normalize()};COLS.forEach(k=>o[k]=C(m[k]));NUMS.forEach(k=>o[k]=m[k]);return o};
function toward(m,n,k){const t=MOODS[n];COLS.forEach(c=>m[c].lerp(tmpC.set(t[c]),k));NUMS.forEach(c=>m[c]=lerp(m[c],t[c],k));m.sd.lerp(tmpV.set(...t.sd).normalize(),k).normalize();m.name=n}
const tmpC=new THREE.Color,tmpV=new V3,tV=new V3,tW=new V3;

// ---------- Waves: the same sum in the shader and here, so ships ride the water you see ----------
const WV=[[1,.35,64,.55],[.65,-.7,33,.32],[-.25,1,18,.17],[.9,.85,9.5,.075]].map(([x,y,L,a])=>{const l=hypot(x,y),k=2*PI/L;return[x/l,y/l,k,a,sqrt(9.81*k)]});
const waveH=(x,z,t,A)=>{let y=0;for(const[dx,dz,k,a,w]of WV)y+=a*sin(k*(dx*x+dz*z)-w*t);return y*A};
const f=n=>n.toFixed(5);
const WGLSL=`vec3 wv(vec2 p,float t,float A){vec3 o=vec3(0.);float f;${WV.map(([x,z,k,a,w])=>`f=${f(k)}*dot(vec2(${f(x)},${f(z)}),p)-${f(w)}*t;o+=vec3(${f(x*a*.75)}*cos(f),${f(a)}*sin(f),${f(z*a*.75)}*cos(f))*A;`).join('')}return o;}
vec2 wg(vec2 p,float t,float A){vec2 o=vec2(0.);${WV.map(([x,z,k,a,w])=>`o+=vec2(${f(x)},${f(z)})*${f(a*k)}*A*cos(${f(k)}*dot(vec2(${f(x)},${f(z)}),p)-${f(w)}*t);`).join('')}return o;}`;
const SKY=`uniform vec3 uZen,uHor,uSun,uSd,uCl;uniform float uSi,uCc,uStar,uT;uniform sampler2D uN;
vec3 sky0(vec3 d){float h=max(d.y,0.);float s=max(dot(d,uSd),0.);vec3 c=mix(uHor,uZen,1.-exp(-h*3.4));
 float g=uSi*.28;c+=uSun*(pow(s,6.)*.10+pow(s,40.)*.32+pow(s,400.)*1.1)*g;return c;}`;

// ---------- Tiling noise: rg = slope, b = height, a = blotches ----------
function noiseTex(){const n=256,h=new Float32Array(n*n),b=new Float32Array(n*n);
 let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 const oct=(arr,g,amp)=>{const v=Array.from({length:g*g},r);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const X=x/n*g,Y=y/n*g,i=X|0,j=Y|0,u=ease(X-i),w=ease(Y-j),q=(a,c)=>v[(c%g)*g+a%g];arr[y*n+x]+=amp*lerp(lerp(q(i,j),q(i+1,j),u),lerp(q(i,j+1),q(i+1,j+1),u),w)}};
 [[8,.5],[16,.28],[32,.16],[64,.08]].forEach(([g,a])=>oct(h,g,a));[[4,.55],[8,.28],[16,.13],[32,.06]].forEach(([g,a])=>oct(b,g,a));
 const d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,a=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],c=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x];d.set([clamp(128+a*900,0,255),clamp(128+c*900,0,255),clamp(h[i]*255,0,255),clamp(b[i]*255,0,255)],i*4)}
 const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}

export async function createWorld(canvas,onProgress=()=>{}){
 const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 R.toneMapping=THREE.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.shadowMap.autoUpdate=false;R.autoClear=false;
 const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(40,1,.15,14000),N=noiseTex();
 scene.fog=new THREE.FogExp2(0,.0002);
 const U={uZen:{value:C(0)},uHor:{value:C(0)},uSun:{value:C(0)},uSd:{value:new V3},uCl:{value:C(0)},uSi:{value:1},uCc:{value:0},uStar:{value:0},uT:{value:0},uN:{value:N},
  uDeep:{value:C(0)},uScat:{value:C(0)},uA:{value:1},uFog:{value:0},uRef:{value:null},uRes:{value:new THREE.Vector2},uC:{value:new THREE.Vector2},
  uShip:{value:new THREE.Vector4},uHull:{value:new THREE.Vector3(106,12.3,1)},uBend:{value:0},uFlash:{value:new THREE.Vector4},uSpot:{value:new THREE.Vector4},uSpotO:{value:new V3},uMir:{value:0},uCab:{value:1},uWet:{value:0}};

 // Sky
 const sky=new THREE.Mesh(new THREE.SphereGeometry(9000,32,24),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:SKY+`varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=sky0(v);
   if(v.y>.004){vec2 p=v.xz/(v.y+.09);float t=uT*.0016;float a=texture2D(uN,p*.045+t).a*.62+texture2D(uN,p*.13-t*.6).b*.3+texture2D(uN,p*.41+t).b*.12;
    float m=smoothstep(.66-.36*uCc,.92-.28*uCc,a)*smoothstep(.004,.12,v.y);float lit=texture2D(uN,p*.045+t+uSd.xz*.012).a;
    vec3 cc=mix(uCl*.62,uCl*1.12,clamp(.5+(a-lit)*3.,0.,1.))+uSun*pow(max(dot(v,uSd),0.),8.)*.25*uSi*.4;c=mix(c,mix(cc,uHor,exp(-v.y*7.)*.75),m*.85);
    if(uStar>.01){vec2 q=v.xz/(1.+v.y)*150.,i=floor(q);float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5);vec2 o=fract(q)-.5;c+=uStar*(1.-m)*step(.965,h)*smoothstep(.13,.0,length(o))*(.4+h*8.-7.7)*smoothstep(.02,.3,v.y)*2.2;}}
   c+=uSun*smoothstep(.99985,.99995,dot(v,uSd))*uSi*3.*(1.-uCc*uCc);gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);

 // Water
 const og=(()=>{const S=innerWidth<800?160:240,Q=130,p=[0,0,0],ix=[];for(let j=1;j<=Q;j++){const r=1.2*j+exp(j/Q*8.95)-1;for(let i=0;i<S;i++){const a=(i+(j%2)*.5)/S*2*PI;p.push(cos(a)*r,0,sin(a)*r)}}
  for(let i=0;i<S;i++)ix.push(0,1+(i+1)%S,1+i);for(let j=1;j<Q;j++)for(let i=0;i<S;i++){const a=1+(j-1)*S+i,b=1+(j-1)*S+(i+1)%S,c=a+S,d=b+S;ix.push(a,b,c,b,d,c)}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g})();
 const ocean=new THREE.Mesh(og,new THREE.ShaderMaterial({uniforms:U,fog:false,
  vertexShader:WGLSL+`uniform float uT,uA;uniform vec2 uC;varying vec2 p0;varying vec3 wp;void main(){p0=position.xz+uC;float r=length(position.xz);vec3 o=wv(p0,uT,uA)*(1.-smoothstep(900.,2600.,r));wp=vec3(p0.x,0.,p0.y)+o;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:SKY+WGLSL+`uniform vec3 uDeep,uScat,uHull,uSpotO;uniform vec4 uShip,uFlash,uSpot;uniform float uA,uFog,uMir,uBend;uniform sampler2D uRef;uniform vec2 uRes;varying vec2 p0;varying vec3 wp;
  void main(){vec3 toC=cameraPosition-wp;float D=length(toC);vec3 V=toC/D;float far=exp(-D*.0009);
   vec2 g=wg(p0,uT,uA)*(1.-smoothstep(900.,2600.,D));float st=clamp(uA*.32,0.,1.);
   vec2 a=texture2D(uN,p0*.012+uT*vec2(.006,.009)).rg-.5,b=texture2D(uN,p0*.047-uT*vec2(.017,.008)).rg-.5,c=texture2D(uN,p0*.21+uT*vec2(-.03,.05)).rg-.5;
   vec2 det=(a*.55+b*.42*exp(-D*.0022)+c*.3*exp(-D*.012))*(.24+.55*st);
   vec3 n=normalize(vec3(-g.x-det.x,1.,-g.y-det.y));float nv=max(dot(n,V),.0);float F=.02+.98*pow(1.-nv,5.);F=min(F,.93);
   vec3 r=reflect(-V,n);r.y=abs(r.y)+.015;vec3 refl=sky0(normalize(r));
   vec2 uv=gl_FragCoord.xy/uRes;vec4 sr=texture2D(uRef,uv+vec2(det.x*.10+g.x*.05,-abs(det.y)*.12-g.y*.04)*clamp(60./D,.12,1.));
   refl=mix(refl,sr.rgb,clamp(sr.a,0.,1.)*.88);
   float cr=clamp(wp.y/(uA*.9+.05)*.5+.5,0.,1.);vec3 body=mix(uDeep,uScat,cr*.55*(.35+.65*max(dot(V,vec3(-uSd.x,0.,-uSd.z)),0.))+.06);
   vec3 col=mix(body,refl,F);
   vec3 H=normalize(V+uSd);float sp=pow(max(dot(n,H),0.),260.)*5.+pow(max(dot(n,H),0.),40.)*.12;col+=uSun*sp*uSi*.5*(1.-sr.a)*(1.-.94*step(.99,uCc));
   // Foam: crests, bow wave, hull line
   float fn=texture2D(uN,p0*.09+uT*.01).b*.55+texture2D(uN,p0*.33-uT*.02).b*.45;float fo=smoothstep(.62,.95,cr*.72+fn*.42)*smoothstep(.28,.9,st)*.85;
   vec2 q=p0-uShip.xy;float ch=cos(uShip.z),sh=sin(uShip.z);vec2 l=vec2(q.x*ch+q.y*sh,-q.x*sh+q.y*ch);float hl=uHull.x*.5,z=l.y/hl;float w=uHull.y*.5*(z<-.44?sqrt(max(0.,(1.+z)/.56)):1.);
   float sd=abs(l.x)-w;float sp1=uShip.w*uHull.z;float along=clamp((l.y+hl)/uHull.x,0.,1.);
   float arm=abs(sd-(l.y+hl)*.17);float bow=smoothstep(3.4+along*7.,0.,arm)*step(-hl*1.02,l.y)*exp(-along*1.5)*step(l.y,hl*3.);
   float side=smoothstep(2.4,0.,abs(sd-.4))*step(abs(z),1.)*(.35+.65*exp(-along*4.));fo=max(fo,smoothstep(.5,.85,fn*.62+max(bow*.75,side*.8)*.62)*clamp(sp1*1.5,0.,1.)*max(bow,side));
   float bz=l.y-hl*.94;if(bz>0.){float bx=abs(l.x-uBend*bz*bz*.5),ww=w*0.+uHull.y*.42+bz*.055,x=bx/ww;float wn=texture2D(uN,p0*.06).b*.4+texture2D(uN,p0*.21+uT*.012).b*.6;
    float core=smoothstep(1.,.2,x)*exp(-bz*.0062),ed=smoothstep(.22,0.,abs(x-1.))*exp(-bz*.0045)*.8;float k=max(core,ed)*clamp(sp1*1.6,0.,1.)*smoothstep(0.,5.,bz);fo=max(fo,smoothstep(.47,.8,wn*.55+k*.5)*k);}
   vec3 lit=uHor*.55+uSun*uSi*.13+uZen*.2;col=mix(col,lit,clamp(fo,0.,1.)*.88);
   col+=vec3(.9,.27,.05)*uFlash.w*exp(-length(wp-uFlash.xyz)*.02)*(.25+F);
   if(uSpot.w>.01){vec3 L=wp-uSpotO;float ang=dot(normalize(L),uSpot.xyz);col+=vec3(.85,.92,1.)*uSpot.w*smoothstep(.9962,.99995,ang)*(.17+.5*pow(max(dot(n,normalize(V-normalize(L))),0.),18.)+fo)*exp(-length(L)*.0016);}
   vec3 hz=sky0(normalize(vec3(-V.x,.004,-V.z)));col=mix(hz,col,exp(-D*uFog*1.6-max(0.,D-5200.)*.0012));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));ocean.frustumCulled=false;scene.add(ocean);

 // Lights
 const sun=new THREE.DirectionalLight(0xffffff,3),hemi=new THREE.HemisphereLight(0xffffff,0x444444,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;
 Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:10,far:420});scene.add(sun,sun.target,hemi);
 const flash=new THREE.PointLight(0xffa050,0,500,1.2),red=new THREE.PointLight(0xff2814,0,9,1.6),dome=new THREE.PointLight(0xffe2c0,0,8,1.4);const spotL=new THREE.SpotLight(0xdfeaff,0,900,.075,.7,0);scene.add(flash,spotL,spotL.target);

 // Paint: vertex colours from the game, plus plates, streaks and a wet belt near the water
 const paint=(kind)=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:kind==='glass'?.8:.08,side:kind==='plain'||kind==='cab'?THREE.DoubleSide:THREE.FrontSide,envMapIntensity:kind==='cab'?.25:.8});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uN:U.uN,uMir:U.uMir,uCab:U.uCab,uWet:U.uWet});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 oP,oN,oW;').replace('#include <begin_vertex>','#include <begin_vertex>\noP=position;oN=normal;oW=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 oP,oN,oW;uniform sampler2D uN;uniform float uMir,uCab,uWet;')
    .replace('#include <color_fragment>',`if(uMir>.5&&oW.y>.05)discard;diffuseColor.rgb*=vColor.rgb;float rg=vColor.a;`+(kind==='hull'||kind==='steel'?`
     float up=step(.7,abs(oN.y));vec2 uv=up>.5?oP.xz:(abs(oN.x)>abs(oN.z)?oP.zy:oP.xy);float big=texture2D(uN,uv*vec2(.021,.034)).a,mid=texture2D(uN,uv*.13).b;
     float stp=smoothstep(.52,.72,texture2D(uN,vec2(uv.x*.21,uv.y*.014)).b*.7+texture2D(uN,vec2(uv.x*.8,uv.y*.03)).b*.3+big*.1)*(1.-up);
     float px=max(fwidth(uv.x),fwidth(uv.y));float sm=max(1.-smoothstep(0.,max(.03,px),abs(fract(uv.x/6.1)-.5)*6.1),1.-smoothstep(0.,max(.03,px),abs(fract(uv.y/2.4)-.5)*2.4))*clamp(.05/max(px,.02),0.,1.);
     diffuseColor.rgb*=(.74+.5*big)*(.88+.24*mid)*(1.-.22*sm);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.07,.03),stp*${kind==='hull'?'.3':'.16'});
     ${kind==='hull'?`float wb=1.-smoothstep(.5,2.4+uWet*2.,oP.y+mid);diffuseColor.rgb*=1.-.45*wb;rg=mix(rg,.25,wb*.8);`:''}
     diffuseColor.rgb*=1.-.3*uWet*(.5+.5*up);rg=mix(rg,.28,uWet*(.45+.4*up*mid));`:'')+(kind==='cab'?'diffuseColor.rgb*=uCab;':''))
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rg,.12,1.);')};
  m.customProgramCacheKey=()=>kind;return m};
 const MAT={hull:paint('hull'),steel:paint('steel'),plain:paint('plain'),glass:paint('glass'),cab:paint('cab')};

 // ---------- Loading ----------
 const L=new GLTFLoader;
 async function model(n){const r=await fetch(`3d/${n}.bin`);if(!r.ok)throw Error(n);const buf=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const g=(await L.parseAsync(buf,'')).scene;g.updateMatrixWorld(true);const parts={};
  g.traverse(o=>{if(!o.isMesh)return;let p=o;while(p.parent&&(!p.name||/^mesh/i.test(p.name)))p=p.parent;const name=p.name,m=o.matrixWorld,ge=new THREE.BufferGeometry,s=o.geometry,c=s.attributes.position.count,P=new Float32Array(c*3);
   const piv=new V3().setFromMatrixPosition(p.matrixWorld);p.position.lengthSq();
   for(let i=0;i<c;i++){tV.fromBufferAttribute(s.attributes.position,i).applyMatrix4(m).sub(piv).toArray(P,i*3)}
   ge.setAttribute('position',new THREE.BufferAttribute(P,3));const nn=new Float32Array(c*3);for(let i=0;i<c;i++)tV.fromBufferAttribute(s.attributes.normal,i).normalize().toArray(nn,i*3);ge.setAttribute('normal',new THREE.BufferAttribute(nn,3));
   if(s.attributes.color)ge.setAttribute('color',s.attributes.color);if(s.attributes.uv){const u=new Float32Array(c*2),tm=o.material.map;for(let i=0;i<c;i++){u[i*2]=s.attributes.uv.getX(i);u[i*2+1]=s.attributes.uv.getY(i)}ge.setAttribute('uv',new THREE.BufferAttribute(u,2))}
   ge.setIndex(s.index);parts[name]={geo:ge,piv}});return parts}
 const flagMat=new THREE.ShaderMaterial({uniforms:{uT:U.uT,uSun:U.uSun,uSi:U.uSi,uHor:U.uHor,uMir:U.uMir},side:THREE.DoubleSide,vertexShader:'uniform float uT;varying vec2 u;varying float s;varying float wy;void main(){u=uv;vec3 p=position;float k=uv.x;p.x+=sin(k*7.-uT*7.)*.28*k;s=cos(k*7.-uT*7.)*k;vec4 w=modelMatrix*vec4(p,1.);wy=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform vec3 uSun,uHor;uniform float uSi,uMir;varying vec2 u;varying float s,wy;void main(){if(uMir>.5&&wy>.05)discard;vec3 c=u.y>.667?vec3(.85):u.y>.333?vec3(.0,.25,.1):vec3(.5,.02,.02);gl_FragColor=vec4(c*(uHor*.7+uSun*uSi*.12)*(1.+s*.3),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 function build(parts,len,beam,flag){const g=new THREE.Group;g.userData={len,beam};
  for(const[k,{geo,piv}]of Object.entries(parts)){const m=new THREE.Mesh(geo,MAT[k]||(k==='BridgeExt'?MAT.steel:k==='Flag'?MAT.plain:MAT.steel));m.position.copy(piv);m.name=k;m.castShadow=m.receiveShadow=true;g.add(m)}
  const G=g.getObjectByName('Gun'),E=g.getObjectByName('Elev');if(G&&E){E.position.sub(G.position);G.add(E)}
  if(flag){const F=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.6,14,1).rotateY(-PI/2),flagMat);F.position.copy(flag);g.add(F)}
  scene.add(g);g.visible=false;return g}
 const enemyLamps=()=>{const l=new THREE.Group;l.add(lamp(0xfff2d0,0,17,2,3),lamp(0xff3324,-4,8,-6,2.4),lamp(0x33ff66,4,8,-6,2.4));return l};
 const SPEC={frigate:[106,12.3,new V3(0,9.3,53.9)],msw:[50,9,new V3(0,7.6,25.6)],layer:[58,10,new V3(0,7.6,29.6)],mrk:[56,10,null],merchant:[150,22,null]};
 const ships={},pend={};
 const need=n=>pend[n]??=model(n).then(p=>ships[n]=build(p,...SPEC[n]));
 let done=0;const step=p=>p.then(x=>(onProgress(++done/2),x));
 const own=await step(need('frigate'));await step(need('mrk'));

 // ---------- Particles: smoke, fire, spray, sparks ----------
 const PN=700,ps=[],pg=new THREE.InstancedBufferGeometry;pg.index=new THREE.BufferAttribute(new Uint16Array([0,1,2,2,1,3]),1);pg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 const pA=new THREE.InstancedBufferAttribute(new Float32Array(PN*4),4),pB=new THREE.InstancedBufferAttribute(new Float32Array(PN*4),4),pD=new THREE.InstancedBufferAttribute(new Float32Array(PN*2),2);[pA,pB,pD].forEach(a=>a.setUsage(THREE.DynamicDrawUsage));pg.setAttribute('a',pA);pg.setAttribute('b',pB);pg.setAttribute('d',pD);
 const pm=new THREE.Mesh(pg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  vertexShader:'attribute vec4 a,b;attribute vec2 d;varying vec2 u;varying vec4 c;varying vec2 e;varying float D;void main(){u=position.xy;c=b;e=d;vec4 m=viewMatrix*vec4(a.xyz,1.);float s=sin(d.y),k=cos(d.y);m.xy+=mat2(k,s,-s,k)*position.xy*a.w;D=-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader:'uniform sampler2D uN;uniform vec3 uHor;uniform float uFog;varying vec2 u;varying vec4 c;varying vec2 e;varying float D;void main(){float r=length(u);if(r>1.)discard;float n=texture2D(uN,u*.16+e.y*.37).a*.6+texture2D(uN,u*.42-e.y*.21).b*.4;float a=smoothstep(1.,.15,r+(n-.5)*.9)*c.a;vec3 k=c.rgb*(.72+.55*n+u.y*.12);k=mix(k,uHor,(1.-exp(-D*uFog))*(1.-smoothstep(0.,.3,e.x)));gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-e.x));}'}));
 pm.frustumCulled=false;pm.renderOrder=20;scene.add(pm);
 const puff=(x,y,z,o)=>{if(ps.length>=PN)ps.shift();ps.push({x,y,z,vx:0,vy:0,vz:0,g:0,dr:.6,s:2,gs:3,l:3,t:0,r:.5,gr:.5,b:.5,a:.7,add:0,ro:rnd(6.28),...o})};
 const greys=()=>{const h=M.hor;return[h.r,h.g,h.b]};
 const dk=()=>1-.72*M.star;
 function boom(p,k=1,water=true){flash.position.copy(p).y+=8;fl=1.6*k;U.uFlash.value.set(p.x,4,p.z,1.4*k);
  for(let i=0;i<26*k;i++){const a=rnd(6.28),e=rnd(1.2),s=rnd(26,6)*k;puff(p.x+rnd(4,-4),p.y+rnd(5),p.z+rnd(4,-4),{vx:cos(a)*cos(e)*s,vy:sin(e)*s+5,vz:sin(a)*cos(e)*s,dr:2.2,s:3*k,gs:9*k,l:rnd(1.9,.7),r:1.5,gr:.27,b:.015,a:.95,add:.3})}
  for(let i=0;i<30*k;i++){const a=rnd(6.28),s=rnd(11,2)*k;puff(p.x+rnd(5,-5),p.y+rnd(8),p.z+rnd(5,-5),{vx:cos(a)*s+2,vy:rnd(16,5),vz:sin(a)*s,dr:.9,s:4*k,gs:5*k,l:rnd(9,4),r:.045*dk(),gr:.04*dk(),b:.04*dk(),a:.8})}
  for(let i=0;i<34;i++){const a=rnd(6.28),s=rnd(60,18)*sqrt(k);puff(p.x,p.y+2,p.z,{vx:cos(a)*s*.7,vy:rnd(50,12),vz:sin(a)*s*.7,g:22,dr:.4,s:.5,gs:-.12,l:rnd(2.6,1),r:3,gr:.8,b:.1,a:1,add:.6})}
  if(water)splash(p,.7*k)}
 function splash(p,k=1){const[r,g,b]=greys();for(let i=0;i<30*k;i++){const a=rnd(6.28),s=rnd(6,1)*k;puff(p.x+cos(a)*2*k,.5,p.z+sin(a)*2*k,{vx:cos(a)*s,vy:rnd(26,8)*sqrt(k),vz:sin(a)*s,g:13,dr:.35,s:1.5*k,gs:2.6*k,l:rnd(3.2,1.6),r:r*.96+min(.12,r*.4),gr:g*.96+min(.12,g*.4),b:b*.96+min(.12,b*.4),a:.55})}}

 // ---------- Rain ----------
 const RN=1400,rp=new Float32Array(RN*6);for(let i=0;i<RN;i++){const x=rnd(30,-30),y=rnd(24),z=rnd(30,-30);rp.set([x,y,z,x,y,z],i*6)}
 const rg=new THREE.BufferGeometry;rg.setAttribute('position',new THREE.BufferAttribute(rp,3));const re=new Float32Array(RN*2).map((_,i)=>i%2);rg.setAttribute('e',new THREE.BufferAttribute(re,1));
 const rain=new THREE.LineSegments(rg,new THREE.ShaderMaterial({uniforms:{uT:U.uT,uO:{value:new V3},uK:{value:0},uHor:U.uHor},transparent:true,depthWrite:false,vertexShader:'attribute float e;uniform float uT;uniform vec3 uO;varying float a;void main(){vec3 p=position;p.y-=uT*26.;p.x+=uT*7.;p=mod(p-uO+vec3(30.,12.,30.),vec3(60.,24.,60.))-vec3(30.,12.,30.)+uO;p+=e*vec3(-.24,.9,0.);a=1.-e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(distance(p,uO)<4.5)gl_Position=vec4(2.,2.,2.,1.);}',fragmentShader:'uniform float uK;uniform vec3 uHor;varying float a;void main(){gl_FragColor=vec4(uHor*1.5+.05,uK*(.1+.3*a));}'}));rain.frustumCulled=false;rain.renderOrder=30;scene.add(rain);

 // ---------- Gulls ----------
 const gulls=new THREE.Group,gm=new THREE.MeshStandardMaterial({color:0xe9e4dc,side:THREE.DoubleSide,roughness:.9});
 {const w=s=>{const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.2,0,0,.25,s*.75,.1,-.12,s*.75,.1,.2,s*1.5,0,.22],3));g.setIndex([0,1,2,2,1,3,2,3,4]);g.computeVertexNormals();return g},a=w(1),b=w(-1),body=new THREE.SphereGeometry(.16,8,6).scale(.8,.7,2.6);
 for(let i=0;i<9;i++){const g=new THREE.Group;g.add(new THREE.Mesh(body,gm),new THREE.Mesh(a,gm),new THREE.Mesh(b,gm));g.userData={r:rnd(70,28),y:rnd(38,16),s:rnd(.24,.13)*(i%3?1:-1),p:rnd(6.28),f:rnd(9,6)};gulls.add(g)}scene.add(gulls)}

 // ---------- Lamps and searchlight ----------
 const gt=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.18,'#fff9');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
 const lamp=(c,x,y,z,s=3)=>{const p=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,color:c,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));p.position.set(x,y,z);p.scale.setScalar(s);p.renderOrder=15;return p};
 const lamps=new THREE.Group;lamps.add(lamp(0xffffe8,0,30.4,-9,3.4),lamp(0xff3324,-8.1,12.4,-15,2.6),lamp(0x33ff66,8.1,12.4,-15,2.6),lamp(0xffffe8,0,7,53.2,2.2));own.add(lamps);
 if(ships.mrk){const l=enemyLamps();l.visible=false;ships.mrk.add(l);ships.mrk.userData.lamps=l}
 const beam=new THREE.Mesh(new THREE.ConeGeometry(1,1,28,1,true).translate(0,-.5,0).rotateX(PI/2),new THREE.ShaderMaterial({uniforms:{uK:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,vertexShader:'varying float k;varying float e;void main(){k=-position.z;vec3 n=normalize(normalMatrix*vec3(normal.xy,0.));vec4 m=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(m.xyz)));gl_Position=projectionMatrix*m;}',fragmentShader:'uniform float uK;varying float k,e;void main(){k;gl_FragColor=vec4(vec3(.75,.85,1.)*uK*pow(1.-abs(k),1.6)*pow(e,1.6)*min(1.1,.11/(abs(k)+.05)),1.);}'}));beam.frustumCulled=false;beam.renderOrder=12;scene.add(beam);
 const spotDir=new V3(.3,-.06,-1).normalize(),spotAim=spotDir.clone();

 // ---------- Missile and shells ----------
 const mis=new THREE.Group;{const b=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,4.6,14).rotateX(PI/2),new THREE.MeshStandardMaterial({color:0xd8d8d2,roughness:.5})),n=new THREE.Mesh(new THREE.ConeGeometry(.18,.7,14).rotateX(-PI/2),new THREE.MeshStandardMaterial({color:0x7d2a1d,roughness:.6}));n.position.z=-2.65;mis.add(b,n);
  for(let i=0;i<4;i++)for(const[z,w]of[[-.2,.9],[2,.55]]){const f=new THREE.Mesh(new THREE.BoxGeometry(w,.03,.6),b.material);f.position.z=z;f.rotation.z=i*PI/2+PI/4;f.translateX(.18+w/2);mis.add(f)}mis.add(lamp(0xff7a28,0,0,2.7,5));mis.visible=false;mis.scale.setScalar(1.35);scene.add(mis)}
 const shot=lamp(0xffd080,0,0,0,2.4);shot.visible=false;scene.add(shot);

 // ---------- Bridge ----------
 let cabin=null;const live={};
 const bridge=()=>pend.cabin??=Promise.all([model('cabin'),model('crew'),new THREE.TextureLoader().loadAsync('3d/dials.webp')]).then(([p,c,dt])=>{
  const g=new THREE.Group;const add=(geo,m)=>{const x=new THREE.Mesh(geo,m);g.add(x);return x};
  const img=dt.image,cell={dial_rud:[0,0],dial_rpm:[1,0],dial_spd:[2,0],gyro_ring:[0,1],gyro_card:[1,1],dial_tele:[2,1]};
  for(const[k,{geo}]of Object.entries(p)){
   if(k==='room'){const m=add(geo,MAT.cab);m.receiveShadow=true;m.castShadow=true}
   else if(k==='lamp')add(geo,new THREE.MeshBasicMaterial({vertexColors:true}));
   else{const c=document.createElement('canvas'),s=k.startsWith('scr'),big=/conn/.test(k);c.width=big?1024:s?512:256;c.height=big?160:s?300:256;const x=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    const m=add(geo,new THREE.MeshBasicMaterial({map:t,transparent:!s,side:THREE.DoubleSide,toneMapped:false}));const id=k.replace(/^(scr|tex)\d+_/,'');live[k]={x,c,t,m,id,s,cell:cell[id]}}}
  const cr=add(c.crew.geo,MAT.cab);cr.receiveShadow=true;
  red.position.set(.4,13.9,-15);dome.position.set(0,14.8,-13);g.add(red,dome);g.visible=false;own.add(g);live.img=img;cabin=g;drawBridge(true)});
 const FN='600 30px "Sofia Cond","Arial Narrow",sans-serif';let lastB=0;
 function drawBridge(force){if(!cabin)return;const t=U.uT.value;if(!force&&t-lastB<.09)return;lastB=t;const hd=((S.h*180/PI)%360+360)%360,kn=S.v*1.944,nd=(x,a,l,c='#ffb43c')=>{x.save();x.translate(128,128);x.rotate(a);x.strokeStyle=c;x.lineWidth=6;x.beginPath();x.moveTo(0,16);x.lineTo(0,-l);x.stroke();x.restore()};
  for(const k in live){const o=live[k];if(!o.x)continue;const{x,c}=o,W=c.width,H=c.height;
   if(!o.s){if(!force&&(o.id==='gyro_ring'||o.id==='dial_tele'&&o.tv===S.tele))continue;o.tv=S.tele;x.clearRect(0,0,W,H);x.save();if(o.id==='gyro_card'){x.translate(128,128);x.rotate(-S.h);x.translate(-128,-128)}x.drawImage(live.img,o.cell[0]*512,o.cell[1]*512,512,512,0,0,256,256);x.restore();
    if(o.id==='dial_rud')nd(x,S.rud*PI/180*2.05,96);if(o.id==='dial_spd')nd(x,(-135+kn/30*270)*PI/180,92);if(o.id==='dial_rpm')nd(x,(-135+S.rpm/200*270)*PI/180,92);if(o.id==='dial_tele')nd(x,(-10+S.tele*22)*PI/180,86)}
   else{if(!force&&!/conn|MeshI/.test(k))continue;x.fillStyle='#061014';x.fillRect(0,0,W,H);x.font=FN;x.textAlign='left';
    if(/conn/.test(k)){x.fillStyle='#e8f1f0';[['HEADING',hd.toFixed(0).padStart(3,'0')+'°'],['SPEED',kn.toFixed(1)+' kn'],['RUDDER',S.rud?abs(S.rud).toFixed(0)+'° '+(S.rud<0?'P':'S'):'0°'],['ENGINE',S.rpm.toFixed(0)+' rpm']].forEach(([a,b],i)=>{x.font='600 28px "Sofia Cond","Arial Narrow",sans-serif';x.fillStyle='#8fb0b4';x.fillText(a,40+i*250,46);x.font='700 68px "Sofia Cond","Arial Narrow",sans-serif';x.fillStyle='#f2f7f4';x.fillText(b,40+i*250,118,215)})}
    else if(/scr1_/.test(k)){const cx=W/2,cy=H/2,r=H*.46;x.strokeStyle='#1f6b4a';x.lineWidth=2;for(let i=1;i<4;i++){x.beginPath();x.arc(cx,cy,r*i/3,0,7);x.stroke()}const a=t*1.5;for(let i=0;i<26;i++){x.strokeStyle=`rgba(80,255,160,${.5*(1-i/26)})`;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+sin(a-i*.03)*r,cy-cos(a-i*.03)*r);x.stroke()}x.fillStyle='#8dffc0';for(const u of units){if(!u.g.visible)continue;const dx=u.x-S.x,dz=u.z-S.z,b=Math.atan2(dx,-dz)-S.h,d=hypot(dx,dz)/1600*r;if(d<r)x.fillRect(cx+sin(b)*d-4,cy-cos(b)*d-4,9,9)}x.fillText('RADAR',14,36)}
    else if(/scr3_/.test(k)){x.fillStyle='#a9c9d6';x.fillRect(0,0,W,H);x.fillStyle='#e2cf98';x.beginPath();x.moveTo(0,0);x.lineTo(150,0);x.lineTo(110,80);x.lineTo(180,150);x.lineTo(90,220);x.lineTo(130,H);x.lineTo(0,H);x.fill();x.strokeStyle='#7a2050';x.lineWidth=4;x.beginPath();x.arc(300,150,12,0,7);x.moveTo(300,150);x.lineTo(300+sin(S.h)*70,150-cos(S.h)*70);x.stroke();x.fillStyle='#334';x.fillText('CHART',400,36)}
    else{x.fillStyle='#7fd0c0';x.fillText({comms:'RADIO',weap:'WEAPONS',eng:'ENGINES',dmg:'DAMAGE'}[k.split('_').pop().toLowerCase()]||'CHART',24,46);x.fillStyle='#2b5a58';for(let i=0;i<5;i++){x.fillRect(24,80+i*40,W*.55,22);x.fillStyle='#4fa08f';x.fillRect(24,80+i*40,W*(.2+.07*((i*3)%5)),22);x.fillStyle='#2b5a58'}}}
   o.t.needsUpdate=true}}

 // ---------- State ----------
 const S={x:0,z:0,h:-2.2,v:7,rud:0,rudT:0,tele:3,rpm:120,y:0,p:0,r:0,ty:0},units=[],keep={dusk:null},envs={};
 let M=mood('dusk'),want='dusk',fl=0,shake=0,quake=0,time=0;const pmrem=new THREE.PMREMGenerator(R),skyS=new THREE.Scene;
 function env(n){if(envs[n])return envs[n];const m=mood(n);apply(m);const p=sky.parent;skyS.add(sky);const o=R.toneMapping;R.toneMapping=THREE.NoToneMapping;const t=pmrem.fromScene(skyS,0,1,20000).texture;R.toneMapping=o;scene.add(sky);return envs[n]=t}
 function apply(m){U.uZen.value.copy(m.zen);U.uHor.value.copy(m.hor);U.uSun.value.copy(m.sun);U.uSd.value.copy(m.sd);U.uCl.value.copy(m.cl);U.uSi.value=m.si;U.uCc.value=m.cc;U.uStar.value=m.star;U.uDeep.value.copy(m.deep);U.uScat.value.copy(m.scat);U.uA.value=m.A;U.uFog.value=m.fog;U.uCab.value=m.cab;U.uWet.value=m.rain;
  sun.color.copy(m.sun);sun.intensity=m.si;hemi.color.copy(m.sky);hemi.groundColor.copy(m.gnd);hemi.intensity=m.hi;scene.fog.color.copy(m.hor);scene.fog.density=m.fog;R.toneMappingExposure=m.exp;scene.environmentIntensity=.7;rain.material.uniforms.uK.value=m.rain;lamps.children.forEach(l=>l.material.opacity=.25+.75*max(m.star,m.rain*.6));lamps.visible=m.star+m.rain>.05;const el=ships.mrk.userData.lamps;el.visible=lamps.visible}
 for(const n of['dusk','day','storm','night'])env(n);

 function unit(type,br,dist,o={}){const g=ships[type];const u={type,g,h:0,v:0,hp:1,sink:0,fire:0,...o};const a=S.h+br*PI/180;u.x=S.x+sin(a)*dist;u.z=S.z-cos(a)*dist;return u}
 function float(g,x,z,h,len,beam,dt,st,k=1){const c=sin(h),d=-cos(h),A=U.uA.value,T=U.uT.value,b=waveH(x+c*len*.36,z+d*len*.36,T,A),s=waveH(x-c*len*.36,z-d*len*.36,T,A),l=waveH(x+d*beam*.5,z-c*beam*.5,T,A),r=waveH(x-d*beam*.5,z+c*beam*.5,T,A),q=1-exp(-dt*1.6);
  st.y=lerp(st.y||0,(b+s+l+r)/4*.8,q);st.p=lerp(st.p||0,Math.atan2(b-s,len*.72)*.85*k,q);st.r=lerp(st.r||0,Math.atan2(l-r,beam)*.55*k,q*.7);
  g.position.set(x,st.y-(st.sink||0),z);g.rotation.set(st.p+(st.trim||0),-h,st.r+(st.list||0),'YXZ')}

 // Weapons
 const ev=[];let msl=null,shell=null,gunT=0,chase=null;const on=(k,...a)=>api.on[k]?.(...a);
 const target=()=>units.find(u=>u.foe&&!u.dead);
 function fireMissile(u=target()){if(msl||!u)return false;const side=sin(Math.atan2(u.x-S.x,-(u.z-S.z))-S.h)>=0?1:-1;own.updateMatrixWorld();const p=own.localToWorld(new V3(side*1.8,13.4,8.6)),a=S.h+side*.21;
  msl={u,t:0,p,v:new V3(sin(a),.42,-cos(a)).multiplyScalar(26),trail:0};mis.visible=true;const q=own.localToWorld(new V3(side*2.1,13,15.5)),[r,g,b]=greys();for(let i=0;i<46;i++)puff(q.x,q.y,q.z,{vx:-sin(a)*rnd(16,3)+rnd(5,-5),vy:rnd(5,-1),vz:cos(a)*rnd(16,3)+rnd(5,-5),dr:1.1,s:1.4,gs:3.6,l:rnd(6,2.5),r:r*.85,gr:g*.85,b:b*.85,a:.55});
  for(let i=0;i<10;i++)puff(q.x,q.y,q.z,{vx:-sin(a)*rnd(20),vz:cos(a)*rnd(20),dr:3,s:1.6,gs:5,l:.35,r:4,gr:1.8,b:.5,a:.9,add:1});flash.position.copy(q);fl=1;shake=.5;on('launch');return true}
 function fireGun(u=target()){if(shell||gunT>0||!u)return false;const G=own.getObjectByName('Gun'),E=G.getObjectByName('Elev');gunT=1.6;G.userData.aim=Math.atan2(u.x-S.x,-(u.z-S.z))-S.h;G.userData.go=.55;G.userData.u=u;return true}
 function gunShot(u){const G=own.getObjectByName('Gun'),E=G.getObjectByName('Elev');own.updateMatrixWorld(true);const m=E.localToWorld(new V3(0,0,-7.2)),d=E.localToWorld(new V3(0,0,-9)).sub(m).normalize(),miss=!(Math.random()<.62);
  const to=new V3(u.x+(miss?rnd(26,-26)+14:rnd(5,-5)),miss?0:5,u.z+(miss?rnd(30,-30):rnd(5,-5))),D=m.distanceTo(to),T=clamp(D/420,.8,3);shell={p:m.clone(),from:m,to,t:0,T,u,miss};shot.visible=true;G.userData.rec=1;
  for(let i=0;i<14;i++)puff(m.x,m.y,m.z,{vx:d.x*rnd(34,6)+rnd(3,-3),vy:d.y*20+rnd(3,-3),vz:d.z*rnd(34,6)+rnd(3,-3),dr:4,s:1,gs:7,l:rnd(.28,.12),r:5,gr:2.4,b:.8,a:1,add:1});const[r,g,b]=greys();
  for(let i=0;i<18;i++)puff(m.x,m.y,m.z,{vx:d.x*rnd(22,3)+rnd(3,-3),vy:rnd(3),vz:d.z*rnd(22,3)+rnd(3,-3),dr:2,s:1,gs:3,l:rnd(3.4,1.4),r:r*.7,gr:g*.7,b:b*.7,a:.42});flash.position.copy(m);fl=.9;shake=.35;on('gun')}
 function hurt(u,k,p){u.hp-=k;boom(p,k>=1?1.35:.55,k>=1);on('hit',u,k);if(u.hp<=0&&!u.dead){u.dead=true;u.st=0;on('sunk',u)}}

 function sim(dt){time+=dt;const T=U.uT.value+=dt;
  // Own ship: the engine follows the telegraph slowly, the turn follows the rudder
  const vt=[-3,0,4,8,13.4][S.tele]??7;S.v+=clamp(vt-S.v,-.55*dt,.42*dt);S.rpm=lerp(S.rpm,abs(vt)*13.6+(vt?16:0),1-exp(-dt*.6));S.rud+=clamp(S.rudT-S.rud,-7*dt,7*dt);const w=S.rud/30*.075*clamp(S.v/9,-.5,1.15);S.w=lerp(S.w||0,w,1-exp(-dt*.5));S.h+=S.w*dt;S.x+=sin(S.h)*S.v*dt;S.z-=cos(S.h)*S.v*dt;
  S.list=lerp(S.list||0,S.w*1.7,1-exp(-dt));float(own,S.x,S.z,S.h,106,12.3,dt,S);
  own.getObjectByName('Radar').rotation.y=T*1.7;
  const G=own.getObjectByName('Gun'),E=G.getObjectByName('Elev'),q=G.userData;let ga=q.aim&&gunT>-3?q.aim:0;ga=Math.atan2(sin(ga),cos(ga));ga=clamp(ga,-2.3,2.3);G.rotation.y+=clamp(-ga-G.rotation.y,-2.4*dt,2.4*dt);E.rotation.x=lerp(E.rotation.x,gunT>-3?.09:.02,dt*3);q.rec=max(0,(q.rec||0)-dt*2.4);gunT-=dt;
  if(q.go>0&&abs(-ga-G.rotation.y)<.03){q.go-=dt;if(q.go<=.3){q.go=0;gunShot(q.u)}}
  const e2=E;e2.position.z=-1.6+ (q.rec||0)*.5;
  for(const u of units){if(u.dead){u.st+=dt;u.v*=1-dt*.4;const k=clamp((u.st-2)/16,0,1);u.sink=k*k*17;u.trim=k*.34;u.list=k*.3}u.h+=(u.w||0)*dt;u.x+=sin(u.h)*u.v*dt;u.z-=cos(u.h)*u.v*dt;float(u.g,u.x,u.z,u.h,SPEC[u.type][0],SPEC[u.type][1],dt,u,.7);const ra=u.g.getObjectByName('Radar');if(ra&&!u.dead)ra.rotation.y=T*2;
   if((u.hp<1||u.dead)&&u.g.visible&&!(u.st>19)){u.fire+=dt*(u.dead?16:7);while(u.fire>1){u.fire--;const a=u.h,o=rnd(12,-12),X=u.x+sin(a)*o,Z=u.z-cos(a)*o;puff(X,max(1,7-u.sink),Z,{vx:rnd(3,1),vy:rnd(9,4),vz:rnd(1,-1),dr:.15,s:2.4,gs:2.6,l:rnd(9,5),r:.05*dk(),gr:.045*dk(),b:.045*dk(),a:.7});if(u.sink<7)puff(X,max(1,6-u.sink),Z,{vy:rnd(7,3),vx:1,dr:.5,s:2,gs:1,l:rnd(.9,.4),r:1.5,gr:.28,b:.015,a:.85,add:.35})}}}
  // Funnel smoke
  S.fs=(S.fs||0)+dt*(3+S.v*.3);while(S.fs>1){S.fs--;own.localToWorld(tV.set(rnd(.6,-.6),17.6,2.6));puff(tV.x,tV.y,tV.z,{vx:sin(S.h)*S.v*.6+.8,vy:2.2,vz:-cos(S.h)*S.v*.6,dr:.5,s:.8,gs:1.15,l:rnd(4.5,2.5),r:.11,gr:.11,b:.12,a:.13})}
  if(M.A>1.5){const b=own.rotation.x;if(S.pp<-.002&&b>S.pp&&S.v>3&&S.pp-b<-.0002&&time-(S.ls||0)>2.2){S.ls=time;for(let i=0;i<46;i++){const s=i%2?1:-1;own.localToWorld(tV.set(s*rnd(5,1.5),4,-rnd(50,34)));puff(tV.x,tV.y,tV.z,{vx:cos(S.h)*s*rnd(9,2)+rnd(4),vy:rnd(13,5),vz:sin(S.h)*s*rnd(9,2),g:11,dr:.4,s:.9,gs:2.4,l:rnd(2.4,1.2),r:.62,gr:.68,b:.7,a:.5})}}S.pp=b}
  // Missile: climbs out, then skims the sea
  if(msl){const m=msl,u=m.u;m.t+=dt;tV.set(u.x,m.t<1.1?60:5,u.z).sub(m.p);const D=hypot(tV.x,tV.z);tV.y=(m.t<1.2?30:D<130?5:9)-m.p.y;tW.set(tV.x/D,0,tV.z/D);const sp=min(150,30+m.t*46),yk=clamp(tV.y*.03,-.28,.3);tW.y=yk;tW.normalize().multiplyScalar(sp);m.v.lerp(tW,1-exp(-dt*(m.t<.7?.6:3)));m.p.addScaledVector(m.v,dt);mis.position.copy(m.p);mis.lookAt(tV.copy(m.p).sub(m.v));mis.rotateZ(m.t);
   m.trail+=dt*70;const[r,g,b]=greys();while(m.trail>1){m.trail--;const k=rnd(1)*dt;puff(m.p.x-m.v.x*k-m.v.x/sp*3,m.p.y-m.v.y*k,m.p.z-m.v.z*k-m.v.z/sp*3,{vx:rnd(1,-1),vy:rnd(.8),vz:rnd(1,-1),dr:.5,s:.7,gs:1.25,l:rnd(5.5,3),r:r*.95,gr:g*.95,b:b*.95,a:.34})}
   U.uFlash.value.set(m.p.x,m.p.y,m.p.z,M.star>.5?.14:.45);if(D<9||m.t>16){mis.visible=false;msl=null;hurt(u,1,new V3(u.x,6,u.z))}}
  if(shell){const s=shell;s.t+=dt/s.T;const k=min(1,s.t);s.p.lerpVectors(s.from,s.to,k);s.p.y+=sin(k*PI)*34;shot.position.copy(s.p);if(k>=1){shot.visible=false;if(s.miss){splash(s.to,1.5);on('miss')}else hurt(s.u,.34,s.to);shell=null}}
  for(const g of gulls.children){const d=g.userData,a=T*d.s+d.p,F=sin(T*d.f)*(sin(T*.7+d.p)>-.2?.55:.06);g.position.set(S.x+cos(a)*d.r-sin(S.h)*12,d.y+sin(T*.6+d.p)*2,S.z+sin(a)*d.r+cos(S.h)*12);g.rotation.y=-a+(d.s>0?PI:0);g.rotation.z=d.s>0?.25:-.25;g.children[1].rotation.z=F;g.children[2].rotation.z=-F}
  for(let i=ps.length-1;i>=0;i--){const p=ps[i];p.t+=dt;if(p.t>p.l){ps[i]=ps[ps.length-1];ps.pop();continue}const k=exp(-p.dr*dt);p.vx*=k;p.vz*=k;p.vy=p.vy*k-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.s=max(.05,p.s+p.gs*dt);if(p.y<-1&&p.g)p.t=p.l+1}
  fl=max(0,fl-dt*2.6);flash.intensity=fl*9000;flash.visible=true;if(!msl)U.uFlash.value.w=max(0,U.uFlash.value.w-dt*1.6);shake=max(0,shake-dt*1.1)}
 function particles(){const c=cam.position;ps.forEach(p=>p.D=(p.x-c.x)**2+(p.y-c.y)**2+(p.z-c.z)**2);ps.sort((a,b)=>b.D-a.D);ps.forEach((p,i)=>{const k=p.t/p.l,a=p.a*min(1,k*12)*(1-k)*(p.add?1:min(1,sqrt(p.D)/(p.s*1.5)));pA.array.set([p.x,p.y,p.z,p.s],i*4);pB.array.set([p.r,p.gr,p.b,a],i*4);pD.array.set([p.add,p.ro+p.t*.12],i*2)});pg.instanceCount=ps.length;pA.needsUpdate=pB.needsUpdate=pD.needsUpdate=true}

 // ---------- Drawing ----------
 const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:0});U.uRef.value=rt.texture;const mir=new THREE.Matrix4().makeScale(1,-1,1);let frame=0;
 function draw(w,h,focus,hide=[]){const pr=R.getPixelRatio();cam.aspect=w/h;cam.updateProjectionMatrix();U.uC.value.set(focus.x,focus.z);U.uRes.value.set(w*pr,h*pr);sky.position.copy(cam.position);rain.material.uniforms.uO.value.copy(cam.position);particles();
  sun.target.position.set(focus.x,6,focus.z);sun.position.copy(sun.target.position).addScaledVector(M.sd,200);sun.target.updateMatrixWorld();scene.environment=env2();
  if(frame++%2===0||!still)R.shadowMap.needsUpdate=true;
  const vis=[sky,ocean,pm,rain,gulls,beam,mis,shot,lamps,ships.mrk.userData.lamps].map(o=>[o,o.visible]);const inside=cabin&&cabin.visible;
  if(!inside&&frame>1){// Mirror pass: ships upside down from the same camera
   R.shadowMap.needsUpdate=false;const k=min(1,900/(max(w,h)*pr)),W=max(2,w*pr*k|0),H=max(2,h*pr*k|0);if(rt.width!==W||rt.height!==H)rt.setSize(W,H);
   const fi=flash.intensity;flash.intensity=0;vis.forEach(([o])=>o.visible=false);U.uMir.value=1;scene.scale.y=-1;sun.position.y*=-1;const a=hemi.color.clone();hemi.color.copy(hemi.groundColor);hemi.groundColor.copy(a);const sm=sun.shadow.matrix.clone();sun.shadow.matrix.multiply(mir);const bg=scene.fog;
   R.setRenderTarget(rt);R.setClearColor(0,0);R.clear();R.render(scene,cam);R.setRenderTarget(null);
   scene.scale.y=1;scene.updateMatrixWorld(true);sun.position.y*=-1;hemi.groundColor.copy(hemi.color);hemi.color.copy(a);sun.shadow.matrix.copy(sm);U.uMir.value=0;flash.intensity=fi;vis.forEach(([o,v])=>o.visible=v);R.shadowMap.needsUpdate=true}
  hide.forEach(o=>o.visible=false);R.setViewport(0,0,w,h);R.setScissor(0,0,w,h);R.setScissorTest(true);R.clear();R.render(scene,cam);vis.forEach(([o,v])=>o.visible=v)}
 const env2=()=>envs[M.name]||envs.dusk;

 // ---------- Views ----------
 const orbit={yaw:2.45,pitch:.085,d:112,ty:9,vy:0},cur={p:new V3(0,20,90),l:new V3,fov:40,ok:false},shift={x:0,y:0};
 function units4(list){for(const n in ships)if(ships[n]!==own)ships[n].visible=false;units.length=0;list.forEach(u=>{units.push(u);u.g.visible=true})}
 const sets={};
 function stageCam(view,dt){const k=cur.ok?1-exp(-dt*(view.fast||2.6)):1;let p=tV,l=tW,fov=view.fov||40;
  if(view.bridge&&cabin){own.updateMatrixWorld(true);const lk=view.look||0,ti=view.tilt||0;p.set(-.3,14.16,-11.7);l.set(-.3+sin(lk)*20,14.16+(ti-.055)*20,-11.7-cos(lk)*20);own.localToWorld(p);own.localToWorld(l)}
  else if(msl&&chase&&!still){const v=msl.v.clone().normalize();p.copy(msl.p).addScaledVector(v,-15);p.y=max(3.2,p.y+3.4);p.x+=cos(S.h)*3;l.copy(msl.p).addScaledVector(v,30);fov=52}
  else if(chase&&chase.t>0&&!still){chase.t-=dt;const u=chase.u;p.copy(chase.p||(chase.p=cur.p.clone()));l.set(u.x,7,u.z);const d=p.distanceTo(l);if(d<95){p.sub(l).setLength(95).add(l);p.y=max(p.y,12)}fov=46}
  else{if(chase&&!msl)chase=null;const a=S.h+PI+orbit.yaw,d=orbit.d*(view.zoom||1);p.set(S.x+sin(a)*d*cos(orbit.pitch),max(2.2,orbit.ty+sin(orbit.pitch)*d),S.z-cos(a)*d*cos(orbit.pitch));const wh=waveH(p.x,p.z,U.uT.value,M.A);p.y=max(p.y,wh+2.4);l.set(S.x,orbit.ty,S.z)}
  if(view.snap||!cur.ok){cur.p.copy(p);cur.l.copy(l);cur.fov=fov}else{const kk=view.bridge&&cur.in?1:msl&&chase?1-exp(-dt*5):k;cur.p.lerp(p,kk);cur.l.lerp(l,kk);cur.fov=lerp(cur.fov,fov,k)}
  cur.in=!!(view.bridge&&cabin);cur.ok=true;cam.position.copy(cur.p);cam.up.set(0,1,0);if(cur.in){cam.up.set(0,1,0).applyQuaternion(own.quaternion).lerp(tV.set(0,1,0),.35)}cam.lookAt(cur.l);
  if(shake>0&&!still){cam.rotateZ(sin(time*71)*.004*shake);cam.rotateX(sin(time*83)*.005*shake)}cam.fov=cur.fov;cam.near=cur.in?.06:.6;if(cam.aspect<.8&&!cur.in)cam.fov*=1.12}
 function aimSpot(nx,ny){spotAim.set((nx-.5)*1.7,-(.02+ny*.16),-1).normalize()}

 const api={S,orbit,units,on:{},still,ships,need,bridge,renderer:R,MOODS,fireMissile,fireGun,aimSpot,
  setMood(n){want=n},get mood(){return want},get busy(){return!!msl},cam,chaseMissile(u){chase={t:5,u}},stopChase(){chase=null},
  size(w,h,pr){R.setPixelRatio(pr);R.setSize(w,h,false);api.w=w;api.h=h},
  use(name,make){if(api.active===name)return;if(api.active)sets[api.active]=units.slice();api.active=name;units4(sets[name]||(sets[name]=make?make():[]))},
  setUnits(l){units4(l);sets[api.active]=l},unit,
  tick(dt){sim(dt)},
  stage(dt,view){toward(M,want,1-exp(-dt*1.7));apply(M);const nk=M.star,ins=!!(view.bridge&&cabin&&cur.p.distanceTo(own.position)<60);if(cabin){cabin.visible=ins;const be=own.getObjectByName('BridgeExt');be.visible=!ins;red.intensity=ins?nk*2.2:0;dome.intensity=ins?(1-nk)*3:0;if(ins)drawBridge()}own.visible=true;
   U.uShip.value.set(S.x,S.z,S.h,clamp(abs(S.v)/11,0,1.2));U.uHull.value.set(106,12.3,1);U.uBend.value=lerp(U.uBend.value,clamp((S.w||0)/max(3,abs(S.v)),-.012,.012),1-exp(-dt*.35));gulls.visible=M.star<.5&&M.rain<.5;
   spotDir.lerp(spotAim,1-exp(-dt*5)).normalize();const sl=view.spot?nk:0;own.updateMatrixWorld();beam.visible=sl>.02;if(beam.visible){const o=own.localToWorld(tV.set(0,16.4,-15)).clone(),d=spotDir.clone().applyAxisAngle(tW.set(0,1,0),-S.h);beam.position.copy(o);beam.lookAt(tW.copy(o).sub(d));beam.scale.set(20,20,300);beam.material.uniforms.uK.value=sl;U.uSpotO.value.copy(o);U.uSpot.value.set(d.x,d.y,d.z,sl);spotL.position.copy(o);spotL.target.position.copy(o).add(d);spotL.target.updateMatrixWorld();spotL.intensity=sl*3.2}else{U.uSpot.value.w=0;spotL.intensity=0}
   cam.aspect=api.w/api.h;stageCam(view,dt);const sx=(view.shift||0)*api.w,sy=(view.shiftY||0)*api.h;api.sx=lerp(api.sx||0,cur.in?0:sx,1-exp(-dt*3));api.sy=lerp(api.sy||0,cur.in?0:sy,1-exp(-dt*3));cam.setViewOffset(api.w,api.h,-api.sx,-api.sy,api.w,api.h);draw(api.w,api.h,own.position);cam.clearViewOffset()},
  scope(out,u,zoom,moodName){const m=M;M=mood(moodName);apply(M);if(cabin)cabin.visible=false;const be=own.getObjectByName('BridgeExt');be.visible=true;own.visible=false;gulls.visible=beam.visible=false;U.uSpot.value.w=0;U.uShip.value.set(u.x,u.z,u.h,clamp(u.v/9,0,1)*(u.sink>3?0:1));U.uHull.value.set(SPEC[u.type][0],SPEC[u.type][1],1);
   const d=hypot(u.x-S.x,u.z-S.z);cam.near=2;cam.fov=zoom;cam.position.set(S.x,14,S.z);cam.up.set(0,1,0);cam.lookAt(u.x,6,u.z);cam.rotateZ(sin(time*.6)*.008);cam.rotateY(sin(time*.45)*.0025);cam.rotateX(sin(time*.8)*.0018);blit(out,{x:u.x,z:u.z});own.visible=true;M=m},
  model(out,type,yaw,pitch,moodName){const g=ships[type];if(!g)return;const m=M;M=mood(moodName);apply(M);if(cabin)cabin.visible=false;own.getObjectByName('BridgeExt').visible=true;const[len,beam_]=SPEC[type],v=[];for(const n in ships){v.push([ships[n],ships[n].visible]);ships[n].visible=n===type}gulls.visible=beam.visible=false;pm.visible=false;U.uSpot.value.w=0;
   const st=api.ms??={},x=S.x,z=S.z,own2=type==='frigate';if(!own2)float(g,x,z,0,len,beam_,.016,st);else float(g,x,z,0,len,beam_,.016,st);U.uShip.value.set(x,z,0,.55);U.uHull.value.set(len,beam_,1);
   const d=len*max(1.12,1.62*out.height/out.width);cam.near=1;cam.fov=38;const T=len*.085;cam.position.set(x+sin(yaw)*cos(pitch)*d,max(2.5,T+sin(pitch)*d),z+cos(yaw)*cos(pitch)*d);cam.up.set(0,1,0);cam.lookAt(x,T,z);blit(out,{x,z});v.forEach(([o,q])=>o.visible=q);pm.visible=true;if(own2)float(own,S.x,S.z,S.h,106,12.3,0,S);M=m}};
 function blit(out,focus){const pr=R.getPixelRatio();let w=out.width/pr,h=out.height/pr;const k=min(1,api.w/w,api.h/h);w=w*k|0;h=h*k|0;cam.aspect=w/h;draw(w,h,focus);const x=out.getContext('2d'),W=w*pr,H=h*pr;x.drawImage(canvas,0,canvas.height-H,W,H,0,0,out.width,out.height)}
 return api}
