import * as T from 'three';
// The camera and its optical target travel on distinct splines. The stage stays in world space.
const shots=[
 // position xyz, optical target xyz, focal field, assembly, presence, ember, wordmark
 [3.10,2.60,10.85,-1.20,2.22,-.08,33,.90,1,.72,0],
 [1.90,1.77,8.52,-.96,2.18,0,35,1,1,1,0],
 [.70,4.02,3.90,-.53,3.79,.10,24,1,1,.54,0],
 [.33,2.88,7.45,-1.02,2.36,-.45,34,.62,.11,.48,0],
 [-2.55,4.18,8.42,-1.30,2.15,-.12,34,.63,.11,.56,0],
 [3.46,3.32,5.96,-.72,2.96,.04,35,1,1,.96,0],
 [-2.70,3.65,7.17,-1.04,2.61,0,36,.94,.70,.68,0],
 [1.21,2.14,11.8,-.84,2.38,0,35,.68,.93,1.43,.30],
 [0,2.21,11.1,0,2.12,0,37,1,0,.21,1],
];
const path=(j:number)=>new T.CatmullRomCurve3(shots.map(row=>new T.Vector3(...row.slice(j,j+3))),false,'catmullrom',.31);
const track=path(0),gaze=path(3),focus=new T.Vector3();
const handheld=[
 [1.87,2.36,12.9,0,1.33,0,31],[1.64,2.13,12.0,0,1.33,0,34],[.59,3.94,4.35,0,3.53,.05,27],
 [.23,2.88,10.1,0,1.57,-.18,34],[-1.88,3.22,10.5,0,1.45,-.12,34],[2.35,3.68,9.4,.13,2.26,.04,34],
 [-1.51,3.16,10.9,0,1.75,0,34],[.90,2.27,13.6,0,1.47,0,34],[0,2.07,10.2,0,1.81,0,31],
];
const smallTrack=new T.CatmullRomCurve3(handheld.map(r=>new T.Vector3(...r.slice(0,3))),false,'catmullrom',.31);
const smallGaze=new T.CatmullRomCurve3(handheld.map(r=>new T.Vector3(...r.slice(3,6))),false,'catmullrom',.31);
export const envelope=(p:number,c:number,w=.93)=>1-T.MathUtils.smoothstep(Math.abs(p-c),.22,w);
export function direct(camera:T.PerspectiveCamera,p:number,mobile:boolean,parallax:T.Vector2){
 const i=Math.min(7,Math.floor(p)),f=p-i,x=T.MathUtils.smoothstep(f,0,1),q=(i+T.MathUtils.lerp(f,x,.62))/8;
 const lens=mobile?handheld:shots;
 const value=(j:number)=>T.MathUtils.lerp(shots[i][j],shots[i+1][j],x);
 (mobile?smallTrack:track).getPoint(q,camera.position);(mobile?smallGaze:gaze).getPoint(q,focus);
 const sway=1-envelope(p,8);camera.position.x+=parallax.x*.14*sway;camera.position.y+=parallax.y*.09*sway;
 camera.fov=T.MathUtils.lerp(lens[i][6],lens[i+1][6],x);camera.lookAt(focus);camera.updateProjectionMatrix();
 return {form:value(7),presence:value(8),heat:value(9),morph:value(10)};
}
