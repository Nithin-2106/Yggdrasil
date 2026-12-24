// The living parts of the Bifrost scene, as WebGL2 shaders: sky and northern
// lights, mountains, mist, waterfall, sparks, glow, and last the water with the
// bridge on it. NZ is a tile of random values that scene.js fills once.
// Uniforms: V screen size, T time, G how far the scene has grown (0 to 1), Z zoom,
// W waterline, S scale, M pointer, C the point the camera flies towards.

const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec2 V;uniform float T,G,Z,W,S;uniform highp sampler2D NZ;uniform vec2 M,C;
const vec3 H0=vec3(.30,.95,.68),H1=vec3(1.,.58,.26),H2=vec3(.30,.74,1.),H3=vec3(.66,.52,1.);
vec2 cam(vec2 p,float d){return (p-C)*mix(1.,Z,d)+C+M*d*vec2(-14.,-6.);}
vec4 clip(vec2 p){return vec4(p.x/V.x*2.-1.,1.-p.y/V.y*2.,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
#ifdef EXACT
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
#else
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(NZ,(i+f+.5)/256.,0.).r;}
#endif
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.3;a*=.5;}return s;}
float rid(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*(1.-abs(2.*noise(p)-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+11.;a*=.5;}return s;}
vec3 hues(float u){return u<.33?mix(H0,H1,smoothstep(.14,.30,u)):u<.66?mix(H1,H2,smoothstep(.40,.60,u)):mix(H2,H3,smoothstep(.70,.88,u));}
`
const FULL = HEAD + `out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);p=q*V;gl_Position=clip(p);}`
const QUAD = HEAD + `uniform vec4 R;uniform float A,D;out vec2 uv;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);uv=q;vec2 l=(q-.5)*R.zw;float c=cos(A),s=sin(A);l=vec2(l.x*c-l.y*s,l.x*s+l.y*c);gl_Position=clip(cam(R.xy+l,D));}`
// The mountains are drawn once, so they can afford exact noise
const EXACT = v => v.replace('es\n', 'es\n#define EXACT\n')

// name: [vertex, fragment]
export const PROGRAMS = {
sky: [FULL, HEAD + `in vec2 p;out vec4 o;uniform vec3 N;
vec4 curtain(vec2 q,float k){ // one hanging fold of northern light
 float x=q.x+.05*sin(q.x*4.+T*.07+k*2.)+.025*sin(q.x*11.-T*.11+k*5.);
 float c=abs(q.x-.5)*2.;float hem=mix(.30,.62,pow(c,1.5))+k*.055+(.035*sin(x*9.+T*.13+k*3.)+.02*sin(x*23.-T*.19+k))*clamp(V.x/V.y,.35,1.);
 float d=hem-q.y;float ray=.35+.65*noise(vec2(x*46.+k*31.,T*.22))*(.55+.75*noise(vec2(x*130.+k*9.,T*.35)));
 float body=smoothstep(-.07,.07,d+.03*(ray-.6))*exp(-max(d,0.)*(5.2-ray*2.4));float lit=body*ray*(.35+.65*noise(vec2(x*3.2+k*7.,T*.05+k)));
 vec3 hc=hues(clamp(q.x,0.,1.));hc=mix(hc,vec3(1.,.47,.46),clamp((hc.r-hc.b)*1.1,0.,1.)*.75);return vec4(mix(hc,vec3(.93,1.,.95),smoothstep(.09,0.,abs(d-.03))*.22),lit);}
void main(){float y=p.y/W;if(p.y>cam(vec2(0.,W),1.).y+40.*S){o=vec4(0,0,0,1);return;}vec2 q=vec2(p.x/V.x,y);vec2 m=cam(N.xy,.1);
 vec3 c=mix(vec3(.016,.028,.066),vec3(.040,.095,.165),smoothstep(0.,.5,y));c=mix(c,vec3(.15,.29,.38),smoothstep(.42,.85,y));c=mix(c,vec3(.78,.62,.50),smoothstep(.76,1.04,y)*.8);
 vec2 g=p/(13.*max(S,.7));vec2 id=floor(g);float h=hash(id);vec2 f=fract(g)-.5-(vec2(hash(id+3.),hash(id+9.))-.5)*.7;
 c+=vec3(.95,.95,1.)*step(.84,h)*smoothstep(.12*(.35+h*.6),0.,length(f))*(.6+.4*sin(T*(.6+h*2.)+h*90.))*smoothstep(.85,.2,y);
 for(int i=0;i<3;i++){vec4 a=curtain(q,float(i));c+=a.rgb*a.a*(i==0?.82:i==1?.55:.4)*smoothstep(0.,.6,G)*smoothstep(1.,.62,y);}
 {float ft=T/11.,fi=floor(ft),fr=fract(ft)*14.;if(fr<1.){vec2 a=vec2(mix(.2,.8,hash(vec2(fi,3.)))*V.x,.06*V.y+hash(vec2(fi,8.))*.12*V.y),dr=normalize(vec2(hash(vec2(fi,5.))<.5?-1.:1.,.42));vec2 rel=p-a-dr*fr*430.*S;float al=dot(rel,-dr),ac=length(rel+dr*al);c+=vec3(1.,.97,.88)*smoothstep(1.7,0.,ac)*smoothstep(150.*S,0.,al)*step(0.,al)*sin(fr*3.14);}}
 float d=length(p-m),r=N.z*mix(1.,Z,.1);c+=vec3(1.,.82,.58)*.30*exp(-max(d-r,0.)/(r*.7));
 if(d<r+1.){vec2 k=(p-m)/r;float mar=fbm(k*2.1+4.3);vec3 mo=mix(vec3(1.,.95,.82),vec3(.80,.68,.54),smoothstep(.42,.66,mar)*.6)*(1.-.16*dot(k,k));
 c=mix(c,mo*.96,smoothstep(r+1.,r-1.,d));}if(y>.42){vec2 cq=vec2(p.x/(330.*S)+T*.006,(p.y-W)/(92.*S));float cl=fbm(cq+vec2(fbm(cq*1.4+5.)*.9,0.));float cm=smoothstep(.42,.68,cl)*smoothstep(.44,.66,y)*smoothstep(1.02,.86,y);
  float lit=exp(-max(d-r*.4,0.)/(r*1.5));vec3 cc=mix(mix(vec3(.10,.17,.24),hues(clamp(p.x/V.x,0.,1.))*.42+.06,.5),vec3(1.,.86,.66),lit*.8);c=mix(c,cc,cm*(.74-.36*smoothstep(r,r*.7,d)));}
 o=vec4(c,1.);}`],
// Ranges with real relief: ridges, gullies, snow, and haze in the valleys
range: [EXACT(FULL), EXACT(HEAD) + `in vec2 p;out vec4 o;uniform float K,TA;
float top(float x,float k){float c=x/S;float e=abs(c)/(TA>.5?270.:660.);float env=k<.5?mix(.22,1.,smoothstep(.10,.9,e)):k<1.5?mix(.06,1.,smoothstep(.25,1.1,e)):smoothstep(.36,1.1,e);
 float amp=k<.5?(TA>.5?400.:390.):k<1.5?250.:110.;float f=k<.5?.0021:k<1.5?.0034:.0062;float n=rid(vec2(c*f+k*13.7+4.6,k*5.+1.3));return env*amp*(.10+.95*smoothstep(.22,1.,n));}
void main(){float x=p.x-V.x*.5,up=(W-p.y)/S,H=top(x,K);float cov=clamp((H-up)*S+.5,0.,1.);if(cov<=0.){o=vec4(0);return;}
 float dep=H-up;vec2 q=vec2(x/S*.0125+fbm(vec2(x/S*.01,up*.012))*.35,up*.0098-x/S*.002)+K*9.;float side=x>0.?-1.:1.;float e=.055;
 float n=rid(q),l=clamp(.42+(n-rid(q+vec2(side*e,e*.6)))*2.7-(top(x+side*14.*S,K)-H)*.022,0.,1.);
 float snow=smoothstep(.16,.62,up/(TA>.5?330.:290.)+(n-.55)*.9)*smoothstep(0.,.35,l+.25);
 vec3 sh=K<.5?vec3(.13,.235,.32):K<1.5?vec3(.075,.155,.225):vec3(.045,.098,.145);vec3 li=K<.5?vec3(.36,.46,.53):K<1.5?vec3(.22,.32,.39):vec3(.10,.17,.22);
 vec3 c=mix(sh,li,l);c=mix(c,mix(vec3(.34,.46,.60),vec3(.96,.89,.82),l),snow*(K<.5?.78:K<1.5?.6:.15));
 vec3 hue=hues(clamp(p.x/V.x,0.,1.));c=mix(c,c*(.55+hue*.95),.5*smoothstep(.1,.6,abs(x)/V.x*2.));
 float hz=exp(-up/(K<.5?120.:K<1.5?66.:26.));c=mix(c,mix(vec3(.40,.50,.56),vec3(.80,.66,.56),exp(-abs(x)/(300.*S))),hz*(K<.5?.95:K<1.5?.8:.5));
 o=vec4(c,1.)*cov;}`],
tex: [QUAD, HEAD + `in vec2 uv;out vec4 o;uniform sampler2D X;uniform vec4 K2,HZ;void main(){vec4 c=texture(X,uv);float br=max(c.r,max(c.g,c.b));c.rgb=mix(c.rgb,HZ.rgb*c.a,HZ.a*(1.-smoothstep(.5,.85,br)));o=vec4(c.rgb*K2.rgb,c.a)*K2.a;}`],
mist: [FULL, HEAD + `in vec2 p;out vec4 o;uniform float E;void main(){float y=(W-p.y)/(S*(46.+E*34.));if(y<-.4||y>2.){o=vec4(0);return;}float n=fbm(vec2(p.x/(250.*S)+T*.018*(E+.6)+E*7.,y*1.1+E*5.-T*.01));float a=exp(-y*y*1.5)*smoothstep(.28,.72,n)*(.5+E*.08);vec3 c=mix(vec3(.46,.58,.66),vec3(.96,.80,.66),exp(-abs(p.x-V.x*.5)/(330.*S)));o=vec4(c*a,a*.86);}`],
fall: [QUAD, HEAD + `in vec2 uv;out vec4 o;void main(){float x=uv.x-.5+(noise(vec2(uv.y*5.,3.))-.5)*.16;float sp=mix(.10,.34,uv.y*uv.y);float w1=smoothstep(sp,sp*.35,abs(x));
 float n=noise(vec2(uv.x*15.,uv.y*5.-T*1.9))*.55+noise(vec2(uv.x*34.,uv.y*13.-T*3.6))*.45;float a=w1*(.32+n*.8)*smoothstep(0.,.05,uv.y);float sm=smoothstep(.70,1.,uv.y)*exp(-x*x*22.)*(.35+.5*fbm(vec2(uv.x*5.,uv.y*4.-T*.4)))*smoothstep(1.,.93,uv.y);a=clamp(max(a*smoothstep(1.,.9,uv.y),sm),0.,1.)*G*.85;o=vec4(vec3(.80,1.,.96)*a,a*.9);}`],
air: [HEAD + `layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 uv;out vec4 col;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);int k=int(b.x+.5);vec2 p=a.xy;float z=2.,al=1.;vec3 c=vec3(1.);
if(k==0){float f=fract(a.z+T*(.05+a.w*.05));p+=vec2(sin(T+b.y)*8.+f*26.,-f*110.)*S;z=5.+a.w*4.;al=(1.-f)*smoothstep(0.,.1,f);c=vec3(1.,.6,.25);}
else if(k==1){float f=fract(a.z+T*(.03+a.w*.03));p+=vec2(sin(T*.6+b.y)*18.,f*230.-150.)*S;z=5.+a.w*5.;al=smoothstep(0.,.15,f)*smoothstep(1.,.8,f)*.9;c=vec3(.93,.92,1.);}
else if(k==2){p+=vec2(sin(T*.4+b.y)*30.,sin(T*.6+b.y*2.)*18.)*S;z=8.+a.w*8.;al=max(0.,sin(T*(.5+a.z)+b.y*3.));c=vec3(.7,1.,.62);}
else if(k==4){float f=fract(a.z+T*.035);p+=vec2(sin(T*.25+b.y)*6.+f*f*52.,-f*105.)*S;z=16.+f*46.;al=.10*(1.-f)*smoothstep(0.,.12,f);c=vec3(.80,.78,.82);}
else{float f=fract(a.z+T*(.04+a.w*.05));p+=vec2(sin(T*.7+b.y)*14.,-f*150.)*S;z=4.+a.w*7.;al=(1.-f)*smoothstep(0.,.1,f);c=b.z<.25?H0:b.z<.5?H1:b.z<.75?H2:H3;c=mix(c,vec3(1.),.35);}
uv=q;col=vec4(c,al*G);gl_Position=clip(cam(p+(q-.5)*z*S*1.5,k==3?1.1:k==2?1.3:.8));}`,
HEAD + `in vec2 uv;in vec4 col;out vec4 o;uniform sampler2D X;void main(){float a=texture(X,uv).a*col.a;o=vec4(col.rgb*a,a*.25);}`],
blur: [FULL, HEAD + `in vec2 p;out vec4 o;uniform sampler2D X;uniform vec2 DI;uniform float TH;void main(){vec2 u=vec2(p.x/V.x,1.-p.y/V.y);vec3 c=vec3(0);float w[5]=float[](.227,.1946,.1216,.054,.0162);for(int i=-4;i<=4;i++){vec3 s=texture(X,u+DI*float(i)*1.35).rgb;s=TH>0.?s*smoothstep(TH,TH+.35,max(s.r,max(s.g,s.b))):s;c+=s*w[abs(i)];}o=vec4(c,1.);}`],
end: [FULL, HEAD + `in vec2 p;out vec4 o;uniform sampler2D X,Y1,Y2;uniform float FL,HO;
vec3 at(vec2 q){vec2 u=vec2(q.x/V.x,1.-q.y/V.y);return texture(X,u).rgb+texture(Y1,u).rgb*.55+texture(Y2,u).rgb*.6;}
void main(){float wy=cam(vec2(0.,W),1.).y;vec3 c;
if(p.y<wy)c=at(p);else{float d=p.y-wy,k=d/max(V.y-W,1.);float per=1.+k*6.;
 vec2 rp=vec2(fbm(vec2(p.x*.010/S,d*.13/(per*S)-T*.35))-.48,fbm(vec2(p.x*.016/S+9.,d*.20/(per*S)+T*.28))-.48);
 vec2 q=vec2(p.x+rp.x*(4.+k*90.)*S,wy-d*1.5-1.-abs(rp.y)*k*70.*S);c=at(vec2(q.x,max(q.y,2.)));
 c*=mix(.82,.42,smoothstep(0.,1.,k));c=mix(c,vec3(.015,.04,.075),smoothstep(.15,1.,k)*.5);
 float gt=smoothstep(.60,.80,fbm(vec2(p.x*.022/S,d*.6/(per*S)-T*.4)))*exp(-pow((p.x-V.x*.5)/(170.*S*(.6+k*1.6)),2.));c+=vec3(1.,.85,.62)*gt*.32*(1.-k*.6);
 // the bridge: seven soft bands of light in true perspective
 float dd=max(d/mix(1.,Z,1.),.001);vec2 pc=vec2((p.x-cam(vec2(V.x*.5,0.),1.).x)/Z,dd);float far=(V.y-W);
 float hw=(15.*S)+dd*(V.x/V.y<.8?.62:.86);float u=pc.x/hw;float v=far/(dd+6.*S);float reach=smoothstep(0.,.08,(G-.15)*1.35-(1.-exp(-dd/(far*.45)))*1.02);
 float ed=1.-smoothstep(.90,1.0,abs(u));if(ed>0.&&reach>0.){float x=u*.5+.5;vec3 b=mix(mix(H0,vec3(1.,.72,.34),smoothstep(.05,.36,x)),mix(H2,H3,smoothstep(.64,.95,x)),smoothstep(.40,.62,x));b=mix(b,vec3(1.,.95,.86),exp(-u*u*14.)*.55);float silk=fbm(vec2(u*5.,v*1.3+T*.55))*.75+fbm(vec2(u*17.,v*3.+T*1.1))*.4;
  float fine=smoothstep(.5,3.5,dd/S*.12);
  float body=.22+smoothstep(.1,1.05,silk)*.52;float rim=smoothstep(.055,.0,abs(abs(u)-.93));float mid=exp(-u*u*9.);
  float a=reach*ed*clamp(body*1.1+.12,0.,.86)*mix(1.,.62,smoothstep(.45,1.,dd/far));
  vec3 l=b*(body*1.55+.10)+vec3(1.,.95,.85)*(rim*.75+mid*silk*.32+pow(silk,5.)*1.1);l*=1.+HO*.45;c=mix(c,l,a);
  }
 c+=hues(clamp(u*.35+.5,0.,1.))*reach*.16*exp(-max(abs(u)-.95,0.)*3.2)*(1.-k*.4);
 c+=vec3(1.,.85,.65)*exp(-d/(1.5*S))*.16;}
 float vg=length((p-V*vec2(.5,.52))/V*vec2(1.,.8));c*=1.-smoothstep(.40,.86,vg)*.5;
 c=c/(1.+max(c-.82,0.)*.55);c=mix(c,vec3(1.,.94,.80),FL);c+=(hash(p+fract(T))-.5)/150.;o=vec4(c,1.);}`],
}
