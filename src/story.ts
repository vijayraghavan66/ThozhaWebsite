export type Line = readonly [at:number, speaker:'Thozha'|'Vijay', text:string];
/** V4 shot list. Line text and order are unchanged from V3 so the rendered voice files (`/voice/{scene}-{line}.mp3`) stay in sync. */
type Shot = {name:string; shot:string; duration:number; lines:readonly Line[]};
export const story: readonly Shot[] = [
 {name:'Signal',shot:'Wide · 27mm · low',duration:7000,lines:[[.30,'Thozha','Good morning, Vijay.']]},
 {name:'Conversation',shot:'Three-quarter close-up',duration:13000,lines:[[.02,'Thozha','What are we working on today?'],[.32,'Vijay','I have an idea. Can you build me a website?'],[.65,'Thozha','Of course. Tell me what you have in mind.']]},
 {name:'Understanding',shot:'Profile · extreme close-up',duration:12000,lines:[[.02,'Vijay','A portfolio for an architectural photographer. Keep it quiet and editorial, and make it work on a phone.'],[.55,'Thozha','A gallery, a short about page, and navigation that works on a small screen. Got it.']]},
 {name:'Delegation',shot:'High wide',duration:8000,lines:[[.08,'Thozha',"I'll research the design, build it and test everything."]]},
 {name:'The build',shot:'Down the nave',duration:10000,lines:[[.13,'Thozha','The design is set. Now I’m building the gallery and wiring up the preview.']]},
 {name:'The desktop',shot:'Over the shoulder',duration:8500,lines:[[.06,'Thozha','I’ll open the browser and check the first version.']]},
 {name:'While it works',shot:'Profile portrait',duration:10300,lines:[[.02,'Vijay','How’s it going?'],[.31,'Thozha',"The first version is ready. I'm checking the layout and interactions now."]]},
 {name:'Verification',shot:'Low tracking',duration:13200,lines:[[.09,'Thozha','The mobile menu didn’t open. I’ll fix the event binding and run the same check again.']]},
 {name:'Handoff',shot:'Two-shot reveal',duration:10000,lines:[[.11,'Thozha',"Done. I've built your website, checked the interactions and verified the mobile layout."]]},
 {name:'Teach Mode',shot:'Overhead',duration:11200,lines:[[.02,'Vijay',"Remember how we did this. We'll use it again."],[.43,'Thozha','I can propose that as a reusable workflow. Take a look before you approve it.']]},
 {name:'Ready',shot:'Frontal portrait',duration:6300,lines:[[.23,'Thozha',"What's next?"]]},
 {name:'THOZHA',shot:'Wordmark',duration:4800,lines:[]}
];
export const agents = [
 ['Research','Collects editorial references: large images, serif titles, quiet navigation.'],
 ['Design & build','Writes Field Notes as a small HTML, CSS and JavaScript project.'],
 ['Verification','Opens the build at 390 px, exercises the menu, and reruns after a fix.']
] as const;
export const workflow=['Clarify the brief','Collect references','Build the candidate','Verify desktop + mobile','Deliver files + evidence'];
export const project='https://github.com/vijayraghavan66/markthozha';
export const capabilities=project+'/blob/thozha-3.0/docs/THOZHA_3_FEATURE_MATRIX.md';
