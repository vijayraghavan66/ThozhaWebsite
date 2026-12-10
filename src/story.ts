export type Line = readonly [at:number, speaker:'Thozha'|'You', text:string];
/**
 * Beyond the Screen — nine acts, ~52 s of autoplay. Voice files are `/voice/{act}-{line}.mp3`
 * (regenerate with `npm run speech` whenever a line changes).
 * `key` is the world keyframe each act holds; the finale travels across two keyframes (portrait → wordmark).
 */
type Act = {name:string; shot:string; duration:number; lines:readonly Line[]};
export const story: readonly Act[] = [
 {name:'Presence',shot:'Wide · a stream finds a body',duration:7000,lines:[[.42,'Thozha','Good morning.'],[.72,'Thozha',"I'm here."]]},
 {name:'Connection',shot:'Close · the voice takes shape',duration:6500,lines:[[.04,'You','Thozha?'],[.34,'Thozha','Yes. What do you need?']]},
 {name:'Understanding',shot:'Profile · two minds',duration:6500,lines:[[.04,'You',"I've got something in mind."],[.36,'Thozha','Tell me.']]},
 {name:'Action',shot:'High wide · it branches',duration:6000,lines:[[.08,'Thozha','Leave it with me.']]},
 {name:'Autonomy',shot:'From behind · work in motion',duration:6000,lines:[[.06,'You','Still working?'],[.34,'Thozha','Yes. We can keep talking.']]},
 {name:'Control',shot:'Over the shoulder · the desktop',duration:6500,lines:[[.06,'Thozha','I can open it for you. Allow?']]},
 {name:'Delivery',shot:'Two-shot · the result',duration:5500,lines:[[.12,'Thozha','Done.']]},
 {name:'Evolution',shot:'Overhead · it learns',duration:5500,lines:[[.04,'You','Remember how we did that.'],[.40,'Thozha','Of course.']]},
 {name:'Possibility',shot:'Portrait → mark',duration:6000,lines:[[.12,'Thozha',"What's next?"]]},
];
export const agents = [
 ['Research','Finds and reads sources, then hands a brief to the builder.'],
 ['Build','Writes the project files through the Codex execution path.'],
 ['Verify','Opens the result independently and checks it before handoff.']
] as const;
/** Short match-cut captions for Act IV, drawn from capabilities documented on the thozha-3.0 branch. */
export const reel=['Understands the request','Researches sources','Opens applications','Builds a project','Tests the result'] as const;
export const workflow=['Clarify the request','Gather references','Build','Verify','Hand off'];
export const project='https://github.com/vijayraghavan66/markthozha';
export const capabilities=project+'/blob/thozha-3.0/docs/THOZHA_3_FEATURE_MATRIX.md';
export const source='https://github.com/vijayraghavan66/ThozhaWebsite';
