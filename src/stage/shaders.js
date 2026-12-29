// All scenes are drawn procedurally. Coordinates are in units of half the
// shorter canvas edge so a round object stays round on a portrait phone.
export const core = `#version 300 es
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
`
const vertex = core + '\nlayout(location=0) in float serial;\n'
export const screenVertex = `#version 300 es
layout(location=0) in highp float serial;
out vec2 uv;
void main(){
  uv=vec2(float((int(serial)<<1)&2),float(int(serial)&2));
  gl_Position=vec4(uv*2.-1.,0,1);
}
`

// A coherent sky with a soft nebula behind the point cloud. Stars are
// separate geometry, so they can move at different depths.
export const sky =
  core +
  `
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
}`

export const particles =
  vertex +
  `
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
}`
export const pointFrag = `#version 300 es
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
}`

// The luminous surface is a family of closed, deforming 3D streamlines.
// Form, camera, and the travelling grains use the same coordinate space.
export const threads =
  vertex +
  `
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
}`
export const lineFrag = `#version 300 es
precision highp float;
in vec4 color;
out vec4 frag;
void main(){frag=color;}`

// Near-to-far spectrum history becomes relief. Each row occludes the rows
// behind it. The edge width is in screen pixels, not a fraction of the mesh.
export const ridges =
  vertex +
  `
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
}`
export const ridgeFrag = `#version 300 es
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
}`

export const diffuse = `#version 300 es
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
}`
export const grade =
  core +
  `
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
}`
