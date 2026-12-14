/* Portable depth-buffered scan conversion. Runs on a worker when a WebGL 2 context is unavailable. */
if(typeof importScripts!=='undefined')importScripts('world.js?v=3.5')
let surfaceHeight=0,treeData=null,localLight,smallMirror=null,mirrored=false,levelZ=.59;
let W,H,A,B,K,M,zb,screen,gr,stone,sky,hill,crown,paper,trees=[],inside=0,light,keys=[],fastMode=false,triCount=0;
function putTex(name,im){
 const s=new OffscreenCanvas(im.width,im.height),ct=s.getContext('2d',{willReadFrequently:true})
 ct.drawImage(im,0,0)
 tex[name]={w:s.width,h:s.height,p:new Uint32Array(ct.getImageData(0,0,s.width,s.height).data.buffer)}
 im.close()
}
const min=Math.min,max=Math.max,abs=Math.abs,NEAR=.135
function backdrop(){
 // Bilinear interpolation of the spherical direction over small blocks.
 const sw=sky.w,sh=sky.h,S=sky.p,m=M
 let step=fastMode?24:12
 function coord(x,y){
   let u=(x-A)/K,v=(B-y)/K,r=m.fx+m.rx*u+m.ux*v,t=m.fy+m.ry*u+m.uy*v,q=m.fz+m.uz*v
   return [(.2783+Math.atan2(r,t)*.159154943)*sw,(.5-Math.asin(clamp(q/Math.sqrt(1+u*u+v*v),-1,1))*.318309886)*sh]
 }
 for(let by=0;by<H;by+=step){
   let l=coord(0,by),j=coord(0,by+step)
   for(let bx=0;bx<W;bx+=step){
     let r=coord(bx+step,by),s=coord(bx+step,by+step)
     let d1=r[0]-l[0],d2=s[0]-j[0],d3=j[0]-l[0]
     d1-=Math.round(d1/sw)*sw;d2-=Math.round(d2/sw)*sw;d3-=Math.round(d3/sw)*sw
     for(let y=by;y<min(by+step,H);y++){
       let t=(y-by)/step,U=l[0]+d3*t+sw*2,V=l[1]+(j[1]-l[1])*t
       let du=(d1+(d2-d1)*t)/step,dv=((r[1]-l[1])*(1-t)+(s[1]-j[1])*t)/step
       let end=min(bx+step,W)
       for(let x=bx,p=y*W+bx;x<end;x++,p++,U+=du,V+=dv){
         if(zb[p]===0)screen[p]=S[min(sh-1,V|0)*sw+(U|0)%sw]
       }
     }
     l=r;j=s
   }
 }
}
const ta=new Float64Array(9*6),tb=new Float64Array(9*6)
function clip(count){
 let n=0
 for(let i=0;i<count;i+=6){
  let j=i?i-6:count-6,d=ta[i+2],b=ta[j+2]
  if((d>=NEAR)!=(b>=NEAR)){
   let a=(NEAR-d)/(b-d)
   for(let u=0;u<6;u++)tb[n++]=ta[i+u]+a*(ta[j+u]-ta[i+u])
  }
  if(d>=NEAR)for(let u=0;u<6;u++)tb[n++]=ta[i+u]
 }
 return n
}
function raster(t,a,b,c,rgb,type,mid){
 let X1=t[a],X2=t[b],X3=t[c],Y1=t[a+1],Y2=t[b+1],Y3=t[c+1]
 if(Y1>Y2){let k=a;a=b;b=k;k=X1;X1=X2;X2=k;k=Y1;Y1=Y2;Y2=k}
 if(Y1>Y3){let k=a;a=c;c=k;k=X1;X1=X3;X3=k;k=Y1;Y1=Y3;Y3=k}
 if(Y2>Y3){let k=b;b=c;c=k;k=X2;X2=X3;X3=k;k=Y2;Y2=Y3;Y3=k}
 let start=max(0,Math.ceil(Y1)),end=min(H,Math.ceil(Y3));if(start>=end)return
 let dx1=X2-X1,dx2=X3-X1,dy1=Y2-Y1,dy2=Y3-Y1,det=dx1*dy2-dx2*dy1
 if(abs(det)<.0002)return
 let id=1/det,xx=dy2*id,xy=-dy1*id,yx=-dx2*id,yy=dx1*id
 let q=t[a+2],d1=t[b+2]-q,d2=t[c+2]-q,dX=d1*xx+d2*xy,dY=d1*yx+d2*yy
 let u=t[a+3],a1=t[b+3]-u,a2=t[c+3]-u,uX=a1*xx+a2*xy,uY=a1*yx+a2*yy
 let v=t[a+4],b1=t[b+4]-v,b2=t[c+4]-v,vX=b1*xx+b2*xy,vY=b1*yx+b2*yy
 let s=t[a+5],e1=t[b+5]-s,e2=t[c+5]-s,sX=e1*xx+e2*xy,sY=e1*yx+e2*yy
 let slope=dx2/dy2,top=dx1/max(dy1,1e-10),bottom=(X3-X2)/max(Y3-Y2,1e-10)
 let red=rgb&255,green=(rgb>>8)&255,blue=(rgb>>16)&255
 if(mid>0&&keys[mid]){red=255;green=180;blue=79}
 let P=paper?.p||stone.p,L=light.p,st=stone.p,C=hill.p
 for(let y=start;y<end;y++){
  let ey=y-Y1,x0=X1+ey*slope,x1=y<Y2?X1+ey*top:X2+(y-Y2)*bottom
  let lo=max(0,Math.ceil(min(x0,x1)-.0001)),hi=min(W,Math.ceil(max(x0,x1)+.0001))
  if(lo>=hi)continue
  let ex=lo-X1,Z=q+dY*ey+dX*ex,U=u+uY*ey+uX*ex,V=v+vY*ey+vX*ex,S=s+sY*ey+sX*ex
  let p=y*W+lo,stop=p+hi-lo
  for(;p<stop;p++,Z+=dX,U+=uX,V+=vX,S+=sX){
   if(Z<=zb[p])continue
   let z=1/Z,R=red,G=green,Bb=blue,h=S*z
   if(type===1||type===5||type===4){
     let x=U*z,y=V*z,m=(x+384)*6.4|0,n=(y+34)*6.4|0
     let br=(m>=0&&m<4096&&n>=0&&n<2560?(L[n*4096+m]&255)*.00403:1)
     if(x>-19.995&&x<19.995&&y>204.01&&y<243.99)br*=((localLight[(((y-204)*51.2|0)<<11)+((x+20)*51.2|0)]>>16)&255)/255
     let lit=(st[((x*36+524288)&511)+(((y*36+524288)&511)<<9)]&255)
     h*=br*(.846+lit*.00127)
     if(type===1&&z<48){
       let edge=abs(x)<4.9&&y>68&&y<246,src=st[(((y*101+524288)&511)<<9)+((x*101+524288)&511)]&255
       h*=.808+src*.00157
       if(edge){
        let i=x*1.25,j=y*1.76
        h*=1-.27*max(0,1-z/32)*max(0,1-min(abs(i-Math.round(i)),abs(j-Math.round(j)))*94)
        h*=.954+.086*(Math.sin(Math.floor(i)*3.445+Math.floor(j)*77.21)*.5+.5)
       }
     }
     if(type===5)h*=.87+((st[((x*3+8192)&511)+(((y*3+8192)&511)<<9)]&255)*.0021)
     if(type===1&&z<128){
       let i=x*(x< -46&&y>81?.2083333:.30),j=y*(x< -46&&y>81?.20:.27)
       h*=1-.17*(1-z*.0078)*max(0,1-min(abs(i-Math.round(i)),abs(j-Math.round(j)))*108)
     }
     if(br<.79){R*=.91;G*=.996;Bb*=1.15}
     if(type===4){h=.89+lit*.0019}
   }else if(type===2){
     let x=U*z,y=V*z,r=abs(((x+1100)*1.294+49152|0)%6144-3072),g=abs(((y-479)*1.20+24576|0)%3072-1536)
     let col=C[(1535-min(1535,g))*3072+3071-min(3071,r)]
     R=(col&255)+7;G=((col>>>8)&255)+5;Bb=((col>>>16)&255)+3;h*=.86
   }else if(type===7&&paper){
     let col=P[min(3071,max(0,(U*z)|0))+min(3071,max(0,(V*z)|0))*3072]
     R=(col&255);G=(col>>8)&255;Bb=(col>>16)&255;h*=1.062
   }else if(type===3){
     let m=U*z,n=V*z
     let wave=.5+.37*Math.sin(m*.577+n*.026)+.11*Math.cos(n*3)
     h*=.80+wave*.34;R+=6*wave;G+=6*wave;Bb+=8*wave
   }else if(type===9){
     let x=U*z,y=V*z,inside=x>0?1:2
     let dirt=st[((x*190+524288)&511)+(((y*190+524288)&511)<<9)]&255
     let ax=inside===1?((x-117.5)*64|0):((x+130)*102.4|0),ay=inside===1?((y-63.5)*64|0):((y-61)*102.4|0)
     if((inside===1&&levelZ<2||inside===2&&levelZ>6)&&ax>=0&&ax<(inside===1?1536:1024)&&ay>=0&&ay<1024){
       let map=localLight[((ay+(inside===1?0:1024))<<11)+ax]
       h*=.5+.5*Math.sqrt((map&255)/255)
       let glow=(map>>8&255)
       R+=glow*.197;G+=glow*.121;Bb+=glow*.056
     }
     if(smallMirror&&!mirrored&&abs(surfaceHeight-levelZ)<.083){
      let row=max(0,min(smallMirror.h-1,(1-(p/W|0)/H)*smallMirror.h|0))
      let value=smallMirror.p[row*smallMirror.w+max(0,min(smallMirror.w-1,(p%W)*smallMirror.w/W|0))]
      let strength=inside===1?.28:.11
      R+=( (value&255)-R )*strength;G+=((value>>8&255)-G)*strength;Bb+=((value>>16&255)-Bb)*strength
     }
     let o=inside===1?max(0,1-((x-138)**2+(y-66)**2)*.209):0
     let v=inside===2&&x< -117?max(0,1-Math.hypot((x+125)*.18,(y-66)*.21)):0
     h*=(.946+dirt*.00056)*(1-.38*o-.28*v)
     let refl=max(0,1-abs(y-(inside===1?63.5:61.2))*.14)*Math.pow(max(0,Math.cos(x*1.21)),8)
     R+=refl*30;G+=refl*31;Bb+=refl*36
   }else if(type===10){h*=.97+.12*Math.sin(14*U*z+V*z)}
   else if(type===0&&z<125){h*=.945+.0005*(st[((U*z*65+524288)&511)+(((V*z*65+524288)&511)<<9)]&255)}
   let fog=max(0,z-18);fog=min(1,fog/(fog+(type===2?2090:1510))*(type===2?1.2:1.11))
   h*=1-fog
   screen[p]=0xff000000|min(255,R*h+fog*181)|(min(255,G*h+fog*202)<<8)|(min(255,Bb*h+fog*217)<<16);zb[p]=Z
  }
 }
}
function solids(m,zone,fast){
 let x=m.x,y=m.y,z=m.z,rx=m.rx,ry=m.ry,ux=m.ux,uy=m.uy,uz=m.uz,fx=m.fx,fy=m.fy,fz=m.fz;
 let ax=A/K,ay=B/K
 let groups=visible(m,zone,fast)
 for(let j=0;j<groups.length;j++){
  let ob=groups[j],asset=assets[ob.name],f=asset.f,u=asset.u,stop=(ob.first+ob.count)*6
  for(let a=ob.first*6;a<stop;a+=18){
   let tag=u[a+4],type=tag&255,mid=tag>>>8
   let L=31,count=0,low=1e7
   for(let p=a;p<a+18;p+=6){
    let X=f[p]-x,Y=f[p+1]-y,Z=f[p+2]-z
    let tx=rx*X+ry*Y,ty=ux*X+uy*Y+uz*Z,d=fx*X+fy*Y+fz*Z
    let code=(d<NEAR?1:0)|(tx< -ax*d?2:0)|(tx>ax*d?4:0)|(ty< -ay*d?8:0)|(ty>ay*d?16:0)
    L&=code;low=min(low,d);ta[count]=tx;ta[count+1]=ty;ta[count+2]=d
    count+=6
   }
   if(L)continue
   if(mirrored&&f[a+2]<levelZ+.03&&f[a+8]<levelZ+.03&&f[a+14]<levelZ+.03)continue
   surfaceHeight=f[a+2];let col=u[a+3]
   count=0
   for(let p=a;p<a+18;p+=6){
     if(type===7){let uv=u[p+5];ta[count+3]=(uv&65535)*.046875715;ta[count+4]=(uv>>>16)*.046875715}
     else{ta[count+3]=f[p]+((type===3)?f[p+1]*.62:0);ta[count+4]=f[p+1]+f[p+2]*(type===2?1.12:type===1||type===4||type===5||type===9?0:1)}
     ta[count+5]=(u[p+3]>>>24)/225;count+=6
   }
   let t=ta
   if(low<NEAR){count=clip(18);t=tb}
   for(let i=0;i<count;i+=6){
    let e=1/t[i+2];t[i]=A+K*t[i]*e;t[i+1]=B-K*t[i+1]*e;t[i+2]=e;t[i+3]*=e;t[i+4]*=e;t[i+5]*=e
   }
   if(count===18&&Math.abs((t[6]-t[0])*(t[13]-t[1])-(t[7]-t[1])*(t[12]-t[0]))<(fast?.68:.018))continue
   for(let i=12;i<count;i+=6){raster(t,0,i-6,i,col,type,mid);triCount++}
  }
 }
}
function drawTwigs(t,m){
 const data=treeData,id=branchSet(t.id),end=(id[1]+id[2])*4
 let X=t.x-m.x,Y=t.y-m.y,Z=.07-m.z,L=t.h/8192,ink=t.rgb
 let red=(ink&255)/255,green=(ink>>8&255)/255,blue=(ink>>16)/255
 const k0=t.h*K/6300
 for(let j=id[1]*4;j<end;j+=fastMode?8:4){
   let x=X+L*data[j],y=Y+L*data[j+1],z=Z+L*data[j+2],d=m.fx*x+m.fy*y+m.fz*z
   if(d<.155)continue
   let inv=1/d,k=K*inv,sx=A+(m.rx*x+m.ry*y)*k,sy=B-(m.ux*x+m.uy*y+m.uz*z)*k
   let tag=data[j+3],wood=tag<0,r=abs(tag)>>8,size=min(56,max(.91,k0*r*inv*(wood?1.25:fastMode?1.85:1.45)))
   if(sx+size<0||sy+size<0||sx-size>=W||sy-size>=H)continue
   let level=(abs(tag)&255)*(wood?2.16:2.22)*(.78+.2*data[j+2]/8192)
   let c=wood?(0xff000000|(level*.32)|((level*.243)<<8)|((level*.18)<<16)):(0xff000000|min(255,red*level+6)|(min(255,green*level+7)<<8)|(min(255,blue*level+8)<<16))
   let first=max(0,Math.ceil(sy-size)),last=min(H,Math.ceil(sy+size)),skew=wood?0:((j & (fastMode?8:4))?.53:-.53)
   for(let yy=first;yy<last;yy++){
    let v=yy-sy,g=Math.sqrt(max(0,size*size-v*v))*(wood?1:.67),u=sx+skew*v
    let p=yy*W+max(0,Math.ceil(u-g)),q=yy*W+min(W,Math.ceil(u+g))
    for(;p<q;p++)if(zb[p]<inv){zb[p]=inv;screen[p]=c}
   }
 }
}
function foliage(m){
 const near=inside||!treeData?[]:closestTrees(trees,m,false).slice(0,fastMode?4:12)
 const omit=new Set(near.map(q=>q.i))
 for(let o of near)drawTwigs(o.t,m)
 const P=crown.p
 for(let i=0;i<trees.length;i++){
  if(omit.has(i))continue
  let tree=trees[i],dx=tree.x-m.x,dy=tree.y-m.y,dz=tree.z-m.z,Ht=tree.h,d=dx*m.fx+dy*m.fy+dz*m.fz
  if(d<.13||d>1050||fastMode&&d>610)continue
  let z=1/d,sz=K*Ht*z*1.14,xc=A+(m.rx*dx+m.ry*dy)*K*z,yc=B-(m.ux*dx+m.uy*dy+m.uz*dz)*K*z
  if(sz<1.1||xc+sz<0||xc-sz>W||yc+sz<0||yc-sz>H)continue
  let f=clamp(-m.fz,0,1),h=sz*(1-.24*f),w=sz*(1+.07*f)
  let x0=xc-w/2,y0=yc-h*(.505+.124*f)
  let lo=max(0,Math.ceil(x0)),hi=min(W,Math.ceil(x0+w)),end=min(H,Math.ceil(y0+h))
  let tileX=tree.id%6*320,tileY=(tree.id/6|0)*320,s=320/w,t=320/h
  let fog=max(0,d-36)/(d+1975),r=(tree.rgb&255)/126*(1-fog),g=((tree.rgb>>8)&255)/126*(1-fog),b=(tree.rgb>>16)/126*(1-fog)
  for(let y=max(0,Math.ceil(y0));y<end;y++){
   let row=((tileY+(y-y0)*t)|0)*1920+tileX,p=lo+y*W
   for(let x=lo;x<hi;x++,p++){
    if(z<=zb[p])continue
    let data=P[row+((x-x0)*s|0)]
    if((data>>>24)<102)continue
    let rr=(data&255)*r,gg=((data>>>8)&255)*g,bb=((data>>>16)&255)*b
    if((data&255)<49&&abs((data&255)-((data>>>8)&255))<5){rr=64*(1-fog);gg=51*(1-fog);bb=39*(1-fog)}
    screen[p]=0xff000000|min(255,rr+fog*179)|(min(255,gg+fog*198)<<8)|(min(255,bb+fog*213+4)<<16)
    zb[p]=z
   }
  }
 }
}
function renderCPU({cam,w,h,zone,fast,pressed,lite}){
 let keepS=screen,keepZ=zb,ww=W,hh=H
 if(!mirrored){
   levelZ=reflectedFloor(cam)
   smallMirror=null
   if((zone||Math.abs(cam[0]-129)<16&&cam[1]>56&&cam[1]<97||Math.abs(cam[0]+102)<10&&cam[1]>53&&cam[1]<78)&&cam[2]<12&&!fast&&!lite&&cam[4]<27){
    let a=[...cam];a[2]=2*levelZ-a[2];a[4]=-a[4]
    const r=Math.min(.31,Math.sqrt(76000/(w*h))),rw=Math.floor(w*r),rh=Math.floor(h*r)
    if(rw>=2&&rh>=2){
     mirrored=true;let pixels=renderCPU({cam:a,w:rw,h:rh,zone,fast:true,pressed})
     smallMirror={w:rw,h:rh,p:pixels};mirrored=false
     screen=keepS;zb=keepZ;W=ww;H=hh
    }
   }
 }
 localLight=tex.illum.p
 if(W!==w||H!==h){W=w;H=h;zb=new Float32Array(w*h);screen=new Uint32Array(w*h)}else zb.fill(0)
 triCount=0;M=basis(cam,w,h);A=M.sx;B=M.sy;K=M.k;inside=zone;keys=pressed||[];fastMode=fast
 stone=tex.stone;sky=tex.sky;hill=tex.maple;light=tex.sun;paper=tex.print;crown=tex.needles
 solids(M,zone,fast);foliage(M);backdrop()
 if(!fast){
   for(let y=3;y<h-3;y++)for(let p=y*w+3,end=p+w-6;p<end;p++){
     let z=zb[p];if(z<.015)continue
     let c=screen[p],scale=(z<.09?.16:.24)*z
     let a=zb[p+3]-z,b=zb[p-3]-z,d=zb[p+3*w]-z,e=zb[p-3*w]-z
     let occ=(a>z*.008&&a<scale)+(b>z*.008&&b<scale)+(d>z*.008&&d<scale)+(e>z*.008&&e<scale)
     if(!occ)continue
     let l=1-occ*.066
     screen[p]=0xff000000|((c&255)*l)|(((c>>8&255)*l)<<8)|(((c>>16&255)*l)<<16)
   }
 }
 return screen
}
let cv,ctx
async function initSoft(){
 await Promise.all(['sky','sun','maple','stone','needles','illum'].map(async n=>putTex(n,await loadTex(n))).concat([meshLoad('campus').then(b=>decode(b,'campus')),fetch('trees.pack').then(r=>r.arrayBuffer()).then(b=>trees=campusTrees(b))]))
 postMessage({ready:'campus'})
 meshLoad('leaves').then(b=>{treeData=new Int16Array(b);postMessage({ready:'foliage'})}).catch(()=>{})
 await Promise.all(['detail','chun','qiu'].map(async n=>{decode(await meshLoad(n),n);postMessage({ready:n})}).concat([loadTex('print').then(im=>{putTex('print',im);postMessage({ready:'print'})})]))
}
if(typeof importScripts!=='undefined'){
 self.onmessage=async e=>{
  try{
   if(e.data.init){await initSoft();return}
   let {w,h,serial}=e.data
   if(!cv||cv.width!==w||cv.height!==h){cv=new OffscreenCanvas(w,h);ctx=cv.getContext('2d',{alpha:false})}
   const s=renderCPU(e.data)
   ctx.putImageData(new ImageData(new Uint8ClampedArray(s.buffer),w,h),0,0)
   const bitmap=cv.transferToImageBitmap()
   postMessage({bitmap,serial},[bitmap])
  }catch(ex){postMessage({error:ex.message})}
 }
}
