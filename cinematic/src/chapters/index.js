import * as c01 from './c01_title.js';
import * as c02 from './c02_laptop.js';
import * as c03 from './c03_voice.js';
import * as c04 from './c04_neural.js';
import * as c05 from './c05_routing.js';
import * as c06 from './c06_plan.js';
import * as c07 from './c07_agents.js';
import * as c08 from './c08_clicky.js';
import * as c09 from './c09_parallel.js';
import * as c10 from './c10_voices.js';
import * as c11 from './c11_phone.js';
import * as c12 from './c12_verify.js';
import * as c13 from './c13_teach.js';
import * as c14 from './c14_more.js';
import * as c15 from './c15_finale.js';

/* Chapter registry. assets: GLBs streamed ahead of time. intensity drives the score. */
export const CHAPTERS = [
  { id: 'title-chapter', nav: 'Thozha', build: c01.build, sound: 'open', intensity: 0.2 },
  { id: 'computer', nav: 'Your computer', build: c02.build, assets: ['laptop', 'hall'], sound: 'transform', intensity: 0.3 },
  { id: 'voice', nav: 'Speak naturally', build: c03.build, assets: ['laptop', 'hall', 'presenter_m'], sound: 'transform', intensity: 0.35 },
  { id: 'understanding', nav: 'Understanding', build: c04.build, assets: ['brain'], sound: 'transform', intensity: 0.55 },
  { id: 'routing', nav: 'Routing', build: c05.build, sound: 'transform', intensity: 0.6 },
  { id: 'planning', nav: 'Planning', build: c06.build, sound: 'transform', intensity: 0.5 },
  { id: 'agents', nav: 'Specialists', build: c07.build, sound: 'transform', intensity: 0.65 },
  { id: 'heyclicky', nav: 'HeyClicky', build: c08.build, sound: 'transform', intensity: 0.5 },
  { id: 'non-blocking', nav: 'Non-blocking', build: c09.build, sound: 'transform', intensity: 0.55 },
  { id: 'voices', nav: 'Voices', build: c10.build, assets: ['presenter_f', 'presenter_m'], sound: 'transform', intensity: 0.35 },
  { id: 'companion', nav: 'Companion', build: c11.build, assets: ['phone'], sound: 'transform', intensity: 0.45 },
  { id: 'verification', nav: 'Verification', build: c12.build, sound: 'transform', intensity: 0.5 },
  { id: 'teach-mode', nav: 'Teach Mode', build: c13.build, sound: 'transform', intensity: 0.4 },
  { id: 'more', nav: 'More', build: c14.build, sound: 'transform', intensity: 0.4 },
  { id: 'finale', nav: 'Finale', build: c15.build, assets: ['laptop', 'brain', 'phone'], sound: 'transform', intensity: 0.8 },
];
