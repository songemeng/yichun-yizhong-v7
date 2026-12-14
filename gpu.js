const vHeader=`#version 300 es
precision highp float;
uniform mat3 frame;
uniform vec3 camera;
uniform vec2 aspect;
// 13.5 cm near plane. Keep the inverse in zAt in sync.
vec4 clip(vec3 p){
 return vec4(p.xy*aspect, p.z*1.0000112-.2700015,p.z);
}
`
const fHeader=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D skies;
uniform vec3 camera;
uniform float seconds;
out vec4 frag;
vec3 clouds(vec3 d){
 vec2 st=vec2(.2783+atan(d.x,d.y)*.15915494,.5-asin(clamp(d.z,-1.,1.))*.31830989);
 vec3 col=textureLod(skies,st,0.).rgb;
 float sun=max(0.,dot(d,normalize(vec3(-.91,-.87,.94))));
 col=mix(col,vec3(.92,.89,.81),.168*(1.-smoothstep(.01,.5,d.z)));
 return col*vec3(.99,1.,1.02)+vec3(.26,.19,.09)*pow(sun,14.)+vec3(1.,.91,.67)*pow(sun,980.);
}
vec3 haze(vec3 c,float d){
  float x=max(0.,d-12.);
  float t=min(1.,1.06*x/(x+1390.));
  return mix(c,vec3(.745,.793,.847),t);
}
`
const envVS=vHeader+`
out vec3 view;
void main(){
 vec2 t=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 gl_Position=vec4(t,.9999999,1.);
 view=vec3(t/aspect,1.)*frame;
}`
const envFS=fHeader+`
in vec3 view;
void main(){frag=vec4(clouds(normalize(view)),1.);}
`
const archVS=vHeader+`
layout(location=0) in vec3 position;
layout(location=1) in vec4 color;
layout(location=2) in vec2 surface;
layout(location=3) in vec2 coords;
uniform float held[89];
out vec3 world;
out vec3 lit;
out vec2 uv;
flat out int code;
void main(){
 vec3 p=position;
 code=int(surface.x+.1);lit=color.rgb*color.a*1.1333333;
 if(code==8){
   float a=held[clamp(int(surface.y+.2)-20,0,88)];
   p.z-=a*.012*clamp((137.98-p.x)*4.8,.0,1.);
   lit=mix(lit,vec3(1.,.71,.25),a*.92);
 }
 uv=coords;world=p;
 gl_Position=clip(frame*(p-camera));
}`
const archFS=fHeader+`
in vec3 world,lit;
in vec2 uv;
flat in int code;
uniform int room;
uniform highp sampler2D grove,stone,shade,prints,illum,surfaceTex,mirrorTex;
uniform float clipLevel;
uniform vec2 screenSize;
uniform bool mirrored;
uniform bool useMirror;
float hash2(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1069,.1275));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
vec3 dropped(vec2 uv, vec3 base, float cover, float dist){
 vec2 cell=floor(uv);
 float chance=hash2(cell+.328);
 if(chance>cover)return base;
 vec2 loc=fract(uv)-.22-.56*vec2(hash2(cell+317.23),hash2(cell-1.2));
 float angle=99.*chance;
 vec2 dir=vec2(cos(angle),sin(angle));
 vec2 v=vec2(dot(loc,dir),dot(loc,vec2(-dir.y,dir.x)))*mix(4.1,8.9,hash2(cell-19.4));
 float scale=max(0.,1.-abs(v.y));
 float leaf=abs(v.x)+.058*cos(30.*v.y)-(.55+.17*sin(11.*v.y)*sin(4.*v.y))*scale;
 float edge=.044+.032*dist;
 float mask=1.-smoothstep(-edge,edge,max(leaf,abs(v.y)-.89));
 vec3 pigment=mix(vec3(.59,.214,.071),vec3(.89,.62,.113),hash2(cell+71.18))*(.88+.15*step(.0,v.x)+.15*(1.-smoothstep(0.,.08,abs(v.x))));
 return mix(base*(1.-.44*(1.-smoothstep(.0,.54,max(leaf,abs(v.y)-.8)))),pigment,mask);
}
float noiseAt(vec2 t){return texture(stone,t).r;}
float lineAt(float u){
 return 1.-smoothstep(.0001,.006+fwidth(u)*.67,abs(u-round(u)));
}
void main(){
 vec3 p=world,view=p-camera;
 int spaceID=0;
 if(p.x>94.&&p.x<144.&&p.z<8.48&&p.y>63.39&&p.y<79.65 || p.z<8.48&&abs(p.x-129.)<8.32&&p.y>=79.65&&p.y<90.79)spaceID=1;
 if(p.z<8.45&&((abs(p.x-129.)<57.42&&p.y>75.39&&p.y<79.68)||(abs(abs(p.x-129.)-10.43)<1.5&&p.y>79.01&&p.y<83.38)))spaceID=1;
 if(p.x> -133.&&p.x< -93.&&p.z<12.38&&p.y>62.45&&p.y<75.55 || p.z<12.4&&abs(p.x+102.)<8.26&&p.y>=75.55&&p.y<84.6)spaceID=2;
 if(code==9)spaceID=p.x>0.?1:2;
 if(mirrored&&p.z<clipLevel+.024)discard;
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 float d=length(view);view/=max(.001,d);
 vec3 col=lit;
 if(code==2){
  vec2 a=(p.xy+vec2(1100.,p.z*1.12-479.))*vec2(.00042114,.00078125);
  vec3 leaf=texture(grove,a).rgb,branch=texture(grove,a*2.64+.37).rgb;
  float cut=noiseAt(vec2(p.x,p.y+p.z)*.0028);
  col=mix(leaf,branch,.24)*(.68+.42*cut);
  col=mix(col,vec3(.17,.25,.17),clamp((.347-cut)*1.45,.0,.52));
  float x=max(0.,d-45.); col=mix(col,vec3(.71,.78,.853),min(1.,1.21*x/(x+2140.)));
  frag=vec4(col,1.);return;
 }
 if(code==1 || code==5 || code==4){
   vec2 u=(p.xy+vec2(384.,34.))/vec2(640.,400.);
   float br=1.;
   if(all(greaterThan(u,vec2(0.))) && all(lessThan(u,vec2(1.))))br=texture(shade,u).r*1.03;
   col*=mix(vec3(.91,.996,1.15),vec3(1.),smoothstep(.48,.84,br));
   float noise=noiseAt(p.xy*.096);
   vec2 at=(p.xy-vec2(-20.,204.))*.025;
   if(all(greaterThan(at,vec2(0.)))&&all(lessThan(at,vec2(1.))))br*=texture(illum,at).b;
   if(code==5){
     col*=.72+.47*noiseAt(p.xy*.008);
     col=mix(col,vec3(.54,.41,.156),.25*smoothstep(.48,.68,noise));
     if(d<53.)col*=.71+.59*texture(surfaceTex,p.xy*.55).b;
   }else if(code==1 && d<183.){
     vec2 s=p.xy*((p.x< -46. && p.y>81.)?vec2(.2083333,.2):vec2(.30,.27));
     bool trail=(abs(p.x)<4.9 && p.y>68.&&p.y<246.);
     if(trail)s=p.xy*vec2(1.25,1.76);
     vec3 mat=texture(surfaceTex,p.xy*.195+.008*floor(s)).rgb;
     float gravel=texture(surfaceTex,p.xy*.74).b;
     vec2 dp=mat.rg-.5;
     float joints=max(lineAt(s.x),lineAt(s.y))*(1.-smoothstep(8.,trail?32.:82.,d));
     float piece=hash2(floor(s));
     col*=.923+piece*.129;
     col*=1.-.29*joints;
     col*=.763+.321*mat.b+.15*gravel-.095*dp.y-.109*dp.x;
     col+=pow(max(dot(normalize(vec3(dp*.41,1.)),normalize(normalize(vec3(-.91,-.87,.94))-view)),0.),32.)*.15;
     if(d<18.){
       float edge=trail?smoothstep(2.6,4.65,abs(p.x)):.05;
       float cover=.018+.35*edge+.052*smoothstep(.46,.64,noiseAt(p.xy*.074));
       col=mix(dropped(p.xy*3.6,col,cover,d),col,smoothstep(9.,18.,d));
     }
   }else if(code==4){
     vec2 q=p.xy+vec2(seconds*.1,0.);
     float w=noiseAt(q*.235)+.13*sin(length(p.xy-vec2(0,55))*28.-seconds*8.);
     col=mix(vec3(.137,.336,.36),vec3(.51,.76,.83),w)*(.76+.31*br);
     col+=.38*pow(clamp(w,0.,1.),6.);
   }
   if(code!=4){
    col*=br*(.857+noise*.295);
    col*=mix(vec3(.805,.95,1.107),vec3(1.035,1.,.943),smoothstep(.43,.98,br));
   }
 }else if(code==3){
   vec2 pane=vec2(abs(n.x)>.7?p.y:p.x,p.z);
   vec2 paneNoise=vec2(noiseAt(pane*.325),noiseAt(pane.yx*.083))-.5;
   vec3 r=reflect(view,normalize(n+vec3(paneNoise*.049,paneNoise.y*.024)));
   float glint=pow(1.-abs(dot(n,view)),4.);
   float angle=atan(r.y,r.x);
   float v=sin(9.*angle+2.6)*.026+sin(4.*angle)*.06;
   vec3 land=texture(grove,vec2(angle*.39,.69-r.z*1.54)).rgb*vec3(.64,.78,.81);
   vec3 refl=mix(land,clouds(r),smoothstep(.102+v,.124+v,r.z));
   float curtains=hash2(floor(pane*vec2(.442,.224)));
   col*=.64+.55*curtains;
   if(spaceID==0){
    col=mix(col,refl,.22+.32*glint);
    col*=.9+.10*noiseAt(vec2(1.,.05)*pane*.56);
    col+=vec3(1.,.85,.58)*min(.6,2.3*pow(max(0.,dot(r,normalize(vec3(-.91,-.87,.94)))),180.));
   }else col=mix(col,refl,.13+.2*glint);
 }else if(code==7){
   col=texture(prints,uv).rgb*(.915+.074*lit);
 }else if(code==9){
   vec3 fine=texture(surfaceTex,p.xy*.36).rgb;
   vec2 loc=spaceID==1?(p.xy-vec2(117.5,63.5))*.03125:vec2(.0,.5)+(p.xy-vec2(-130.,61.))*.05;
   bool activeTile=((spaceID==1&&abs(p.z-.59)<.08)||(spaceID==2&&abs(p.z-8.47)<.09))&&all(greaterThanEqual(loc,vec2(.0)))&&all(lessThan(loc,vec2(1.)));
   vec2 bake=activeTile?texture(illum,loc).rg:vec2(1.,0.);
   float grit=noiseAt(p.xy*.141);
   float joints=max(lineAt(p.x*1.28),lineAt(p.y*1.28));
   col*=(.826+.165*fine.b+.134*grit)*(1.-joints*.113);
   float ao=mix(.42,1.,pow(bake.r,.54));
   if(spaceID==2)ao=pow(ao,.78);
   float shine=pow(1.-abs(view.z),3.);
   if(useMirror && !mirrored && abs(p.z-clipLevel)<.094){
     vec2 q=gl_FragCoord.xy/screenSize;q.y=1.-q.y;
     q+=(fine.rg-.5)*vec2(.003,.004)+.002*(grit-.5);
     vec3 reflection=texture(mirrorTex,q).rgb*.32;
     vec2 off=vec2(.002,.005)*clamp(d*.14,.55,1.8);
     reflection+=.17*(texture(mirrorTex,q+off).rgb+texture(mirrorTex,q-off).rgb+texture(mirrorTex,q+vec2(-off.x,off.y)).rgb+texture(mirrorTex,q+vec2(off.x,-off.y)).rgb);
     float brightness=dot(reflection,vec3(.22,.64,.14));
     float amount=(spaceID==1?.237:.12)+.21*shine;
     col=mix(col,reflection,amount*(1.-joints*.42));
     col+=reflection*pow(brightness,5.)*.217;
   }
   col*=ao;
   col+=vec3(.235,.158,.069)*bake.g*ao;
   col*=mix(vec3(.905,.949,1.036),vec3(1.106,1.045,.974),smoothstep(.17,.82,bake.g));
 }else if(code==10){
   col*=.99+.14*sin(14.*p.x+p.y+p.z*3.);
   col+=pow(clamp(1.-abs(dot(n,view)),0.,1.),6.)*.14;
 }else if(code==6){
   col*=.885+.099*sin(p.z*13.-seconds*6.);
 }else if(code==0){
   vec2 a=abs(n.z)>.7?p.xy:vec2(abs(n.x)>.66?p.y:p.x,p.z);
   float sc=noiseAt(a*.151);
   col*=.931+.126*sc;
   if(d<28.)col*=.941+.118*texture(surfaceTex,a*.297).b;
   if(spaceID!=0){
    float b=spaceID==1?63.7:61.6;
    float side=max(0.,p.y-b);
    float skyLight=exp(-side*.25);
    float beam=1.-smoothstep(.71,1.03,abs(fract((p.x-.42*side)*.3125)-.5)*2.);
    col*=mix(vec3(.886,.927,.993),vec3(1.25,1.169,1.025),skyLight*(.54+.46*beam));
    if(spaceID==2&&p.z>8.6&&p.z<9.47&&lit.r>lit.b+.12&&abs(n.z)>.6){
     float wood=noiseAt(vec2(p.x*1.7,p.y*.22));
     col*=.79+.35*wood;
    }
   }
   if(spaceID==0 && p.z>1. && p.z<18. && max(max(col.r,col.b),col.g)>.5 && abs(n.z)<.04){
     vec2 tile=a*vec2(1.283,1.56);
     col*=(.95+.08*hash2(floor(tile)))*(1.-.136*max(lineAt(tile.x),lineAt(tile.y))*(1.-smoothstep(18.,70.,d)));
   }
 }
 frag=vec4(haze(col,d),1.);
}`
const treeVS=vHeader+`
layout(location=0) in vec4 scene;
layout(location=1) in vec4 tint;
uniform float seconds;
out vec2 uv;
uniform int omit[12];
out vec3 ink;
out float dist;
void main(){
 for(int i=0;i<12;i++)if(gl_InstanceID==omit[i]){gl_Position=vec4(3.,3.,2.,1.);return;}
 int k=gl_VertexID;
 vec2 q=vec2(float(k&1),float((k&2)/2));
 vec3 pt=frame*(scene.xyz-camera);
 vec2 size=vec2(1.+.07*clamp(frame[2][2]*-1.,0.,1.),1.-.24*clamp(frame[2][2]*-1.,0.,1.));
 float sway=.006*sin(seconds*1.7+scene.x*.42+scene.y)*q.y*q.y;
 pt.xy+=scene.w*1.14*size*vec2(q.x-.5+sway,q.y-(.495-.124*clamp(-frame[2][2],0.,1.)));
 uv=(vec2(mod(tint.w,6.),floor(tint.w/6.))+vec2(q.x,1.-q.y)*.997+.0015)/vec2(6.,4.);
 ink=tint.rgb;dist=pt.z;
 gl_Position=clip(pt);
}`
const treeFS=fHeader+`
uniform highp sampler2D branches;
in vec2 uv;
in vec3 ink;
in float dist;
void main(){
 vec4 leaf=texture(branches,uv,-.84);
 if(leaf.a<.365)discard;
 vec3 c=leaf.rgb*ink;
 c*=.88+.12*clamp((.99-fract(uv.y*4.))+.5,0.,1.);
 c=mix(vec3(dot(c,vec3(.27,.65,.08))),c,.872);
 c+=vec3(.014,.018,.025);
 if(leaf.r<.193 && abs(leaf.r-leaf.g)<.019)c=vec3(.248,.196,.15);
 frag=vec4(haze(c+vec3(.0,.0,.017),dist),1.);
}`
const twigVS=vHeader+`
layout(location=0) in vec4 tip;
uniform vec4 root;
uniform vec3 pigment;
uniform float focal,seconds;
out vec3 tone;
out vec2 orientation;
out float distanceToEye;
flat out int wood;
void main(){
 vec3 q=tip.xyz/8192.;
 float radius=floor(abs(tip.w)/256.)/6300.;
 float energy=mod(abs(tip.w),256.)/109.;
 wood=tip.w<0.?1:0;
 float seed=dot(q,vec3(37.1,67.91,75.43));
 float a=seed*3.24;
 orientation=vec2(cos(a),sin(a));
 vec3 p=root.xyz+root.w*q;
 float bend=.003*sin(seconds*1.04+root.x*2.+.82*p.y)+.00157*sin(seconds*1.34+seed*.12);
 p.x+=root.w*q.z*q.z*bend*(wood==1?.67:1.);
 vec3 v=frame*(p-camera);
 gl_Position=clip(v);
 float size=radius*focal*root.w/max(.047,v.z);
 gl_PointSize=clamp(size*(wood==1?2.65:3.5),1.26,103.);
 distanceToEye=v.z;
 if(wood==1){
   tone=vec3(.32,.258,.198)*energy*(.81+.21*q.z+.16*cos(seed));
 }else{
   float sunlight=clamp(.67*q.z-.40*q.x-.49*q.y+.28,.2,1.18);
   float variation=sin(seed*819.256);
   vec3 edge=pigment*vec3(1.03,.964,.86)+vec3(.026,.012,.0);
   tone=edge*(.65+.35*sunlight)*energy*(1.0+variation*.102);
   tone+=vec3(.018,.03,.048)*max(0.,1.-energy);
 }
}`
const twigFS=fHeader+`
in vec3 tone;
in vec2 orientation;
in float distanceToEye;
flat in int wood;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 vec2 v=vec2(dot(q,orientation),dot(q,vec2(-orientation.y,orientation.x)));
 vec3 c=tone;
 if(wood==1){
  if(dot(q,q)>1.)discard;
  c*=1.-.28*abs(q.x);
 }else{
  float rib=abs(v.x);
  float lobe=max(0.,1.-abs(v.y));
  float width=(.54+.162*sin(15.*v.y)*sin(6.*v.y)-.041*cos(43.*v.y))*sqrt(lobe);
  if(rib>width||lobe<.0001)discard;
  c*=.83+.11*sign(v.x)+.14*lobe;
  c+=vec3(.095,.071,.023)*(1.-smoothstep(.005,.035,rib));
 }
 frag=vec4(haze(c,distanceToEye),1.);
}`
const driftVS=vHeader+`
uniform float seconds,focal;
uniform vec4 root;
out vec2 tilt;
out vec3 tintOut;
out float aspectY;
float seed(float f){return fract(sin(f)*15183.103);}
void main(){
 float index=float(gl_VertexID)+floor(dot(root.xy,vec2(17.,83.)));
 float speed=.074+seed(index+7.1)*.08;
 float t=fract(seed(index)+seconds*speed);
 float x=seed(index+2.)-.5,y=seed(index+3.)-.5;
 float phase=seconds*2.42+index*6.459;
 float h=root.w*(.58+.36*seed(index*3.));
 vec3 p=vec3(root.xy+vec2(x,y)*root.w*.65,.16+h*(1.-t));
 p.xy+=vec2(sin(phase)*.255+1.26*t,cos(phase*.79)*.215+.66*t);
 vec3 v=frame*(p-camera);
 float angle=phase*.75+sin(seconds*3.+index);
 tilt=vec2(sin(angle),cos(angle));
 aspectY=.24+.76*abs(cos(phase*.86));
 tintOut=mix(vec3(.675,.214,.041),vec3(.983,.76,.166),seed(index+1.3))*(.78+.2*aspectY);
 gl_Position=clip(v);
 float size=focal*(.078+.085*seed(index+221.))/max(.01,v.z);
 gl_PointSize=clamp(size*smoothstep(0.,.085,1.-t),1.,30.);
 if(v.z<.85||size<1.41)gl_Position=vec4(3.,3.,2.,1.);
}`
const driftFS=fHeader+`
in vec2 tilt;
in float aspectY;
in vec3 tintOut;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 vec2 v=vec2(dot(tilt,q)/aspectY,dot(vec2(-tilt.y,tilt.x),q));
 float w=.52+.13*cos(11.*v.y)+.094*sin(19.*v.y);
 if(abs(v.x)>w*sqrt(max(.0,1.-abs(v.y)))||abs(v.y)>.998)discard;
 frag=vec4(tintOut*(.94+.145*v.x),1.);
}`
const finishVS=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,.0,1.);
}`
const finishFS=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D beauty,zTex;
uniform vec2 invSize;
uniform vec3 sunScreen;
uniform float indoorLight;
uniform int level;
in vec2 uv;
out vec4 frag;
float luma(vec3 c){return dot(c,vec3(.236,.682,.082));}
float zAt(vec2 q){return .13500075/max(.0000056,1.0000056-texture(zTex,q).r);}
vec3 color(vec2 p){return texture(beauty,p).rgb;}
float dither(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float horizon(float a,float radius){
 return smoothstep(.01,.28,a/radius)*(1.-smoothstep(.38,1.8,a/radius));
}
void main(){
 vec2 x=vec2(invSize.x,0.),y=vec2(0.,invSize.y);
 vec3 base=color(uv),up=color(uv+y),down=color(uv-y),l=color(uv-x),r=color(uv+x);
 float mn=min(min(luma(l),luma(r)),min(luma(up),luma(down)));
 float mx=max(max(luma(l),luma(r)),max(luma(up),luma(down)));
 float hi=smoothstep(.069,.37,mx-mn);
 vec3 result=mix(base,(base*3.+up+down+l+r)/7.,.73*hi);
 float z=zAt(uv),grain=dither(gl_FragCoord.xy);
 vec3 bloom=vec3(.0);
 if(level>0){
  // Compare opposite taps in pairs to avoid shading tilted, unoccluded planes.
  float obscurance=0.;
  float rad=clamp(.175+.022*z,.175,1.51);
  float extent=clamp(rad/max(.03,z)*.56/invSize.y,2.5,41.);
  float theta=grain*2.2;
  vec2 axis=vec2(cos(theta),sin(theta));
  float steps=level==1?3.:5.;
  for(int i=0;i<5;i++){
    if(float(i)>=steps)break;
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
    float t=(float(i)+.52)/steps;
    vec2 off=axis*invSize;
    if(z<93.){
      vec2 delta=off*(1.51+extent*t*t);
      float a=z-zAt(uv+delta),b=z-zAt(uv-delta);
      float h=max(horizon(a,rad),horizon(b,rad));
      obscurance+=h*smoothstep(.012,.18,abs(a+b)/rad);
    }
    if(level>1){
      vec3 g=color(uv+off*(t*t*18.+1.));
      bloom+=g*smoothstep(.769,1.,luma(g));
    }
  }
  result*=1.-obscurance/steps*mix(.34,.46,indoorLight);
  result+=bloom*mix(.013,.022,indoorLight);
 }
 float lum=luma(result);
 vec3 c=mix(vec3(lum),result,mix(.882,.928,indoorLight));
 c+=vec3(.057,.019,-.026)*lum*(1.-.45*lum);
 c+=vec3(-.009,.003,.023)*max(.0,1.-lum*1.7);
 c=clamp((c-.46)*1.071+.453,vec3(.0),vec3(1.21));
 c-=max(vec3(.0),c-.77)*max(vec3(.0),c-.77)*1.21;
 if(indoorLight<.999 && sunScreen.z>.01){
   vec2 offset=(sunScreen.xy-uv)*vec2(invSize.y/invSize.x,1.);
   float disc=max(.0,1.-length(offset)*.88);
   float glow=disc*disc*disc;
   float sky=0.;
   for(int j=0;j<6;j++){
    vec2 t=mix(uv,sunScreen.xy,(float(j)+grain)*.164);
    sky+=smoothstep(.74,.98,luma(color(t)))*smoothstep(27.,215.,zAt(t));
   }
   c+=vec3(1.,.762,.431)*glow*sky*.036*(1.-indoorLight);
 }
 vec2 v=uv*2.-1.;
 c*=1.-.048*dot(v,v);
 c+=.013*(grain-.5);
 frag=vec4(c,1.);
}`

class CampusGL{
 constructor(gl){
  this.gl=gl;this.start=performance.now();this.multi=gl.getExtension('WEBGL_multi_draw')
  this.first=new Int32Array(9000);this.counts=new Int32Array(9000);
  this.env=this.compile(envVS,envFS);this.arch=this.compile(archVS,archFS);this.pine=this.compile(treeVS,treeFS)
  this.twig=this.compile(twigVS,twigFS)
  this.drift=this.compile(driftVS,driftFS)
  this.finish=this.compile(finishVS,finishFS)
  this.aniso=gl.getExtension('EXT_texture_filter_anisotropic')
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.7,.79,.85,1)
  this.imgs=['skies','grove','stone','shade','prints','branches','illum','surfaceTex']
  this.placeholders=[];this.imgs.forEach((_,i)=>{
    gl.activeTexture(gl.TEXTURE0+i);let dummy=gl.createTexture();this.placeholders[i]=dummy;gl.bindTexture(gl.TEXTURE_2D,dummy)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(i===6?[255,0,255,255]:i===7?[128,128,128,255]:[204,205,204,255]))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  })
 }
 compile(vert,frag){
  let gl=this.gl,program=gl.createProgram()
  for(let [type,src]of[[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   let shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  let u={}
  for(let name of ['camera','frame','aspect','held[0]','room','seconds','skies','grove','stone','shade','prints','branches','illum','surfaceTex','omit[0]','root','pigment','focal','mirrorTex','clipLevel','mirrored','useMirror','screenSize','invSize','sunScreen','beauty','zTex','level','indoorLight'])u[name]=gl.getUniformLocation(program,name)
  return {program,u}
 }
 texture(i,im){
  let gl=this.gl
  gl.activeTexture(gl.TEXTURE0+i)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
  im.close()
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  for(let c of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,c,i===1?gl.MIRRORED_REPEAT:[0,2,7].includes(i)?gl.REPEAT:gl.CLAMP_TO_EDGE)
  if(this.aniso&&(i===4||i===7))gl.texParameterf(gl.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)
 }
 array(array){
  const g=this.gl,v=g.createVertexArray(),b=g.createBuffer()
  g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,array,g.STATIC_DRAW)
  return v
 }
 add(n,buf){
  let g=this.gl,d=decode(buf,n)
  d.vao=this.array(d.f);d.f=d.u=null
  for(let [i,size,type,norm,off] of [[0,3,g.FLOAT,false,0],[1,4,g.UNSIGNED_BYTE,true,12],[2,2,g.UNSIGNED_BYTE,false,16],[3,2,g.UNSIGNED_SHORT,true,20]]){
   g.enableVertexAttribArray(i);g.vertexAttribPointer(i,size,type,norm,24,off)
  }
  g.bindVertexArray(null)
 }
 forest(buf){
  let t=this.layout=campusTrees(buf),g=this.gl,arr=new Float32Array(t.length*8)
  for(let i=0;i<t.length;i++){
   let {x,y,z,h,rgb,id}=t[i]
   arr.set([x,y,z,h,(rgb&255)/126,((rgb>>8)&255)/126,(rgb>>16)/126,id],8*i)
  }
  this.trees=this.array(arr);this.treeCount=t.length
  for(let i=0;i<2;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,32,16*i);g.vertexAttribDivisor(i,1)}
  g.bindVertexArray(null)
 }
 async load(ready){
  await Promise.all(['sky','maple','stone','sun',null,'needles','illum'].map((n,i)=>n?loadTex(n).then(im=>this.texture(i,im)):null).concat([meshLoad('campus').then(b=>this.add('campus',b)),fetch('trees.pack').then(r=>r.arrayBuffer()).then(b=>this.forest(b))]))
  ready('campus')
  meshLoad('leaves').then(buf=>{
   const g=this.gl;this.leaves=this.array(new Int16Array(buf))
   g.enableVertexAttribArray(0);g.vertexAttribPointer(0,4,g.SHORT,false,8,0);g.bindVertexArray(null)
   ready('foliage')
  }).catch(()=>{})
  loadTex('surface').then(im=>{this.texture(7,im);ready('surfaces')}).catch(()=>{})
  // Upload the large scene buffers in stages so transient decoded copies don't coexist on mobile.
  const print=loadTex('print').then(im=>{this.texture(4,im);ready('print')})
  const details=meshLoad('detail')
  const atrium=meshLoad('chun')
  const classroom=meshLoad('qiu')
  for(const [n,p] of [['detail',details],['chun',atrium],['qiu',classroom]]){
    this.add(n,await p);ready(n)
    await new Promise(done=>setTimeout(done,24))
  }
  await print
 }
 use(a,m){
  let g=this.gl,u=a.u
  g.useProgram(a.program)
  g.uniformMatrix3fv(u.frame,false,[m.rx,m.ux,m.fx,m.ry,m.uy,m.fy,0,m.uz,m.fz])
  g.uniform3f(u.camera,m.x,m.y,m.z);g.uniform2f(u.aspect,m.k/m.sx,m.k/m.sy)
  g.uniform1f(u.seconds,this.time)
  this.imgs.forEach((n,i)=>g.uniform1i(u[n],i))
  return u
 }
 target(w,h,old){
  if(old&&old.w===w&&old.h===h)return old
  const g=this.gl
  if(old){g.deleteFramebuffer(old.fbo);g.deleteTexture(old.c);g.deleteTexture(old.z)}
  const fbo=g.createFramebuffer()
  g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.activeTexture(g.TEXTURE0+11)
  function alloc(fmt,point,filt){
    let tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex)
    g.texStorage2D(g.TEXTURE_2D,1,fmt,w,h)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filt)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filt)
    for(let p of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,p,g.CLAMP_TO_EDGE)
    g.framebufferTexture2D(g.FRAMEBUFFER,point,g.TEXTURE_2D,tex,0)
    return tex
  }
  const c=alloc(g.RGBA8,g.COLOR_ATTACHMENT0,g.LINEAR),z=alloc(g.DEPTH_COMPONENT24,g.DEPTH_ATTACHMENT,g.NEAREST)
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('帧缓冲未就绪')
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  return {w,h,c,z,fbo}
 }
 bind(index,tex){
  const g=this.gl
  g.activeTexture(g.TEXTURE0+index);g.bindTexture(g.TEXTURE_2D,tex)
 }
 draw({cam,w,h,zone,pressed,fast,fine,lite,reduceMotion}){
  const g=this.gl,m=basis(cam,w,h)
  this.windOn=!reduceMotion;this.time=reduceMotion?0:(performance.now()-this.start)*.001
  const floor=reflectedFloor(cam)
  const [x,y,eyeH]=cam
  const closeHall=(Math.abs(x-129)<20&&y>54&&y<100)||(Math.abs(x+102)<12&&y>53&&y<89)
  const reflect=!!(zone||closeHall&&eyeH<3.55)&&!lite&&cam[4]<35
  this.bind(8,this.placeholders[2]);this.bind(9,this.placeholders[2]);this.bind(10,this.placeholders[2])
  if(reflect){
   let a=[...cam];a[2]=2*floor-a[2];a[4]=-a[4]
   let ratio=Math.min(.6,Math.sqrt((fast?121000:315000)/(w*h)))
   let rw=Math.max(2,Math.round(w*ratio)),rh=Math.max(2,Math.round(h*ratio))
   this.mirror=this.target(rw,rh,this.mirror)
   this.scene(basis(a,rw,rh),this.mirror,zone,pressed,true,floor,false,true)
   this.bind(8,this.mirror.c)
  }
  this.beauty=this.target(w,h,this.beauty)
  this.scene(m,this.beauty,zone,pressed,false,floor,reflect,lite)
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  g.viewport(0,0,w,h);g.disable(g.DEPTH_TEST)
  this.bind(9,this.beauty.c);this.bind(10,this.beauty.z)
  const {program,u}=this.finish
  g.useProgram(program)
  g.uniform1i(u.beauty,9);g.uniform1i(u.zTex,10)
  g.uniform2f(u.invSize,1/w,1/h)
  // Adapt exposure through the vestibule over several metres.
  const daylight=x>0?Math.min(y-63.35,90.82-y):y-62.27
  const exposure=closeHall?clamp(.5+daylight*.17,0,1):+!!zone
  g.uniform1f(u.indoorLight,exposure);g.uniform1i(u.level,lite?0:fast&&!fine?1:2)
  let [sx,sy,d]=proj(m,m.x-91,m.y-87,m.z+94)
  g.uniform3f(u.sunScreen,sx/w,1-sy/h,d)
  g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3)
  g.enable(g.DEPTH_TEST)
 }
 scene(m,buffer,zone,pressed,mirror,floor,reflection,lite){
  const g=this.gl
  g.bindFramebuffer(g.FRAMEBUFFER,buffer.fbo)
  g.viewport(0,0,buffer.w,buffer.h)
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  this.use(this.env,m);g.bindVertexArray(null);g.depthMask(false);g.drawArrays(g.TRIANGLES,0,3);g.depthMask(true)
  let u=this.use(this.arch,m)
  g.uniform1i(u.mirrorTex,8)
  g.uniform1i(u.mirrored,+mirror);g.uniform1i(u.useMirror,+reflection)
  g.uniform2f(u.screenSize,buffer.w,buffer.h);g.uniform1f(u.clipLevel,floor)
  g.uniform1i(u.room,zone);g.uniform1fv(u['held[0]'],pressed.subarray(20,109))
  const list=visible(m,zone,mirror||lite,false)
  for(let n of ['chun','qiu','detail','campus']){
   if(!assets[n])continue
   g.bindVertexArray(assets[n].vao)
   let j=0
   for(let b of list){
    if(b.name!==n)continue
    if(mirror&&b.z+b.r<floor)continue
    if(j>0&&this.first[j-1]+this.counts[j-1]===b.first){this.counts[j-1]+=b.count;continue}
    this.first[j]=b.first;this.counts[j++]=b.count
   }
   if(j&&this.multi)this.multi.multiDrawArraysWEBGL(g.TRIANGLES,this.first,0,this.counts,0,j)
   else for(let i=0;i<j;i++)g.drawArrays(g.TRIANGLES,this.first[i],this.counts[i])
  }
  const near=!this.leaves?[]:closestTrees(this.layout,m,lite)
  let omit=new Int32Array(12).fill(-1)
  near.forEach((o,i)=>omit[i]=o.i)
  u=this.use(this.pine,m);g.uniform1iv(u['omit[0]'],omit)
  g.bindVertexArray(this.trees);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,this.treeCount)
  if(near.length){
   u=this.use(this.twig,m);g.bindVertexArray(this.leaves)
   g.uniform1f(u.focal,m.k)
   for(let {t} of near){
    g.uniform4f(u.root,t.x,t.y,.07,t.h)
    g.uniform3f(u.pigment,(t.rgb&255)/255,((t.rgb>>8)&255)/255,(t.rgb>>16)/255)
    let [,a,b]=branchSet(t.id)
    g.drawArrays(g.POINTS,a,b)
   }
   if(this.windOn){
    g.bindVertexArray(null);u=this.use(this.drift,m)
    g.uniform1f(u.focal,m.k)
    for(let {t} of near)if(t.id>=8&&t.h>3.2){
     g.uniform4f(u.root,t.x,t.y,.07,t.h)
     g.drawArrays(g.POINTS,0,Math.min(22,Math.round(t.h*1.48)))
    }
   }
  }
  g.bindVertexArray(null)
 }
}
