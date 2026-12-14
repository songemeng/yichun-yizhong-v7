// Cross-sections of the building meshes, expanded by the player's radius.
// Separate heights let the gallery overlap the atrium without sealing the lower floor.
// From the flat hall, two open sides of a stepped landing reach the first-floor teaching corridor.
// At that level the user can keep walking or turn into the recessed stairwell.
const springFlights=[118.57,139.43], springFoot=79.05
const springOffset=.48, springRaisedEye=2.235+springOffset
const springDir=x=>x<129?1:-1
// Treads turn the corner around a single slab. At a diagonal crossing
// the nearer edge controls the height, so a corner cannot add two rises.
const landingIn=7.48, landingFront=74.95, going=.35, riser=.16
function landingRun(d,y){
 return d>11.82 ? d-landingIn : Math.min(d-landingIn,y-landingFront)
}
function lateralRise(x,y){
 const d=Math.abs(x-129)
 if(d<landingIn-.17||d>57.45||y<landingFront-.17||y>79.77)return 0
 const run=landingRun(d,y)
 let u=0
 for(let i=0;i<3;i++){
   const t=clamp((run+.17-i*going)/.34,0,1)
   u+=t*t*(3-2*t)
 }
 return riser*u
}
function landingSurface(x,y){
 const d=Math.abs(x-129)
 if(d>57.43||y<landingFront||y>(d<11.82?springFoot:79.77))return .59
 const run=landingRun(d,y)
 return run<0?.59:run<going?.75:run<2*going?.91:1.07
}
// Intersect the four horizontal levels and each vertical riser. This keeps a
// floor tap on the short steps distinct from a tap on the flight behind them.
function landingHit(cam,dx,dy,dz,limit){
 const [x,y,z]=cam
 let t=Math.min(limit,(.59-z)/dz)
 function tryHit(a){
  if(a<=0||a>=t)return
  const floor=landingSurface(x+dx*a,y+dy*a)
  if(z+dz*a<=floor+.00001)t=a
 }
 for(let i=0;i<3;i++){
  tryHit((.75+i*riser-z)/dz)
  if(dy>0)tryHit((landingFront+i*going+.00001-y)/dy)
  if(Math.abs(dx)>.00001)tryHit((129+Math.sign(dx)*(landingIn+i*going+.00001)-x)/dx)
 }
 return t
}
const springPiers=[[118.56,74.242],[123.78,74.242],[134.22,74.242],[139.44,74.242],
                   [126.21,77.235],[131.79,77.235]]
const navGrids={}
for(let key in groundData){
 const g=groundData[key],str=atob(g.data)
 // Continue the upper gallery to the courtyard windows over the new solid floor.
 const gallery=key==='gallery'
 if(gallery)g.h=Math.round((94.5-g.y0)*g.s)+1
 let mask=new Uint8Array(g.w*g.h)
 if(gallery)mask.fill(1,g.w*Math.round((81.9-g.y0)*g.s))
 let j=0
 for(let i=0;i<str.length;i+=4){
  j+=str.charCodeAt(i)+256*str.charCodeAt(i+1)
  let k=j+str.charCodeAt(i+2)+256*str.charCodeAt(i+3)
  mask.fill(1,j,k);j=k
 }
 delete g.data
 if(gallery){
  // The old gallery cache stopped partway down each wing. Keep its internal
  // detail and fill the new lateral margins as solid before carving the corridors.
  const w=Math.round(116*g.s)+1,pad=(g.x0-71)*g.s
  const wide=new Uint8Array(w*g.h).fill(1)
  for(let i=0;i<g.h;i++)wide.set(mask.subarray(i*g.w,(i+1)*g.w),i*w+pad)
  g.w=w;g.x0=71;mask=wide
 }
 // The search and collision checks must agree on the outside edge.
 mask.fill(1,0,g.w);mask.fill(1,mask.length-g.w)
 for(let k=0;k<mask.length;k+=g.w){mask[k]=1;mask[k+g.w-1]=1}
 g.mask=mask
 g.at=(x,y)=>{const i=Math.round((x-g.x0)*g.s),j=Math.round((y-g.y0)*g.s)
  return (i>0&&j>0&&i<g.w-1&&j<g.h-1)?i+j*g.w:-1}
 g.world=p=>[g.x0+(p%g.w)/g.s,g.y0+Math.floor(p/g.w)/g.s]
 g.free=(x,y)=>mask[g.at(x,y)]===0
 g.clear=(x,y,u,v)=>{
   let n=Math.ceil(Math.hypot(x-u,y-v)*g.s*1.9)
   for(let i=1;i<=n;i++)if(!g.free(x+(u-x)*i/n,y+(v-y)*i/n))return false
   return true
 }
 // Match the two wall returns and courtyard piers where the gallery
 // joins the classroom wings. Routing and manual movement share this mask.
 if(key==='gallery'||key==='yard'||key==='hall'){
  function wallPatch(x0,y0,x1,y1,solid=1){
   const lo=i=>Math.max(0,Math.ceil(i)),hi=(i,n)=>Math.min(n-1,Math.floor(i))
   let a=lo((x0-g.x0)*g.s),b=hi((x1-g.x0)*g.s,g.w)
   if(a>b)return
   const t=hi((y1-g.y0)*g.s,g.h)
   for(let j=lo((y0-g.y0)*g.s);j<=t;j++)mask.fill(solid,j*g.w+a,j*g.w+b+1)
  }
  // Only clear the former centre stair. Keep the columns, rear door and side walls.
  if(gallery){
   wallPatch(121.04,79.68,136.96,93.18,0)
   wallPatch(120.95,79.67,121.16,87.7)
   wallPatch(136.84,79.67,137.05,87.7)
  }else{
   wallPatch(126.83,80.21,131.17,87.39,0)
   for(const [x,y] of springPiers)wallPatch(x-.495,y-.495,x+.495,y+.495)
  }
  for(const x of [126.21,131.79]){
   wallPatch(x-.60,79.945,x+.60,80.97)
   wallPatch(x-.52,86.7,x+.52,87.68)
  }
  for(let sign of [-1,1]){
   const patch=(a,y,b,t,q=1)=>sign<0?wallPatch(129-b,y,129-a,t,q):wallPatch(129+a,y,129+b,t,q)
   // Preserve the level floor at the old flights, including along their former rails.
   patch(3.48,80.95,7.78,86.65,0)
   // Seal classroom walls and the window side, leaving the full corridor walkable.
   patch(11.92,75.07,57.55,75.89)
   patch(11.93,79.18,57.50,79.87)
   patch(7.05,75.92,56.91,79.14,0)
   patch(56.92,75.23,57.54,79.79)
   if(!gallery){
    // The hall-facing side is open all the way to the return by the classroom wall.
    patch(7.05,74.77,11.57,76.04,0)
    patch(10.98,71.18,11.42,74.79,0)
    patch(7.20,78.78,9.14,79.97)
   }
   patch(8.73,78.87,12.17,83.50)
   // No floor in either stair cutout. canStep supplies the active flight.
   patch(9.26,78.62,11.58,78.86,0)
  }
  for(let [a,y,b,t] of [[140.76,75.29,143.54,75.66],[140.73,74.73,140.93,75.42],[143.29,79.65,144.24,80.12],
                       [137.45,60.97,140.96,61.31],[140.86,62.2,142.68,62.51],[143.57,63.29,143.74,66.0]]){
   wallPatch(a-.155,y-.155,b+.155,t+.155)
   wallPatch(258-b-.155,y-.155,258-a+.155,t+.155)
  }
 }
 navGrids[key]=g
}
// The campus and both entrance halls are one continuous walking surface.
// Fine grids cache the same surface around door jambs and narrow furnishings.
let deck=0,flight=-1
function floorGrid(){
 return deck===0?navGrids.yard:zone===1?navGrids.gallery:deck===1?navGrids.half:navGrids.desk
}
function localGround(x,y){
 if(x>114.2&&x<143.8&&y>52.2&&y<102.8)return navGrids.hall
 if(x>-114.8&&x< -89.2&&y>49.2&&y<86.8)return navGrids.lobby
 return navGrids.yard
}
function stair(z,x=pose[0]){
 return z===1?[springFlights[x<129?0:1],springFoot,1]:[-102,77.32,2]
}
function canStep(x,y){
 const z=zone||acousticZone(x,y)
 if(z){
  if(!loaded(z))return false
  let [mid,first,top]=stair(z,x),w=x-mid,h=y-first
  if(z===1){
   w*=springDir(mid)
   if(flight>=0){
    if(h<0)return h>-.24||navGrids[w>0?'gallery':'hall'].free(x,y)
    return h<=4.01&&Math.abs(w)<1.17&&(h>2.87||Math.abs(w)>.255)
   }
   if(h>=-.235&&h<4.39&&Math.abs(w)<1.78){
    if(pose[1]>first+.034||Math.abs(w)>1.17||Math.abs(w)<.255)return false
    return w<0?deck===0:deck===1
   }
   return (deck?floorGrid():localGround(x,y)).free(x,y)
  }
  if(flight>=0){
   if(h<0&&h>-.24)return true
   if(h<0)return navGrids[z===1?(flight+(w>0)?'gallery':'hall'):['lobby','half','desk'][flight+(w>0)]].free(x,y)
   return h<=6.46&&Math.abs(w)<2.09&&(h>3.83||Math.abs(w)>.24)
  }
  if(h>=0&&h<7.02&&Math.abs(w)<2.55){
   // Both flights project onto the same footprint. Entry is only from their foot.
   if(pose[1]>first+.03||Math.abs(w)>2.09||Math.abs(w)<.24)return false
   return w<0?deck<top:deck>0
  }
  if(h<0&&h>-.26&&Math.abs(w)<2.09&&Math.abs(w)>.24&&(w<0?deck<top:deck>0))return true
 }
 return (deck?floorGrid():localGround(x,y)).free(x,y)
}
function groundEye(x,y){
 if(Math.abs(x-129)<57.4&&y>=(Math.abs(x-129)<11.82?74.77:75.36)&&y<79.77)return 2.235+lateralRise(x,y)
 if(Math.abs(x-129)<10.15&&y>57&&y<96.1){
  const stage=Math.hypot((x-138.12)/1.59,(y-65.96)/2)
  return 1.76+.475*clamp(Math.min((y-57.83)/1.62,(95.83-y)/1.6),0,1)+.29*clamp((1.08-stage)*5.3,0,1)
 }
 if(Math.abs(x-129)<12.05&&y>63.28&&y<80.12)return 2.235
 if(Math.abs(x+102)<5.26&&y>62.25&&y<83.8)return 1.76+.475*clamp((y-74.96)/1.25,0,1)
 return 1.76
}
function trackFloor(){
 const [x,y]=pose
 let z=deck||flight>=0?zone:acousticZone(x,y)
 if(z){
  const [mid,first]=stair(z,x),h=y-first,w=(x-mid)*(z===1?springDir(mid):1)
  if(flight<0&&h>=0&&h<.23&&Math.abs(w)<(z===1?1.19:2.1))flight=deck-(w>0)
  if(flight>=0&&h<0){deck=flight+(w>0);flight=-1}
  if(flight>=0){
   const t=clamp(h/(z===1?2.628:3.528),0,1)
   pose[2]=z===1?springRaisedEye+1.73*(w>0?2-t:t):2.235+3.94*flight+1.97*(w>0?2-t:t)
  }
 }
 if(flight===-1)pose[2]=deck===0?groundEye(x,y):2.235+deck*3.94
 const k=!z?'walk':z===1?(deck?'gallery':'hall'):deck===2?'desk':deck===1?'landing':'lobby'
 if(zone!==z||z&&area!==k||$('doorway').hidden!==(flight>=0||!z)){
  zone=z;area=k
  document.body.classList.toggle('indoor',!!z)
  $('doorway').hidden=!z||flight>=0
  $('doorway').title=$('doorway').ariaLabel=deck?'走下楼梯':'走到室外'
  $('location').textContent=places[k]?.[0]||'校园漫步'
  if(z){visit(z===1?'spring':'fall');visit(k)}
  volume()
 }
}
function routeTo(x,y,ox=pose[0],oy=pose[1],g=floorGrid()){
 if(g===navGrids.yard&&localGround(x,y)===localGround(ox,oy))g=localGround(x,y)
 const {w,h,s,mask}=g
 const start=g.at(ox,oy)
 if(start<0||mask[start])return []
 let d=Math.hypot(x-ox,y-oy)
 if(d<.075)return []
 // Stop at the near face of a wall, instead of routing to an invisible room.
 let r=1
 while(r>.005&&!g.free(ox+(x-ox)*r,oy+(y-oy)*r))r-=.75/(d*s)
 if(r<.005)return []
 x=ox+(x-ox)*r;y=oy+(y-oy)*r
 if(g.clear(ox,oy,x,y))return [[x,y]]
 const target=g.at(x,y),tx=target%w,ty=Math.floor(target/w)
 let closed=new Set(),queue=[],prev=new Map(),dist=new Map(),best=start,err=Infinity
 function insert(p,l){
  const h=Math.hypot(p%w-tx,Math.floor(p/w)-ty)
  if(h<err){err=h;best=p}
  let node=[l+1.11*h,p,l],idx=queue.length
  queue.push(node)
  while(idx>0){let up=(idx-1)>>1;if(queue[up][0]<=node[0])break;queue[idx]=queue[up];idx=up}
  queue[idx]=node
 }
 function take(){
  let first=queue[0],end=queue.pop(),k=0
  if(queue.length){
   while(k*2+1<queue.length){
    let n=k*2+1
    if(n+1<queue.length&&queue[n+1][0]<queue[n][0])n++
    if(end[0]<=queue[n][0])break
    queue[k]=queue[n];k=n
   }
   queue[k]=end
  }
  return first
 }
 dist.set(start,0);insert(start,0)
 const dir=[-1,1,-w,w,-w+1,w-1,-w-1,w+1]
 for(let iter=0;queue.length&&iter<(deck?170000:79000);iter++){
   let [,p,l]=take()
   if(p===target)break
   if(closed.has(p)||l>dist.get(p))continue
   closed.add(p)
   for(let i=0;i<8;i++){
    const n=p+dir[i]
    if(mask[n]||closed.has(n))continue
    if(i>=4&&(mask[p+(dir[i]>0?w:-w)]||mask[p+((dir[i]+w)%w===1?1:-1)]))continue
    let cost=l+(i<4?1:Math.SQRT2)
    if(mask[n+1]||mask[n-1]||mask[n+w]||mask[n-w])cost+=.45
    if(dist.has(n)&&dist.get(n)<=cost)continue
    dist.set(n,cost);prev.set(n,p);insert(n,cost)
   }
 }
 if(best===start)return []
 let path=[]
 for(let p=best;p!==start;p=prev.get(p))path.push(g.world(p))
 let compact=[],i=path.length-1
 while(i>=0){
   let m=i
   // Visibility smoothing removes cell-scale turns and follows the sides of obstacles.
   while(m>0&&g.clear(ox,oy,...path[m-1]))m--
   compact.push(path[m]);[ox,oy]=path[m];i=m-1
 }
 return compact
}
