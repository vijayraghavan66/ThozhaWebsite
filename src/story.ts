export type Line = readonly [at:number, speaker:'Thozha'|'Vijay', text:string];
type Shot = {name:string; heading:string; duration:number; pose:number; lines:readonly Line[]; note?:string};
export const story: readonly Shot[] = [
 {name:'Greeting',heading:'Good morning.',duration:6600,pose:.26,lines:[[.22,'Thozha','Good morning, Vijay.']],note:'An interactive film about one request.'},
 {name:'Conversation',heading:'A conversation',duration:13000,pose:1.32,lines:[[.02,'Thozha','What are we working on today?'],[.32,'Vijay','I have an idea. Can you build me a website?'],[.65,'Thozha','Of course. Tell me what you have in mind.']]},
 {name:'Understanding',heading:'From voice to brief',duration:12000,pose:2.62,lines:[[.02,'Vijay','A portfolio for an architectural photographer. Keep it quiet and editorial, and make it work on a phone.'],[.55,'Thozha','A gallery, a short about page, and navigation that works on a small screen. Got it.']]},
 {name:'Delegation',heading:'Three specialists',duration:6800,pose:4,lines:[[.05,'Thozha',"I'll research the design, build it and test everything."]]},
 {name:'The build',heading:'Field Notes takes shape',duration:10000,pose:4.22,lines:[[.13,'Thozha','The design is set. Now I’m building the gallery and wiring up the preview.']]},
 {name:'Computer interaction',heading:'Open the preview',duration:7200,pose:5,lines:[[.06,'Thozha','I’ll open the browser and check the first version.']],note:'The ghost cursor operates this fictional desktop only.'},
 {name:'While it works',heading:'Still here.',duration:10300,pose:2.08,lines:[[.02,'Vijay','How’s it going?'],[.31,'Thozha',"The first version is ready. I'm checking the layout and interactions now."]],note:'The verification lane continues while they talk.'},
 {name:'Verification',heading:'Find it. Fix it. Retest.',duration:13200,pose:4.26,lines:[[.09,'Thozha','The mobile menu didn’t open. I’ll fix the event binding and run the same check again.']]},
 {name:'Handoff',heading:'Field Notes.',duration:10000,pose:5.12,lines:[[.11,'Thozha',"Done. I've built your website, checked the interactions and verified the mobile layout."]]},
 {name:'Teach Mode',heading:'Keep the process.',duration:11200,pose:6,lines:[[.02,'Vijay',"Remember how we did this. We'll use it again."],[.43,'Thozha','I can propose that as a reusable workflow. Take a look before you approve it.']],note:'The app has draft and owner-review support. This film saves nothing; device acceptance is pending.'},
 {name:'Ready',heading:'What’s next?',duration:6300,pose:7.16,lines:[[.23,'Thozha',"What's next?"]]},
 {name:'Credits',heading:'THOZHA',duration:3800,pose:8,lines:[],note:'Conversation. Action. Intelligence.'}
];
export const agents = [
 ['Research','Extract a visual direction: large images, serif titles, and a quiet navigation.'],
 ['Design & build','Assemble Field Notes as a small HTML, CSS, and JavaScript project.'],
 ['Verification','Open the same build at 390 px, exercise the menu, and rerun after the fix.']
] as const;
export const workflow=['Clarify the brief','Collect design references','Build the candidate','Verify at desktop and mobile widths','Deliver files and evidence'];
export const project='https://github.com/vijayraghavan66/markthozha';
export const capabilities=project+'/blob/thozha-3.0/docs/THOZHA_3_FEATURE_MATRIX.md';
