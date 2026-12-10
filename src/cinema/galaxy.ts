import * as T from 'three';

/** Layered, perspective-correct dust sheets, not an astronomical simulation. */
export function galacticDisc(point:T.Vector2, force:{value:number}, phase:{value:number}, low:boolean) {
 const group=new T.Group();group.position.z=-4;
 const geometry=new T.PlaneGeometry(23,23);geometry.rotateX(-Math.PI/2);
 for(const height of (low?[-.16,.14]:[-.31,-.08,.18,.41])){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{point:{value:point},force,phase,height:{value:height},layers:{value:low?2:4}},
   vertexShader:`varying vec2 plane;varying vec4 frame;void main(){plane=position.xz;frame=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=frame;}`,
   fragmentShader:`varying vec2 plane;varying vec4 frame;uniform vec2 point;uniform float force,phase,height,layers;
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   float cloud(vec2 p){return .52*noise(p)+.26*noise(mat2(.8,.6,-.6,.8)*p*2.12)+.14*noise(p*4.6)+.08*noise(p*9.1);}
   void main(){vec2 uv=frame.xy/frame.w;vec2 d=uv-point;vec2 wake=vec2(-d.y,d.x)*exp(-dot(d,d)*13.)*min(force,1.4);
    vec2 p=plane+wake*1.18;float progress=smoothstep(1.45,4.05,phase);
    p.y*=mix(2.7,1.0,progress);float r=length(p);float a=atan(p.y,p.x+1e-5);float n=cloud(p*1.6+height*1.3);float fine=cloud(p*4.1-2.);
    float spiral=a*2.-3.32*log(1.+r*.79)+.7*(n-.5);float ridge=pow(.5+.5*cos(spiral),2.4);
    float ribbon=pow(.5+.5*cos(spiral*1.5+.55),3.8);float dust=smoothstep(.34,.66,cloud(p*2.65+vec2(height*2.,-.9)))*ribbon;
    float disc=exp(-r*.255)*(1.-smoothstep(7.8,10.9,r));float bulge=exp(-r*r*.34)*exp(-abs(height)*2.);
    float light=disc*(.29+ridge*1.92)*(.34+n*1.18)*(1.-.71*dust);
    vec3 cool=mix(vec3(.05,.13,.28),vec3(.34,.50,.66),fine);vec3 warm=vec3(.94,.58,.29);
    vec3 color=mix(cool,warm,clamp(exp(-r*.4)+.12*noise(p*.5),0.,1.));
    color*=.47+light*.83;color+=bulge*mix(warm,vec3(1.,.94,.81),bulge)*1.7;
    float alpha=clamp((light*.62+bulge*.85)*(1.75/layers),0.,.89)*mix(.36,1.,progress);
    gl_FragColor=vec4(color,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
  const sheet=new T.Mesh(geometry,material);sheet.position.y=height;sheet.renderOrder=1;group.add(sheet);
 }
 return group;
}

export const opticalPass=`uniform sampler2D a,b,field;uniform float lens,aspect;uniform vec2 center;varying vec2 vUv;
void main(){
 vec2 q=vUv-center;q.x*=aspect;float d=length(q);float radius=mix(-.09,length(vec2(aspect,1.))+.13,lens*lens);
 float edge=d-radius;float lensPulse=sin(3.14159265*lens);vec2 radial=normalize(q+vec2(1.e-5));radial.x/=aspect;
 float bend=exp(-abs(edge)*11.)*.09*lensPulse;float dispersion=.008*lensPulse*exp(-abs(edge)*19.);
 vec2 wave=texture2D(field,vUv).xy*.014*exp(-abs(edge)*10.)*lensPulse;
 vec2 uv=clamp(vUv+radial*bend+wave,.003,.997);
 vec3 exterior=vec3(texture2D(a,uv+radial*dispersion).r,texture2D(a,uv).g,texture2D(a,uv-radial*dispersion).b);
 vec3 interior=texture2D(b,clamp(vUv-radial*bend*.42,.003,.997)).rgb;
 float aperture=1.-smoothstep(-.027,.023,edge);vec3 col=mix(exterior,interior,aperture);
 col+=vec3(.80,.52,.28)*exp(-abs(edge)*95.)*lensPulse*.19;gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
