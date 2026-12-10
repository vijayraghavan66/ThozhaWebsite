import { MathUtils, Color } from 'three';

// Cinematic lighting follows the shot, not the wheel velocity. Each cue has its own
// key, rim and stage practical rather than tinting dialogue and the entire frame.
export const studies = [
 {name:'Threshold', shot:0, key:0xe1e4f6, rim:0xa6a4cd, practical:0xc4cafa, wings:.08},
 {name:'Silver portrait', shot:1, key:0xe6e9f2, rim:0xb4bce7, practical:0xc9cdd8, wings:.22},
 {name:'Signal split', shot:2, key:0xd5dfff, rim:0x8d8bec, practical:0xaba4ff, wings:.46},
 {name:'Relay', shot:3, key:0xe1e9f6, rim:0xa9c3e5, practical:0xb0cee9, wings:1},
 {name:'Worklight', shot:4, key:0xe4e7ee, rim:0xaaa8ce, practical:0xd0d4de, wings:.85},
 {name:'Inspection', shot:7, key:0xe2e9f6, rim:0x95aacb, practical:0xa4b8d3, wings:.32},
 {name:'Handoff', shot:8, key:0xeef0f5, rim:0xc1c4ed, practical:0xd6d9e2, wings:.65},
] as const;
const sequence = [0,1,2,3,4,4,1,5,6,3,1,0];
const scratch = new Color();
export function cue(v:number, key:Color, rim:Color, practical:Color, study?:number) {
 const i=Math.min(sequence.length-2,Math.floor(v)), t=MathUtils.smoothstep(v-i,0,1);
 const a=studies[study??sequence[i]],b=studies[study??sequence[i+1]];
 key.setHex(a.key).lerp(scratch.setHex(b.key),t);
 rim.setHex(a.rim).lerp(scratch.setHex(b.rim),t);
 practical.setHex(a.practical).lerp(scratch.setHex(b.practical),t);
 return MathUtils.lerp(a.wings,b.wings,t);
}
