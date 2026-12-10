import * as T from 'three';
export type Joint={name:string;parent:number;p:number[];tail:number[]};
export function performer(joints:Joint[]){
 const bones=joints.map(j=>{const b=new T.Bone();b.name=j.name;b.position.fromArray(j.p);if(j.parent>=0)b.position.sub(new T.Vector3().fromArray(joints[j.parent].p));return b;});
 const root=new T.Group();joints.forEach((j,i)=>(j.parent<0?root:bones[j.parent]).add(bones[i]));
 root.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);skeleton.computeBoneTexture();
 const by=Object.fromEntries(bones.map(b=>[b.name,b]));
 const keys=[0,1,2,3,4,5,6,7,8];
 // Look down, lift on approach, regard the visitor, roll the shoulder, then reach and settle.
 const poses:Record<string,number[][]>={
  head:[[.20,-.16,-.045],[.035,-.19,-.035],[-.04,.13,.04],[.04,.24,.02],[.01,.21,.03],[-.055,-.19,-.03],[.09,.19,.02],[-.08,.02,-.04],[0,0,0]],
  spine01:[[.055,-.06,0],[.028,-.04,-.04],[-.025,.08,-.02],[.03,.14,0],[.03,.15,.015],[-.06,.10,-.055],[.02,-.12,-.025],[-.055,-.09,.025],[0,0,0]],
  'upperarm01.L':[[.14,.035,-.39],[.19,-.055,-.33],[.17,0,-.39],[.13,0,-.42],[.23,.02,-.41],[-.60,-.35,.16],[.04,-.09,-.32],[-.19,-.12,-.09],[0,0,-.39]],
  'upperarm01.R':[[.20,-.08,.40],[.20,.04,.36],[.19,0,.38],[.15,-.015,.35],[.13,0,.43],[.15,.11,.36],[-.34,.41,-.02],[-.19,.12,.09],[0,0,.39]],
  'lowerarm01.L':[[-.17,0,.07],[-.17,0,.08],[-.19,0,.05],[-.17,0,.05],[-.2,0,.06],[-.37,-.12,.08],[-.24,.11,.12],[-.29,.14,.06],[-.18,0,.07]],
  'lowerarm01.R':[[-.18,0,-.1],[-.22,0,-.1],[-.17,0,-.1],[-.16,0,-.07],[-.13,0,-.05],[-.21,0,-.09],[-.26,.16,-.25],[-.32,-.14,-.16],[-.18,0,-.07]],
  'wrist.L':[[.10,0,0],[.16,0,0],[.09,0,0],[.1,0,0],[.1,0,0],[-.15,.38,.24],[.07,0,.13],[-.1,.08,.10],[.10,0,0]],
 };
 const hand=new T.Vector3();
 function pose(progress:number,time:number,look:T.Vector2,hold:number,voice=0){
  const i=Math.min(7,Math.floor(progress)),j=keys[i+1],f=T.MathUtils.smoothstep(progress-i,0,1);
  for(const [name,posesAt] of Object.entries(poses)){const a=posesAt[i],b=posesAt[j];by[name].rotation.set(T.MathUtils.lerp(a[0],b[0],f),T.MathUtils.lerp(a[1],b[1],f),T.MathUtils.lerp(a[2],b[2],f));}
  const react=1-T.MathUtils.smoothstep(Math.abs(progress-2),.16,1.25);
  by.head.rotation.y+=look.x*.17*react;by.head.rotation.x+=look.y*.085*react-voice*.035; if(by.jaw)by.jaw.rotation.x=voice*.11;
  by.spine01.rotation.x+=Math.sin(time*1.32)*.023;by.spine03.rotation.z=Math.sin(time*.8)*.018;
  for(const side of ['L','R'])for(let finger=2;finger<=5;finger++)for(let segment=1;segment<=3;segment++){
   const reach=(1-T.MathUtils.smoothstep(Math.abs(progress-(side==='L'?5:6)),.07,1));
   const bone=by[`finger${finger}-${segment}.${side}`];
   bone.rotation.x=.14+.055*(finger-2)-reach*(.12+.13*hold)+Math.sin(time*1.1+finger*.5)*.018;
  }
  root.updateMatrixWorld(true);skeleton.update();by['finger2-3.L'].getWorldPosition(hand);
 }
 return {pose,hand,skeleton,dispose:()=>skeleton.dispose()};
}

export function particleCharacter(data:Int16Array,surface:Int16Array,rig:ReturnType<typeof performer>){
 const count=data.length/14,g=new T.BufferGeometry(), positions=new Float32Array(count*3),normals=positions.slice(),seed=positions.slice(),index=new Float32Array(count*4),weight=index.slice(),letters=positions.slice();
 let rng=37915;const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 // Sample the same outline as the opening title, then give each point a physical depth.
 const mask=document.createElement('canvas');mask.width=1024;mask.height=300;
 const ctx=mask.getContext('2d',{willReadFrequently:true})!;ctx.font='700 254px Barlow, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText('THOZHA',512,142);
 const pixels=ctx.getImageData(0,0,1024,300).data, cells:number[][]=[];
 for(let y=0;y<300;y+=2)for(let x=0;x<1024;x+=2)if(pixels[(y*1024+x)*4+3]>170)cells.push([x,y]);
 for(let i=0;i<count;i++){
  const c=cells[Math.floor(random()*cells.length)];
  letters.set([(c[0]+random()-512)*.0092,2.17+(147-c[1]-random())*.0092,(random()-.5)*.19],i*3);
  for(let j=0;j<3;j++){positions[i*3+j]=data[i*14+j]/7200;normals[i*3+j]=data[i*14+j+3]/30000;seed[i*3+j]=random();}
  for(let j=0;j<4;j++){index[i*4+j]=data[i*14+j+6];weight[i*4+j]=data[i*14+j+10]/30000;}
 }
 for(const [name,array,size] of [['position',positions,3],['normal',normals,3],['aSeed',seed,3],['aIndex',index,4],['aWeight',weight,4],['aLetter',letters,3]] as const)g.setAttribute(name,new T.BufferAttribute(array,size));
 const u={uBones:{value:rig.skeleton.boneTexture},uTime:{value:0},uForm:{value:.99},uPresence:{value:1},uMorph:{value:0},uPixel:{value:1},uForce:{value:0},uHold:{value:0},uHit:{value:new T.Vector3(20,20,20)},uPulse:{value:0},uSignal:{value:0},uLetterScale:{value:1}};
 const boneCode=`mat4 bone(float x){int i=int(x)*4; int w=textureSize(uBones,0).x; ivec2 q=ivec2(i%w,i/w); return mat4(texelFetch(uBones,q,0),texelFetch(uBones,q+ivec2(1,0),0),texelFetch(uBones,q+ivec2(2,0),0),texelFetch(uBones,q+ivec2(3,0),0));}`;
 const material=new T.ShaderMaterial({uniforms:u,glslVersion:T.GLSL3,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 in vec3 aSeed,aLetter;in vec4 aIndex,aWeight;
 uniform highp sampler2D uBones;uniform vec3 uHit;
 uniform float uTime,uForm,uPresence,uMorph,uPixel,uForce,uHold,uPulse,uSignal,uLetterScale;
 out float vAlpha,vHeat,vLight,vAccent;
 ${boneCode}
 void main(){
  mat4 skin=bone(aIndex.x)*aWeight.x+bone(aIndex.y)*aWeight.y+bone(aIndex.z)*aWeight.z+bone(aIndex.w)*aWeight.w;
  vec3 n=normalize(mat3(skin)*normal);vec3 body=(skin*vec4(position,1.)).xyz;
  float vein=pow(max(0.,cos(body.y*17.+body.z*6.-uTime*2.7)),18.)*uSignal*(1.-.76*smoothstep(3.59,3.75,position.y));
  body+=n*(sin(uTime*.91+body.y)*.004+vein*.016);
  float f=smoothstep(0.,1.,clamp((uForm-(.15*position.y/4.2+.16*aSeed.z))*1.50,0.,1.));
  float angle=aSeed.x*6.283+(1.-f)*(1.8+aSeed.z*2.2);float radius=.32+pow(aSeed.y,.8)*4.2;
  vec3 scatter=vec3(cos(angle)*radius,.08+aSeed.z*5.2,sin(angle)*radius*.66-.8);
  scatter.y+=sin(angle*2.+uTime*.75)*.29;vec3 p=mix(scatter,body+n*.012,f);
  float m=smoothstep(0.,1.,clamp(uMorph*1.28-aSeed.y*.28,0.,1.));
  vec3 letter=aLetter;letter.xy*=uLetterScale;letter.y+=2.06*(1.-uLetterScale);
  vec3 drift=vec3(sin(aSeed.z*11.+m*5.)*.62,cos(aSeed.x*8.+m*4.)*.94,sin(aSeed.y*7.+m*7.)*.82)*sin(m*3.14159);
  p=mix(p,letter,m)+drift;
  vec3 difference=p-uHit; float d=length(difference);float field=exp(-d*d*3.6);
  p+=difference/max(d,.13)*field*(uForce*.34-uHold*.23)*(1.-m*.7);
  p+=n*field*sin(uTime*6.+p.y*12.)*.037*(uForce+uHold);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  vec3 nn=normalize(normalMatrix*n);float face=max(.0,dot(nn,normalize(vec3(-.58,.17,.80))));
  float rim=pow(1.-abs(nn.z),1.7)*max(.0,dot(nn,normalize(vec3(.88,.28,-.18))));
  float frontal=smoothstep(-.28,.52,nn.z);float head=smoothstep(3.68,3.9,position.y);
  vLight=mix(.14+aSeed.z*.30,(.31+face*.78+rim*.45)*mix(.44,1.,frontal),f);vLight*=1.+head*.04;
  vHeat=clamp(rim*1.4+(1.-face)*.53+vein*.41,0.,1.);vLight=mix(vLight,.57+aSeed.x*.37,m);vHeat=mix(vHeat,.41+aSeed.y*.29,m);
  vAccent=step(.986,aSeed.x);vAlpha=(mix(.24,.86,f)*uPresence+m*.76*(1.-uPresence))*(.58+.42*aSeed.y);
  vLight+=vein*.44+uPulse*.22*field;
  gl_PointSize=clamp((.9+pow(aSeed.y,1.5)*1.25+vAccent*.88)*uPixel*(5.8/max(2.2,-mv.z))*(1.-head*.30*(1.-m)),.65,5.1);
 }`,fragmentShader:`in float vAlpha,vHeat,vLight,vAccent;out vec4 result;
 void main(){vec2 v=gl_PointCoord-.5;float d=dot(v,v);if(d>.25)discard;float edge=exp(-d*7.)*(1.-smoothstep(.11,.25,d));vec3 c=mix(vec3(1.,.96,.86),vec3(1.,.50,.26),vHeat);result=vec4(c,edge*vAlpha*clamp(vLight+vAccent*.22,0.,1.14));}`});
 const points=new T.Points(g,material);points.frustumCulled=false;
 points.renderOrder=3;
 const vertexCount=surface[0],faceCount=surface[1];
 if(2+vertexCount*14+faceCount*3!==surface.length)throw Error('Invalid surface pack');
 const shellGeometry=new T.BufferGeometry(),sp=new Float32Array(vertexCount*3),sn=sp.slice(),si=new Float32Array(vertexCount*4),sw=si.slice();
 for(let i=0;i<vertexCount;i++){const k=2+i*14;for(let j=0;j<3;j++){sp[i*3+j]=surface[k+j]/7200;sn[i*3+j]=surface[k+j+3]/30000;}for(let j=0;j<4;j++){si[i*4+j]=surface[k+j+6];sw[i*4+j]=surface[k+j+10]/30000;}}
 shellGeometry.setAttribute('position',new T.BufferAttribute(sp,3));shellGeometry.setAttribute('normal',new T.BufferAttribute(sn,3));shellGeometry.setAttribute('aIndex',new T.BufferAttribute(si,4));shellGeometry.setAttribute('aWeight',new T.BufferAttribute(sw,4));shellGeometry.setIndex(new T.BufferAttribute(new Uint16Array(surface.slice(2+vertexCount*14)),1));
 const shellOpacity={value:1};
 const shell=new T.Mesh(shellGeometry,new T.ShaderMaterial({uniforms:{...u,shellOpacity},glslVersion:T.GLSL3,transparent:true,vertexShader:`
 in vec4 aIndex,aWeight;uniform highp sampler2D uBones;uniform vec3 uHit;uniform float uForce,uHold;out vec3 shade;
 ${boneCode}
 void main(){mat4 b=bone(aIndex.x)*aWeight.x+bone(aIndex.y)*aWeight.y+bone(aIndex.z)*aWeight.z+bone(aIndex.w)*aWeight.w;
 vec3 n=normalize(mat3(b)*normal),p=(b*vec4(position,1.)).xyz-n*.006;vec3 d=p-uHit;float r=length(d);p+=d/max(.13,r)*exp(-r*r*3.6)*(uForce*.34-uHold*.23);
 shade=normalize(normalMatrix*n);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`in vec3 shade;out vec4 result;uniform float shellOpacity;
 void main(){vec3 n=normalize(shade);float d=max(0.,dot(n,vec3(-.57,.18,.80)));float r=pow(1.-abs(n.z),2.);result=vec4(vec3(.028,.030,.033)+vec3(.114,.103,.089)*d+vec3(.028,.012,.004)*r,shellOpacity);}`}));
 shell.frustumCulled=false;shell.renderOrder=2;
 return {points,shell,shellOpacity,u,count};
}
