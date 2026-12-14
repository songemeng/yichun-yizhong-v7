let playing=false,ac,compress,reverb,verbGain,ring,oct=48,demoClock,melodyOn=false,beforePiano=null,held=new Float32Array(109),noteTimers={},fingers={},voices=[],lastTune=0
const noteNames='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '),names='awsedftgyhujkolp;'
const noteLabel=m=>noteNames[m%12]+(Math.floor(m/12)-1)
function initKeys(){
 if(!ac){
   ac=new (window.AudioContext||window.webkitAudioContext)()
   compress=ac.createDynamicsCompressor()
   compress.threshold.value=-13;compress.ratio.value=5
   compress.connect(ac.destination)
   reverb=ac.createConvolver()
   const ir=ac.createBuffer(2,ac.sampleRate*1.36,ac.sampleRate)
   for(let k=0;k<2;k++){let y=ir.getChannelData(k);for(let j=0;j<y.length;j++)y[j]=(Math.random()-.5)*Math.pow(1-j/y.length,4)*(j<.012*ac.sampleRate?0:1)}
   reverb.buffer=ir;verbGain=ac.createGain();verbGain.gain.value=.205;reverb.connect(verbGain).connect(compress)
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{})
}
function trigger(m,volume=.8,duration=.53){
 if(!(m>=21&&m<=108)||!playing)return
 try{
  initKeys()
  let f=440*2**((m-69)/12),t=ac.currentTime,tau=Math.max(.25,1.4-.011*(m-43)),n=ac.createGain()
  n.gain.value=.93
  let p=ac.createStereoPanner?.()
  if(p){p.pan.value=(m-63)*.006;n.connect(p);p.connect(compress)}else n.connect(compress)
  n.connect(reverb)
  let voice={m,n,t};voices.push(voice)
  voices=voices.filter(v=>t-v.t<4)
  if(voices.length>18)voices.shift().n.gain.setTargetAtTime(.0001,t,.02)
  let strengths=[1,.51,.26,.108,.095,.076,.045,.023,.015,.011,.019,.013]
  let noteGain=volume*.159*clamp(Math.sqrt(370/f),.68,1.48)
  for(let k=0;k<strengths.length+2;k++){
    let j=k>=strengths.length?1:k+1, hz=f*j*Math.sqrt(1+.000102*j*j)*(k===12?.99823:k===13?1.0021:1)
    if(hz>Math.min(ac.sampleRate*.475,17800))continue
    let osc=ac.createOscillator(),g=ac.createGain()
    osc.frequency.setValueAtTime(hz*1.00073,t);osc.frequency.exponentialRampToValueAtTime(hz,t+.068)
    let amp=noteGain*(strengths[k]||.29)
    let life=Math.min(4,.38+tau*2.6/(.82+j*.18))
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.003+.001*k%0.004)
    g.gain.exponentialRampToValueAtTime(amp*.52,t+.056)
    g.gain.exponentialRampToValueAtTime(.00003,t+life)
    osc.connect(g).connect(n);osc.start(t);osc.stop(t+life+.05)
  }
 }catch{toast('请在浏览器中开启声音')}
 $('pitch').textContent=noteLabel(m)+' · '+(440*2**((m-69)/12)).toFixed(1)+' Hz'
 held[m]=1
 let node=$('keys').querySelector('[data-midi="'+m+'"]')
 if(node)node.classList.add('lit')
 clearTimeout(noteTimers[m]);noteTimers[m]=setTimeout(()=>{held[m]=0;node?.classList.remove('lit');refresh(false)},duration*1000)
 refresh(false)
}
function isBlack(m){return [1,3,6,8,10].includes(m%12)}
function setupKeyboard(){
 let phone=innerWidth<650,small=innerWidth<470,count=small?10:phone?14:innerWidth<1000?22:29
 let whites=Array.from({length:88},(_,i)=>i+21).filter(m=>!isBlack(m))
 let start=clamp(whites.findIndex(m=>m>=oct),0,52-count)
 if(oct>=105)start=52-count
 $('bass').disabled=start===0;$('treble').disabled=start+count===52
 let lo=whites[start],hi=whites[start+count-1];$('keys').replaceChildren()
 let step=100/count,j=0,base=lo<=60&&hi>=71?60:lo+((12-lo%12)%12)
 for(let m=lo;m<=hi;m++){
  let black=isBlack(m),q=document.createElement('button');q.className=black?'black':'white'
  q.style.left=(j-(black?.31:0))*step+'%';q.style.width=(black?.62:1)*step+'%';q.dataset.midi=m
  q.setAttribute('aria-label',noteLabel(m))
  if(!black)j++
  if(m>=base&&m-base<names.length&&innerWidth>680)q.textContent=names[m-base].toUpperCase()
  else if(m%12===0||m===21)q.textContent=noteLabel(m)
  if(held[m])q.classList.add('lit')
  q.onclick=e=>{if(e.detail===0)trigger(m)}
  $('keys').appendChild(q)
 }
 $('keys').dataset.base=base
 $('scale').textContent=noteLabel(lo)+'  —  '+noteLabel(hi)
}
$('keys').onpointerdown=e=>{
 e.preventDefault();let mid=+e.target.dataset.midi;if(!mid)return
 $('keys').setPointerCapture(e.pointerId);fingers[e.pointerId]=mid;trigger(mid)
}
$('keys').onpointermove=e=>{
 if(!fingers[e.pointerId])return
 let m=+document.elementFromPoint(e.clientX,e.clientY)?.dataset.midi
 if(m&&m!==fingers[e.pointerId]){fingers[e.pointerId]=m;trigger(m)}
}
$('keys').onpointerup=$('keys').onpointercancel=e=>{delete fingers[e.pointerId]}
$('treble').onclick=()=>{oct=Math.min(108,oct===21?24:oct+12);setupKeyboard()}
$('bass').onclick=()=>{
 let first=+$('keys').firstChild.dataset.midi
 oct=Math.max(21,Math.floor(first/12)*12-(first%12===0?12:0));setupKeyboard()
}
function stopSong(){
 melodyOn=false;clearTimeout(demoClock);$('demo').innerHTML=ico('play')+'<span>示范演奏</span>'
}
$('demo').onclick=()=>{
 if(melodyOn){stopSong();return}
 initKeys();melodyOn=true;$('demo').innerHTML=ico('pause')+'<span>停止示范</span>'
 let score=[64,67,69,72,71,67,64,62,60,64,67,69,67,null,64,60,62,67,71,74,72,69,67,64,65,64,62,59,60,null,null,null]
 let i=0;oct=60;setupKeyboard()
 function beat(){
  if(!playing||i>=score.length){stopSong();return}
  if(i%4===0)trigger([48,43,45,40,47,45,41,48][i/4],.42,1.08)
  if(score[i])trigger(score[i],.81,i%4===3?.46:.31)
  i++;demoClock=setTimeout(beat,i%4===0?445:315)
 }
 beat()
}
function pianoKey(e){
 let k=names.indexOf(e.key.toLowerCase())
 if(k>=0&&!e.repeat){let q=+$('keys').dataset.base+k;if(q<=108)trigger(q);e.preventDefault()}
 if(e.key==='Escape')exitKeys()
}
function enterKeys(){
 if(playing)return
 try{initKeys()}catch{}
 beforePiano={pose:[...pose],area,mode}
 clearMove();playing=true;document.body.classList.add('playing');$('ivory').hidden=false
 oct=innerWidth<650?60:48;setupKeyboard()
 setPose(keyCamera(),1,'walk','piano');visit('piano')
}
function keyCamera(){let mobile=innerWidth/innerHeight<.9;return mobile?[136.46,66.07,3.14,90,-38,86]:[136.75,66.07,2.86,90,-46,54]}
function exitKeys(){
 if(!playing)return
 stopSong();playing=false;document.body.classList.remove('playing');$('ivory').hidden=true
 let old=beforePiano
 if(old?.area==='piano'||old?.area==='hall')setPose(old.pose,1,'walk',old.area)
 else travel('piano')
}
$('stand').onclick=exitKeys
function strikeAt(x,y){
 // Intersect the view ray with the real keybed. The layout is A0–C8.
 let m=basis(pose,innerWidth,innerHeight)
 let u=(x-m.sx)/m.k,v=(m.sy-y)/m.k,t=(1.623-m.z)/(m.fz+m.uz*v)
 let tx=m.x+t*(m.fx+m.rx*u+m.ux*v),ty=m.y+t*(m.fy+m.ry*u+m.uy*v)
 let a=(66.681-ty)/.0235
 if(tx<137.76||tx>137.96||a<0||a>=52)return
 let list=Array.from({length:88},(_,n)=>n+21).filter(n=>!isBlack(n)),mid=list[Math.floor(a)],b=list[Math.round(a)]
 if(tx>137.834&&Math.abs(a-Math.round(a))<.289&&b&&b>21&&isBlack(b-1))mid=b-1
 trigger(mid)
}
