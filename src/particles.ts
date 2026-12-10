import * as T from 'three';
export function figure(data:Int16Array){
 const n=data.length/6, positions=new Float32Array(n*3),normals=new Float32Array(n*3),seeds=new Float32Array(n*3);
 let seed=43; const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<n;i++)for(let j=0;j<3;j++){positions[i*3+j]=data[i*6+j]/14000;normals[i*3+j]=data[i*6+j+3]/30000;seeds[i*3+j]=rand();}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,3));geometry.setAttribute('seed',new T.BufferAttribute(seeds,3));
 const uniforms={time:{value:0},form:{value:.56},vis:{value:1},pixel:{value:1},signal:{value:0},pose:{value:0},phase:{value:0},cursor:{value:new T.Vector2(5,5)},force:{value:0},hold:{value:0},aspect:{value:1},pulse:{value:0}};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
 attribute vec3 seed;
 uniform float time,form,vis,pixel,signal,pose,phase,force,hold,aspect,pulse;
 uniform vec2 cursor;
 varying float vLight,vAlpha,vSignal,vStar;
 float hash(float a){return fract(sin(a*91.77)*43758.5453);}
 void main(){
  vec3 p=position;vec3 n=normalize(normal);
  float breath=sin(time*.93+p.y*.9)*.009;
  p+=n*breath*(.35+.65*smoothstep(-1.,.2,p.y));
  p.x+=sin(time*.63+p.y*.85)*.012*smoothstep(.3,.9,p.y);
  float arm=smoothstep(.46,.95,p.x)*(1.-smoothstep(-.12,.40,p.y));
  p.z+=pose*arm*.62;p.y+=pose*arm*.48;p.x+=pose*arm*.105;
  float band=fract(p.y*1.8-time*.34+p.x*.17);
  vSignal=pow(max(0.,1.-14.*abs(band-.7)),1.8)*(.2+.8*seed.x)*signal;
  p+=n*(vSignal*.024+pulse*.022)*sin(time*4.+p.y*12.);
  float f=smoothstep(0.,1.,clamp(form*1.27 - .15*smoothstep(-.6,.96,position.y)- seed.z*.10,0.,1.));
  float th=seed.x*6.28318 + (1.-f)*(2.4+seed.z*2.);
  float rad=(.2+pow(seed.y,.62)*2.8);
  vec3 scattered=vec3(cos(th)*rad,(seed.z-.48)*3.4+sin(th)*.27,sin(th)*rad*.63-.7);
  p=mix(scattered,p,f);
  p+=vec3(sin(time*.25+seed.x*10.),cos(time*.21+seed.y*8.),0.)*(1.-f)*.045;
  vec4 mv=modelViewMatrix*vec4(p,1.);vec4 clip=projectionMatrix*mv;
  vec2 screen=clip.xy/clip.w;vec2 d=screen-cursor;d.x*=aspect;
  float dist=length(d);float envelope=exp(-dist*dist*17.);
  vec2 dir=d/max(dist,.04);dir.x/=aspect;
  clip.xy+=(dir*(force*.29-hold*.205)+vec2(sin(p.y*16.+time*5.),cos(p.x*15.-time*3.))*.07*force)*envelope*clip.w;
  gl_Position=clip;
  vec3 nm=normalize(normalMatrix*n);
  float lit=max(0.,dot(nm,normalize(vec3(-.65,.68,.62))));
  float rim=pow(1.-abs(nm.z),2.0)*max(0.,dot(nm,normalize(vec3(.9,.25,-.1))));
  float visibleFace=smoothstep(-.31,.40,nm.z);
  float facial=smoothstep(.43,.78,position.y)*(1.-smoothstep(.34,.73,abs(position.x)));
  vLight=(.08+.94*lit+.64*rim)*mix(.13,1.,visibleFace);
  vLight*=1.+facial*.38;
  vLight=mix(.14+seed.z*.16,vLight,f);
  vStar=step(.982,seed.z);
  float fade=smoothstep(-1.50,-.66,position.y);
  vAlpha=vis*mix(.12+.25*step(.975,seed.z),(.47+.44*seed.x)*fade,f);
  gl_PointSize=clamp((.68+pow(seed.y,1.7)*1.13+1.05*vStar)*pixel*(3.6/max(1.7,-mv.z)),.7,5.5);
 }`,fragmentShader:`varying float vLight,vAlpha,vSignal,vStar;
 void main(){vec2 v=gl_PointCoord-.5;float d=dot(v,v);if(d>.25)discard;float dotGlow=exp(-d*10.)*smoothstep(.25,.09,d);vec3 cold=vec3(.64,.58,.78);vec3 hot=vec3(1.,.97,1.);vec3 ink=mix(cold,hot,clamp(vLight+vStar*.26,0.,1.));ink=mix(ink,vec3(.78,.64,1.),vSignal*.75);gl_FragColor=vec4(ink,dotGlow*vAlpha*(vLight+vSignal*.62+vStar*.21));}`});
 const mesh=new T.Points(geometry,material);mesh.frustumCulled=false;return {mesh,uniforms};
}
export function dust(){
 const geometry=new T.BufferGeometry(), a=new Float32Array(540*3);let seed=274;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<a.length;i+=3){a[i]=(rand()-.5)*14;a[i+1]=(rand()-.5)*8;a[i+2]=-rand()*9;}
 geometry.setAttribute('position',new T.BufferAttribute(a,3));
 return new T.Points(geometry,new T.PointsMaterial({color:0x9787b6,transparent:true,opacity:.42,size:.014,depthWrite:false}));
}
