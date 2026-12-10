import * as T from 'three';
/**
 * Pointer flow field. A small ping-pong velocity/density texture (independent of display resolution):
 * each step self-advects, decays exponentially and receives a Gaussian splat carrying the pointer's
 * screen-space velocity. The result drives particle displacement, surface warp and the local screen warp.
 * Idle-aware: once the field has decayed and the pointer is still, steps stop entirely.
 */
export function flowField(renderer:T.WebGLRenderer,size=128){
 const opts={type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false};
 let read=new T.WebGLRenderTarget(size,size,opts),write=new T.WebGLRenderTarget(size,size,opts);
 const u={uPrev:{value:read.texture as T.Texture},uPoint:{value:new T.Vector2(-9,-9)},uDelta:{value:new T.Vector2()},uAspect:{value:1},uDt:{value:.016},uRadius:{value:.0045},uPress:{value:0}};
 const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D uPrev;uniform vec2 uPoint,uDelta;uniform float uAspect,uDt,uRadius,uPress;
  void main(){
   vec4 here=texture2D(uPrev,v);
   // semi-Lagrangian self-advection: the field carries itself along its own velocity
   vec4 c=texture2D(uPrev,v-here.xy*uDt*.9);
   // light diffusion so strokes widen and soften as they travel
   vec2 px=vec2(1./${size}.);
   vec4 blur=(texture2D(uPrev,v+vec2(px.x,0.))+texture2D(uPrev,v-vec2(px.x,0.))+texture2D(uPrev,v+vec2(0.,px.y))+texture2D(uPrev,v-vec2(0.,px.y)))*.25;
   c=mix(c,blur,.18);
   c*=exp(-uDt*vec4(2.1,2.1,1.6,1.6));
   vec2 d=v-uPoint;d.x*=uAspect;float g=exp(-dot(d,d)/uRadius);
   c.xy+=uDelta*g*6.;c.z+=g*(length(uDelta)*14.+uPress*.05);c.z=min(c.z,1.5);c.xy=clamp(c.xy,-3.,3.);
   gl_FragColor=c;}`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material),scene=new T.Scene(),cam=new T.Camera();quad.frustumCulled=false;scene.add(quad);
 for(const t of [read,write]){renderer.setRenderTarget(t);renderer.clear();}renderer.setRenderTarget(null);
 let energy=0,idle=0;
 const last=new T.Vector2(9,9);
 const out={texture:read.texture as T.Texture,
  /** ndc in [-1,1]; inside=false when the pointer left the window. */
  step(dt:number,ndc:T.Vector2,inside:boolean,press:number,aspect:number){
   const p=new T.Vector2(ndc.x*.5+.5,ndc.y*.5+.5);
   const moved=inside&&last.x<5?p.clone().sub(last):new T.Vector2();
   last.copy(inside?p:new T.Vector2(9,9));
   const speed=moved.length();energy=Math.max(energy*Math.exp(-dt*1.6),Math.min(1.5,speed*30+press*.2));
   if(energy<.002&&speed===0&&press===0){if((idle+=dt)>.5)return false;}else idle=0;
   u.uPoint.value.copy(inside?p:new T.Vector2(-9,-9));u.uDelta.value.copy(moved).multiplyScalar(1/Math.max(dt,.008)).clampLength(0,4);
   u.uAspect.value=aspect;u.uDt.value=Math.min(dt,.033);u.uPress.value=press;u.uPrev.value=read.texture;
   const prior=renderer.getRenderTarget();renderer.setRenderTarget(write);renderer.render(scene,cam);renderer.setRenderTarget(prior);
   [read,write]=[write,read];out.texture=read.texture;return true;},
  get energy(){return energy;},
  dispose(){read.dispose();write.dispose();material.dispose();quad.geometry.dispose();}};
 return out;
}
