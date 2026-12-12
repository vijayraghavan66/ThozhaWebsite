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
  { id: 'title-chapter', nav: 'Thozha', dwell: 5.5, build: c01.build, sound: 'open', intensity: 0.2 },
  { id: 'computer', hand: { mode: 2, center: [0.5, 0.5], dur: 1.3 }, nav: 'Your computer', dwell: 4.8, build: c02.build, assets: ['laptop', 'hall'], sound: 'transform', intensity: 0.3 },
  { id: 'voice', hand: { mode: 0, center: [0.5, 0.42], dur: 1.0 }, nav: 'Speak naturally', build: c03.build, assets: ['laptop', 'hall', 'presenter_m'], sound: 'transform', intensity: 0.35 },
  { id: 'understanding', hand: { mode: 1, travel: [0, 1], dur: 1.2 }, nav: 'Understanding', dwell: 4.6, build: c04.build, assets: ['brain-refined'], sound: 'transform', intensity: 0.55 },
  { id: 'routing', hand: { mode: 1, travel: [1, 0], dur: 1.1 }, nav: 'Routing', build: c05.build, sound: 'transform', intensity: 0.6 },
  { id: 'planning', hand: { mode: 0, center: [0.62, 0.5], dur: 1.0 }, nav: 'Planning', build: c06.build, sound: 'transform', intensity: 0.5 },
  { id: 'agents', hand: { mode: 1, travel: [1, 0.3], dur: 1.0 }, nav: 'Specialists', build: c07.build, sound: 'transform', intensity: 0.65 },
  { id: 'heyclicky', hand: { mode: 2, center: [0.4, 0.5], dur: 1.1 }, nav: 'HeyClicky', dwell: 7, build: c08.build, sound: 'transform', intensity: 0.5 },
  { id: 'non-blocking', hand: { mode: 0, center: [0.4, 0.5], dur: 0.9 }, nav: 'Non-blocking', dwell: 6, build: c09.build, sound: 'transform', intensity: 0.55 },
  { id: 'voices', hand: { mode: 2, center: [0.5, 0.45], dur: 1.1 }, nav: 'Voices', build: c10.build, assets: ['presenter_f', 'presenter_m'], sound: 'transform', intensity: 0.35 },
  { id: 'companion', hand: { mode: 1, travel: [-1, 0.2], dur: 1.0 }, nav: 'Companion', dwell: 5.5, build: c11.build, assets: ['phone'], sound: 'transform', intensity: 0.45 },
  { id: 'verification', hand: { mode: 1, travel: [1, 0], dur: 1.0 }, nav: 'Verification', dwell: 6, build: c12.build, sound: 'transform', intensity: 0.5 },
  { id: 'teach-mode', hand: { mode: 0, center: [0.5, 0.5], dur: 0.9 }, nav: 'Teach Mode', build: c13.build, sound: 'transform', intensity: 0.4 },
  { id: 'more', hand: { mode: 2, center: [0.5, 0.5], dur: 0.9 }, nav: 'More', dwell: 3.6, build: c14.build, sound: 'transform', intensity: 0.4 },
  { id: 'finale', hand: { mode: 0, center: [0.5, 0.5], dur: 1.4 }, nav: 'Finale', dwell: 8, build: c15.build, assets: ['laptop', 'brain', 'phone'], sound: 'transform', intensity: 0.8 },
];
