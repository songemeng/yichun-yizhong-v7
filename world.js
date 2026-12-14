/* Campus mesh decoder. The same metre coordinates and view model are used
   by the hardware and the portable rasterizer. Z is up, +Y faces the hills. */
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const assets={},tex={},batches=[],vec=(a,b,c)=>({x:a,y:b,z:c})
function basis(c,w,h){
 let [x,y,z,yaw,pitch,fov]=c,p=pitch*rad,r=yaw*rad,A=Math.sin(r),B=Math.cos(r),C=Math.sin(p),D=Math.cos(p);
 let k=h*.5/Math.tan(fov*rad*.5)
 return {x,y,z,yaw,pitch,rx:B,ry:-A,ux:-A*C,uy:-B*C,uz:D,fx:A*D,fy:B*D,fz:C,w,h,k,sx:w*.5,sy:h*.5}
}
function proj(m,x,y,z){
 x-=m.x;y-=m.y;z-=m.z
 let f=m.fx*x+m.fy*y+m.fz*z
 return [m.sx+m.k*(m.rx*x+m.ry*y)/f,m.sy-m.k*(m.ux*x+m.uy*y+m.uz*z)/f,f]
}
function decode(buf,name){
 const hdr=new Uint32Array(buf),pos=new Float32Array(buf),src=new Uint8Array(buf)
 let offset=8,n=hdr[0],total=0
 for(let i=0;i<n;i++){total+=hdr[offset/4];offset+=32+40*hdr[offset/4]}
 const f=new Float32Array(total*18),u=new Uint32Array(f.buffer),list=[]
 offset=8
 let ix=0
 for(let i=0;i<n;i++){
   let j=offset/4,count=hdr[j],flags=hdr[j+1],X=pos[j+2],Y=pos[j+3],Z=pos[j+4],a=pos[j+5],b=pos[j+6],c=pos[j+7]
   list.push({name,first:ix/6,count:count*3,dist:flags%100000,zone:Math.floor(flags/100000),x:X+.5*a,y:Y+.5*b,z:Z+.5*c,r:.5*Math.hypot(a,b,c)})
   a/=65535;b/=65535;c/=65535;offset+=32
   for(let t=offset;t<offset+count;t++){
     let kind=src[t+count*18],mid=src[t+count*19],rgb=src[t+20*count]|src[t+21*count]<<8|src[t+22*count]<<16
     for(let l=0;l<3;l++){
       let h=t+6*count*l
       f[ix]=X+(src[h]+src[h+count]*256)*a;f[ix+1]=Y+(src[h+count*2]+src[h+count*3]*256)*b;f[ix+2]=Z+(src[h+count*4]+src[h+count*5]*256)*c
       u[ix+3]=rgb|src[t+count*(24+l)]<<24
       u[ix+4]=kind|mid<<8
       h=t+count*(28+l*4);u[ix+5]=src[h]|src[h+count]<<8|src[h+2*count]<<16|src[h+3*count]<<24;ix+=6
     }
   }
   offset+=40*count
 }
 if(offset!==src.length)throw Error('校园网格未能完整加载')
 let A={f,u,list};assets[name]=A;batches.push(...list)
 return A
}
function getTrees(buf){
 let t=new Uint16Array(buf),trees=[]
 for(let i=0;i<t.length;i+=6){
   let x=(t[i]-32768)/32,y=(t[i+1]-32768)/32,h=t[i+2]/32,id=t[i+3],rgb=t[i+4]+(t[i+5]<<16);
   trees.push({x,y,z:h*.55-.12,h,id,rgb})
 }
 return trees
}
// Single world space. Both sides of an opening stay visible while it is crossed.
// The room index only affects acoustic feedback, wayfinding and floor reflections.
function acousticZone(x,y){
 const d=Math.abs(x-129)
 if((d<57.42&&y>75.38&&y<79.71)||(Math.abs(d-10.43)<1.47&&y>=79.04&&y<83.38))return 1
 if(Math.abs(x-129)<13.92 && y>=63.35 && y<80.25 || Math.abs(x-129)<8.65&&y>=80.25&&y<90.82)return 1
 if(Math.abs(x+102)<4.7&&y>=62.27&&y<75.06||Math.abs(x+102)<8.7&&y>=75.06&&y<85)return 2
 return 0
}
function reflectedFloor(cam){
 const [x,y,z]=cam
 const d=Math.abs(x-129)
 if(z<3.15&&d>=8.18&&d<57.43&&y>=75.65&&y<79.71)return 1.07
 if(x<0&&z<3.25&&y<75)return .11
 return z>8?8.47:z>5.5?4.53:.59
}
function visible(m,zone,fast,sortByDepth=true){
 let x=m.x,y=m.y,z=m.z,xlimit=Math.sqrt(m.sx*m.sx+m.k*m.k)/m.k,ylimit=Math.sqrt(m.sy*m.sy+m.k*m.k)/m.k;
 let list=[]
 for(let i=0;i<batches.length;i++){
   let v=batches[i]
   const interior=v.name==='chun'||v.name==='qiu'
   if(v.dist<160&&v.name==='chun'&&(Math.abs(x-122)>125||y>186||y< -38||z>76)&&zone!==1)continue
   if(v.dist<160&&v.name==='qiu'&&(Math.abs(x+112)>119||y>179||y< -48||z>72)&&zone!==2)continue
   let X=v.x-x,Y=v.y-y,Z=v.z-z,R=v.r,d=m.fx*X+m.fy*Y+m.fz*Z
   if(d< -R||Math.abs(m.rx*X+m.ry*Y)>d*m.sx/m.k+xlimit*R||Math.abs(m.ux*X+m.uy*Y+m.uz*Z)>d*m.sy/m.k+ylimit*R)continue
   let r=v.dist
   if(interior&&r>=60)r=r>=160?550:Math.max(r,110)
   if(fast&&!interior&&r<=315)r*=.46
   if(fast&&interior&&r<=15&&Z>8)continue
   if(X*X+Y*Y+Z*Z>(r+R)*(r+R))continue
   v.depth=d-Math.min(22,R);list.push(v)
 }
 return sortByDepth?list.sort((a,b)=>a.depth-b.depth):list
}
async function meshLoad(n){
 let resp=await fetch(n+'.pack?v=3.5');if(!resp.ok) throw Error('校园网格未找到')
 const buf=await resp.arrayBuffer()
 if(new Uint8Array(buf)[0]!==31)return buf
 const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).arrayBuffer()
}
async function loadTex(name){
 let resp=await fetch(name+'.webp?v=3.1')
 if(!resp.ok)throw Error('材质未找到')
 return createImageBitmap(await resp.blob())
}
// foliage v2
const species=[[0, 0, 39594], [4, 39594, 38730], [6, 78324, 38310], [8, 116634, 28884], [9, 145518, 29153], [12, 174671, 29020], [14, 203691, 28658], [16, 232349, 35490], [20, 267839, 34913], [22, 302752, 35012], [23, 337764, 34913]]
function campusTrees(buf){
 let trees=getTrees(buf)
 for(let [x,y,h,id,r,g,b] of [[-7, 221, 9.15, 14, 205, 76, 34], [7, 220, 9.7, 8, 222, 130, 36], [-8, 212, 8.5, 12, 210, 142, 34], [8, 211, 8.3, 9, 205, 91, 36], [-8, 233, 7.65, 20, 228, 148, 29], [8, 232, 7.8, 22, 196, 75, 27]])trees.push({x,y,h,id,rgb:r+g*256+b*65536,z:h*.55-.08})
 return trees
}
function branchSet(id){
 return species.find(p=>p[0]===id)||species[id<8?id%3:3+id%8]
}
function closestTrees(trees,m,lite){
 if(m.z>35||lite)return []
 let targets=[]
 for(let i=0;i<trees.length;i++){
  const t=trees[i],x=t.x-m.x,y=t.y-m.y,h=t.h,z=t.z-m.z
  if(Math.abs(x)>40||Math.abs(y)>40||x*x+y*y>h*h*23)continue
  const d=x*m.fx+y*m.fy+z*m.fz
  if(d<-.68*h||Math.abs(m.rx*x+m.ry*y)>d*m.sx/m.k+h*.76||Math.abs(m.ux*x+m.uy*y+m.uz*z)>d*m.sy/m.k+h*.85)continue
  targets.push({i,t,rank:(x*x+y*y+z*z)/(h*h)})
 }
 targets.sort((a,b)=>a.rank-b.rank)
 return targets.slice(0,12)
}
