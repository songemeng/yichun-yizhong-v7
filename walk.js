'use strict'
const game=$('game'),scene=$('scene'),isPortrait=()=>innerWidth/innerHeight<.91
const places={
 through:['穿过春华楼','walk',0,[131.6,48,1.76,0,5,62],[131.6,52,8]],
 home:   ['校园全景','drone',0,[0,-28,55,0,-13.4,52]],
 spring: ['春华楼','school',0,[116,28,1.76,23.8,5,61],[67,77,18]],
 rear:   ['春华楼后院','school',0,[76,131,1.76,128,3.4,45],[129,104,10]],
 landing:['秋实楼二层','stairs',2,[-100.81,76.4,6.175,180,-2,70]],
 hall:   ['钢琴大厅','piano',1,[130.5,72.7,2.235,143,-3,66]],
 piano:  ['白色钢琴','piano',1,[135.05,68.28,2.26,122,-10,57]],
 gallery:['二层长廊','stairs',1,[113.86,77.96,6.18,-92,0,64]],
 fall:   ['秋实楼','school',0,[-102,28,1.76,0,5,61],[-56,72,17]],
 lobby:  ['秋实楼门厅','stairs',2,[-104.5,73.3,1.76,150,-3,71]],
 desk:   ['三楼教室','board',2,[-122.1,67.68,10.17,-109,-6,68]],
 tower:  ['双塔楼','towers',0,[0,216.8,1.78,0,8,59],[0,269,26]],
 fountain:['喷泉广场','water',0,[2,40,1.72,-6,4,60],[0,55,2.8]],
 court:  ['篮球场','ball',0,[-144,242.1,1.71,76,4,63],[-127,252,4]],
 track:  ['田径场','track',0,[-246,96,1.7,-34,1,66],[-284,127,3]],
 avenue: ['林荫道','tree',0,[0,114,1.7,0,2,61],[0,147,4]],
 book:   ['校名石','book',0,[1.2,-16.8,1.74,-4,4,63],[0,0,4.5]],
 square: ['水泥广场','square',0,[-104,125,1.74,0,5,63],[-103,150,2]]
}
const stamps=['spring','rear','through','hall','piano','gallery','fall','lobby','desk','tower','court','track','fountain','book']
let visited=new Set()
try{visited=new Set(JSON.parse(localStorage.getItem('yc.visited.1')||'[]'))}catch{}
let pose=groundStart(),area='tower',mode='walk',zone=0,openPop=null,sceneReady=false,lowPower=false,adapter=null,sw=null,cv=$('view'),context=null
let available={},busy=false,dirty=true,moving=false,lastActive=0,lastIdle=0,serial=0,lastFrame=0,gpuRate=1,lastFrameTime=0,ambient=false,destination=null
let controls=new Set(),drag=null,stick=[0,0],elevation=0,act=null,multi=new Map(),pinch=0
let tourOn=false,paused=false,chapter=0,elapsed=0,notifyTimer,fadeTimer,portalTimer
function groundStart(){return [0,211.3,1.78,0,isPortrait()?7:7.3,isPortrait()?88:54]}
const phone=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=740||innerHeight<=510
let route=[],waypoint=null,velocity=[0,0,0],turnStick=[0,0],leftHand=null,rightHand=null
let sense=1,quality='auto',yawGoal=0,pitchGoal=0,stride=0,bob=0
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
function startPose(){return isPortrait()?[0,-78,86,0,-20,80]:[...places.home[3]]}
function toast(s,ms=2100){clearTimeout(notifyTimer);$('notices').textContent=s;$('notices').classList.add('visible');notifyTimer=setTimeout(()=>$('notices').classList.remove('visible'),ms)}
function visit(k){
 if(visited.has(k)||!stamps.includes(k))return
 visited.add(k);try{localStorage.setItem('yc.visited.1',JSON.stringify([...visited]))}catch{}

}
function setPose(cam,z,m,k){
 resetMotion();pose=[...cam];area=k;mode=m;zone=z;flight=-1;deck=k==='desk'?2:k==='gallery'||k==='landing'?1:0;serial++;dirty=true
 document.body.classList.toggle('indoor',!!zone)
 $('location').textContent=places[k]?.[0]||'校园漫游'
 $('air').classList.toggle('on',mode==='air')
 $('foot').classList.toggle('on',mode==='walk')
 $('air').setAttribute('aria-pressed',mode==='air');$('foot').setAttribute('aria-pressed',mode==='walk')
 $('lift').hidden=mode!=='air'||tourOn
 $('joy').hidden=$('aim').hidden=tourOn
 $('route').hidden=!tourOn;$('atlas').hidden=tourOn;$('doorway').hidden=!zone||tourOn
 $('doorway').title=$('doorway').ariaLabel=deck?'走下楼梯':'走到室外'
 document.body.classList.toggle('onTour',tourOn)
 document.body.classList.toggle('onAir',mode==='air')
 if(!tourOn&&!playing&&mode==='walk'){visit(k);if(zone===1)visit('spring');if(zone===2)visit('fall')}
 volume();makeActions();updateUI();refresh(false)
}
function destinationCam(k){
 if(k==='tower')return groundStart()
 let cam=k==='home'?startPose():[...places[k][3]]
 if(k!=='home'&&isPortrait())cam[5]=Math.min(89,cam[5]+16)
 if(isPortrait()){
   if(k==='rear'){cam[3]=129;cam[5]=69}
   if(k==='hall')cam[3]=136
   if(k==='lobby')cam[3]=146
   if(k==='book')cam[1]=-23
   if(k==='desk')cam[3]=-107
   if(k==='spring')cam[3]=23.8
 }
 return cam
}
function need(k){return k==='spring'||k==='rear'||k==='through'?1:k==='fall'?2:places[k][2]}
function loaded(z){return available.campus&&(!z||(available.print&&available[z===1?'chun':'qiu']))}
function transition(fn){
 clearMove();clearTimeout(fadeTimer);clearTimeout(portalTimer)
 $('dim').classList.remove('flash');$('dim').classList.add('active')
 fadeTimer=setTimeout(()=>{
   fn();refresh(false)
   portalTimer=setTimeout(()=>$('dim').classList.remove('active'),adapter?80:270)
 },185)
}
function travel(k){
 closePop();if(tourOn)endTour(false)
 if(!loaded(need(k))){destination=k;toast('正在载入'+places[k][0]+'…');return}
 destination=null
 transition(()=>{
  setPose(destinationCam(k),places[k][2],k==='home'?'air':'walk',k)
  if(k==='through')walkAcross()
 })
}
function stopRoute(){
 route=[];waypoint=null;following=false;crossing=false;$('walkmark').hidden=true
}
function resetMotion(){
 velocity=[0,0,0];yawGoal=pitchGoal=bob=0;stopRoute()
}
function clearMove(){
 controls.clear();multi.clear();pinch=0;drag=null;elevation=0;stick=[0,0];turnStick=[0,0]
 leftHand=rightHand=null;resetMotion()
 for(let id of ['joy','aim']){
  let e=$(id);e.classList.remove('active');e.style.left=e.style.top='';e.querySelector('b').style.transform=''
 }
}
function refresh(fast=true){
 dirty=true;moving=fast
 if(fast)lastActive=performance.now()
}
function ready(n){
 available[n]=true
 if(!sceneReady&&available.campus)sceneReady=true
 refresh(false)
 if(destination&&loaded(need(destination))){let k=destination;destination=null;$('notices').classList.remove('visible');travel(k)}
}
function didDraw(){
 if(!cv.classList.contains('shown')){
  cv.classList.add('shown');$('loading').hidden=true;game.classList.add('ready');wakeControls();updateUI()
  if(firstWalk){firstWalk=false;walkAcross()}
  if(requestedPlace==='both'&&zone===1&&!deck&&flight<0&&!route.length&&!reduceMotion){
   walkLanding()
  }
  if(requestedPlace==='climb'&&zone===1&&!deck&&flight<0&&!route.length)useStairs(true,118.57)
 }
}
function fail(reason){
 console.warn('渲染状态',reason)
 if(!lowPower){backup();return}
 $('loading').hidden=false;$('loadText').textContent='加载中断，点此重试'
 $('loading').onclick=()=>location.reload()
}
function backup(){
 if(lowPower)return
 adapter=null;lowPower=true;sceneReady=false;busy=false;available={};batches.length=0
 for(let name in assets)delete assets[name]
 let fresh=document.createElement('canvas');fresh.id='view';fresh.setAttribute('aria-label','漫游校园')
 cv.replaceWith(fresh);cv=fresh;context=cv.getContext('2d',{alpha:false})
 sw=new Worker('software.js?v=3.5')
 sw.onmessage=e=>{
  let data=e.data
  if(data.ready)return ready(data.ready)
  if(data.error)return fail(data.error)
  if(data.bitmap){
   busy=false
   if(data.serial===serial){
    let b=data.bitmap;if(cv.width!==b.width||cv.height!==b.height){cv.width=b.width;cv.height=b.height}
    context.drawImage(b,0,0);didDraw()
   }else{dirty=true}
   data.bitmap.close()
  }
 }
 sw.onerror=e=>fail(e.message);sw.postMessage({init:true})
}
async function boot(){
 try{
  const gl=cv.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||!window.createImageBitmap)return backup()
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();backup()})
  const renderer=adapter=new CampusGL(gl);await renderer.load(name=>{if(adapter===renderer)ready(name)})
 }catch(e){if(!lowPower)fail(e)}
}
function render(now){
 if(!sceneReady||busy||!loaded(!cv.classList.contains('shown')?need(initialPlace):zone)||document.hidden)return
 const fast=moving&&now-lastActive<150
 if(!dirty&&fast===moving&&(!adapter||now-lastIdle<(quality==='speed'?180:68)||zone||openPop||reduceMotion))return
 if(!dirty&&!fast&&moving){dirty=true;moving=false}
 if(fast&&adapter&&now-lastFrame<13)return
 if(adapter&&fast&&lastFrameTime&&now-lastFrameTime<2500){
  let dt=now-lastFrameTime
  gpuRate=clamp(gpuRate+(dt>155?-.23:dt>74?-.09:dt>39?-.038:dt<23?.012:0),.22,1)
 }
 const fine=quality==='quality',lite=quality==='speed'
 // Quick taps can land as the previous input is released. Reduce only motion resolution
 // on devices unable to sustain interactive rendering, and recover the full still quality.
 const motionLite=adapter&&fast&&gpuRate<.47
 let limit=adapter?(fast?(fine?1.94e6:lite?.72e6:1.32e6)*gpuRate:(fine?3.4e6:lite?1.1e6:2.15e6)):fast?(zone?153000:139000):(fine?2.33e6:lite?.92e6:1.84e6)
 if(adapter&&fast)limit=Math.max(180000,Math.round(limit/180000)*180000)
 const r=Math.min(fast&&lowPower?1:Math.max(adapter&&!fast&&!lite?1.32:1,devicePixelRatio||1),Math.sqrt(limit/(innerWidth*innerHeight)))
 let w=Math.max(1,Math.round(innerWidth*r)),h=Math.max(1,Math.round(innerHeight*r))
 let cam=[...pose]
 if(!reduceMotion&&mode==='walk'&&!playing&&!tourOn&&bob>.0001){
  cam[2]+=Math.sin(stride*2)*.016*bob;cam[3]+=Math.sin(stride)*.115*bob
 }
 let request={cam,w,h,zone,fast,serial,pressed:held,fine,lite:lite||motionLite,reduceMotion}
 dirty=false;moving=fast;lastFrame=now;lastFrameTime=now
 if(!fast)lastIdle=now
 if(adapter){
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  try{adapter.draw(request);didDraw()}catch(e){fail(e)}
 }else if(sw){busy=true;sw.postMessage(request)}
}
const structures=[
 [58,200,65.7,80.1,20],[114,144,60,82,21],[120,138,79,94,21],[58,72,80,119,19],[186,200,80,119,19],
 [58,88.1,79,88.5,19],[169.9,200,79,88.5,19],[58,81.2,97,119,19],[176.8,200,97,119,19],
 [-160,-44,61,75.1,19],[-112,-92,58.6,85,19],[-160,-146,75,82.3,18],[-58,-44,75,82.3,18],
 [-159,-47,203,223.2,26],[-115,-91,198,205,18],[-33,-13,262,336,30],[13,33,262,336,30],
 [64,140,252,322,21],[-152,-65,288,328,19],[-288,-180,248,325,21],[-369,-303,250,345,20],
 [-216,-174,94,186,18],[181,193,282,326,7],[-7.9,7.9,-2.5,2.4,5],[-2.8,2.8,61.8,65.4,5.3],
 [-27,-13,201,204,6],[13,27,201,204,6]
]
function floorAt(x,y){
 let h=0
 for(let r of structures)if(x>r[0]-1&&x<r[1]+1&&y>r[2]-1&&y<r[3]+1)h=Math.max(h,r[4])
 if(Math.hypot(x,y-55)<5.7)h=3.3
 if(Math.abs(x)<15&&y>264&&y<273)h=10
 return h
}
function closestOutdoor(x,y){
 let d=1e12,best='fountain'
 for(let k of Object.keys(places)){
  if(k==='home'||k==='through'||k==='landing'||places[k][2])continue
  let a=places[k][4],D=Math.hypot(x-a[0],y-a[1]);if(D<d){d=D;best=k}
 }
 return [best,d]
}
function landing(){
 closePop()
 if(tourOn)endTour()
 if(mode==='walk')return
 let [x,y]=pose
 const g=navGrids.yard
 // Drop onto the closest clear ground, even when the camera is over a roof.
 if(!g.free(x,y)||floorAt(x,y)>7){
  x=clamp(x,-351,218);y=clamp(y,-25,343)
  let found=false
  for(let d=.25;d<90&&!found;d+=.4)for(let j=0;j<36;j++){
   let a=rad*(pose[3]+180+j*10),u=x+d*Math.sin(a),v=y+d*Math.cos(a)
   if(g.free(u,v)&&floorAt(u,v)<7){x=u;y=v;found=true;break}
  }
  if(!found)return travel('tower')
 }
 transition(()=>setPose([x,y,1.75,pose[3],clamp(pose[4]+8,-3,7),isPortrait()?82:62],0,'walk','walk'))
}
function fly(){
 closePop()
 if(tourOn)endTour()
 if(mode==='air')return
 let [x,y]=pose
 if(zone){let p=zone===1?[112,20,31,13,-14]:[-82,19,31,-16,-14];return transition(()=>setPose([...p,isPortrait()?76:56],0,'air','fly'))}
 transition(()=>setPose([x,y,Math.max(24,floorAt(x,y)+7),pose[3],-17,isPortrait()?74:55],0,'air','fly'))
}
function shift(dx,dy,dz){
 if(mode==='air'){
  let x=clamp(pose[0]+dx,-385,254),y=clamp(pose[1]+dy,-87,381)
  let low=floorAt(x,y)+2
  if(low<pose[2]+1.45){pose[0]=x;pose[1]=y}
  pose[2]=clamp(pose[2]+dz,Math.max(3.1,floorAt(pose[0],pose[1])+2),350)
  if(area==='home')area='fly'
 }else{
  let n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*32))
  for(let i=0;i<n;i++){
   if(canStep(pose[0]+dx/n,pose[1]))pose[0]+=dx/n
   if(canStep(pose[0],pose[1]+dy/n))pose[1]+=dy/n
   trackFloor()
  }
 }
 refresh()
}
// A door tap is just a short walking path. No camera cut or input reset.
let following=false,crossing=false
// Opt-in continuous walk from the forecourt to the rear court. Every frame
// uses the same collision, walk height and camera as direct thumb control.
const across=[[131.6,65],[131.67,68.23],[131.09,71.76],[130.05,75.38],[129.24,78.34],
   [129,80.08],[129,87.91],[129,93.9],[129,99],[129,115.2]]
// Optional one-shot preview. Enter from the hall, look along the
// classrooms, then back down the other edge to see both approaches.
// Travel uses regular foot collisions. A touch or manual turn ends it.
function walkLanding(){
 follow([
  [122.979,71.924,-39.63,-9.54],[122.754,72.009,-38.6,-10.12],[122.271,72.114,-34.98,-10.71],
  [121.62,72.248,-29.08,-11.37],[121.048,72.423,-22.55,-12.19],[120.533,72.686,-14.22,-13.29],
  [120.166,73.028,-7.02,-14.7],[120.032,73.461,-3.56,-16.83],[119.982,73.958,-2.06,-18.96],
  [119.98,74.417,-2.23,-20.15],[119.98,74.863,-2.74,-20.89],[119.98,75.298,-3.45,-20.28],
  [119.98,75.725,-4.78,-17.47],[119.955,76.181,-8.95,-12.88],[119.882,76.62,-16.18,-7.98],
  [119.705,77.018,-24.5,-4.88],[119.61,77.202,-37.34,-4.0],[119.605,77.242,-56.47,-4.03],
  [119.663,77.248,-78.15,-4.39],[119.791,77.25,-88.94,-5.25],[120.133,77.25,-89.76,-8.09],
  [120.596,77.25,-89.99,-12.1],[121.051,77.25,-90.0,-16.79],[121.528,77.25,-89.99,-19.84],
  [122.029,77.25,-89.53,-19.54],[122.512,77.25,-88.47,-18.49],[122.918,77.233,-87.2,-16.79],
  [123.267,77.157,-85.47,-14.19],[123.387,77.008,-83.15,-12.78],[123.404,76.634,-79.85,-12.21],
  [123.396,76.172,-75.48,-12.03],[123.159,75.712,-69.12,-12.37],[122.818,75.215,-61.7,-12.87],
  [122.709,74.681,-55.32,-13.0],[122.693,74.081,-49.41,-13.0],[122.683,73.485,-44.25,-13.0],
  [122.665,72.974,-40.52,-12.88],[122.633,72.526,-37.82,-11.63],[122.62,72.322,-37.0,-11.0],
  [122.62,72.273,-37.0,-11.0]
 ].map(pt=>[...pt,10/24]))
}
function walkAcross(){
 follow(across.slice())
 crossing=true
}
function viewAlongPath(y){
 const ease=(a,b)=>{const t=clamp((y-a)/(b-a),0,1);return t*t*(3-2*t)}
 let yaw=94*ease(62.65,67.44)-94*ease(67.72,74.24)-28*ease(74.65,78.7)+28*ease(79,84.27)+180*ease(100.4,114.8)
 let pitch=5-5*ease(50,61)-7*ease(63.5,68.5)+14*ease(69,77)-8*ease(79,86)+14*ease(102,114.8)
 return [yaw,pitch]
}
function follow(points){
 if(!points.length)return
 route=points
 following=true;waypoint=null;$('walkmark').hidden=true
}
function useDoor(k,side=pose[0]){
 const back=k==='north'||(k==='outS'&&pose[1]>79.9)
 const exiting=k==='outF'||k==='outS'
 const autumn=k==='lobby'||k==='outF'
 const x=back?129:autumn?-102:side<129?126.4:131.6
 const y=back?(exiting?99:88.71):autumn?(exiting?56.7:71.84):(exiting?55:69.56)
 follow(routeTo(x,y))
}
function useStairs(up,side=pose[0]){
 if(!zone||flight>=0)return
 const [x,y,top]=stair(zone,side)
 if(up?deck>=top:deck===0)return
 const off=(up?-1:1)*(zone===1?.736*springDir(x):1.19)
 const start=[x+off,y-(zone===1?1.66:.59)],end=[x-off,y-(zone===1?1.47:.66)]
 const approach=routeTo(...start)
 if(Math.hypot(pose[0]-start[0],pose[1]-start[1])>.1&&(!approach.length||Math.hypot(approach.at(-1)[0]-start[0],approach.at(-1)[1]-start[1])>.3))return
 if(zone===1){
  // Slow turn across the inner landing, clear of the centre rail.
  follow([...approach,[x+off,y+2.975],[x+off*.80,y+3.33],[x+off*.36,y+3.50],
          [x-off*.36,y+3.50],[x-off*.80,y+3.33],[x-off,y+2.975],end])
 }else follow([...approach,[x+off,y+4.9],[x-off,y+4.9],end])
}
const prompts={play:['弹钢琴','piano'],hall:['走进春华楼','door'],north:['从后门进入','door'],lobby:['走进秋实楼','door'],up:['上楼','stairs'],down:['下楼','stairs'],desk:['三楼教室','board'],gallery:['二层长廊','stairs'],outS:['走出春华楼','door'],outF:['走出秋实楼','door']}
function actionBtn(k){
 let b=document.createElement('button'),[label,n]=prompts[k]
 b.innerHTML=ico(n)+label;b.onclick=()=>{closePop();interact(k)};return b
}
function makeActions(){
 let [x,y]=pose,next=null
 if(!tourOn&&!playing&&mode==='walk'&&!route.length&&flight<0){
  if(!zone){
   if(Math.abs(x-129)<8&&y>51&&y<63.35)next='hall'
   else if(Math.abs(x-129)<7.75&&y>=90.82&&y<104)next='north'
   else if(Math.abs(x+102)<7&&y>50&&y<62.27)next='lobby'
  }else{
   const [cx,base,top]=stair(zone)
   if(zone===1&&!deck&&Math.hypot(x-138.2,y-66)<4.35)next='play'
   else if(zone===1&&Math.abs(x-cx)<5.25&&y>75.72&&y<base)next=deck?'down':'up'
   else if(zone===2&&Math.abs(x-cx)<3.23&&y>base-4.25&&y<base)next=deck===top||(deck&&x>cx)?'down':'up'
  }
 }
 if(next===act)return
 act=next;$('context').replaceChildren()
 if(act)$('context').appendChild(actionBtn(act))
}
function interact(k){
 if(k==='play')return enterKeys()
 if(k==='up'||k==='down')return useStairs(k==='up')
 if(['outS','outF','hall','north','lobby'].includes(k))return useDoor(k)
 if(k)travel(k)
}
// A soft impact followed by the shorter sole contact. Reverberation changes on entry.
let noiseBuffer=null,stepMeter=.32,stepSide=1
function stepSound(metres,speed){
 if(!ambient||!ac||document.hidden||ac.state!=='running')return
 stepMeter+=metres
 if(stepMeter<(speed>3.8?1.21:.77))return
 stepMeter=0;stepSide*=-1
 if(!noiseBuffer){
  noiseBuffer=ac.createBuffer(1,Math.floor(ac.sampleRate*.36),ac.sampleRate)
  const v=noiseBuffer.getChannelData(0)
  for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1
 }
 let base=ac.currentTime,amplitude=clamp(speed*.13+.32,.3,1)
 for(let k=0;k<3;k++){
  const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain()
  source.buffer=noiseBuffer;source.playbackRate.value=.88+Math.random()*.22
  filter.type=k?'bandpass':'lowpass';filter.frequency.value=[176,654,zone?1824:2740][k]*(.93+Math.random()*.15)
  filter.Q.value=k?.87:1.38
  const t=base+[0,.014,.078][k],level=amplitude*[.36,.054,.018][k]
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+.007)
  gain.gain.exponentialRampToValueAtTime(.0001,t+(k===0?.2:.139))
  source.connect(filter).connect(gain)
  if(ac.createStereoPanner){let pan=ac.createStereoPanner();pan.pan.value=stepSide*.13;gain.connect(pan).connect(compress)}
  else gain.connect(compress)
  if(zone)gain.connect(reverb)
  source.start(t);source.stop(t+.235)
 }
}
function volume(){try{$('wind').volume=zone?.10:.34}catch{}}
function setting(id,icon,label,on){
 let b=$(id);b.innerHTML=ico(icon)+label;b.classList.toggle('hot',!!on);b.setAttribute('aria-pressed',!!on)
}
async function toggleAudio(){
 if(ambient){$('wind').pause();ambient=false}
 else{volume();try{initKeys();await $('wind').play();ambient=true}catch{toast('请再次点击开启环境声');return}}
 setting('sound',ambient?'sound':'mute','环境声',ambient)
}
$('sound').onclick=toggleAudio
$('home').onclick=()=>travel('home');$('air').onclick=fly;$('foot').onclick=landing
$('doorway').onclick=()=>interact(deck?'down':zone===1?'outS':'outF')
$('menu').onclick=()=>{
 const list=$('destHere');list.replaceChildren()
 let opts=flight>=0?[]:zone===1?(deck?['down']:['play','gallery','outS']):zone===2?(deck===2?['down']:deck===1?['up','down']:['desk','outF']):[]
 if(tourOn)opts=[]
 for(const k of opts)list.append(actionBtn(k))
 popup('menuPanel')
}
$('resume').onclick=()=>{if(tourOn)endTour();closePop()}
function preference(name,fallback){
 let v=fallback
 try{v=localStorage.getItem('yc.'+name)||fallback}catch{}
 $(name).value=v
 return v
}
function savePref(n,v){try{localStorage.setItem('yc.'+n,v)}catch{}}
sense=+preference('sense','100')/100
quality=preference('quality','auto')
$('sense').oninput=e=>{sense=+e.target.value/100;savePref('sense',e.target.value)}
$('quality').onchange=e=>{quality=e.target.value;savePref('quality',quality);gpuRate=1;refresh(false)}
$('full').hidden=!document.fullscreenEnabled&&!document.webkitFullscreenEnabled
$('full').onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){if(document.exitFullscreen)await document.exitFullscreen();else document.webkitExitFullscreen()}
  else if(game.requestFullscreen)await game.requestFullscreen();else game.webkitRequestFullscreen()
 }catch{toast('当前浏览器未开放全屏，可横屏体验')}
}
for(let n of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(n,()=>{
 let on=!!(document.fullscreenElement||document.webkitFullscreenElement);setting('full',on?'collapse':'expand',on?'退出全屏':'全屏',on)
})
function mini(){
 const q=$('dart').offsetWidth
 if(!q)return
 let w=q*(mode==='air'?2.35:zone?7.5:4.9),h=w/1.5,z=647.6/w
 let x=w/2+(pose[0]+66)/z,y=h/2-(pose[1]-156)/z
 let a=clamp(q*.5-x,q-w,0),b=clamp(q*.5-y,q-h,0)
 $('mapImg').style.backgroundSize=w+'px '+h+'px';$('mapImg').style.backgroundPosition=a+'px '+b+'px'
 let vx=x+a-q*.5,vy=y+b-q*.5,scale=Math.min(1,q*.323/(Math.hypot(vx,vy)||1))
 $('mapArrow').style.left=(q*.5+vx*scale-2)+'px';$('mapArrow').style.top=(q*.5+vy*scale-2)+'px'
 $('mapArrow').style.transform='translate(-50%,-50%) rotate('+pose[3]+'deg)'
}
function updateUI(){
 if(!tourOn&&!zone&&!playing){
  let [id,d]=closestOutdoor(pose[0],pose[1])
  let label=mode==='air'?(d<55&&pose[2]<43?places[id][0]+'上空':'校园全景'):(d<40?places[id][0]:'校园漫步')
  if(mode==='walk'&&pose[0]>58&&pose[0]<200&&pose[1]>=91&&pose[1]<142){label=places.rear[0];visit('rear')}
  else if(mode==='walk'&&Math.abs(pose[0]-129)<17&&pose[1]>38&&pose[1]<64)label=places.spring[0]
  else if(mode==='walk'&&Math.abs(pose[0]+102)<17&&pose[1]>38&&pose[1]<63)label=places.fall[0]
  if(mode==='walk'&&d<24)visit(id)
  if(mode==='walk'&&Math.hypot(pose[0],pose[1]-217)<15)label=places.tower[0]
  if($('location').textContent!==label)$('location').textContent=label
 }
 mini();makeActions()
 if(waypoint){
  let m=basis(pose,innerWidth,innerHeight),[u,v,d]=proj(m,...waypoint)
  $('walkmark').hidden=d<.38||v>innerHeight||v<0||u<0||u>innerWidth
  if(!$('walkmark').hidden)$('walkmark').style.transform='translate('+u+'px,'+v+'px) translate(-50%,-50%) scale('+clamp(6/d,.52,1.16)+','+clamp(2.5/d,.19,.83)+')'
 }
}
function closePop(){
 if(!openPop)return
 $(openPop).hidden=true;$('pop').hidden=true;openPop=null;clearMove()
}
function popup(id){
 closePop();openPop=id;clearMove();$('pop').hidden=false;$(id).hidden=false;$(id).scrollTop=0
}
$('pop').onclick=e=>{if(e.target===$('pop'))closePop()}
document.querySelectorAll('.back').forEach(el=>el.onclick=closePop)
$('guide').onclick=()=>popup('helpPanel')
function pinMap(el,x,y){
 el.style.left=clamp(50+(x+66)/6.49,3,97)+'%';el.style.top=clamp(50-(y-156)/4.33,4,96)+'%'
}
function mapView(){
 if(tourOn)endTour()
 $('progress').textContent='已探索 '+stamps.filter(x=>visited.has(x)).length+' / '+stamps.length+' 处'
 let list=$('destinations'),pins=$('mapPoints')
 list.replaceChildren();pins.replaceChildren()
 for(let k of stamps){
  let [name,icon]=places[k];let b=document.createElement('button');b.innerHTML=ico(icon)+name
  b.classList.toggle('vis',visited.has(k));b.onclick=()=>travel(k);list.append(b)
 }
 for(let k of ['spring','fall','track','tower','court','square','fountain','book','avenue']){
  let [name,icon,z,p,a]=places[k],b=document.createElement('button')
  let tiny=innerWidth<540
  if(tiny&&['avenue','book','court'].includes(k))continue
  b.innerHTML=ico(icon)+name;pinMap(b,k==='avenue'||k==='fountain'?0:a[0],k==='fountain'?30:a[1]);b.classList.toggle('vis',visited.has(k))
  b.onclick=e=>{e.stopPropagation();travel(k)};pins.append(b)
 }
 pinMap($('here'),pose[0],pose[1]);$('here').style.transform='translate(-50%,-50%) rotate('+pose[3]+'deg)'
 popup('mapPanel')
}
$('atlas').onclick=$('openmap').onclick=mapView
$('bigmap').onclick=e=>{
 let r=$('bigmap').getBoundingClientRect(),x=clamp(((e.clientX-r.left)/r.width-.5)*649-66,-380,244),y=clamp((.5-(e.clientY-r.top)/r.height)*433+156,-60,365)
 closePop();transition(()=>setPose([x,y,Math.max(floorAt(x,y)+10,40),pose[3],-27,isPortrait()?77:57],0,'air','fly'))
}
let prevUrl=''
$('snap').onclick=()=>{
 closePop()
 if(!cv.classList.contains('shown'))return toast('校园加载后即可拍照')
 if(tourOn){paused=true;$('dim').style.opacity='';tourButton()}
 let old=$('location').textContent
 $('dim').className='flash';setTimeout(()=>$('dim').classList.remove('flash'),92)
 // wait until the high-resolution pass is available
 clearMove();refresh(false)
 let tries=0
 function copy(){
  if((busy||dirty)&&tries++<80){setTimeout(copy,40);return}
  cv.toBlob(b=>{
   if(!b)return toast('暂时无法保存画面')
   if(prevUrl)URL.revokeObjectURL(prevUrl)
   prevUrl=URL.createObjectURL(b);$('photoTitle').textContent=old+' · 秋日留影'
   $('shot').src=prevUrl;$('download').href=prevUrl;$('download').download='伊春一中_'+old+'.jpg';popup('photo')
  },'image/jpeg',.96)
 }
 setTimeout(copy,72)
}
const stops=[
 ['home',8,[0,-31,56,0,-14,51],[0,6,52,0,-17,53]],
 ['spring',7,[61,-7,18,27,-6,50],[92,23,10,29,-1,55]],
 ['through',28],
 ['rear',8,[75,131,1.97,128,3,45],[88,127,2.75,134,3,48]],
 ['piano',7,[135.54,67.89,2.53,122,-16,56],[136.65,66.06,2.82,90,-40,50]],
 ['gallery',6,[114,77.84,6.21,-92,-1,64],[104.2,77.1,6.16,-88,-1,61]],
 ['square',8,[12,70,86,-49,-31,57],[-56,43,79,-20,-32,57]],
 ['fall',7,[-49,7,17,-32,-7,54],[-78,26,8,-24,2,58]],
 ['lobby',11],
 ['desk',8,[-121.67,67.76,10.46,-109,-8,63],[-122.07,65.77,10.06,-93,-5,60]],
 ['track',7,[-175,34,85,-48,-32,54],[-241,27,66,-26,-28,53]],
 ['tower',10,[5,208,11,-5,1,52],[0,53,52,0,-15,52]]
]
function changeStop(n){
 chapter=(n+stops.length)%stops.length;elapsed=0
 let [key,d,a]=stops[chapter]
 $('stage').textContent=(chapter+1)+' / '+stops.length+'　'+places[key][0]
 let cam=tourCam(0)
 setPose(cam,acousticZoneAtStop(key,cam),'tour',key);$('routeProgress').style.width='0%';if(paused)$('dim').style.opacity='';visit(key)
}
function atEntrance(k){return k==='through'||k==='lobby'}
function acousticZoneAtStop(k,c){return atEntrance(k)?acousticZone(...c):places[k][2]}
function walkCam(k,t){
 if(k==='lobby'){
  const y=51.5+22.55*t
  return [-102,y,groundEye(-102,y),-16*clamp((y-69)/5,0,1),4-3*Math.sin(t*3.14),isPortrait()?84:67]
 }
 let d=t*acrossLength,pt=places.through[3]
 for(let i=0;i<across.length;i++){
  const next=across[i],len=Math.hypot(pt[0]-next[0],pt[1]-next[1])
  if(d<=len||i===across.length-1){
   const x=pt[0]+(next[0]-pt[0])*d/len,y=pt[1]+(next[1]-pt[1])*d/len
   return [x,y,groundEye(x,y),...viewAlongPath(y),isPortrait()?81:63]
  }
  pt=next;d-=len
 }
}
const acrossLength=across.reduce((s,pt,i)=>{
 const prev=across[i-1]||places.through[3]
 return s+Math.hypot(pt[0]-prev[0],pt[1]-prev[1])
},0)
function tourCam(t){
 const [key,d,a,b]=stops[chapter]
 if(atEntrance(key))return walkCam(key,t)
 let p=t-.076*Math.sin(6.283185*t),cam=a.map((q,k)=>q+(b[k]-q)*p)
 if(isPortrait())cam[5]+=17
 return cam
}
function tourButton(){setIcon($('pause'),paused?'play':'pause',paused?'继续导览':'暂停导览')}
function tourStep(dt){
 if(!tourOn||paused||openPop||!loaded(need(area)))return
 let d=stops[chapter][1]
 elapsed+=dt
 if(elapsed>=d){
  if(chapter===stops.length-1){endTour(false);setPose(groundStart(),0,'walk','tower');return}
  changeStop(chapter+1);return
 }
 pose=tourCam(elapsed/d)
 if(atEntrance(area)){
  const n=acousticZone(...pose)
  if(n!==zone){zone=n;volume();if(n)visit(n===1?'hall':'lobby')}
 }
 $('routeProgress').style.width=(100*elapsed/d)+'%'
 let shade=clamp(Math.min(elapsed,d-elapsed)*3.0,0,1)
 $('dim').style.opacity=(1-shade)*.9
 updateUI();refresh(true)
}
function startTour(){
 if(!sceneReady){toast('校园载入后即可导览');return}
 clearMove();closePop();tourOn=true;paused=false;changeStop(0);tourButton()
}
function endTour(stay=true){
 if(!tourOn)return
 let loc=area,cam=[...pose]
 tourOn=false;paused=false;$('dim').style.opacity=''
 if(!stay){setPose(startPose(),0,'air','home');return}
 if(atEntrance(loc)){setPose(cam,zone,'walk',zone===1?'hall':zone===2?'lobby':'walk');return}
 if(zone){setPose(destinationCam(loc),places[loc][2],'walk',loc);return}
 setPose(cam,0,'air','fly')
}
$('tour').onclick=startTour;$('prev').onclick=()=>changeStop(chapter-1);$('next').onclick=()=>changeStop(chapter+1)
$('pause').onclick=()=>{paused=!paused;$('dim').style.opacity='';tourButton();refresh(false)}
$('cut').onclick=()=>endTour()
function look(dx,dy){
 pose[3]+=dx;pose[4]=clamp(pose[4]+dy,mode==='air'?-89:-80,80)
 refresh()
}
function handleKey(e){
 let k=e.key.toLowerCase()
 if(openPop){if(k==='escape'||k==='m')closePop();return}
 if(playing)return pianoKey(e)
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(k===' '&&e.target.matches('button')){e.target.blur();e.preventDefault()}
 if(e.repeat&&k.length===1&&!('wasdqe'.includes(k)))return
 if(k==='m')return mapView()
 if(k==='h'||k==='?')return popup('helpPanel')
 if(tourOn){
  if(k==='escape')endTour()
  if(k===' ')$('pause').click()
  if(k==='arrowright')$('next').click()
  if(k==='arrowleft')$('prev').click()
  if(tourOn)return
 }
 if(k==='escape')return $('menu').click()
 if(k==='r')return travel('home')
 if(k==='v')return mode==='walk'?fly():landing()
 if(k==='f'&&act)return interact(act)
 if(k==='p')return $('snap').click()

 if(k===' '&&act)return interact(act)
 if(['w','a','s','d','q','e','shift',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
   e.preventDefault();controls.add(k)
 }
}
document.addEventListener('keydown',handleKey)
window.addEventListener('keyup',e=>controls.delete(e.key.toLowerCase()))
function releaseInputs(){
 const auto=route.length&&following?[route,crossing]:null
 clearMove()
 if(auto){[route,crossing]=auto;following=true}
 before=0
}
window.addEventListener('blur',releaseInputs)
document.addEventListener('visibilitychange',()=>{
 releaseInputs()
 if(document.hidden)$('wind').pause()
 else{if(ambient)$('wind').play().catch(()=>{});refresh(false)}
})
function sizeChanged(){
 releaseInputs()
 if(playing){pose=keyCamera();setupKeyboard()}
 else if(!tourOn){
  if(area==='home')pose[5]=startPose()[5]
  else if(area==='tower')pose[5]=groundStart()[5]
  else if(crossing)pose[5]=isPortrait()?78:62
  else if(zone||area==='rear')pose[5]=destinationCam(area)[5]
  else pose[5]=isPortrait()?82:mode==='walk'?61:54
 }
 serial++;updateUI();refresh(false)
}
addEventListener('resize',sizeChanged)
// Independent captured pointers. A look gesture never changes altitude while walking.
scene.oncontextmenu=e=>e.preventDefault()
function interactScene(px,py){
 const m=basis(pose,innerWidth,innerHeight),u=(px-m.sx)/m.k,v=(m.sy-py)/m.k
 const dx=m.fx+m.rx*u+m.ux*v,dy=m.fy+m.ry*u+m.uy*v,dz=m.fz+m.uz*v
 if(zone===1&&!deck&&flight<0&&pose[1]<78&&dx>.001){
  let t=(138.2-pose[0])/dx,yy=pose[1]+t*dy,zz=pose[2]+t*dz
  if(t>0&&Math.abs(yy-66.07)<1.4&&zz>.68&&zz<2.81)return enterKeys()
 }
 if(mode!=='walk')return
 stopRoute()
 if(!deck&&flight<0&&Math.abs(dy)>.0001){
  for(const [X,Y,key,sg] of [[126.4,63.35,'hall',1],[131.6,63.35,'hall',1],[129,90.82,'north',-1],[-102,62.27,'lobby',1],[-102,66.83,'lobby',1]]){
   let t=(Y-pose[1])/dy,z=pose[2]+t*dz
   if(t<=0||t>42||Math.abs(pose[0]+dx*t-X)>1.31||z<.06||z>3.33)continue
   if(zone===1&&key==='north'&&pose[1]<springFoot){
    const stepX=pose[0]+dx*(springFoot-pose[1])/dy
    if(Math.abs(stepX-stair(1,stepX)[0])<1.56)continue
   }
   if(sg*dy>0&&(!zone||zone===2&&key==='lobby'))return useDoor(key,X)
   if(sg*dy<0&&zone)return useDoor(zone===1?'outS':'outF',X)
  }
 }
 if(flight>=0)return
 if(zone&&dy>.025){
  const sy=stair(zone)[1],t=(sy-pose[1])/dy,hit=pose[0]+dx*t
  const [cx,,top]=stair(zone,hit),side=(hit-cx)*(zone===1?springDir(cx):1)
  const h=pose[2]+dz*t
  if(t>0&&t<7.6&&Math.abs(side)<(zone===1?1.4:2.27)&&h<(zone===1?3.78:2.8)+deck*3.94&&
     (zone!==1||h>=(deck?4.38:1.06))){
   if(side<0&&deck<top)return useStairs(true,cx)
   if(side>0&&deck>0)return useStairs(false,cx)
  }
 }
 let floor=pose[2]-1.645
 if(dz>-.015)return
 const limit=(zone?24:72)/Math.hypot(dx,dy)
 let t=Math.min((floor-pose[2])/dz,limit)
 if(zone===1&&!deck&&pose[1]>63&&pose[1]<90){
  const q=landingHit(pose,dx,dy,dz,limit)
  const target=landingSurface(pose[0]+dx*q,pose[1]+dy*q)
  if(target>.59||lateralRise(pose[0],pose[1])>0){t=q;floor=target}
 }
 if(t<=.05)return
 let x=pose[0]+dx*t,y=pose[1]+dy*t
 route=routeTo(x,y)
 if(route.length){
  const end=route[route.length-1]
  if(zone===1&&!deck&&end[1]>74.7&&end[1]<79.75)floor=landingSurface(...end)
  waypoint=[...end,floor+.016];updateUI()
 }
}
// Keep the view clear when the player takes their hands off the screen.
let settleId=0
function wakeControls(){
 game.classList.remove('quiet')
 clearTimeout(settleId)
 settleId=setTimeout(()=>{
   if(!drag&&!leftHand&&!rightHand&&!elevation&&!openPop&&!playing)game.classList.add('quiet')
 },4050)
}
for(const event of ['pointerdown','pointercancel','pointerup'])game.addEventListener(event,wakeControls,{capture:true,passive:true})
function mobileView(){return phone()||navigator.maxTouchPoints>1}
function startStick(e,left,floating=false){
 const el=left?$('joy'):$('aim'),rect=el.getBoundingClientRect()
 const radius=rect.width*.5
 let x=rect.left+radius,y=rect.top+radius
 if(floating){
  x=e.clientX;y=e.clientY
  el.style.left=x-radius+'px';el.style.top=y-radius+'px'
 }
 let active={id:e.pointerId,x,y,radius,el,moved:false,floating,time:performance.now()}
 if(left){stopRoute();leftHand=active}
 else rightHand=active
 el.classList.add('active')
 setStick(e,active)
}
function setStick(e,a){
 let x=e.clientX-a.x,y=e.clientY-a.y,d=Math.hypot(x,y),r=a.radius
 if(d>7)a.moved=true
 const f=Math.min(.69*r/(d||1),1)
 a.el.querySelector('b').style.transform='translate(calc(-50% + '+x*f+'px),calc(-50% + '+y*f+'px))'
 const gain=Math.pow(clamp((d/r-.12)/.73,0,1),1.36)/(d||1)
 let xy=[x*gain,-y*gain]
 if(a===leftHand)stick=xy
 else turnStick=xy
}
function releaseStick(a){
 if(!a)return
 let e=a.el;e.classList.remove('active');e.style.left=e.style.top='';e.querySelector('b').style.transform=''
 if(a===leftHand){leftHand=null;stick=[0,0]}
 if(a===rightHand){rightHand=null;turnStick=[0,0]}
}
function downPointer(e){
 if(openPop||!sceneReady||e.button>2)return
 if(playing){strikeAt(e.clientX,e.clientY);return}
 if(tourOn){endTour();return}
 const x=e.clientX,y=e.clientY,mouse=e.pointerType==='mouse'
 let p=e.currentTarget;p.setPointerCapture(e.pointerId)
 if(p===$('joy')||(!mouse&&mobileView()&&x<innerWidth*.415&&y>innerHeight*.635&&!leftHand&&mode!=='tour'&&(!drag||mode==='walk'))){
   if(!leftHand)startStick(e,true,p!==$('joy'))
   return
 }
 if(p===$('aim')){if(!rightHand)startStick(e,false);return}
 if(!mouse&&multi.size>0&&mode==='air'){
   multi.set(e.pointerId,[x,y]);pinch=touchDistance();drag=null;return
 }
 if(drag)return
 multi.set(e.pointerId,[x,y])
 drag={id:e.pointerId,x,y,startX:x,startY:y,time:performance.now(),btn:e.button,turning:false}
}
function touchDistance(){
 let a=[...multi.values()]
 return a.length>1?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):0
}
function movePointer(e){
 if(leftHand?.id===e.pointerId)return setStick(e,leftHand)
 if(rightHand?.id===e.pointerId)return setStick(e,rightHand)
 if(multi.has(e.pointerId))multi.set(e.pointerId,[e.clientX,e.clientY])
 if(multi.size>=2&&mode==='air'){
  let s=touchDistance()
  if(pinch>0&&s>0)shift(0,0,clamp((pinch/s-1)*pose[2],-20,20))
  pinch=s;updateUI();return
 }
 if(!drag||drag.id!==e.pointerId)return
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(!drag.turning&&Math.hypot(drag.startX-e.clientX,drag.startY-e.clientY)<(e.pointerType==='mouse'?3:6))return
 following=false;drag.turning=true;drag.x=e.clientX;drag.y=e.clientY
 const speed=(e.pointerType==='mouse'?.185:clamp(130/Math.min(innerWidth,innerHeight),.21,.43))*sense
 if(drag.btn===2&&mode==='air'){
  let a=pose[3]*rad,ratio=pose[2]/innerHeight*1.5
  shift((-dx*Math.cos(a)+dy*Math.sin(a))*ratio,(dx*Math.sin(a)+dy*Math.cos(a))*ratio,0)
 }else{yawGoal+=dx*speed;pitchGoal-=dy*speed*.78}
}
function upPointer(e){
 if(leftHand?.id===e.pointerId){
   let hand=leftHand;releaseStick(hand)
   if(hand.floating&&!hand.moved&&e.type==='pointerup'&&!rightHand&&!drag&&performance.now()-hand.time<355)interactScene(e.clientX,e.clientY)
   return
 }
 if(rightHand?.id===e.pointerId)return releaseStick(rightHand)
 let tap=drag&&drag.id===e.pointerId&&!drag.turning&&e.type==='pointerup'&&drag.btn===0&&performance.now()-drag.time<550
 multi.delete(e.pointerId);if(drag?.id===e.pointerId)drag=null
 if(multi.size<2)pinch=0
 if(tap)interactScene(e.clientX,e.clientY)
}
for(let el of [scene,$('joy'),$('aim')]){
 el.onpointerdown=downPointer;el.onpointermove=movePointer
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=upPointer
 el.oncontextmenu=e=>e.preventDefault()
}
scene.addEventListener('wheel',e=>{
 if(openPop||playing||tourOn)return
 e.preventDefault()
 let v=clamp(e.deltaY*(e.deltaMode===1?18:1),-180,180)
 if(mode==='air')shift(0,0,-v*.00135*Math.max(16,pose[2]))
 else{stopRoute();let a=pose[3]*rad;shift(-Math.sin(a)*v*.0042,-Math.cos(a)*v*.0042,0)}
 updateUI()
},{passive:false})
for(let [btn,sign] of [[$('higher'),1],[$('lower'),-1]]){
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);elevation=sign}
 btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=()=>{elevation=0}
}
function movement(dt){
 if(openPop||playing||tourOn||!sceneReady||$('dim').classList.contains('active'))return
 const value=k=>+controls.has(k),flyMode=mode==='air'
 let yaw=(turnStick[0]*117*sense+80*(value('arrowright')-value('arrowleft')))*dt
 let pitch=(turnStick[1]*78*sense+63*(value('arrowup')-value('arrowdown')))*dt
 if(Math.abs(yawGoal)+Math.abs(pitchGoal)>.001){
  let e=reduceMotion?1:1-Math.exp(-dt*45)
  yaw+=yawGoal*e;pitch+=pitchGoal*e;yawGoal*=1-e;pitchGoal*=1-e
 }
 if(yaw||pitch){following=false;look(yaw,pitch)}
 let a=stick[0]+value('d')-value('a'),b=stick[1]+value('w')-value('s')
 let z=flyMode?elevation+value('e')+value(' ')-value('q'):0
 if(a||b){if(route.length)stopRoute()}
 let len=Math.hypot(a,b),r=pose[3]*rad,x=Math.sin(r),y=Math.cos(r)
 // Blend the outer band of the stick into running speed without a sudden jump.
 let t=controls.has('shift')?1:clamp((Math.hypot(...stick)-.68)/.32,0,1)
 let sprint=t*t*(3-2*t),running=sprint>.5
 let speed=flyMode?clamp(5+pose[2]*.32,7,36)*(1+.6*sprint):zone?1.78+.87*sprint:3.34+3.46*sprint
 let f=speed/Math.max(1,len)
 let vx=(a*y+b*x)*f,vy=(-a*x+b*y)*f,vz=z*speed*.84
 let ox=pose[0],oy=pose[1],tracking=route.length>0
 if(tracking&&route[0].length===5){
   if(!following)stopRoute()
   else{
    const [x,y,yaw,pitch,duration]=route[0],k=Math.min(1,dt/duration)
    shift((x-ox)*k,(y-oy)*k,0)
    look((yaw-pose[3])*k,(pitch-pose[4])*k)
    route[0][4]-=dt
    if(route[0][4]<.0001)route.shift()
    if(!route.length)stopRoute()
   }
 }else if(tracking){
   let [u,v]=route[0],dx=u-ox,dy=v-oy,d=Math.hypot(dx,dy)
   let pace=zone?2.13:d>9?5.6:3.06
   if(crossing){
    pace=pose[1]<56?3.72:pose[1]<65?2.27:pose[1]<71?1.67:pose[1]<94?2.19:3.16
    if(following){
     let [yaw,pitch]=viewAlongPath(pose[1])
     look(yaw-pose[3],pitch-pose[4])
    }
   }else if(following&&!reduceMotion&&d>.06){
    const aim=Math.atan2(dx,dy)/rad
    let delta=((aim-pose[3])%360+540)%360-180
    let up=flight<0?0:(pose[0]-stair(zone)[0])*(zone===1?springDir(pose[0]):1)<0?13:-16
    if(zone===1&&flight<0&&!deck){
     const side=Math.abs(pose[0]-129)
     if(pose[1]>75.62&&pose[1]<79.13&&side>5.3&&side<12.1&&Math.abs(dx)>.25)up=dx*(pose[0]-129)<0?-20:-10
     if(pose[1]>71.1&&pose[1]<76.1&&side>7.18&&side<11.68&&Math.abs(dy)>.16)up=dy>0?-14:-21
    }
    look(clamp(delta,-dt*144,dt*144),clamp(up-pose[4],-42*dt,42*dt))
    if(Math.abs(delta)>45)pace*=.36
   }
   let meters=Math.min(d,dt*pace)
   if(d>.0005)shift(dx*meters/d,dy*meters/d,0)
   if(Math.hypot(u-pose[0],v-pose[1])<.042)route.shift()
   if(crossing&&!route.length&&pose[1]>113)visit('rear')
   if(!route.length||d>.043&&Math.hypot(ox-pose[0],oy-pose[1])<.0003)stopRoute()
   velocity=[0,0,0]
 }else{
  const acc=1-Math.exp(-dt*(len||z?13:27))
  for(let i=0;i<3;i++){
   velocity[i]+=([vx,vy,vz][i]-velocity[i])*acc
   if(Math.abs(velocity[i])<.012)velocity[i]=0
  }
  if(velocity[0]||velocity[1]||velocity[2])shift(velocity[0]*dt,velocity[1]*dt,velocity[2]*dt)
 }
 let dist=Math.hypot(pose[0]-ox,pose[1]-oy)
 if(!flyMode){
  if(dist>0){stride+=dist*(running?2.92:3.48);stepSound(dist,dist/dt)}
  if(dist||bob>.001){
   bob+=(Math.min(1,dist/dt*.52)-bob)*(1-Math.exp(-dt*18))
   if(bob<.001)bob=0
   refresh()
  }
 }
 if(dist||yaw||pitch||velocity[2]||tracking)updateUI()
}
let before=0
function animate(now){
 const elapsedFrame=before?(now-before)/1000:1/60
 before=now
 if(document.hidden){before=0}
 else{
  // Keep accurate collisions on slow devices without making a short stair climb last a minute.
  const auto=route.length>0||tourOn
  const total=clamp(elapsedFrame,.001,auto?.46:.09)
  const count=Math.max(1,Math.ceil(total/.04)),dt=total/count
  for(let i=0;i<count;i++){movement(dt);tourStep(dt)}
  render(now)
 }
 requestAnimationFrame(animate)
}
const requestedPlace=new URLSearchParams(location.search).get('start')||location.hash.slice(1)
// Shared viewpoints start in the normal walk controller, without new map markers.
const startViews=new Map([
 ['columns',['hall',[130.28,79.12,2.235,189,4,isPortrait()?86:67]]],
 ['stairs',['hall',[129,67.67,2.235,0,3.4,isPortrait()?91:64]]],
 ['platform',['hall',[122.45,72.48,2.235,-38,-11,isPortrait()?94:67]]],
 ['platform-right',['hall',[135.55,72.48,2.235,38,-11,isPortrait()?94:67]]],
 ['both',['hall',[123.08,71.86,2.235,-40,-9,isPortrait()?90:67]]],
 ['left',['hall',[123.37,76.64,2.235,-72,-6,isPortrait()?87:69]]],
 ['landing-left',['hall',[119.45,76.43,2.715,-28,4,isPortrait()?90:71]]],
 ['landing-right',['hall',[138.55,76.43,2.715,28,4,isPortrait()?90:71]]],
 ['climb',['hall',[123.37,76.64,2.235,-72,-6,isPortrait()?87:69]]],
 ['corridor',['hall',[118.91,77.40,2.715,-90,1,isPortrait()?83:65]]],
 ['right',['hall',[134.63,76.64,2.235,72,-6,isPortrait()?87:69]]],
 ['balcony',['gallery',[132.35,75.03,6.175,159,-22,isPortrait()?81:67]]],
 ['corner',['spring',[154,60.45,1.76,-68.2,7.5,isPortrait()?79:57]]],
 ['passage',['hall',[138.9,77,2.715,71,10,isPortrait()?86:72]]],
 ['steps',['rear',[129,100.8,1.76,180,1,isPortrait()?79:59]]]
])
const startView=startViews.get(requestedPlace)
const initialPlace=startView?.[0]||(['through','rear','spring','fall','hall','gallery','desk'].includes(requestedPlace)?requestedPlace:'tower')
let firstWalk=initialPlace==='through'
addEventListener('hashchange',()=>{
 const k=location.hash.slice(1)
 if(Object.hasOwn(places,k)&&!playing)travel(k)
})
setPose(startView?.[1]||destinationCam(initialPlace),places[initialPlace][2],'walk',initialPlace)
boot();requestAnimationFrame(animate)
