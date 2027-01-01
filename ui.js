// Page behaviour: the 3D stage, the helm, the small mission and the ship viewer.
import {createWorld,still} from './world.js';
import {Vector3} from 'three';
const $=i=>document.getElementById(i),root=document.documentElement,pin=$('pin'),stage=$('stage'),cv=$('cv');
const {sin,cos,PI,min,max,abs,atan2,hypot}=Math,clamp=(v,a,b)=>max(a,min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
const phone=()=>innerWidth<=640;

if(root.classList.contains('d3'))boot().catch(e=>{console.error(e);root.classList.remove('d3');pin.classList.remove('live')});

async function boot(){
 await document.fonts.load('700 30px "Sofia Cond"').catch(()=>{});
 const W=await createWorld(cv,p=>{$('load').style.transform=`scaleX(${p})`});window.navtac=W;
 $('load').style.opacity=0;
 const steps=[...document.querySelectorAll('.step')];
 // Which big picture is on screen; the most visible one gets the frame time
 const seen={stage:1,watch:0,ships:0},slots={stage:pin,watch:document.querySelector('.desk'),ships:$('ship')};
 const io=new IntersectionObserver(l=>l.forEach(e=>{for(const k in slots)if(slots[k]===e.target)seen[k]=e.isIntersecting?e.intersectionRect.height:0;if(e.target===pin&&!e.isIntersecting&&playing)leave()}),{threshold:[0,.1,.25,.5,.75,1]});
 Object.values(slots).forEach(e=>io.observe(e));
 // Heavy parts load when the visitor comes near them
 const near=(el,fn)=>{const o=new IntersectionObserver(l=>{if(l.some(e=>e.isIntersecting)){o.disconnect();fn()}},{rootMargin:'900px'});o.observe(el)};
 near($('watch'),()=>Promise.all([W.need('merchant'),W.need('msw')]).then(()=>{ready=true;setup()}).catch(console.error));
 near($('ships'),()=>{W.need('msw');W.need('layer')});

 // ---------- Size and quality ----------
 let pr=min(devicePixelRatio||1,1.75),slow=0,fast=0,last=0;
 const fit=()=>{W.size(pin.clientWidth,pin.clientHeight,pr);for(const c of[$('lens'),$('ship'),$('radar')]){const k=min(devicePixelRatio||1,2),r=c.getBoundingClientRect(),w=r.width*k|0,h=r.height*k|0;if(w&&(c.width!==w||c.height!==h)){c.width=w;c.height=h}}};
 new ResizeObserver(fit).observe(pin);addEventListener('resize',fit);fit();
 const quality=ms=>{slow=ms>30?slow+1:max(0,slow-2);fast=ms<18?fast+1:0;if(slow>24&&pr>.7){pr=max(.7,pr*.82);slow=0;fit()}};

 // ---------- Sound (off until asked) ----------
 let ac=null,on=false;const buf={},loop={};
 const get=n=>buf[n]??=fetch(`snd/${n}.mp3`).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b));
 const hear=(n,v=1,rate=1)=>{if(!on)return;get(n).then(b=>{const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.playbackRate.value=rate;g.gain.value=v;s.connect(g).connect(ac.destination);s.start()}).catch(()=>{})};
 const level=(n,v)=>{if(!ac)return;if(!loop[n]){if(!on||v<.01)return;const g=ac.createGain();g.gain.value=0;loop[n]=g;g.connect(ac.destination);get(n).then(b=>{const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.connect(g);s.start()}).catch(()=>{})}loop[n].gain.setTargetAtTime(on?v:0,ac.currentTime,.4)};
 const sb=$('snd').firstElementChild;
 sb.onclick=()=>{on=!on;ac??=new AudioContext;ac.resume();sb.textContent=on?'Sound on':'Sound off';sb.setAttribute('aria-pressed',on);if(on)['gun','hit','splash','gull'].forEach(get)};
 const mix=()=>{if(!ac)return;const m=W.mood,b=playing?view===1:step===1||step===2,vis=seen.stage>0&&cur==='stage';level('sea',vis?(m==='storm'?.8:.4)*(b?.45:1):0);level('wind',vis?m==='storm'?.6:.12:0);level('engine',vis?.12+.3*abs(W.S.rpm)/180*(b?1:.6):0);level('rain',vis&&m==='storm'?.45:0)};
 let gullT=6;

 // ---------- Scrolling through the stage ----------
 const LOOK=[
  {mood:'dusk',v:()=>phone()?{fov:40,zoom:1.5,shiftY:.27,shift:.03}:{fov:38,shift:innerWidth<1100?.27:.225,zoom:innerWidth<1100?1.4:1.16},yaw:2.45,pitch:.085,d:112},
  {mood:'day',v:()=>({bridge:1,fov:phone()?66:56,tilt:-.07}),look:.12},
  {mood:'storm',v:()=>({bridge:1,fov:phone()?66:52,tilt:-.05}),look:-.02},
  {mood:'night',v:()=>phone()?{fov:44,zoom:1.3,spot:1,shiftY:-.12}:{fov:42,spot:1,shift:.12},yaw:.62,pitch:.16,d:118}];
 let step=-1,playing=false,view=0,look=0,tilt=0,px=.5,py=.5,yawTo=2.45,pitTo=.085,drag=null,cur='stage';
 const o=W.orbit;
 const show=n=>{if(n===step)return;step=n;steps.forEach((s,i)=>{s.classList.toggle('on',i===n);s.toggleAttribute('inert',i!==n)});if(!playing)scene()};
 const scene=()=>{const L=LOOK[step];W.setMood(L.mood);pin.classList.toggle('night',step>0);look=L.look||0;tilt=0;if(L.yaw!=null){yawTo=L.yaw;pitTo=L.pitch;o.d=L.d}W.use('stage');W.setUnits(step===3?[guest()]:[]);if(step===3)W.aimSpot(.7,.12);W.S.rudT=0;W.S.tele=[3,3,3,2][step];
  cv.style.cursor=step===3?'crosshair':''};
 const guest=()=>{const u=W.unit('mrk',21,330,{v:6});u.h=W.S.h+2;return u};
 const onScroll=()=>{const r=stage.getBoundingClientRect(),h=pin.clientHeight,p=clamp(-r.top/max(1,r.height-h),0,1);show(min(3,p*3.999|0));if(p>.02)W.bridge()};
 addEventListener('scroll',onScroll,{passive:true});onScroll();setTimeout(()=>W.bridge(),2500);

 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);cv.classList.add('drag')});
 cv.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();px=(e.clientX-r.left)/r.width;py=(e.clientY-r.top)/r.height;
  const night=!playing&&step===3||playing&&view===0&&W.mood==='night'&&!drag;if(night)W.aimSpot(px,py);
  if(!drag||(!playing&&step===3))return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(inside()){look=clamp(look-dx*.0028,-1.5,1.5);tilt=clamp(tilt+dy*.002,-.35,.3)}else{yawTo-=dx*.006;pitTo=clamp(pitTo+dy*.004,.02,.75)}});
 for(const t of['pointerup','pointercancel'])cv.addEventListener(t,()=>{drag=null;cv.classList.remove('drag')});
 const inside=()=>playing?view===1:step===1||step===2;

 // ---------- The helm ----------
 const press=(box,v)=>[...$(box).children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));
 const say=t=>{if($('say').textContent!==t)$('say').textContent=t};
 let foe=null,back=0,saidT=0;
 const enemy=()=>{const b=rnd(14,34)*(Math.random()<.5?1:-1)*(foe?1:.8);foe=W.unit('mrk',b,rnd(620,820),{foe:1,v:7,w:rnd(-.012,.012)});foe.h=W.S.h+b*PI/180+PI/2*(b>0?-1:1)+rnd(-.4,.4);W.setUnits([foe]);back=0};
 function engine(n){n=clamp(n,1,4);if(n!==W.S.tele)hear('bell',.5);W.S.tele=n;press('eng',n)}
 function rudder(n){n=clamp(n,-30,30);W.S.rudT=n;$('rud').value=n;const t=n?`Rudder ${abs(n)}° ${n<0?'port':'starboard'}`:'Rudder amidships';$('rudl').textContent=t;$('rud').setAttribute('aria-valuetext',t)}
 function weather(m){W.setMood(m);press('wx',m);if(m==='night')W.aimSpot(.6,.4)}
 function seat(n){view=n;press('view',n);look=n?.08:0;tilt=0;if(n){W.bridge();W.stopChase()}}
 function helm(){if(playing)return;playing=true;const top=stage.getBoundingClientRect();if(top.top>0||top.bottom<pin.clientHeight+2)stage.scrollIntoView({block:'start',behavior:'instant'});
  pin.classList.add('playing');pin.classList.remove('night');cv.style.cursor='';W.use('stage');enemy();yawTo=.3*Math.sign(sin(atan2(foe.x-W.S.x,-(foe.z-W.S.z))-W.S.h));pitTo=.13;o.d=phone()?165:125;engine(3);rudder(0);seat(0);weather(step===1?'day':step===2?'storm':step===3?'night':'dusk');
  say('You have the helm. An enemy missile boat is marked in red.');$('leave').focus({preventScroll:true})}
 function leave(){if(!playing)return;playing=false;pin.classList.remove('playing');$('tag').hidden=true;W.stopChase();W.use('stage');W.setUnits([]);foe=null;step=-1;onScroll();document.querySelector('.step.on [data-helm]')?.focus({preventScroll:true})}
 document.querySelectorAll('[data-helm]').forEach(b=>b.onclick=helm);$('leave').onclick=leave;
 $('eng').onclick=e=>e.target.dataset.v&&engine(+e.target.dataset.v);$('wx').onclick=e=>e.target.dataset.v&&weather(e.target.dataset.v);$('view').onclick=e=>e.target.dataset.v&&seat(+e.target.dataset.v);
 $('rud').oninput=e=>rudder(+e.target.value);
 const missile=()=>{if(foe&&!foe.dead&&W.fireMissile(foe)){if(!view&&!still)W.chaseMissile(foe);say('Missile away.')}},gun=()=>{if(foe&&!foe.dead&&W.fireGun(foe))say('The gun is turning to the target.')};
 $('fm').onclick=missile;$('fg').onclick=gun;
 addEventListener('keydown',e=>{if(!playing||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.code,R=W.S.rudT;
  if(k==='KeyA')rudder(R-5);else if(k==='KeyD')rudder(R+5);else if(k==='KeyW')engine(W.S.tele+1);else if(k==='KeyS')engine(W.S.tele-1);else if(e.repeat)return;else if(k==='KeyF')missile();else if(k==='KeyG')gun();else if(k==='KeyV')seat(1-view);else if(k==='Escape')leave();else return;e.preventDefault()});
 Object.assign(W.on,{
  launch(){hear('gun',.5,.55);hear('wind',.7,1.6)},gun(){hear('gun',.9)},miss(){hear('splash',.6);if(playing)say('Miss. Splash short of the target.')},
  hit(u,k){hear('hit',k>=1?1:.7);if(playing&&!u.dead)say('Hit. The boat is burning, fire again.')},
  sunk(u){if(playing&&u===foe){say('Target sunk.');back=16}else if(watch)result(u)}});
 const pv=new Vector3;
 function tag(){const t=$('tag');if(!foe||foe.dead){t.hidden=true;return}
  const D=hypot(foe.x-W.S.x,foe.z-W.S.z);pv.set(foe.x,24,foe.z).applyMatrix4(W.cam.matrixWorldInverse);const front=pv.z<0;pv.applyMatrix4(W.cam.projectionMatrix);const w=pin.clientWidth,h=pin.clientHeight,tw=t.offsetWidth||110;let x=(pv.x*.5+.5)*w,y=(-pv.y*.5+.5)*h;
  if(!front){x=pv.x<0?w:0;y=h*.4}const c=clamp(x,tw/2+10,w-tw/2-10),off=!front||abs(c-x)>2;t.hidden=false;t.textContent=`Enemy ${Math.round(D/10)*10} m`+(off?c<w/2?', to the left':', to the right':'');t.style.transform=`translate(${c-tw/2}px,${clamp(y-34,h*.16,h*.6)}px)`}
 function helmTick(dt){const S=W.S,h=((S.h*180/PI)%360+360)%360;$('r-h').textContent=String(Math.round(h)%360).padStart(3,'0')+'°';$('r-s').textContent=(abs(S.v)*1.944).toFixed(1);
  $('fm').disabled=!foe||foe.dead||W.busy;$('fg').disabled=!foe||foe.dead;
  if(back>0&&(back-=dt)<=0){enemy();say('New contact. Another missile boat is coming.')}
  if(foe&&!foe.dead&&!W.busy&&hypot(foe.x-S.x,foe.z-S.z)>1700){enemy();say('That one got away. A new boat is closer.')}}

 // ---------- The small mission ----------
 let ready=false,watch=false,left=90,con=[],sel=0,busyT=0,fired=null,ended=false;const LX=$('lens').getContext('2d'),RX=$('radar').getContext('2d');
 const NAME={merchant:'a merchant ship',msw:'a minesweeper',mrk:'a missile boat'};
 function setup(){if(!ready)return;const kinds=['merchant','mrk','msw'].sort(()=>Math.random()-.5),br=[rnd(-62,-38),rnd(-8,14),rnd(38,64)];
  W.use('watch');W.S.tele=2;W.S.rudT=0;con=kinds.map((t,i)=>{const u=W.unit(t,br[i],{merchant:rnd(1150,1400),mrk:rnd(850,1100),msw:rnd(620,800)}[t],{v:t==='mrk'?6:4});u.h=W.S.h+br[i]*PI/180+PI/2*(Math.random()<.5?1:-1)+rnd(-.35,.35);return u});W.setUnits(con);sel=0;press('con',0);fired=null}
 const info=t=>$('msg').textContent=t;
 const acts=()=>{const u=con[sel],ok=watch&&!fired&&u&&!u.dead;$('a-call').disabled=!ok||u.called;$('a-ask').disabled=!ok||u.asked==='yes';$('a-fire').disabled=!ok};
 const describe=()=>{const u=con[sel];if(!u)return;const D=hypot(u.x-W.S.x,u.z-W.S.z);info(`Contact ${sel+1}, ${Math.round(D/50)*50} m away. `+(u.asked==='yes'?'You have permission to fire.':u.called?LAST[u.type]:'The lookout sees '+NAME[u.type]+'.'))};
 const LAST={merchant:'It says it is a merchant with containers for Varna.',msw:'It says it is minesweeper 71, on your side.',mrk:'It does not answer.'};
 const pick=n=>{sel=n;press('con',n);describe();acts()};
 $('con').onclick=e=>e.target.dataset.v&&pick(+e.target.dataset.v);
 $('radar').onclick=e=>{const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;let b=-1,bd=.3;con.forEach((u,i)=>{const[p,q]=spot(u),d=hypot(p-x,q-y);if(d<bd){bd=d;b=i}});if(b>=0)pick(b)};
 $('start').onclick=()=>{if(!ready)return;if(ended||fired)setup();watch=true;ended=false;left=90;$('open').hidden=true;$('clock').hidden=false;pick(sel);$('a-call').focus({preventScroll:true})};
 $('a-call').onclick=()=>{const u=con[sel];u.called=true;info({merchant:'"This is a merchant ship with containers for Varna. Please keep clear of us."',msw:'"This is minesweeper 71. Good to see you, F-41."',mrk:'You call twice. No answer, and it turns towards you.'}[u.type]);if(u.type==='mrk')u.w=.02;acts();$('a-ask').focus({preventScroll:true})};
 $('a-ask').onclick=()=>{const u=con[sel];if(!u.called){info('Headquarters: "Who is it? Call the ship first, then ask again."');return}
  u.asked=u.type==='mrk'?'yes':'no';info({merchant:'Headquarters: "Refused. That is a merchant ship."',msw:'Headquarters: "Refused. That is one of ours."',mrk:'Headquarters: "Permission granted. Stop that boat."'}[u.type]);acts();if(u.asked==='yes')$('a-fire').focus({preventScroll:true})};
 $('a-fire').onclick=()=>{const u=con[sel];if(!W.fireMissile(u))return;fired=u;u.v0=90-left;$('clock').hidden=true;info('Missile away. Watch the binoculars.');acts()};
 function end(h,p){watch=false;ended=true;$('clock').hidden=true;$('o-h').textContent=h;$('o-p').textContent=p;$('start').textContent='Take another watch';$('open').hidden=false;acts()}
 function result(u){info('Hit.');const t=Math.round(u.v0);setTimeout(()=>{
  if(u.type==='mrk'&&u.asked==='yes')end('Right ship, right order',`You stopped the attacker in ${t} seconds. In the game the sea gives you more to think about.`);
  else if(u.type==='mrk')end('Right ship, no permission','You hit the attacker, but nobody allowed you to fire. Headquarters wants a report.');
  else end(u.type==='merchant'?'That was a merchant ship':'That was one of ours','The attacker is still out there and you are relieved of command.');},5200)}
 const RANGE=1700,spot=u=>{const a=atan2(u.x-W.S.x,-(u.z-W.S.z))-W.S.h,d=hypot(u.x-W.S.x,u.z-W.S.z)/RANGE*.92;return[sin(a)*d,-cos(a)*d]};
 let sweep=0;
 function radar(dt){const c=$('radar'),n=c.width,x=RX,m=n/2,r=m*.96;sweep=(sweep+dt*(still?0:1.7))%(2*PI);x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n);x.fillStyle='#0c1512';x.beginPath();x.arc(m,m,r,0,7);x.fill();
  x.strokeStyle='#2f5f4a';x.lineWidth=n/420;for(let i=1;i<=3;i++){x.beginPath();x.arc(m,m,r*i/3,0,7);x.stroke()}x.beginPath();x.moveTo(m,m);x.lineTo(m,m-r);x.stroke();
  if(!still){const g=x.createConicGradient(sweep-PI/2-1.1,m,m);g.addColorStop(0,'#5dffb000');g.addColorStop(1.1/(2*PI),'#5dffb066');g.addColorStop(1.1/(2*PI)+.001,'#5dffb000');x.fillStyle=g;x.beginPath();x.arc(m,m,r,0,7);x.fill()}
  con.forEach((u,i)=>{if(u.dead)return;const[p,q]=spot(u),a=(atan2(p,-q)+2*PI)%(2*PI),age=((sweep-a)%(2*PI)+2*PI)%(2*PI)/(2*PI),X=m+p*m,Y=m+q*m,k=still?1:1-.65*age,s=n/44,known=u.called?u.type==='mrk'?'#ff7a66':'#8fd0ff':'#b8ffdc';
   x.globalAlpha=k;x.fillStyle=known;x.beginPath();x.arc(X,Y,s*.55,0,7);x.fill();x.globalAlpha=1;if(i===sel){x.strokeStyle='#ffeedd';x.lineWidth=n/190;x.strokeRect(X-s*1.3,Y-s*1.3,s*2.6,s*2.6)}
   x.fillStyle='#ffeedd';x.font=`700 ${n/19}px "Sofia Cond",sans-serif`;x.fillText(i+1,X+s*1.7,Y+s*.7)});
  x.fillStyle='#ffeedd';x.beginPath();x.moveTo(m,m-n/44);x.lineTo(m+n/80,m+n/60);x.lineTo(m-n/80,m+n/60);x.fill()}
 const ZOOM={merchant:8.4,msw:5,mrk:4.4};let zoom=6;
 function lens(dt){const u=con[sel],c=$('lens');if(!u)return;$('lens-i').hidden=true;zoom+=(ZOOM[u.type]-zoom)*(1-Math.exp(-dt*3));
  W.scope(c,u,zoom*(c.width<c.height*1.3?1.35:1),'dusk');const w=c.width,h=c.height,x=LX,R=min(h*.56,w*.36),d=min(w*.14,R*.62);
  // Keep only the two overlapping circles of the binoculars
  x.globalCompositeOperation='destination-in';x.beginPath();x.arc(w/2-d,h/2,R,0,7);x.arc(w/2+d,h/2,R,0,7);x.fill();x.globalCompositeOperation='source-over'}
 function watchTick(dt){if(!watch||fired)return;left-=dt;$('clock').firstChild.textContent=`${left/60|0}:${String(max(0,left%60|0)).padStart(2,'0')}`;if(left<=0){hear('alarm',.6);end('They fired first','The attacker had time to launch. Try to be quicker with the radio.')}}

 // ---------- Ships you can turn ----------
 const FACT={frigate:['Hunts submarines, escorts convoys and answers missile attacks.','106 m','26 knots','Missiles, 100 mm gun, torpedoes, rockets, chaff'],msw:['Small and quiet. It finds mines and clears a safe way for the others.','50 m','14 knots','Mine sweeps, demolition charges, 30 mm gun'],layer:['Lays mines in a planned line, then gets out before anyone sees it.','58 m','16 knots','Sea mines, 30 mm gun']};
 let kind='frigate',ty=.9,tp=.12,tv=.12,sd=null,hold=5;const sh=$('ship');
 $('tabs').onclick=e=>{const v=e.target.dataset.v;if(!v)return;W.need(v).then(()=>{kind=v});press('tabs',v);FACT[v].forEach((t,i)=>$(['s-p','s-l','s-v','s-w'][i]).textContent=t)};
 sh.addEventListener('pointerdown',e=>{sd={x:e.clientX,y:e.clientY};sh.setPointerCapture(e.pointerId)});
 sh.addEventListener('pointermove',e=>{if(!sd)return;tv=0;const dx=e.clientX-sd.x;ty-=dx*.008;tp=clamp(tp+(e.clientY-sd.y)*.004,.03,.8);sd={x:e.clientX,y:e.clientY,v:-dx*.008};hold=2.5});
 for(const t of['pointerup','pointercancel'])sh.addEventListener(t,()=>{if(sd?.v)tv=clamp(sd.v*40,-2,2);sd=null});
 sh.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowLeft')ty-=.15;else if(k==='ArrowRight')ty+=.15;else if(k==='ArrowUp')tp=min(.8,tp+.08);else if(k==='ArrowDown')tp=max(.03,tp-.08);else return;tv=0;hold=6;e.preventDefault()});
 function ships(dt){hold-=dt;const rest=still?0:hold>0?0:.14;if(!sd){tv+=(rest-tv)*(1-Math.exp(-dt*2));ty+=tv*dt}W.model(sh,kind,ty,tp,'day')}

 // ---------- One loop for everything ----------
 let idle=0,cap=.05;
 function frame(now){requestAnimationFrame(frame);const gap=now-last;if(gap<15)return;last=now;const dt=clamp(gap/1000,.001,cap);
  let best='';for(const k in seen)if(seen[k]>(best?seen[best]:0))best=k;if(!best||document.hidden){if(ac&&idle++===0)['sea','wind','engine','rain'].forEach(n=>level(n,0));return}idle=0;
  const calm=still&&!playing;if(calm&&gap<120&&cur===best){last=now-gap;return}
  cur=best;
  if(best==='ships'){W.tick(calm?0:dt);ships(dt)}
  else if(best==='watch'){if(ready){W.use('watch');W.tick(still&&!watch?0:dt);watchTick(dt);lens(dt)}}
  else{W.use('stage');W.tick(calm?0:dt);
   if(playing)helmTick(dt);const e=1-Math.exp(-dt*(drag?14:3)),sway=!playing&&step===0&&!drag&&!still?(px-.5)*.16+sin(now*.00013)*.05:0;o.yaw+=(yawTo+sway-o.yaw)*e;o.pitch+=(pitTo-o.pitch)*e;
   const v=playing?view?{bridge:1,fov:phone()?66:56,look,tilt}:{fov:phone()?48:42,spot:1,shiftY:phone()?-.12:-.03}:{...LOOK[step].v(),look};if(!playing&&v.bridge)v.tilt+=tilt;if(calm)v.snap=1;
   W.stage(calm?9:dt,v);if(playing)tag();if(!cv.classList.contains('on')){cv.classList.add('on');pin.classList.add('live')}
   if(on&&(gullT-=dt)<0){gullT=rnd(9,20);if(!inside()&&['dusk','day'].includes(W.mood))hear('gull',.35,rnd(.9,1.1))}}
  // The radar keeps turning while it is on screen, whatever else is drawn
  if(ready&&seen.watch)radar(dt);mix();quality(gap)}
 requestAnimationFrame(frame);
 Object.assign(window.navtac,{ui:{helm,leave,get con(){return con},get foe(){return foe},setLeft(v){left=v},set cap(v){cap=v}}});
}
