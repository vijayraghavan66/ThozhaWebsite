import * as T from 'three';
export type Joint={name:string;parent:number;p:number[];tail:number[]};
type Key=[number,number,number];
/**
 * Twelve authored poses, one per scene, on the CC0 MakeHuman skeleton.
 * Order: head, neck, spine01, spine03, clavicle L/R, upperarm L/R, lowerarm L/R, wrist L/R.
 * Each value is an Euler offset from rest (A-pose arms lowered by the upperarm z).
 */
const J=['head','neck01','spine01','spine03','clavicle.L','clavicle.R','upperarm01.L','upperarm01.R','lowerarm01.L','lowerarm01.R','wrist.L','wrist.R'] as const;
const P:Key[][]=[
 /*00 dormant, head bowed */[[.42,0,0],[.18,0,0],[.08,0,0],[.06,0,0],[0,0,.04],[0,0,-.04],[.08,0,-.52],[.08,0,.52],[-.10,0,.05],[-.10,0,-.05],[.05,0,0],[.05,0,0]],
 /*01 lifts, regards */      [[-.02,.18,.02],[.0,.08,0],[0,.05,0],[0,.04,0],[0,0,0],[0,0,0],[.12,0,-.47],[.10,0,.48],[-.18,0,.06],[-.15,0,-.06],[.08,0,0],[.06,0,0]],
 /*02 listening, tilt */     [[.06,-.32,.09],[.03,-.12,0],[0,-.04,0],[0,-.06,0],[0,0,0],[0,0,0],[.10,0,-.46],[.12,0,.47],[-.22,0,.05],[-.18,0,-.06],[.06,0,0],[.06,0,0]],
 /*03 opens chest, arms out */[[-.14,0,0],[-.05,0,0],[-.06,0,0],[-.08,0,0],[0,0,.12],[0,0,-.12],[-.05,.18,-.12],[-.05,-.18,.12],[-.35,0,.12],[-.35,0,-.12],[-.1,.4,0],[-.1,-.4,0]],
 /*04 turns away, works */   [[.10,.45,0],[.05,.2,0],[0,.35,0],[0,.2,0],[0,0,0],[0,0,0],[.20,0,-.40],[.16,0,.44],[-.42,0,.10],[-.30,0,-.10],[.1,0,0],[.1,0,0]],
 /*05 reaches to desktop */  [[.20,.30,.02],[.06,.12,0],[.05,.08,0],[.04,.1,0],[0,0,0],[0,.08,-.06],[.10,0,-.46],[-.85,-.30,.25],[-.18,0,.05],[-.30,.1,-.12],[.06,0,0],[-.18,-.3,.2]],
 /*06 talks over shoulder */ [[.0,-.50,-.04],[0,-.18,0],[0,-.08,0],[0,-.08,0],[0,0,0],[0,0,0],[.12,0,-.47],[-.40,-.2,.32],[-.16,0,.06],[-.70,0,-.2],[.06,0,0],[-.1,0,.1]],
 /*07 inspects, hand to chin*/[[.18,.1,0],[.06,0,0],[.06,0,0],[.04,0,0],[0,0,0],[0,0,0],[.12,0,-.47],[-.55,.38,.05],[-.18,0,.06],[-1.65,.25,-.25],[.06,0,0],[.1,.2,0]],
 /*08 offers, palm up */     [[.10,.25,0],[.03,.1,0],[0,.08,0],[.02,.06,0],[0,0,-.05],[0,0,0],[-.90,.35,-.28],[.10,0,.48],[-.50,-.35,.12],[-.15,0,-.06],[.1,1.2,.1],[.06,0,0]],
 /*09 hands lowered, calm */ [[.32,0,0],[.12,0,0],[.02,0,0],[.02,0,0],[0,0,0],[0,0,0],[-.20,.25,-.40],[-.20,-.25,.40],[-.80,0,.1],[-.80,0,-.1],[0,.2,0],[0,-.2,0]],
 /*10 frontal, gaze */       [[-.02,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[.06,0,-.50],[.06,0,.50],[-.10,0,.05],[-.10,0,-.05],[.04,0,0],[.04,0,0]],
 /*11 at rest */             [[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[.06,0,-.50],[.06,0,.50],[-.10,0,.05],[-.10,0,-.05],[.04,0,0],[.04,0,0]],
];
const fingerCurl=[.45,.25,.55,.35,.6,.0,.45,.55,.0,.15,.35,.4]; // per scene, right/left relaxed vs open
export function performer(joints:Joint[]){
 const bones=joints.map(j=>{const b=new T.Bone();b.name=j.name;b.position.fromArray(j.p);if(j.parent>=0)b.position.sub(new T.Vector3().fromArray(joints[j.parent].p));return b;});
 const root=new T.Group();joints.forEach((j,i)=>(j.parent<0?root:bones[j.parent]).add(bones[i]));
 root.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);skeleton.computeBoneTexture();
 const by=Object.fromEntries(bones.map(b=>[b.name,b]));
 const hand=new T.Vector3(),head=new T.Vector3(),chest=new T.Vector3();
 const S=P.length-1;
 /** v: continuous scene position 0–11. look: gaze target in NDC. */
 function pose(v:number,time:number,look:T.Vector2,hold:number,voice=0){
  const i=Math.min(S-1,Math.floor(v)),f=T.MathUtils.smootherstep(v-i,0,1);
  J.forEach((name,n)=>{const a=P[i][n],b=P[i+1][n],bone=by[name];bone.rotation.set(T.MathUtils.lerp(a[0],b[0],f),T.MathUtils.lerp(a[1],b[1],f),T.MathUtils.lerp(a[2],b[2],f));});
  // Breath: thorax rises, shoulders follow a quarter-cycle later; weight shift every ~9s.
  const br=Math.sin(time*1.15),sway=Math.sin(time*.69);
  by.spine03.rotation.x-=br*.018;by.spine01.rotation.z+=sway*.012;by['clavicle.L'].rotation.z+=Math.sin(time*1.15-1)*.012;by['clavicle.R'].rotation.z-=Math.sin(time*1.15-1)*.012;
  // Micro-saccades + awareness of the visitor (strongest in the conversational scenes).
  const aware=.35+.65*(1-T.MathUtils.smoothstep(Math.abs(v-1.5),.6,2.2))+.6*(1-T.MathUtils.smoothstep(Math.abs(v-10),.3,1));
  const sac=Math.sin(time*.37)*Math.sin(time*1.9)*.02;
  by.head.rotation.y+=look.x*.22*aware+sac;by.head.rotation.x+=-look.y*.10*aware-voice*.03+Math.sin(time*.5)*.012;
  by.neck01.rotation.y+=look.x*.08*aware;
  if(by['eye.L']){const ex=-look.y*.12*aware,ey=look.x*.26*aware+sac*2;by['eye.L'].rotation.set(ex,ey,0);by['eye.R'].rotation.set(ex,ey,0);}
  // Speech leads the head by a small amount; opposite shoulder follows the sternum.
  const conversational=1-T.MathUtils.smoothstep(Math.abs(v-1.5),.8,2.5);
  by.spine03.rotation.x-=voice*.018*conversational;
  by.neck01.rotation.x-=voice*.024*conversational;
  by['clavicle.R'].rotation.z+=voice*.016*conversational;
  if(by.jaw)by.jaw.rotation.x=voice*.16;
  const curl=T.MathUtils.lerp(fingerCurl[i],fingerCurl[i+1],f);
  for(const side of ['L','R'])for(let finger=1;finger<=5;finger++)for(let seg=1;seg<=3;seg++){
   const b=by[`finger${finger}-${seg}.${side}`];if(!b)continue;
   const c=(side==='L'?curl:curl*.8+.1)*(finger===1?.35:1)*(seg===1?.7:1)-hold*.15;
   b.rotation.x=c*(.55+.1*finger)+Math.sin(time*.9+finger*.7+seg)*.012;
  }
  root.updateMatrixWorld(true);skeleton.update();
  (by['finger2-3.R']??by['wrist.R']).getWorldPosition(hand);by.head.getWorldPosition(head);by.spine03.getWorldPosition(chest);
 }
 return {pose,hand,head,chest,skeleton,dispose:()=>skeleton.dispose()};
}

const boneCode=`uniform highp sampler2D uBones;
mat4 bone(float x){int i=int(x)*4;int w=textureSize(uBones,0).x;ivec2 q=ivec2(i%w,i/w);return mat4(texelFetch(uBones,q,0),texelFetch(uBones,q+ivec2(1,0),0),texelFetch(uBones,q+ivec2(2,0),0),texelFetch(uBones,q+ivec2(3,0),0));}
mat4 skinning(vec4 i,vec4 w){return bone(i.x)*w.x+bone(i.y)*w.y+bone(i.z)*w.z+bone(i.w)*w.w;}`;
const noise=`vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(dot(hash3(i),f),dot(hash3(i+vec3(1,0,0)),f-vec3(1,0,0)),f.x),mix(dot(hash3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(hash3(i+vec3(1,1,0)),f-vec3(1,1,0)),f.x),f.y),
  mix(mix(dot(hash3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(hash3(i+vec3(1,0,1)),f-vec3(1,0,1)),f.x),mix(dot(hash3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(hash3(i+vec3(1,1,1)),f-vec3(1,1,1)),f.x),f.y),f.z);}
vec3 curl(vec3 p){float e=.1;vec3 dx=vec3(e,0,0),dy=vec3(0,e,0),dz=vec3(0,0,e);
 vec3 a=vec3(vnoise(p),vnoise(p+19.1),vnoise(p+47.3));
 vec3 bx=vec3(vnoise(p+dx),vnoise(p+dx+19.1),vnoise(p+dx+47.3)),by=vec3(vnoise(p+dy),vnoise(p+dy+19.1),vnoise(p+dy+47.3)),bz=vec3(vnoise(p+dz),vnoise(p+dz+19.1),vnoise(p+dz+47.3));
 return vec3((by.z-a.z)-(bz.y-a.y),(bz.x-a.x)-(bx.z-a.z),(bx.y-a.y)-(by.x-a.x))/e;}`;

/**
 * Three coordinated layers sharing one skeleton texture:
 *  - shell: a skinned obsidian surface with a fresnel silhouette, so the body has mass and occludes itself
 *  - skin:  the anatomical particle surface (cool white, lit by key/rim, eye sockets shaded not glowing)
 *  - the transformation path: formation from a curl-noise field, dissolve toward the wordmark, cursor fields
 */
export function particleCharacter(data:Int16Array,surface:Int16Array,rig:ReturnType<typeof performer>,font:string){
 const count=data.length/14,g=new T.BufferGeometry(),positions=new Float32Array(count*3),normals=positions.slice(),seed=positions.slice(),index=new Float32Array(count*4),weight=index.slice(),letters=positions.slice();
 let rng=37915;const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const mask=document.createElement('canvas');mask.width=1400;mask.height=300;
 const ctx=mask.getContext('2d',{willReadFrequently:true})!;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
 if('letterSpacing' in ctx)(ctx as CanvasRenderingContext2D&{letterSpacing:string}).letterSpacing='34px';ctx.fillText('THOZHA',700,150);
 const px=ctx.getImageData(0,0,1400,300).data,cells:number[][]=[];
 for(let y=0;y<300;y+=2)for(let x=0;x<1400;x+=2)if(px[(y*1400+x)*4+3]>150)cells.push([x,y]);
 for(let i=0;i<count;i++){
  const c=cells[Math.floor(random()*cells.length)]??[700,150];
  letters.set([(c[0]+random()-700)*.0052,2.3+(150-c[1]-random())*.0052,(random()-.5)*.08],i*3);
  for(let j=0;j<3;j++){positions[i*3+j]=data[i*14+j]/7200;normals[i*3+j]=data[i*14+j+3]/30000;seed[i*3+j]=random();}
  for(let j=0;j<4;j++){index[i*4+j]=data[i*14+j+6];weight[i*4+j]=data[i*14+j+10]/30000;}
 }
 for(const [name,array,size] of [['position',positions,3],['normal',normals,3],['aSeed',seed,3],['aIndex',index,4],['aWeight',weight,4],['aLetter',letters,3]] as const)g.setAttribute(name,new T.BufferAttribute(array,size));
 const u={uBones:{value:rig.skeleton.boneTexture},uTime:{value:0},uForm:{value:1},uPresence:{value:1},uMorph:{value:0},uPixel:{value:1},
  uForce:{value:0},uHold:{value:0},uHit:{value:new T.Vector3(20,20,20)},uVel:{value:new T.Vector3()},uPulse:{value:0},uSignal:{value:0},uLetterScale:{value:1},
  uBlink:{value:0},uLook:{value:0},uFil:{value:1},uKeyTone:{value:new T.Color(0xe1e4f6)},uRimTone:{value:new T.Color(0xb4bce7)},uKey:{value:new T.Vector3(-.45,.75,.48).normalize()},uRim:{value:new T.Vector3(.7,.3,-.65).normalize()},uDissolve:{value:0},uFlow:{value:null as T.Texture|null}};
 const material=new T.ShaderMaterial({uniforms:u,glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 in vec3 aSeed,aLetter;in vec4 aIndex,aWeight;
 uniform vec3 uHit,uVel,uKey,uRim;uniform sampler2D uFlow;
 uniform float uTime,uForm,uPresence,uMorph,uPixel,uForce,uHold,uPulse,uSignal,uLetterScale,uDissolve;
 out float vAlpha,vLight,vSignal,vCool;
 ${boneCode}
 ${noise}
 void main(){
  mat4 skin=skinning(aIndex,aWeight);
  vec3 n=normalize(mat3(skin)*normal);vec3 body=(skin*vec4(position,1.)).xyz;
  // Internal signal: slow luminous filaments rising through the torso and head (no flicker).
  float trace=pow(max(0.,sin(position.y*9.-uTime*1.6+vnoise(position*6.)*3.)),24.);
  float core=1.-smoothstep(.0,.35,abs(position.x))*.6;
  vSignal=trace*core*uSignal;
  body+=n*(vSignal*.012);
  // Formation: particles condense from a curl-noise field, feet-to-crown with per-particle lag.
  float order=.62*clamp(position.y/4.1,0.,1.)+.38*aSeed.z;
  float f=smoothstep(0.,1.,clamp((uForm*1.4-order)*2.2,0.,1.));
  vec3 field=vec3(aSeed.x-.5,aSeed.y,aSeed.z-.5)*vec3(9.,6.,7.)+vec3(0.,.2,-2.);
  field+=curl(field*.22+uTime*.05)*.9;
  vec3 p=mix(field,body,f);
  // Dissolve (scene 04): the surface sheds into a coherent stream that drifts toward the corridor.
  float shed=smoothstep(0.,1.,clamp(uDissolve*1.6-aSeed.y*.6,0.,1.));
  p+= (curl(body*1.3+uTime*.15)*.35+vec3(-.4,.3,-2.6)*aSeed.x)*shed;
  // Wordmark morph.
  float m=smoothstep(0.,1.,clamp(uMorph*1.35-aSeed.y*.35,0.,1.));
  vec3 letter=aLetter;letter.xy*=uLetterScale;letter.y+=2.2*(1.-uLetterScale);
  p=mix(p,letter+curl(letter*2.+uTime*.1)*.02,m)+curl(p*.6)*sin(m*3.14159)*.45;
  // Cursor: radial push on movement, gathering pull while held, velocity-drag along the stroke.
  vec3 dlt=p-uHit;float d=length(dlt);float fall=exp(-d*d*7.);
  p+=dlt/max(d,.08)*fall*(uForce*.22-uHold*.16);
  p+=uVel*fall*.35+curl(p*4.+uTime)*fall*.04*(uForce+uHold);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  // Flow field: the pointer's fluid trail pushes particles in view space; strength scales with the field's energy.
  vec4 clip0=projectionMatrix*mv;vec2 suv=clip0.xy/clip0.w*.5+.5;
  vec4 fl=(suv.x>0.&&suv.x<1.&&suv.y>0.&&suv.y<1.)?texture(uFlow,suv):vec4(0.);
  float swirl=fl.z*(.5+.5*aSeed.x);
  mv.xy+=fl.xy*.035*(-mv.z)*.12*(.6+.8*aSeed.z);mv.z+=swirl*.05*(aSeed.y-.5);
  gl_Position=projectionMatrix*mv;
  // Lighting in world space so the light stays put while the camera moves.
  float key=max(0.,dot(n,uKey)),rim=pow(max(0.,dot(n,uRim)),1.6),fill=.5+.5*n.y;
  vec3 viewN=normalize(normalMatrix*n);float edge=pow(1.-abs(viewN.z),2.5);
  // Eyes: dark irises with a thin limbal ring, sockets in shadow. No emissive eyes.
  vec3 rest=position;
  float eyeL=distance(rest,vec3(.0732,3.7685,.2964)),eyeR=distance(rest,vec3(-.0732,3.7685,.2964));
  float eye=min(eyeL,eyeR);
  float face=smoothstep(3.45,3.6,rest.y)*smoothstep(.0,.12,rest.z);
  vLight=(.06+key*.95+rim*.75+fill*.08)+edge*.22*smoothstep(.03,.07,eye);
  vLight*=mix(1.,1.12,face);
  vLight=mix(.4+aSeed.z*.3,vLight,f*(1.-m));
  vLight+=uPulse*fall*.4;
  vCool=clamp(rim*.8+vSignal,0.,1.);
  float lowFade=smoothstep(.05,.9,rest.y);
  vAlpha=mix(.22,.52,f)*uPresence*(1.-shed*.75)*lowFade*(.86+.14*aSeed.y);
  vAlpha*=mix(1.,mix(.29,.12,face),smoothstep(.82,1.,uForm)*(1.-uDissolve));
  vAlpha=mix(vAlpha,.78*(.85+.15*aSeed.y),m);vLight+=swirl*.35;
  gl_PointSize=clamp((1.05+aSeed.y*.3)*uPixel*(4.6/max(1.4,-mv.z))*(1.-face*.2),1.,4.2);
 }`,fragmentShader:`in float vAlpha,vLight,vSignal,vCool;out vec4 result;
 void main(){vec2 v=gl_PointCoord-.5;float d=length(v);if(d>.5)discard;float e=1.-smoothstep(.22,.5,d);
  vec3 c=mix(vec3(.93,.92,.90),vec3(.80,.84,.97),vCool);c=mix(c,vec3(.74,.70,1.),vSignal*.7);
  result=vec4(c*clamp(vLight,0.,1.4),e*vAlpha);}`});
 const points=new T.Points(g,material);points.frustumCulled=false;points.renderOrder=3;

 const vertexCount=surface[0],faceCount=surface[1];
 if(2+vertexCount*14+faceCount*3!==surface.length)throw Error('Invalid surface pack');
 const sg=new T.BufferGeometry(),sp=new Float32Array(vertexCount*3),sn=sp.slice(),si=new Float32Array(vertexCount*4),sw=si.slice();
 for(let i=0;i<vertexCount;i++){const k=2+i*14;for(let j=0;j<3;j++){sp[i*3+j]=surface[k+j]/7200;sn[i*3+j]=surface[k+j+3]/30000;}for(let j=0;j<4;j++){si[i*4+j]=surface[k+j+6];sw[i*4+j]=surface[k+j+10]/30000;}}
 sg.setAttribute('position',new T.BufferAttribute(sp,3));sg.setAttribute('normal',new T.BufferAttribute(sn,3));sg.setAttribute('aIndex',new T.BufferAttribute(si,4));sg.setAttribute('aWeight',new T.BufferAttribute(sw,4));sg.setIndex(new T.BufferAttribute(new Uint16Array(surface.slice(2+vertexCount*14)),1));
 const shellOpacity={value:1};
 const shell=new T.Mesh(sg,new T.ShaderMaterial({uniforms:{...u,shellOpacity},glslVersion:T.GLSL3,transparent:true,vertexShader:`
 in vec4 aIndex,aWeight;uniform vec3 uHit;uniform float uForce,uHold;out vec3 vn,vw,rest;
 ${boneCode}
 void main(){mat4 b=skinning(aIndex,aWeight);vec3 n=normalize(mat3(b)*normal),p=(b*vec4(position,1.)).xyz-n*.008;
  vec3 d=p-uHit;float r=length(d);p+=d/max(.08,r)*exp(-r*r*7.)*(uForce*.22-uHold*.16);
  rest=position;vn=n;vec4 w=modelMatrix*vec4(p,1.);vw=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`in vec3 vn,vw,rest;out vec4 result;uniform float shellOpacity,uTime,uLook;uniform vec3 uKey,uRim,uKeyTone,uRimTone;
 ${noise}
 void main(){vec3 n=normalize(vn);float ndv=max(0.,dot(n,vw));float fr=pow(1.-ndv,3.);float k=max(0.,dot(n,uKey));float r=pow(max(0.,dot(n,uRim)),2.);
  // One material for the whole body: polished graphite with a titanium sheen, contour lines that
  // follow the anatomy in rest space (they ride the rig) and a slow internal current. No skin, cloth or eyeballs.
  float contour=1.-smoothstep(.0,.09,abs(fract(rest.y*46.+vnoise(rest*5.)*.8)-.5)*2.);
  float current=pow(max(0.,sin(rest.y*7.-uTime*.9+vnoise(rest*3.+uTime*.05)*4.)),18.)*(1.-smoothstep(.0,.4,abs(rest.x)));
  float eye=min(distance(rest,vec3(.0732,3.7685,.2964)),distance(rest,vec3(-.0732,3.7685,.2964)));
  float socket=1.-.18*(1.-smoothstep(.02,.06,eye));
  vec3 c=vec3(.008,.009,.012)+uKeyTone*(.03*k*k)+uRimTone*(.5*r*fr+.14*fr);
  c+=uKeyTone*contour*(.02+.06*k)*mix(1.,.35,uLook);
  c+=vec3(.74,.72,1.)*current*.05;
  c*=socket;
  float a=shellOpacity*mix(1.,.62+fr*.38,uLook);
  result=vec4(c,a);}`}));
 shell.frustumCulled=false;shell.renderOrder=2;
 const K=Math.min(count,26000),fg=new T.BufferGeometry(),fp=new Float32Array(K*6),fn=fp.slice(),fs=fp.slice(),fi=new Float32Array(K*8),fw=fi.slice(),fe=new Float32Array(K*2);
 for(let i=0;i<K;i++){const src=Math.floor(i*count/K);for(const e of [0,1]){const d=i*2+e;fp.set(positions.subarray(src*3,src*3+3),d*3);fn.set(normals.subarray(src*3,src*3+3),d*3);fs.set(seed.subarray(src*3,src*3+3),d*3);fi.set(index.subarray(src*4,src*4+4),d*4);fw.set(weight.subarray(src*4,src*4+4),d*4);fe[d]=e;}}
 for(const [name,array,size] of [['position',fp,3],['normal',fn,3],['aSeed',fs,3],['aIndex',fi,4],['aWeight',fw,4],['aEnd',fe,1]] as const)fg.setAttribute(name,new T.BufferAttribute(array,size));
 const filaments=new T.LineSegments(fg,new T.ShaderMaterial({uniforms:u,glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 in vec3 aSeed;in vec4 aIndex,aWeight;in float aEnd;
 uniform vec3 uHit,uKey,uRim;uniform sampler2D uFlow;uniform float uTime,uForm,uPresence,uMorph,uDissolve,uForce,uHold,uFil,uSignal;
 out float vA;
 ${boneCode}
 ${noise}
 void main(){mat4 skin=skinning(aIndex,aWeight);vec3 n=normalize(mat3(skin)*normal);vec3 body=(skin*vec4(position,1.)).xyz;
  // A coherent comb: curl flow in rest space, projected onto the surface so strands lie along the body.
  vec3 c=curl(position*1.7+vec3(0.,-uTime*.06,0.));vec3 t=mat3(skin)*normalize(c+vec3(0.,1.2,0.));t=normalize(t-n*dot(t,n));
  float len=.035+.05*aSeed.x;
  float travel=fract(aSeed.y+uTime*(.05+.05*aSeed.z));
  vec3 p=body+n*.006+t*len*(aEnd-.5+ (travel-.5)*.6);
  vec3 dlt=p-uHit;float d=length(dlt);float fall=exp(-d*d*7.);
  p+=dlt/max(d,.08)*fall*(uForce*.26-uHold*.18)+t*fall*uForce*.08*aEnd;
  vec4 mv=modelViewMatrix*vec4(p,1.);vec4 c0=projectionMatrix*mv;vec2 suv=c0.xy/c0.w*.5+.5;
  vec4 fl=(suv.x>0.&&suv.x<1.&&suv.y>0.&&suv.y<1.)?texture(uFlow,suv):vec4(0.);mv.xy+=fl.xy*.004*(-mv.z)*(.4+aEnd);
  gl_Position=projectionMatrix*mv;
  float key=max(0.,dot(n,uKey)),rim=pow(max(0.,dot(n,uRim)),1.5);
  float order=.62*clamp(position.y/4.1,0.,1.)+.38*aSeed.z;float f=smoothstep(.6,1.,clamp((uForm*1.4-order)*2.2,0.,1.));
  vA=(.05+key*.32+rim*.5+uSignal*.08)*sin(travel*3.14159)*f*uPresence*(1.-uMorph)*(1.-uDissolve)*uFil*smoothstep(.05,.9,position.y)*mix(.35,1.,aEnd);}`,
 fragmentShader:`in float vA;out vec4 result;void main(){result=vec4(vec3(.86,.88,.95)*vA,vA);}`}));
 filaments.frustumCulled=false;filaments.renderOrder=4;
 return {points,shell,shellOpacity,filaments,u,count};
}
