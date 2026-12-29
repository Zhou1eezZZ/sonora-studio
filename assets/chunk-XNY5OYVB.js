var Te={codec:"mp4a.40.2",sampleRate:44100,numberOfChannels:2,bitrate:192e3},Y={wide:[1280,720],portrait:[720,1280],square:[960,960],full:[1920,1080]};function Ee(t){let[e,o]=Y[t]||Y.wide;return{codec:t==="full"?"avc1.420028":"avc1.42001f",width:e,height:o,bitrate:t==="full"?102e5:56e5,framerate:30,avc:{format:"avc"},latencyMode:"quality"}}async function ke(){if(!globalThis.VideoEncoder||!globalThis.AudioEncoder||!globalThis.AudioData||!globalThis.VideoFrame)return[];try{return(await AudioEncoder.isConfigSupported(Te)).supported?(await Promise.all(Object.keys(Y).map(async e=>{try{return(await VideoEncoder.isConfigSupported(Ee(e))).supported?e:null}catch{return null}}))).filter(Boolean):[]}catch{return[]}}var Ae,Pe=()=>Ae??=ke();var R=(t,e=0,o=1)=>Math.min(o,Math.max(e,t)),H=(t,e,o,i,f)=>t+(e-t)*-Math.expm1(-o/(e>t?i:f)),De=[{id:"halo",name:"星环",color:0},{id:"ridge",name:"潮汐",color:1},{id:"warp",name:"跃迁",color:2},{id:"bloom",name:"绽放",color:3},{id:"swarm",name:"银河",color:4}],Ne=[["极光","#20f4e9","#4771ff","#e585ff"],["日落","#ffb258","#ff4877","#9358ff"],["激光","#b2ff5c","#0de8bf","#519bff"],["珊瑚","#ffd98e","#ff7b91","#e13eb0"],["星云","#60b9ff","#8751ff","#ff8cc8"],["月白","#f1fbff","#a2bbd5","#7082ac"]],Be=t=>t.slice(1).match(/../g).map(e=>parseInt(e,16)/255);function Le(){let t=new Uint8Array(9216),e=new Float32Array(4),o=new Int32Array(129),i=new Float32Array(128),f=0,v=0,h=-1/0,u=0,y=0,g=0;function x(){t.fill(0),i.fill(0),e.fill(0),h=-1/0,u=y=g=0}function r(a,s,l,c){let n=a?.spectrum,p=n?.length||0,d=(a?.analyser?.context?.sampleRate||48e3)/(2*(p||1024));if(d!==f||p!==v){v=p,f=d;for(let m=0;m<=128;m++)o[m]=Math.max(0,Math.min(p-1,Math.round(32*Math.pow(500,m/128)/d)))}s=R(s,1/300,.1),l-h>=1/30-1e-6&&(t.copyWithin(128,0,9088),h=l);let w=0,T=0,M=0;for(let m=0;m<128;m++){let A=o[m],S=Math.max(A+1,o[m+1]),F=0;if(p)for(let b=A;b<S;b++){let P=(n[b]||0)/255;F+=P*P}let j=R(Math.sqrt(F/(S-A))*c),z=Math.pow(j,1.65);m<33?w+=z*z:m<85?T+=z*z:M+=z*z,i[m]=H(i[m],z,s,.027,.18),t[m]=Math.round(i[m]*255)}let E=R(Math.sqrt(w/33)*1.15),_=R(Math.sqrt(T/52)*1.35),D=R(Math.sqrt(M/43)*1.9),N=R((Number(a?.peak)||0)*c);g-=s,E>.13&&E-u>.085&&g<=0?(y=R((E-u)*2.6),g=.14):y*=Math.exp(-8.5*s),u=H(u,E,s,.23,.38);let q=[E,_,D,N];for(let m=0;m<4;m++)e[m]=H(e[m],q[m],s,.035,.23);return y}return{data:t,levels:e,reset:x,sample:r}}var Z=`#version 300 es
precision highp float;
precision highp int;
const float PI=3.14159265;
const float TAU=6.28318531;
uniform vec2 size;
uniform vec4 view;
uniform vec3 a;
uniform vec3 b;
uniform vec3 c;
uniform vec4 bands;
uniform float t;
uniform float hit;
uniform float zoom;
uniform int scene;
uniform sampler2D music;
float sat(float x){return clamp(x,0.,1.);}
float hash(float x){
  x=fract(x*.1031);
  x*=x+33.33;
  return fract(x*(x+x));
}
vec2 unit(float x){return vec2(cos(x),sin(x));}
mat2 rot(float x){vec2 v=unit(x);return mat2(v.x,v.y,-v.y,v.x);}
vec3 paint(float k){
  k=fract(k)*3.;
  if(k<1.)return mix(a,b,smoothstep(0.,1.,k));
  if(k<2.)return mix(b,c,smoothstep(1.,2.,k));
  return mix(c,a,smoothstep(2.,3.,k));
}
vec2 ratio(){return size/min(size.x,size.y);}
vec2 plane(vec2 uv){return ((uv-.5)*2.*ratio()-vec2(0.,view.w))/zoom;}
float bin(float f){return texture(music,vec2(.004+.992*sat(f),.004)).r;}
`,K=Z+`
layout(location=0) in float serial;
`,G=`#version 300 es
layout(location=0) in highp float serial;
out vec2 uv;
void main(){
  uv=vec2(float((int(serial)<<1)&2),float(int(serial)&2));
  gl_Position=vec4(uv*2.-1.,0,1);
}
`,te=Z+`
in vec2 uv;
out vec4 frag;
float hash2(vec2 x){
 vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
}
float dust(vec2 p){
 float r=noise(p)*.5;
 p=mat2(1.6,-1.2,1.2,1.6)*p;
 r+=noise(p)*.28;
 p=mat2(1.6,-1.2,1.2,1.6)*p;
 return r+noise(p)*.14;
}
vec3 horizon(vec2 p){
  p.y+=.006*sin(p.x*2.+t*.07);
  vec2 d=p-vec2(view.x*.17,.255+.04*view.y);
  float r=length(d), s=.33+.012*bands.x;
  float h=abs(p.y-.07);
  vec3 col=c*.18*exp(-h*3.) + b*.25*exp(-h*8.);
  float ring=abs(r-s);
  float sun=1.-smoothstep(-.002,.002,r-s);
  float stripe=(1.-smoothstep(-.32,.18,d.y));
  float gap=abs(fract(d.y*23.+t*.04)-.5)*2.;
  sun*=smoothstep(.68*stripe-.078,.68*stripe-.018,gap);
  col+=a*(.25*exp(-ring*13.)+.5*exp(-ring*100.));
  col+=sun*mix(b,a,smoothstep(-.24,.19,d.y))*(.65+.15*bands.y);
  col+=a*.35*exp(-abs(p.y-.038)*32.);
  return col;
}
vec3 tunnel(vec2 p){
  // Perspective rings expand towards the viewer. A curved centreline
  // and indexed strips produce parallax without translating a flat image.
  float rad=length(p);
  p-=vec2(.18*sin(t*.39)+.28*view.x,.12*cos(t*.49)+.2*view.y)/(1.+rad);
  float radius=max(length(p),.0001);
  float angle=atan(p.y,p.x) + t*.035 + .2*log(radius) + view.x*.3;
  float sides=8.;
  float theta=TAU/sides;
  float cone=radius*cos(mod(angle+theta*.5,theta)-theta*.5);
  float axial=log(cone)*3.0-t*1.1;
  float row=floor(axial);
  float d=fract(axial);
  float group=angle/TAU*8.;
  float az=fract(group);
  float key=hash(mod(floor(group),8.)+row*8.);
  vec3 rail=paint(key*.72+.18+t*.02);
  vec3 second=paint(row*.051+t*.012);
  float energy=bin(key);
  float dash=smoothstep(.028,.044,az)*smoothstep(.028,.044,1.-az);
  float edge=abs(az-.5);
  float neon=exp(-edge*130.)+.14*exp(-edge*17.);
  float cut=abs(d-.28);
  float frame=exp(-cut*86.)+.16*exp(-cut*17.);
  float width=.07+.13*energy;
  float block=(1.-smoothstep(width,width+.01,edge))*step(.51,key)*(1.-smoothstep(.15,.16,d));
  float far=1.-smoothstep(1.2,3.1,radius);
  float rails=neon*(.6+.4*cos(row*2.3))*(.35+energy);
  vec3 col=rail*(.018+.15*block+rails)+second*frame*dash*(.22+energy+.2*hit);
  float seam=abs(fract(group*4.)-.5);
  float strobe=(1.-smoothstep(.0,.14,abs(d-.71))) * exp(-seam*34.);
  col+=rail*strobe*energy*.7;
  col*=smoothstep(.036,.48,radius)*far;
  col+=b*.24*exp(-radius*6.)+a*.72*exp(-radius*42.);
  return col;
}
void main(){
 vec2 p=plane(uv);
 float r=length(p);
 vec2 drifting=rot(t*.015)*p*1.65+vec2(t*.012,4.);
 float cloud=dust(drifting);
 vec3 col=vec3(.004,.005,.013) + mix(c,a,sat(.53+uv.x-uv.y))*(.004+.04*cloud*cloud);
 if(scene==1) col+=horizon(p);
 else if(scene==2) col+=tunnel(p);
 else {
   vec2 u=rot(t*.045)*p;
   vec3 aura=mix(b,a,sat(.5+.45*u.y-.19*u.x));
   float haze=exp(-r*r*1.7);
   col+=aura*(.045+.084*cloud)*haze*(.58+.48*bands.y);
   col+=c*.017*exp(-abs(u.y*.78+u.x*.45+cloud*.64)*3.);
   if(scene==0)col*=.56+.44*smoothstep(.18,.7,r);
   if(scene==4){
     vec2 q=rot(-.28-.26*view.x)*p;
     float coreR=length(q*vec2(.65,1.45));
     col+=a*(.20*exp(-coreR*7.2)+.97*exp(-coreR*26.));
     col+=mix(a,c,.6)*.52*exp(-abs(q.y)*110.)*exp(-abs(q.x)*2.);
   }
 }
 frag=vec4(col,1.);
}`,oe=K+`
out vec4 color;
flat out float sparkle;
uniform int layer;
uniform float samples;
void main(){
 float k=serial;
 float p=hash(k+3.202),q=hash(k*1.71+31.1),h=hash(k*.889+2.19);
 float flip=hash(k*3.6);
 float lum=fract(.55*p+q+.51);
 vec2 xy;
 float pixel=clamp(min(size.x,size.y)/760.,.8,2.5);
 vec3 light;
 float d=1., radius=1.;
 sparkle=0.;
 if(layer==0){
   float depth=.15+.8*h;
   vec2 pos=fract(vec2(p,q)+vec2(t*.0018,t*.0031)*depth);
   xy=(pos-.5)*2.*ratio();
   xy+=view.xy*.06*depth;
   xy=rot(.07*sin(t*.06))*xy;
   float bright=(.5+.5*sin(h*97.+t*1.9));
   light=mix(paint(flip),vec3(.8,.9,1.),.4)*(.11+.25*bright+.32*bands.z);
   radius=(.9+pow(h,6.)*3.4)*pixel;
   if(h>.988){sparkle=1.;radius*=2.8;light*=1.7;}
   if(scene==1)light*=smoothstep(.07,.42,xy.y);
   if(scene==2)light*=.21;
 }else if(layer==1){
   // Differential rotation: the inner arms travel further per second.
   float rad=.045+pow(q,1.04)*1.45;
   float slope=(p+flip+h-1.5);
   float mass=.11*bands.x;
   float turn=.68*sin(.36*t+rad*1.3)+(mass+.62)/pow(.33+rad,.94);
   float phi=mod(k,3.)*TAU/3.+log(rad)*2.7+turn+t*.15+1.03*slope;
   rad*=1.+.11*slope+.04*sin(phi*3.+t);
   float e=bin(q);
   vec3 z=vec3(rad*unit(phi),(h+flip-p-.5)*.088*(.38+q)+.055*cos(3.*phi+rad*2.+t*.56)+.05*e);
   z.xy=rot(view.x*.75)*z.xy;
   z.yz=rot(.89+.63*view.y+.12*cos(t*.14))*z.yz;
   z.xy=rot(.28+.26*view.x)*z.xy;
   d=3.25/(3.25-z.z);xy=z.xy*d;
   light=paint(q*.76+.18*h+t*.016)*(.42+e*.64+.15*bands.z)*(.28+.80*flip);
   radius=clamp(pixel*(1.03+1.93*p*p+.29*hit)*d,1.,9.);
   if(flip>.993){sparkle=1.;radius*=5.;light*=4.;}
 }else{
   float phase=fract(h+.147*t);
   float radiusZ=.095/ (.035+phase);
   vec2 pos=unit(q*TAU-.05*t)*radiusZ*(.38+1.6*p);
   xy=pos+vec2(.17*sin(t*.39)+.28*view.x,.11*cos(t*.49)+.2*view.y)/(1.+length(pos));
   float mixin=smoothstep(.012,.12,phase)*(1.-smoothstep(.25,.62,phase));
   radius=clamp(.58/phase,1.,9.)*pixel;
   light=paint(h+flip)*mixin*(.19+bands.z*.85);
   sparkle=step(.9,p);
   if(sparkle>.5)radius*=2.1;
 }
 gl_Position=vec4((xy*zoom+vec2(0.,view.w))/ratio(),0.,1.);
 gl_PointSize=radius;
 color=vec4(light,1.);
}`,J=`#version 300 es
precision highp float;
in vec4 color;
flat in float sparkle;
out vec4 frag;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=length(p);
 float alpha=exp(-d*d*4.)+.19*exp(-d*d*12.);
 if(sparkle>0.) alpha=exp(-d*d*19.)+.37*exp(-min(abs(p.x),abs(p.y))*28.)*(1.-d);
 frag=color*max(alpha,0.);
}`,Q=K+`
out vec4 color;
flat out float sparkle;
uniform int layer;
uniform float samples;
uniform float lines;
vec3 knot(float theta,float v, float energy){
 float k=theta*3.+t*.4;
 float a1=.48*sin(2.*theta-t*.41)+.17*cos(5.*theta+.22*t);
 float axis=.539+.07*sin(k)+.055*cos(theta*2.+.29*t)+.025*hit;
 float twist=v*TAU+theta*2.+.92*sin(k+.16*t)+t*.27;
 float ripple=.026*sin(theta*7.+3.*v*TAU+t)+.016*sin(theta*14.+v*9.-t*.37);
 float radius=.155+.068*cos(k+1.)+.056*bands.x+.048*energy+.017*hit+ripple;
 float weave=1.+.45*sin(3.*twist+k)+.21*sin(4.*theta-t);
 float w=radius*weave;
 float r=axis+w*cos(twist);
 vec3 p=vec3(r*unit(theta),a1*.57+w*sin(twist));
 p.xy=rot(.28+.11*t)*p.xy;
 p.xz=rot(-.26+.43*sin(t*.19)+.84*view.x)*p.xz;
 p.yz=rot(.43*sin(t*.26+1.1)-view.y)*p.yz;
 return p;
}
vec3 petals(float u,float j,float z, float energy) {
 float tier=floor(j/9.);
 float phase=j*TAU/9.+tier*2.4+t*.105;
 float g=pow(.76,tier);
 float petal=z*2.-1.;
 float rr=(.135+.66*u)*(1.+.06*sin(phase*2.+t*.4)+.04*hit+.038*energy);
 float arc=sin(PI*u);
 float turn=petal*(.17+.25*pow(max(arc,0.),.64));
 float angle=phase+turn+.53*u+.22*cos(3.*u-t*.37);
 float depth=.112*sin(2.9*u+.28*t)+.153*cos(4.2*petal+u*4.)*arc+.061*energy;
 depth+=.158*cos(phase*3.+u*4.+t*.44)+.23*bands.x*arc;
 vec3 p=vec3(unit(angle)*rr*(1.-.21*petal*petal*u),depth);
 p*=g;
 p.z+=tier*.084;
 p.yz=rot(.24*cos(.27*t)-.68*view.y)*p.yz;
 p.xz=rot(.35*sin(.24*t)+.78*view.x)*p.xz;
 return p;
}
void main(){
 float k=serial;
 float which=float(gl_InstanceID);
 float r1=hash(k*2.07+9.13);
 float r2=hash(k*.98+6.34);
 float u=k/samples,v=which/lines;
 bool star=layer==1;
 if(star){
   u=fract(r1+t*(.029+.041*r2));
   v=hash(k+90.09);
 }
 float theta=u*TAU;
 float f=.5-.5*cos(2.*theta+t*.17);
 float energy=bin(f);
 vec3 point,glow;
 float width=1.;
 sparkle=0.;
 if(scene==0) {
   point=knot(theta,v,energy);
   float s=fract(v*4.-u*3.+t*.07);
   float bright=pow(.5+.5*cos(s*TAU),4.);
   float hot=pow(.5+.5*sin(theta*9.+v*TAU-t*2.35),9.);
   glow=paint(.08+t*.018+ .21*sin(theta*2.+v*TAU)+.38*cos(theta+.32)+.12*sin(theta-.31*t));
   glow=mix(glow,vec3(1.),.14*hot);
   glow*=(.032+.15*bright+.060*hot+.026*energy)*(.88+.54*bands.y);
 }else{
   float leaf=star?floor(v*36.):floor(which/lines);
   float spread=star?hash(k*1.57):mod(which,lines)/max(lines-1.,1.);
   point=petals(u,leaf,spread,energy);
   float rim=pow(abs(spread*2.-1.),5.);
   glow=paint(.08+u*.48+.1*spread+floor(leaf/9.)*.045+.19*sin(.18*t));
   glow*=(.054+.245*rim+.036*bands.y+.063*energy)*(.26+1.52*u);
 }
 if(star){
   float jitter=pow(hash(k*5.01),5.);
   vec3 offset=vec3(hash(k+33.),hash(k+3.21),hash(k+38.01))-.5;
   point+=offset*(.089+jitter*(.62+.3*bands.x));
   glow=paint(r1*.7+t*.01)*(.26+pow(r2,3.)*.62+energy*.26);
   width=1.+3.*pow(r2,4.);
   if(hash(k+.73)>.982){width*=4.5;glow*=1.5;sparkle=1.;}
 }
 float dz=3.4/(3.4-point.z);
 float depth=clamp(.82+point.z,.28,1.38);
 vec2 p=point.xy*dz*(scene==0?.84:.92);
 gl_Position=vec4((p*zoom+vec2(0.,view.w))/ratio(),0.,1.);
 gl_PointSize=width*clamp(min(size.x,size.y)/790.,.85,2.);
 color=vec4(glow*depth,1);
}`,ae=`#version 300 es
precision highp float;
in vec4 color;
out vec4 frag;
void main(){frag=color;}`,re=K+`
out vec3 relief;
out vec3 light;
uniform float samples;
uniform float lines;
void main(){
 float x=floor(serial*.5)/samples;
 float next=mod(serial,2.);
 float row=(float(gl_InstanceID)+next)/lines;
 float z=max(0.,row);
 float perspective=1./(1.57-.87*z);
 float screenX=(2.*x-1.)*ratio().x*1.15;
 float px=screenX/zoom;
 float dx=px/perspective+.12*sin(t*.3+z*4.)-.23*view.x;
 float bound=abs(dx);
 float vibe=sin(dx*3.+4.8*z+t*.29)+.5*sin(dx*6.1-z*5.-t*.15);
 float fine=.046*cos(11.*dx+7.*z+t*.25)+.025*sin(dx*33.-8.*z+.36*t);
 float spread=smoothstep(.08,.9,bound);
 float energy=texture(music,vec2(.985*sat(bound*.42),z)).r;
 float height=(.245+.17*vibe+fine+.08*bands.x)*spread;
 height+=.05*cos(2.*dx+9.*z+t*.4)+.26*energy*(.5+.5*spread);
 float y=.016-1.19*z*z*max(1.,ratio().y/zoom)+.045*view.y;
 y+=(.7*perspective+.08)*height;
 y-=.055*z;
 gl_Position=vec4(screenX/ratio().x,(y*zoom+view.w)/ratio().y,0.,1.);
 relief=vec3(next,z,energy);
 light=paint(.13+.45*z+.05*vibe+.14*sin(t*.16+px*2.));
}`,ie=`#version 300 es
precision highp float;
in vec3 relief;
in vec3 light;
out vec4 frag;
void main(){
 float edge=relief.x;
 float w=clamp(fwidth(edge),.016,.94);
 float line=1.-smoothstep(.0,1.42*w,edge);
 float z=relief.y;
 float power=(.68-.35*z+.6*relief.z);
 vec3 fill=vec3(.012,.007,.038)+light*.12*(1.-z);
 frag=vec4(fill+light*power*(line+.11*exp(-4.*edge)),1.);
}`,se=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D picture;
uniform vec2 pixel;
out vec4 frag;
void main(){
 vec3 col=texture(picture,uv).rgb*4.;
 col+=texture(picture,uv+pixel).rgb;
 col+=texture(picture,uv-pixel).rgb;
 col+=texture(picture,uv+pixel*vec2(-1.,1.)).rgb;
 col+=texture(picture,uv+pixel*vec2(1.,-1.)).rgb;
 frag=vec4(col*.125,1.);
}`,ne=Z+`
in vec2 uv;
uniform sampler2D picture;
uniform sampler2D previous;
uniform sampler2D fine;
uniform sampler2D wide;
uniform float transition;
uniform float opacity;
uniform vec4 impulse;
uniform float bloom;
out vec4 frag;
void main(){
 vec2 st=uv;
 vec2 d=(uv-impulse.xy)*ratio();
 float dist=length(d);
 float delta=dist-impulse.z*.42;
 float ripple=exp(-abs(delta)*29.)*impulse.w;
 vec2 pulse=plane(uv);
 float edge=length(pulse)-.95*(1.-sqrt(hit));
 float ring=exp(-abs(edge)*24.)*hit;
 st+=pulse*.012*ring*sin(edge*49.)/ratio();
 st+=ripple*normalize(d+vec2(.00001))*.017*sin(delta*92.)/ratio();
 vec3 raw=texture(picture,st).rgb;
 vec3 g1=texture(fine,st).rgb;
 vec3 g2=texture(wide,st).rgb;
 vec3 color=raw+(g1*.52+g2*.67)*bloom;
 color=mix(texture(previous,st).rgb,color,transition);
 float vignette=1.-.23*dot(uv-.5,uv-.5);
 color+=paint(.31+t*.023)*ripple*.155+a*.079*ring;
 vec3 mapped=1.-exp(-color*1.64*vignette);
 mapped+=.16*smoothstep(.81,1.6,color);
 mapped=pow(max(vec3(0.),mapped),vec3(.96));
 frag=vec4(max(mapped*1.1-.017,0.)*opacity,1.);
}`;function qe(t){let e=t.getContext("webgl2",{alpha:!1,antialias:!1,preserveDrawingBuffer:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!e)throw new Error("WebGL 2 unavailable");let o=[],i=(r,a)=>(o.push(()=>a.call(e,r)),r),f=()=>o.splice(0).reverse().forEach(r=>r());function v(r,a){let s=e.createShader(r);if(e.shaderSource(s,a),e.compileShader(s),!e.getShaderParameter(s,e.COMPILE_STATUS)){let l=e.getShaderInfoLog(s);throw e.deleteShader(s),Error(l)}return s}function h(r,a){let s=v(e.VERTEX_SHADER,r),l=v(e.FRAGMENT_SHADER,a),c=i(e.createProgram(),e.deleteProgram);if(e.attachShader(c,s),e.attachShader(c,l),e.linkProgram(c),e.deleteShader(s),e.deleteShader(l),!e.getProgramParameter(c,e.LINK_STATUS))throw Error(e.getProgramInfoLog(c));let n=new Map;for(let p=0;p<e.getProgramParameter(c,e.ACTIVE_UNIFORMS);p++){let{name:d,type:w}=e.getActiveUniform(c,p),T=e.getUniformLocation(c,d),M;(w===e.INT||w===e.SAMPLER_2D)&&(M=e.uniform1i),w===e.FLOAT&&(M=e.uniform1f),w===e.FLOAT_VEC2&&(M=e.uniform2fv),w===e.FLOAT_VEC3&&(M=e.uniform3fv),w===e.FLOAT_VEC4&&(M=e.uniform4fv),n.set(d,E=>M.call(e,T,E))}return(p,d={})=>{e.useProgram(c);for(let[w,T]of n){let M=d[w]??p[w];M!=null&&T(M)}}}function u(r,a){e.activeTexture(e.TEXTURE0+r),e.bindTexture(e.TEXTURE_2D,a)}function y(){let r=i(e.createTexture(),e.deleteTexture);u(0,r);for(let a of[e.TEXTURE_WRAP_S,e.TEXTURE_WRAP_T])e.texParameteri(e.TEXTURE_2D,a,e.CLAMP_TO_EDGE);for(let a of[e.TEXTURE_MIN_FILTER,e.TEXTURE_MAG_FILTER])e.texParameteri(e.TEXTURE_2D,a,e.LINEAR);return r}function g(r){let a=y(),s=i(e.createFramebuffer(),e.deleteFramebuffer),l={tex:a,fbo:s,w:0,h:0,resize(c,n){let p=Math.max(1,Math.ceil(c/r)),d=Math.max(1,Math.ceil(n/r));if(!(l.w===p&&l.h===d)&&(l.w=p,l.h=d,u(0,a),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,p,d,0,e.RGBA,e.UNSIGNED_BYTE,null),e.bindFramebuffer(e.FRAMEBUFFER,s),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,a,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE))throw Error("Incomplete image buffer")}};return l}function x(r){e.bindFramebuffer(e.FRAMEBUFFER,r?.fbo??null),e.viewport(0,0,r?.w??t.width,r?.h??t.height)}try{let S=function(z,b,P){x(b),u(0,z.tex),p({picture:0,pixel:[P/z.w,P/z.h]}),A()},F=function(z,b){t.width!==z&&(t.width=z),t.height!==b&&(t.height=b);for(let P of T)P.resize(z,b);x(null),m=-1},j=function(z){if(e.isContextLost())return;let{scene:b,colors:P,bands:he,table:ue,t:de,hit:me,view:ge,zoom:ve,impulse:xe,bloom:ye}=z,ee=[t.width,t.height],X=Math.min(1,Math.max(.36,Math.min(...ee)/690)),[be,we,Me]=P,B={scene:b,size:ee,a:be,b:we,c:Me,bands:he,hit:me,t:de,view:ge,zoom:ve,music:0};if(m!==b&&([M,E]=[E,M]),x(M),u(0,w),e.texSubImage2D(e.TEXTURE_2D,0,0,0,128,72,e.RED,e.UNSIGNED_BYTE,ue),e.disable(e.BLEND),a(B),A(),e.enable(e.BLEND),s(B,{layer:0}),e.drawArrays(e.POINTS,0,Math.round(1850*X)),b===0||b===3){let U=b===0?440:144,L=b===0?Math.floor(230*X):Math.max(11,Math.floor(28*X)),ze=b===0?L:36*L;l(B,{layer:0,lines:L,samples:U}),e.drawArraysInstanced(e.LINE_STRIP,0,U+1,ze),c(B,{layer:1,lines:L,samples:U}),e.drawArrays(e.POINTS,0,Math.round(3800*X))}else if(b===1){e.disable(e.BLEND);let U=320,L=86;n(B,{samples:U,lines:L}),e.drawArraysInstanced(e.TRIANGLE_STRIP,0,(U+1)*2,L)}else{let U=b===4;s(B,{layer:U?1:2}),e.drawArrays(e.POINTS,0,Math.round((U?54500:3100)*X))}e.disable(e.BLEND),S(M,_,.92),S(_,D,1.64),S(D,N,1.33),S(N,q,1.78),x(null),u(0,M.tex),u(1,E.tex),u(2,D.tex),u(3,q.tex),d(B,{impulse:xe,bloom:ye,opacity:z.opacity??1,transition:m===-1?1:z.transition,picture:0,previous:1,fine:2,wide:3}),A(),m=b};e.bindVertexArray(i(e.createVertexArray(),e.deleteVertexArray));let r=i(e.createBuffer(),e.deleteBuffer);e.bindBuffer(e.ARRAY_BUFFER,r),e.bufferData(e.ARRAY_BUFFER,Float32Array.from({length:54500},(z,b)=>b),e.STATIC_DRAW),e.vertexAttribPointer(0,1,e.FLOAT,!1,0,0),e.enableVertexAttribArray(0);let a=h(G,te),s=h(oe,J),l=h(Q,ae),c=h(Q,J),n=h(re,ie),p=h(G,se),d=h(G,ne),w=y();e.texImage2D(e.TEXTURE_2D,0,e.R8,128,72,0,e.RED,e.UNSIGNED_BYTE,null);let T=[1,1,2,4,8,16].map(g),[M,E,_,D,N,q]=T,m=-1;e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.blendFunc(e.ONE,e.ONE);let A=()=>e.drawArrays(e.TRIANGLES,0,3);return{kind:"webgl2",render:j,resize:F,dispose:f}}catch(r){throw f(),r}}var I=2*Math.PI,$=t=>t-Math.floor(t),O=t=>$(Math.sin(t*91.17+31.13)*19223.437),fe=(t,e)=>{for(let[o,i]of e)t.addColorStop(o,i);return t},k=(t,e=1)=>"rgba("+t.map(o=>Math.round(o*255)).join(",")+","+R(e)+")",le=(t,e,o)=>t.map((i,f)=>i+(e[f]-i)*R(o)),Se=(t,e,o=1)=>fe(t.createLinearGradient(-o,-.5*o,o,.3*o),[[0,k(e[1])],[.43,k(e[0])],[.85,k(e[2])],[1,k(e[1])]]);function V(t,e,o,i,f,v){let h=t.createRadialGradient(e,o,0,e,o,i);fe(h,[[0,k(f,v)],[.18,k(f,.58*v)],[.5,k(f,.15*v)],[1,k(f,0)]]),t.fillStyle=h,t.fillRect(e-i,o-i,i*2,i*2)}function pe(t,e,o,i){t.fillRect(e-i/2,o-i/2,i,i),i>.008&&(t.fillRect(e-2*i,o-6e-4,4*i,.0012),t.fillRect(e-6e-4,o-2*i,.0012,4*i))}function ce(t,{colors:e,t:o,bands:i,table:f,view:v,hit:h,scene:u,unit:y}){let g=u===3,x=g?300:107;t.strokeStyle=Se(t,e,.86);for(let r=0;r<x;r++){let a=r/x;t.globalAlpha=g?.32:.17+.13*Math.sin(a*I*4)**4,t.lineWidth=(g?.8:1)/y;let s=g?66:176;t.beginPath();for(let l=0;l<=s;l++){let c=l/s,n=c*I,p,d,w=f[Math.floor(.5*(1-Math.cos(n*2+o*.31))*127)]/255;if(g){let A=Math.floor(r/100),S=Math.floor(r/10)%10,F=r%10/4.5-1;n=S*I/10+A*.64+F*(.23+.26*Math.sin(c*Math.PI))+.72*c+o*.12,p=(.12+c*(.64+.06*h+.09*w))*(1-.17*F*F)*Math.pow(.71,A),d=.11*Math.sin(c*4+F*3+o*.48)*Math.sin(c*Math.PI)+.17*A}else{let A=n*3+a*I+o*.35,S=.155+.05*Math.cos(n*3+o*.32)+.04*Math.sin(a*I*5-n*3)+.035*i[0]+.042*w;p=.53+Math.cos(A)*S+.037*Math.sin(n*3-o*.6)+.023*h,d=Math.sin(A)*S+.15*Math.sin(n*2+.24*o),n+=o*.15}let T=Math.cos(n)*p,M=Math.sin(n)*p,E=.25+.36*Math.sin(.4*o)+v[0],_=v[1]+.32*Math.cos(.3*o),D=T*Math.cos(E)+d*Math.sin(E),N=-T*Math.sin(E)+d*Math.cos(E),q=M*Math.cos(_)-N*Math.sin(_),m=3.3/(3.3+N*Math.cos(_)+M*Math.sin(_));t.lineTo(D*m,q*m)}t.stroke()}t.globalAlpha=1}function Ie(t,e){let{colors:o,t:i,view:f,table:v,w:h,unit:u}=e,y=f[0]*.18,g=.24+f[1]*.03;V(t,y,g,.65,o[1],.9);let x=t.createLinearGradient(0,.51,0,-.1);x.addColorStop(0,k(o[0])),x.addColorStop(1,k(o[1])),t.save(),t.beginPath(),t.arc(y,g,.32,0,I),t.clip(),t.fillStyle=x;for(let r=0;r<14;r++)t.fillRect(y-.35,g-.33+r*.048,.7,.029+r*.00145);t.restore(),t.globalCompositeOperation="source-over";for(let r=0;r<68;r++){let a=r/67;t.strokeStyle=k(le(o[0],o[2],a),.9-.39*a),t.lineWidth=1.15/u,t.beginPath();let s=Math.max(2.5,h);for(let l=0;l<=156;l++){let c=(l/78-1)*s,n=c*(1.47-a*.8)+Math.sin(i*.3+a*4)*.12-f[0]*.23,p=v[Math.floor(a*71)*128+Math.floor(R(Math.abs(n*.42))*127)]/255,d=(.19+Math.cos(n*4.4+a*4-i*.33)*.13+Math.sin(n*10-a*5+i*.26)*.048+Math.cos(n*27+a*8)*.022)*R(Math.abs(n));t.lineTo(c,.015-1.35*a*a*Math.max(1,e.h/2)+d+.063*Math.sin(n*3-a*7+i*.26)+.24*p)}t.lineTo(s,-e.h-1),t.lineTo(-s,-e.h-1),t.fillStyle=k(le([.07,.02,.15],[.01,.02,.04],a)),t.fill(),t.stroke()}}function _e(t,{t:e,view:o,table:i,colors:f,bands:v,unit:h,bloom:u}){let y=.18*Math.sin(e*.39)+o[0]*.24,g=.1*Math.cos(e*.48)+o[1]*.16;V(t,y,g,.39,f[0],.9),t.save(),t.shadowBlur=14*u;for(let x=0;x<15;x++){let r=$(e*.42),a=.055*Math.exp((x+r)*.3),s=.2*Math.log(a)-e*.07,l=1/(a+1),c=k(f[(x-Math.floor(e*.42)%3+3)%3]);t.shadowColor=c,t.strokeStyle=c,t.globalAlpha=R(.3+a*.4);for(let n=0;n<8;n++){let p=s+n*I/8,d=i[(x*19+n*4)%128]/255;t.beginPath(),t.moveTo(a*Math.cos(p)+y*l,a*Math.sin(p)+g*l),t.lineTo(a*Math.cos(p+I/8)+y*l,a*Math.sin(p+I/8)+g*l),t.lineWidth=(1+d*2+v[2]*.5)/h,t.stroke()}}t.restore()}function Fe(t,{t:e,view:o,colors:i,bands:f,table:v,unit:h}){t.save(),t.rotate(.28+o[0]*.33);for(let u=0;u<6;u++){t.fillStyle=k(i[u%3],u<3?.47:.69);for(let y=0;y<1230;y++){let g=y+u*1520,x=O(g),r=O(g+8.22),a=.025+1.34*x,s=u*I/3+2.74*Math.log(a)+e*.17+.65/(a+.33)+O(g+.213)*.74+.15*o[0],l=(O(g*3+10)-.5)*(.06+.24*x)+f[0]*.037,c=Math.cos(s)*a,n=v[Math.floor(x*127)]/255;pe(t,c,Math.sin(s)*a*(.38+.35*o[1])+l,(.59+r*r*1.5+n*1.3)/h)}}V(t,0,0,.27,i[0],.66),t.scale(1,.084),V(t,0,0,.95,[1,1,1],.68),t.restore()}function Ge(t){let e=t.getContext("2d",{alpha:!1});if(!e)throw new Error("Canvas not available");function o(f,v){t.width=f,t.height=v}function i(f){let{width:v,height:h}=t,{scene:u,t:y,view:g,zoom:x,colors:r,impulse:a,bloom:s}=f,l=Math.min(v,h)*x/2,c=v/l,n=h/l,p={...f,unit:l,w:c,h:n};e.save(),e.fillStyle="#070913",e.fillRect(0,0,v,h),e.translate(v*.5,h*.5-g[3]*Math.min(v,h)*.5),e.scale(l,-l),e.globalCompositeOperation="lighter",V(e,-.32,.14,1.6,r[1],.12*s),V(e,.46,-.13,1.21,r[2],.092*s);for(let d=0;d<4;d++){e.fillStyle=k(r[d%3],.18+.15*d);for(let w=0;w<360;w++){let T=w+d*371;pe(e,(O(T+.53)-.5)*c,($(O(T+16.99)+.002*y)-.5)*n,(.71+2.6*Math.pow(O(T+.74),7))/l)}}[ce,Ie,_e,ce,Fe][u](e,p),a[3]>0&&(e.globalAlpha=a[3],e.strokeStyle=k(r[0],.52),e.lineWidth=.004,e.beginPath(),e.arc((a[0]-.5)*c,(a[1]-.5)*n-g[3]/x,a[2]*.82/x,0,I),e.stroke()),e.restore(),f.opacity<1&&(e.fillStyle="rgba(0,0,0,"+(1-f.opacity)+")",e.fillRect(0,0,v,h))}return{kind:"canvas2d",resize:o,render:i,dispose(){}}}export{Te as a,Y as b,Ee as c,Pe as d,R as e,De as f,Ne as g,Be as h,Le as i,qe as j,Ge as k};
