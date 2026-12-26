import { useEffect, useRef, useState } from 'react';
import COUNTRIES from './cruise-ship-map.js';
import { ART, PEOPLE, person, drawFlag, drawShip, dot, oval, box, line } from './cruise-ship-art.js';

// ---------------------------------------------------------------------------
// CRUISE SHIP
//
// Somebody on the dock says where they want to go, and the ship takes them
// there, over a real globe. Hold a finger down and the ship follows it. Let go
// and it finds its own way, by sea, through the canals if that is shorter.
//
// Land is land: the ship cannot cross it. The route is worked out from the same
// map that is drawn. It is night in a harbour when the sun is behind the globe
// there, and that is when there are fireworks.
//
// Everything written is spoken, no line is cut off, and the story waits for the
// voice. What is met on the way belongs where it is met.
// ---------------------------------------------------------------------------

// --- TUNABLES --------------------------------------------------------------
const TRIP_S = 24;               // a trip aims for this long, whatever its length
const SPEED = [3, 7];            // but no slower or faster, degrees a second
const HAND_SPEED = 8;            // following a finger
const CURRENT = 0.25;            // the sea always pulls a little towards the
                                 // harbour, against a finger held down
const TAP_CURRENT = 0.6;         // and more against taps: a tap is a nudge, so
                                 // random tapping still gets there
const RACE = 1.6;               // water runs fast through a strait, so taps
                                 // cannot keep the ship out of one
const AGAIN_MS = 5000;           // a second tap on a harbour this soon sails there
const TAP_STEER_MS = 1900;       // how long a tap on the sea is obeyed
const RESTING_MS = 9000;         // a finger that has not moved is a resting hand
const DOCK_DEG = 1.4;            // arriving where it was going
const CALL_DEG = 2.4;            // steered close to any other harbour
const DAY_S = 75;                // one turn of the sun
const SHOW_MS = 4600;            // the look along the route before leaving
const IN_MS = 2600, OUT_MS = 2300;
const DANCE_MS = 9000;           // a harbour nobody touches
const DANCE_MAX_MS = 26000;      // and one that is tapped all the time
const CREATURE_MS = 3400;
const TAP_LINE_MS = 3500;        // how long a tapped name waits for its turn
// A line lasts until the voice says it has ended, within these limits.
const lineMin = (text) => 500 + 45 * text.length;
const lineMax = (text) => 2500 + 130 * text.length;
const LOUD = 2.2;                // all the sound effects, before the limiter
const MUSIC = 0.6;
const TRAIL_MAX = 900;
// ---------------------------------------------------------------------------

const TAU = 6.2832, RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',') + ')';

// Points on the globe are unit vectors.
const vec = (lon, lat) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
const lonLat = (v) => [Math.atan2(v[0], v[2]) / RAD, Math.asin(clamp(v[1], -1, 1)) / RAD];
const dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const deg = (a, b) => Math.acos(clamp(dotp(a, b), -1, 1)) / RAD;
const toward = (p, q) => { const d = dotp(p, q); return unit([q[0] - p[0] * d, q[1] - p[1] * d, q[2] - p[2] * d]); };
const move = (p, dir, d) => unit([p[0] + dir[0] * d * RAD, p[1] + dir[1] * d * RAD, p[2] + dir[2] * d * RAD]);
const between = (a, b, t) => {
  const w = Math.acos(clamp(dotp(a, b), -1, 1));
  if (w < 1e-5) return a;
  const s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s;
  return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
};

// --- tunes ------------------------------------------------------------------
// note, beats, note, beats... (60 is middle C, 0 is a rest). The ones with
// titles are old and nobody's; the rest were made up for this.
const tune = (beat, wave, root, s) => ({ beat, wave, root, notes: s.split(' ').map(Number) });
const TUNES = {
  yankee: tune(290, 'square', 48, '72 1 72 1 74 1 76 1 72 1 76 1 74 1 67 1 72 1 72 1 74 1 76 1 72 2 71 2 72 1 72 1 74 1 76 1 77 1 76 1 74 1 72 1 71 1 67 1 69 1 71 1 72 2 72 2'),
  jazz: tune(400, 'sawtooth', 43, '67 1 70 .5 71 .5 74 1 71 1 0 .5 74 .5 76 .5 74 .5 71 1 67 1 65 1 68 .5 69 .5 72 1 69 1 67 .5 70 .5 71 1 67 2'),
  cucaracha: tune(420, 'square', 53, '60 .5 60 .5 60 .5 65 1.5 69 1 60 .5 60 .5 60 .5 65 1.5 69 2 65 1.5 65 .5 64 .5 64 .5 62 .5 62 .5 60 3'),
  samba: tune(330, 'triangle', 50, '74 .5 0 .5 74 .5 76 .5 0 .5 78 1 74 .5 71 .5 0 .5 71 .5 74 .5 0 .5 69 1.5 67 .5 0 .5 71 .5 74 .5 0 .5 73 1 71 .5 69 1 73 .5 74 2'),
  london: tune(380, 'triangle', 48, '67 1.5 69 .5 67 1 65 1 64 1 65 1 67 2 62 1 64 1 65 2 64 1 65 1 67 2 67 1.5 69 .5 67 1 65 1 64 1 65 1 67 2 62 2 67 2 64 1 60 3'),
  north: tune(360, 'triangle', 50, '69 1 74 1 76 1 77 2 76 1 74 1 72 1 69 1 74 3 77 1 79 1 77 1 76 2 72 1 74 1 76 1 73 1 74 3'),
  flamenco: tune(300, 'sawtooth', 52, '76 1 77 .5 76 .5 74 1 72 1 74 .5 72 .5 71 1 0 1 72 1 74 .5 72 .5 71 1 69 1 71 .5 69 .5 68 1 0 1 68 .5 69 .5 71 .5 72 .5 71 1 68 1 64 2'),
  carnival: tune(330, 'triangle', 48, '67 1 76 1 76 1 77 1 74 2 67 1 74 1 74 1 76 1 72 2 67 1 76 1 76 1 77 1 74 2 67 1 74 1 74 1 71 1 72 2'),
  bazaar: tune(340, 'sawtooth', 50, '69 1 70 .5 69 .5 66 1 63 1 62 1 63 .5 66 .5 67 1 69 1 70 .5 69 .5 67 .5 66 .5 67 1 66 1 63 .5 66 .5 63 .5 62 .5 62 2'),
  thumb: tune(290, 'sine', 53, '77 .5 72 .5 69 1 74 .5 69 .5 65 1 77 .5 72 .5 69 .5 72 .5 74 1 0 1 72 .5 69 .5 65 1 70 .5 65 .5 62 1 72 .5 69 .5 67 .5 69 .5 65 2'),
  raga: tune(360, 'sawtooth', 48, '72 1 74 .5 76 .5 79 1 76 1 81 1.5 79 .5 76 .5 74 .5 76 1 74 .5 72 .5 69 1 67 1 69 .5 72 .5 74 1 72 2'),
  garden: tune(350, 'sine', 48, '76 .5 79 .5 81 1 84 .5 81 .5 79 1 76 .5 74 .5 72 1 74 .5 76 .5 74 1 69 .5 72 .5 74 1 76 .5 79 .5 76 1 74 1 72 2'),
  jasmine: tune(560, 'triangle', 48, '76 1 76 .5 79 .5 81 .5 84 .5 84 .5 81 .5 79 1 79 .5 81 .5 79 2 79 1 79 1 79 1 76 .5 79 .5 81 1 81 1 79 2 76 1 74 .5 76 .5 79 1 76 .5 74 .5 72 1 72 .5 74 .5 72 2'),
  sakura: tune(520, 'triangle', 45, '69 1 69 1 71 2 69 1 69 1 71 2 69 1 71 1 72 1 71 1 69 1 71 .5 69 .5 65 2 64 1 60 1 64 1 65 1 64 1 64 .5 60 .5 59 2'),
  bush: tune(340, 'square', 43, '67 1 67 .5 69 .5 71 1 74 1 76 .5 74 .5 71 1 67 2 72 1 72 .5 71 .5 69 1 71 1 69 .5 67 .5 64 1 62 2 67 1 71 1 74 1 71 .5 69 .5 67 2'),
  ukulele: tune(400, 'triangle', 48, '67 1 72 1 76 1.5 74 .5 72 1 69 1 67 2 65 1 69 1 72 1.5 71 .5 69 1 74 1 72 2'),
  alouette: tune(380, 'triangle', 48, '72 1.5 74 .5 76 1 76 1 74 .5 72 .5 74 .5 76 .5 72 1 67 1 72 1.5 74 .5 76 1 76 1 74 .5 72 .5 74 .5 76 .5 72 2'),
  waddle: tune(430, 'square', 41, '53 1 57 .5 60 .5 57 1 60 1 58 1 55 .5 58 .5 55 1 0 1 52 1 55 .5 58 .5 55 1 58 1 57 .5 55 .5 53 1 0 1'),
};

// --- harbours ---------------------------------------------------------------
// ask: "I want to go to ___". place: what the narrator calls it. on: its name in
// the map data. hi: language, how it is written there, how it sounds.
// items, back to front: picture, x, y, size, what it is called, sound.
// The ship lies at x -320 to -20; a phone held upright shows x -350 to 350.
const PORTS = [
  { id: 'boston', city: 'Boston', ask: 'Boston', place: 'Boston, Massachusetts', on: 'United States', flag: 'us', at: [-70.9, 42.3], dx: 30, icon: 'zakim', hi: ['en-US', 'Hello!', 'Hello!'], tune: 'yankee', land: [112, 158, 104],
    items: [['skyline', -230, -26, 1, 'Tall buildings', 'pop'], ['zakim', 190, -26, 1.1, 'The Zakim Bridge', 'ding'], ['dome', 10, -20, 0.8, 'The big dome', 'ding'], ['lighthouse', 330, 4, 0.95, 'A lighthouse', 'honk'], ['lobster', 262, 14, 0.9, 'A lobster', 'pop'], ['ducklings', 95, 6, 0.8, 'Make way for ducklings', 'quack']], go: ['redline', 'The Red Line train', 'honk'] },
  { id: 'newyork', city: 'New York', ask: 'New York', place: 'New York City', on: 'United States', flag: 'us', at: [-73.9, 40.4], dx: -26, icon: 'liberty', hi: ['en-US', 'Hello!', 'Hello!'], tune: 'jazz', land: [126, 150, 120],
    items: [['skyline', -210, -26, 1.25, 'Skyscrapers', 'pop'], ['empire', 110, -26, 1.1, 'The Empire State Building', 'ding'], ['skyline', 290, -26, 1.05, 'Skyscrapers', 'pop'], ['liberty', 235, 2, 1.1, 'The Statue of Liberty', 'ding']], go: ['taxi', 'A yellow taxi', 'honk'] },
  { id: 'sanfran', city: 'San Francisco', ask: 'San Francisco', place: 'San Francisco, California', on: 'United States', flag: 'us', at: [-122.7, 37.6], icon: 'goldengate', hi: ['en-US', 'Hello!', 'Hello!'], tune: 'jazz', land: [150, 162, 104],
    items: [['goldengate', 90, -26, 1.45, 'The Golden Gate Bridge', 'ding'], ['houses', 285, -11, 0.95, 'Houses on a hill', 'pop'], ['sealion', 120, 8, 0.9, 'A sea lion', 'bark']], go: ['cablecar', 'A cable car', 'ding'] },
  { id: 'honolulu', city: 'Honolulu', ask: 'Hawaii', place: 'Honolulu, Hawaii', on: 'United States', flag: 'us', at: [-157.9, 21], icon: 'volcano', hi: ['haw', 'Aloha!', 'Ah-loh-ha!', 'Aloha!'], tune: 'ukulele', land: [240, 214, 150],
    items: [['volcano', 80, -26, 1.6, 'A volcano', 'boom'], ['palm', -250, -10, 1.3, 'A palm tree', 'pop'], ['palm', 320, 2, 1.3, 'A palm tree', 'pop'], ['turtle', 250, 12, 0.9, 'A sea turtle', 'splash'], ['surfer', 100, 8, 0.95, 'A surfer', 'splash']], go: ['car', 'A little blue car', 'honk'] },
  { id: 'vancouver', city: 'Vancouver', ask: 'Canada', place: 'Vancouver, Canada', on: 'Canada', flag: 'ca', at: [-125.6, 48.4], icon: 'bear', hi: ['fr-CA', 'Bonjour!', 'Bohn-zhoor!', 'Bonjour!'], tune: 'alouette', land: [104, 150, 104],
    items: [['mountains', 40, -26, 1.6, 'Snowy mountains', 'pop'], ['pine', -280, -14, 1.3, 'A pine tree', 'pop'], ['pine', -215, -18, 1, 'A pine tree', 'pop'], ['pine', 330, 0, 1.4, 'A pine tree', 'pop'], ['bear', 250, 8, 1.05, 'A bear', 'roar'], ['orca', 100, 4, 0.9, 'An orca', 'splash']], go: ['car', 'A little blue car', 'honk'] },
  { id: 'cozumel', city: 'Cozumel', ask: 'Mexico', place: 'Cozumel, Mexico', on: 'Mexico', flag: 'mx', at: [-86.4, 20.6], icon: 'chichen', hi: ['es-MX', '¡Hola!', 'Oh-la!', '¡Hola!'], tune: 'cucaracha', land: [226, 204, 140],
    items: [['chichen', 100, -20, 1.45, 'A Maya pyramid', 'ding'], ['palm', -270, -12, 1.3, 'A palm tree', 'pop'], ['palm', 335, 2, 1.15, 'A palm tree', 'pop'], ['parrot', 270, 8, 1, 'A parrot', 'squawk'], ['taco', 95, 10, 0.95, 'A taco', 'pop']], go: ['car', 'A little blue car', 'honk'] },
  { id: 'rio', city: 'Rio de Janeiro', ask: 'Brazil', place: 'Rio de Janeiro, Brazil', on: 'Brazil', flag: 'br', at: [-43.2, -23.3], icon: 'redeemer', hi: ['pt-BR', 'Olá!', 'Oh-lah!', 'Olá!'], tune: 'samba', land: [232, 212, 150],
    items: [['sugarloaf', -190, -26, 1.35, 'Sugarloaf Mountain', 'ding'], ['redeemer', 170, -24, 1.25, 'Christ the Redeemer', 'ding'], ['palm', 330, 0, 1.15, 'A palm tree', 'pop'], ['toucan', 272, 8, 0.95, 'A toucan', 'squawk'], ['football', 90, 10, 0.95, 'A soccer ball', 'boing']], go: ['tram', 'A red tram', 'ding'] },
  { id: 'reykjavik', city: 'Reykjavik', ask: 'Iceland', place: 'Reykjavik, Iceland', on: 'Iceland', flag: 'is', at: [-22.6, 63.7], icon: 'puffin', hi: ['is-IS', 'Halló!', 'Hah-low!', 'Halló!'], tune: 'north', land: [138, 158, 128], aurora: true,
    items: [['mountains', 60, -26, 1.45, 'Snowy mountains', 'pop'], ['volcano', -200, -26, 1.1, 'A volcano', 'boom'], ['houses', 265, -10, 0.85, 'Colorful houses', 'pop'], ['geyser', 120, 4, 1, 'A geyser, hot water from under the ground', 'splash'], ['puffin', 300, 10, 1, 'A puffin', 'quack']], go: ['car', 'A little blue car', 'honk'] },
  { id: 'london', city: 'London', ask: 'England', place: 'London, England', on: 'United Kingdom', flag: 'gb', at: [0.9, 51.3], icon: 'bigben', hi: ['en-GB', 'Hello!', 'Hello!'], tune: 'london', land: [118, 156, 106],
    items: [['towerbridge', -160, -26, 1.25, 'Tower Bridge', 'ding'], ['londoneye', 280, -20, 1.2, 'The London Eye', 'ding'], ['bigben', 120, -10, 1.15, 'Big Ben', 'bong']], go: ['bus', 'A double decker bus', 'honk'] },
  { id: 'copenhagen', city: 'Copenhagen', ask: 'Denmark', place: 'Copenhagen, Denmark', on: 'Denmark', flag: 'dk', at: [11.6, 56.6], icon: 'windmill', hi: ['da-DK', 'Hej!', 'Hi!', 'Hej!'], tune: 'north', land: [126, 164, 108],
    items: [['houses', -200, -26, 1.35, 'Colorful houses', 'pop'], ['houses', 90, -26, 1.35, 'Colorful houses', 'pop'], ['windmill', 280, -4, 1.3, 'A windmill', 'pop'], ['ducklings', 110, 8, 0.75, 'Ducklings', 'quack']], go: ['bicycle', 'A bicycle', 'ding'] },
  { id: 'barcelona', city: 'Barcelona', ask: 'Spain', place: 'Barcelona, Spain', on: 'Spain', flag: 'es', at: [2.2, 41.3], icon: 'sagrada', hi: ['es-ES', '¡Hola!', 'Oh-la!', '¡Hola!'], tune: 'flamenco', land: [222, 200, 146],
    items: [['houses', -210, -26, 1.2, 'Colorful houses', 'pop'], ['sagrada', 130, -20, 1.2, 'The Sagrada Familia church', 'bong'], ['palm', 320, 0, 1.2, 'A palm tree', 'pop'], ['lizard', 262, 12, 0.85, 'A mosaic lizard', 'pop'], ['guitar', 70, 10, 0.85, 'A guitar', 'strum']], go: ['bicycle', 'A bicycle', 'ding'] },
  { id: 'venice', city: 'Venice', ask: 'Italy', place: 'Venice, Italy', on: 'Italy', flag: 'it', at: [12.9, 45.1], icon: 'campanile', hi: ['it-IT', 'Ciao!', 'Chow!', 'Ciao!'], tune: 'carnival', land: [214, 190, 150], water: true,
    items: [['houses', -210, -26, 1.2, 'Colorful houses', 'pop'], ['rialto', 100, -20, 1.2, 'The Rialto Bridge', 'pop'], ['campanile', 285, -14, 1.2, 'The bell tower', 'bong'], ['pizza', 100, 12, 0.9, 'A pizza', 'pop']], go: ['gondola', 'A gondola', 'splash'] },
  { id: 'istanbul', city: 'Istanbul', ask: 'Turkey', place: 'Istanbul, Turkey', on: 'Turkey', flag: 'tr', at: [28.6, 40.7], icon: 'mosque', hi: ['tr-TR', 'Merhaba!', 'Mehr-ha-bah!', 'Merhaba!'], tune: 'bazaar', land: [168, 176, 120],
    items: [['houses', -220, -26, 1.1, 'Colorful houses', 'pop'], ['mosque', 120, -22, 1.3, 'A mosque with a big dome', 'ding'], ['balloon', 315, -40, 1.1, 'A hot air balloon', 'pop'], ['cat', 285, 12, 1, 'A cat', 'meow']], go: ['tram', 'A red tram', 'ding'] },
  { id: 'alexandria', city: 'Alexandria', ask: 'Egypt', place: 'Alexandria, Egypt', on: 'Egypt', flag: 'eg', at: [29.9, 31.6], icon: 'pyramids', hi: ['ar-EG', 'أهلاً!', 'Ah-lan!', 'Ahlan!'], tune: 'bazaar', land: [234, 208, 142],
    items: [['pyramids', 70, -24, 1.4, 'The pyramids', 'ding'], ['palm', -260, -10, 1.3, 'A palm tree', 'pop'], ['palm', 335, 0, 1.2, 'A palm tree', 'pop'], ['sphinx', 245, 4, 1, 'The Sphinx', 'pop'], ['cat', 85, 12, 0.85, 'A cat', 'meow']], go: ['camel', 'A camel', 'grunt'] },
  { id: 'capetown', city: 'Cape Town', ask: 'South Africa', place: 'Cape Town, South Africa', on: 'South Africa', flag: 'za', at: [18.2, -34.1], icon: 'tablemountain', hi: ['xh-ZA', 'Molo!', 'Maw-law!', 'Molo!'], tune: 'thumb', land: [168, 180, 112],
    items: [['tablemountain', 40, -26, 1.45, 'Table Mountain', 'pop'], ['houses', 260, -12, 0.9, 'Colorful houses', 'pop'], ['penguin', 80, 10, 0.95, 'A penguin', 'quack'], ['penguin', 125, 14, 0.75, 'A penguin', 'quack'], ['tree', 335, 4, 1, 'A tree', 'pop']], go: ['tram', 'A red tram', 'ding'] },
  { id: 'mombasa', city: 'Mombasa', ask: 'Kenya', place: 'Mombasa, Kenya', on: 'Kenya', flag: 'ke', at: [40, -4.2], icon: 'giraffe', hi: ['sw-KE', 'Jambo!', 'Jahm-bo!', 'Jambo!'], tune: 'thumb', land: [220, 196, 112],
    items: [['kilimanjaro', 60, -26, 1.5, 'Mount Kilimanjaro, far away', 'pop'], ['palm', -260, -10, 1.3, 'A palm tree', 'pop'], ['giraffe', 315, 4, 1.15, 'A giraffe', 'pop'], ['elephant', 215, 2, 1, 'An elephant', 'trumpet'], ['lion', 90, 8, 0.95, 'A lion', 'roar']], go: ['bus', 'A double decker bus', 'honk'] },
  { id: 'mumbai', city: 'Mumbai', ask: 'India', place: 'Mumbai, India', on: 'India', flag: 'in', at: [72.4, 18.8], icon: 'gateway', hi: ['hi-IN', 'नमस्ते!', 'Nah-mah-stay!', 'Namaste!'], tune: 'raga', land: [206, 188, 120],
    items: [['skyline', -210, -26, 0.95, 'Tall buildings', 'pop'], ['gateway', 110, -18, 1.3, 'The Gateway of India', 'ding'], ['palm', 335, 0, 1.2, 'A palm tree', 'pop'], ['peacock', 268, 10, 1, 'A peacock', 'squawk']], go: ['rickshaw', 'An auto rickshaw', 'honk'] },
  { id: 'singapore', city: 'Singapore', ask: 'Singapore', place: 'Singapore', on: null, flag: 'sg', at: [103.9, 1.1], icon: 'merlion', hi: ['ms-MY', 'Selamat datang!', 'Suh-lah-maht dah-tahng!', 'Selamat datang!'], tune: 'garden', land: [124, 178, 112],
    items: [['skyline', -230, -26, 1, 'Tall buildings', 'pop'], ['marinabay', 90, -26, 1.25, 'A hotel with a ship on top', 'ding'], ['supertree', 300, -8, 1.3, 'A super tree', 'pop'], ['merlion', 235, 10, 1, 'The Merlion, half lion, half fish', 'splash']], go: ['bus', 'A double decker bus', 'honk'] },
  { id: 'shanghai', city: 'Shanghai', ask: 'China', place: 'Shanghai, China', on: 'China', flag: 'cn', at: [122.3, 31.2], icon: 'pearltower', hi: ['zh-CN', '你好!', 'Nee how!', 'Nǐ hǎo!'], tune: 'jasmine', land: [140, 172, 114],
    items: [['skyline', -210, -26, 1.1, 'Tall buildings', 'pop'], ['pearltower', 120, -24, 1.2, 'The Oriental Pearl Tower', 'ding'], ['pagoda', 300, -12, 1.15, 'A pagoda', 'bong'], ['panda', 215, 10, 1, 'A panda', 'pop']], go: ['dragonboat', 'A dragon boat', 'drum'] },
  { id: 'yokohama', city: 'Yokohama', ask: 'Japan', place: 'Yokohama, Japan', on: 'Japan', flag: 'jp', at: [139.9, 34.8], icon: 'fuji', hi: ['ja-JP', 'こんにちは!', 'Kohn-nee-chee-wah!', 'Konnichiwa!'], tune: 'sakura', land: [136, 178, 112],
    items: [['fuji', 40, -26, 1.45, 'Mount Fuji', 'ding'], ['wheel', -235, -26, 1.15, 'A Ferris wheel', 'ding'], ['blossom', 325, 0, 1.25, 'A cherry blossom tree', 'pop'], ['torii', 225, -4, 1.05, 'A shrine gate', 'bong'], ['ramen', 92, 12, 0.95, 'A bowl of ramen', 'slurp']], go: ['shinkansen', 'The bullet train', 'whoosh'] },
  { id: 'sydney', city: 'Sydney', ask: 'Australia', place: 'Sydney, Australia', on: 'Australia', flag: 'au', at: [151.7, -33.9], icon: 'opera', hi: ['en-AU', "G'day!", 'Guh-day!', "G'day!"], tune: 'bush', land: [190, 186, 116],
    items: [['harbourbridge', -110, -26, 1.3, 'The Harbour Bridge', 'ding'], ['opera', 180, -14, 1.2, 'The Sydney Opera House', 'sing'], ['koala', 325, 6, 1.05, 'A koala', 'grunt'], ['kangaroo', 95, 8, 0.95, 'A kangaroo', 'boing']], go: ['tram', 'A red tram', 'ding'] },
  { id: 'auckland', city: 'Auckland', ask: 'New Zealand', place: 'Auckland, New Zealand', on: 'New Zealand', flag: 'nz', at: [175.6, -36.4], icon: 'skytower', hi: ['mi-NZ', 'Kia ora!', 'Kee-ah oar-ah!', 'Kia ora!'], tune: 'bush', land: [118, 178, 96],
    items: [['mountains', -120, -26, 1.2, 'Snowy mountains', 'pop'], ['skytower', 120, -22, 1.05, 'The Sky Tower', 'ding'], ['tree', 325, 0, 1.2, 'A tree', 'pop'], ['sheep', 245, 8, 1.15, 'A sheep', 'baa'], ['sheep', 300, 14, 0.85, 'Another sheep', 'baa'], ['kiwi', 85, 12, 0.95, 'A kiwi bird', 'quack']], go: ['car', 'A little blue car', 'honk'] },
  { id: 'antarctica', city: 'Port Lockroy', ask: 'Antarctica', place: 'Port Lockroy, Antarctica', on: 'Antarctica', flag: 'aq', at: [-64.5, -64], icon: 'penguin', hi: ['en-US', 'Honk honk!', 'Honk honk!'], tune: 'waddle', land: [236, 246, 251], ice: true,
    items: [['mountains', -150, -26, 1.3, 'Icy mountains', 'pop'], ['iceberg', 170, -26, 1.5, 'An iceberg', 'crack'], ['hut', 285, -4, 1.1, 'The post office, for real', 'ding'], ['whale', 100, 0, 0.8, 'A whale', 'splash']], go: ['sled', 'Sliding penguins', 'quack'] },
];
const FIRST = 'yokohama', HOME = 'boston';

// Other things to find on the globe: picture, longitude, latitude, name, sound.
const SIGHTS = [
  ['eiffel', 2.3, 47.6, 'The Eiffel Tower, in Paris, France', 'ding'], ['greatwall', 109, 40.5, 'The Great Wall of China', 'ding'], ['taj', 79, 27, 'The Taj Mahal, in India', 'ding'],
  ['uluru', 131, -25.3, 'Uluru, a giant red rock, in Australia', 'pop'], ['moai', -109.4, -27.1, 'The stone heads of Easter Island', 'bong'], ['basil', 37.6, 55.7, "Saint Basil's Cathedral, in Moscow, Russia", 'bong'],
  ['machu', -72.5, -13.2, 'Machu Picchu, in Peru', 'ding'], ['lemur', 46.7, -20, 'A lemur, in Madagascar', 'pop'], ['tiger', 96, 60, 'A Siberian tiger', 'roar'], ['polarbear', -40, 73, 'A polar bear, in Greenland', 'roar'],
  ['bison', -103, 43, 'A bison', 'grunt'], ['kilimanjaro', 34, -6, 'Mount Kilimanjaro, in Tanzania', 'pop'], ['panda', 103, 30.5, 'A panda, in China', 'pop'], ['parrot', -60, -4, 'A parrot, in the Amazon rainforest', 'squawk'],
  ['camel', 8, 23.5, 'A camel, in the Sahara Desert', 'grunt'], ['elephant', 22, -19, 'An elephant, in Africa', 'trumpet'], ['kangaroo', 122, -29, 'A kangaroo, in Australia', 'boing'], ['penguin', 60, -72, 'Penguins, in Antarctica', 'quack'],
  ['bear', -112, 57, 'A bear, in Canada', 'roar'], ['orca', -172, 57, 'An orca', 'splash'],
];
// Met on the way, in turn, never by luck: picture, name, sound, latitudes.
const CREATURES = [
  ['whale', 'A whale!', 'splash', -70, 66], ['dolphin', 'A dolphin!', 'splash', -45, 50], ['turtle', 'A sea turtle!', 'splash', -32, 32],
  ['orca', 'An orca!', 'splash', -75, 70], ['iceberg', 'An iceberg!', 'crack', -90, -48], ['iceberg', 'An iceberg!', 'crack', 50, 90],
];

// Water the coarse map closes, opened by hand: half-width, then a path.
const CHANNELS = [
  [0.8, 32.4, 32, 32.5, 29.8, 33.6, 28, 35, 26.5], [0.9, 38, 21, 41, 16, 43, 13, 44.2, 11.9, 47, 12.4], [0.8, -80.2, 11, -79.8, 9.2, -79.3, 7.4], [0.9, -9, 36, -5.6, 35.9, -2, 36],
  [0.9, 95, 6.5, 98.6, 5, 101, 2.4, 103.4, 1, 105.6, 1.6], [0.9, -5, 49.4, -1, 50.1, 1.5, 51, 3, 52.6], [0.8, 24.5, 38.5, 26, 40, 28.6, 40.7], [0.8, 7.5, 57.9, 10.6, 57.9, 11.6, 56.6],
  [0.9, 17, 40, 19, 40.6, 16.5, 42.8, 13.2, 44.9], [0.8, 1, 51.4, 2.5, 51.8],
];
const ICE_N = 70;                // the sea is frozen north of here

// --- the map: what is sea, and the way through it ----------------------------
// Half-degree cells say which country a place is in; one-degree cells carry the
// routes. Any cell a route may use is open to the ship too, so the two agree.
const FW = 720, FH = 360, CW = 360, CH = 180;
let CHART = null;
function rings(c) {
  if (c.pts) return c.pts;
  c.pts = [];
  for (const r of c[2]) {
    const o = [];
    let x = 0, y = 0, turn = 0, crosses = false;
    for (let i = 0; i < r.length; i += 2) {
      // a jump right across the map is a ring crossing the date line
      if (i && c[0] !== 'Antarctica' && Math.abs(r[i]) > 1800) { turn -= Math.sign(r[i]) * 360; crosses = true; }
      x += r[i]; y += r[i + 1]; o.push(x / 10 + turn, y / 10);
    }
    c.pts.push(o);
    if (crosses) for (const d of [-360, 360]) c.pts.push(o.map((v, i) => (i % 2 ? v : v + d)));
  }
  return c.pts;
}
function chart() {
  if (CHART) return CHART;
  const land = new Int16Array(FW * FH).fill(-1);
  COUNTRIES.forEach((c, id) => {
    const cuts = new Map();
    for (const r of rings(c)) for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      let [x0, y0, x1, y1] = [r[i], r[i + 1], r[j], r[j + 1]];
      if (y0 === y1) continue;
      if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
      for (let row = Math.ceil((90 - y1) * 2 - 0.5); row < (90 - y0) * 2 - 0.5; row++) {
        const lat = 90 - (row + 0.5) / 2;
        if (!cuts.has(row)) cuts.set(row, []);
        cuts.get(row).push(x0 + ((x1 - x0) * (lat - y0)) / (y1 - y0));
      }
    }
    for (const [row, xs] of cuts) {
      if (row < 0 || row >= FH) continue;
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let col = Math.ceil((xs[i] + 180) * 2 - 0.5); col <= (xs[i + 1] + 180) * 2 - 0.5; col++) if (col >= 0 && col < FW) land[row * FW + col] = id;
    }
  });
  const fine = new Uint8Array(FW * FH), carved = new Uint8Array(FW * FH);
  for (const [w, ...p] of CHANNELS) for (let i = 0; i + 3 < p.length; i += 2) for (let t = 0; t <= 1; t += 0.04) {
    const x = lerp(p[i], p[i + 2], t), y = lerp(p[i + 1], p[i + 3], t);
    for (let a = -w; a <= w; a += 0.25) for (let b = -w; b <= w; b += 0.25) carved[Math.floor((90 - y - b) * 2) * FW + Math.floor((x + a + 180) * 2)] = 1;
  }
  for (let i = 0; i < fine.length; i++) fine[i] = carved[i] || (land[i] < 0 && 90 - i / FW / 2 < ICE_N) ? 1 : 0;
  const open = new Uint8Array(CW * CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    let n = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) n += fine[(y * 2 + b) * FW + x * 2 + a];
    open[y * CW + x] = n >= 3 ? 1 : 0;
  }
  // only what can be reached from the middle of the Atlantic
  const sea = new Uint8Array(CW * CH), q = [60 * CW + 140];
  sea[q[0]] = 1;
  while (q.length) {
    const i = q.pop(), x = i % CW, y = (i / CW) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (y + b < 0 || y + b >= CH) continue;
      const j = (y + b) * CW + ((x + a + CW) % CW);
      if (open[j] && !sea[j]) { sea[j] = 1; q.push(j); }
    }
  }
  const near = new Uint8Array(CW * CH);  // beside a coast
  const pass = new Uint8Array(FW * FH);
  for (let y = 1; y < CH - 1; y++) for (let x = 0; x < CW; x++) {
    let l = 0, s = 0;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const v = sea[(y + b) * CW + ((x + a + CW) % CW)]; if (v) s = 1; else l = 1; }
    near[y * CW + x] = l;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const f = (y * 2 + b) * FW + x * 2 + a; pass[f] = sea[y * CW + x] || (s && fine[f]) ? 1 : 0; }
  }
  const cellV = (i) => vec((i % CW) + 0.5 - 180, 90 - ((i / CW) | 0) - 0.5);
  const cellAt = (v) => { const [lo, la] = lonLat(v); return clamp(Math.floor(90 - la), 0, CH - 1) * CW + ((Math.floor(lo + 180) + CW) % CW); };
  const fineAt = (v) => { const [lo, la] = lonLat(v); return clamp(Math.floor((90 - la) * 2), 0, FH - 1) * FW + ((Math.floor((lo + 180) * 2) + FW) % FW); };
  const nearestSea = (v) => {
    let best = -1, bd = 1e9;
    const c = cellAt(v), cx = c % CW, cy = (c / CW) | 0;
    for (let b = -6; b <= 6; b++) for (let a = -8; a <= 8; a++) {
      if (cy + b < 0 || cy + b >= CH) continue;
      const i = (cy + b) * CW + ((cx + a + CW) % CW);
      if (!sea[i]) continue;
      const d = deg(v, cellV(i));
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  CHART = { land, sea, near, pass, cellV, cellAt, fineAt, nearestSea, open: (v) => pass[fineAt(v)] === 1 };
  return CHART;
}

// Dijkstra out from a harbour: every sea cell learns its next cell on the way in.
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [-1, 2], [1, -2], [-1, -2]];
const FIELDS = new Map();
function fieldTo(port) {
  if (FIELDS.has(port.id)) return FIELDS.get(port.id);
  const { sea, near } = chart();
  const D = new Float32Array(CW * CH).fill(1e9), next = new Int32Array(CW * CH).fill(-1), done = new Uint8Array(CW * CH);
  const cost = [];
  for (let y = 0; y < CH; y++) { const k = Math.cos((89.5 - y) * RAD); cost.push(STEPS.map(([a, b]) => Math.hypot(a * k, b))); }
  // buckets a quarter of a degree wide do for a heap
  const buckets = [[port.cell]];
  D[port.cell] = 0;
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    if (!list) continue;
    for (let n = 0; n < list.length; n++) {
      const i = list[n];
      if (done[i]) continue;
      done[i] = 1;
      const x = i % CW, y = (i / CW) | 0;
      for (let s = 0; s < 16; s++) {
        const [a, c] = STEPS[s], yy = y + c;
        if (yy < 0 || yy >= CH) continue;
        const j = yy * CW + ((x + a + CW) % CW);
        if (!sea[j]) continue;
        if (s > 3) { // no cutting a corner of land
          const m = s < 8 ? [[a, 0], [0, c]] : Math.abs(a) === 2 ? [[a / 2, 0], [a / 2, c]] : [[0, c / 2], [a, c / 2]];
          if (m.some(([p, q]) => !sea[(y + q) * CW + ((x + p + CW) % CW)])) continue;
        }
        const d = D[i] + cost[y][s] * (near[j] ? 1.5 : 1);
        if (d < D[j]) { D[j] = d; next[j] = i; const k = Math.max(b, Math.floor(d * 4)); (buckets[k] = buckets[k] || []).push(j); }
      }
    }
  }
  FIELDS.set(port.id, next);
  return next;
}
// A clear straight line (well, great circle) over open sea?
function clear(a, b, wide) {
  const { sea, near, cellAt } = chart();
  const n = Math.ceil(deg(a, b) * 2.2);
  for (let i = 1; i < n; i++) { const c = cellAt(between(a, b, i / n)); if (!sea[c] || (wide && near[c])) return false; }
  return true;
}
function routeTo(port, p) {
  const { cellV, nearestSea } = chart();
  const next = fieldTo(port);
  const cells = [];
  for (let i = nearestSea(p); i >= 0 && cells.length < 600; i = next[i]) { cells.push(cellV(i)); if (i === port.cell) break; }
  const pts = [p];
  let at = p, i = -1;
  while (i < cells.length - 1) {
    let j = i + 1;
    for (const wide of [true, false]) {
      for (const jump of wide ? [80, 55, 38, 26, 18, 12, 8, 5, 3, 2] : [6, 4, 3, 2]) {
        const k = Math.min(cells.length - 1, i + jump);
        if (k > j && clear(at, cells[k], wide)) { j = k; break; }
      }
      if (j > i + 1) break;
    }
    const n = Math.max(1, Math.ceil(deg(at, cells[j])));
    for (let s = 1; s <= n; s++) pts.push(between(at, cells[j], s / n));
    at = cells[j]; i = j;
  }
  const soft = pts.map((v, k) => (k && k < pts.length - 1 ? unit([0, 1, 2].map((m) => pts[k - 1][m] + v[m] + pts[k + 1][m])) : v));
  let len = 0;
  const cum = soft.map((v, k) => { if (k) len += deg(soft[k - 1], v); return len; });
  return { pts: soft, cum, len };
}
const along = (r, d) => {
  let i = 1;
  while (i < r.cum.length - 1 && r.cum[i] < d) i++;
  if (r.cum.length < 2) return r.pts[0];
  return between(r.pts[i - 1], r.pts[i], clamp((d - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1), 0, 1));
};

function seaName(v) {
  const [x, y] = lonLat(v);
  if (deg(v, vec(-79.7, 9.1)) < 2.4) return 'The Panama Canal';
  if (deg(v, vec(32.5, 30.3)) < 2) return 'The Suez Canal';
  if (y > 66) return 'The Arctic Ocean';
  if (y < -60) return 'The Southern Ocean';
  if (y > 41 && y < 47 && x > 28 && x < 42) return 'The Black Sea';
  if (y > 30.5 && y < 46 && x > -5 && x < 36.5) return 'The Mediterranean Sea';
  if (y > 12.5 && y < 30 && x > 32.3 && x < 43.6) return 'The Red Sea';
  if (y > 9 && y < 21.5 && x > -88 && x < -61) return 'The Caribbean Sea';
  if (x > 20 && x < (y < -10 ? 146 : 99) && y < 30) return 'The Indian Ocean';
  const west = y > 8 ? -(78 + (y - 8) * 1.9) : -69;
  if (x > west && x < 30) return 'The Atlantic Ocean';
  return 'The Pacific Ocean';
}

// --- the globe ---------------------------------------------------------------
const LANDS = ['#f2c66d', '#e99a6f', '#a9cf7a', '#e8a5b4', '#86c4a4', '#c9a9d8', '#f0dc8c'];
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const trace = (c, r, W, H) => { c.moveTo(((r[0] + 180) / 360) * W, ((90 - r[1]) / 180) * H); for (let i = 2; i < r.length; i += 2) c.lineTo(((r[i] + 180) / 360) * W, ((90 - r[i + 1]) / 180) * H); c.closePath(); };
const COLD = { Antarctica: '#f4fafd', Greenland: '#eaf4f8' };
function paintMap() {
  const W = 4096, H = 2048;
  const [cv, c] = canvasOf(W, H);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fb8d8'); g.addColorStop(0.25, '#2f7fb8'); g.addColorStop(0.5, '#1f78bd'); g.addColorStop(0.8, '#2a70a8'); g.addColorStop(1, '#8cc0da');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.beginPath(); for (const k of COUNTRIES) for (const r of rings(k)) trace(c, r, W, H);
  c.save(); c.shadowColor = '#7fdcea'; c.shadowBlur = 34; c.fillStyle = '#7fdcea'; c.fill(); c.shadowBlur = 12; c.fill(); c.restore();
  // the frozen top
  c.fillStyle = '#eef7fb'; c.beginPath(); c.moveTo(0, 0);
  for (let x = 0; x <= W; x += 16) { const a = (x / W) * TAU; c.lineTo(x, ((90 - ICE_N - 1.4 + Math.sin(a * 9) * 0.5 + Math.sin(a * 23) * 0.35) / 180) * H); }
  c.lineTo(W, 0); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 3; c.setLineDash([22, 18]); c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]);
  c.lineJoin = 'round';
  for (const k of COUNTRIES) {
    c.beginPath(); for (const r of rings(k)) trace(c, r, W, H);
    c.fillStyle = COLD[k[0]] || LANDS[k[1]]; c.fill('evenodd');
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2.4; if (!COLD[k[0]]) c.stroke();
  }
  // the canals, as wide as the ship needs them to look
  for (const p of [CHANNELS[0], CHANNELS[2]]) { c.strokeStyle = '#55bfe0'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); for (let i = 1; i < (p === CHANNELS[0] ? 5 : p.length); i += 2) c.lineTo(((p[i] + 180) / 360) * W, ((90 - p[i + 1]) / 180) * H); c.stroke(); }
  return cv;
}
function paintFx() { // red: clouds, green: city lights, blue: land
  const W = 2048, H = 1024, [cv, c] = canvasOf(W, H), { land, fineAt } = chart();
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#0000ff'; c.beginPath(); for (const k of COUNTRIES) for (const r of rings(k)) trace(c, r, W, H); c.fill();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 74; i++) {
    const x = rnd() * W, y = H * (0.12 + rnd() * 0.76), n = 4 + rnd() * 7;
    for (let j = 0; j < n; j++) { const a = x + (rnd() - 0.5) * 160, b = y + (rnd() - 0.5) * 32, r = 14 + rnd() * 30; for (const o of [-W, 0, W]) { const gr = c.createRadialGradient(a + o, b, 0, a + o, b, r); gr.addColorStop(0, 'rgba(255,0,0,0.42)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = gr; c.fillRect(a + o - r, b - r, r * 2, r * 2); } }
  }
  const light = (lo, la, r) => { c.fillStyle = '#00ff00'; dot(c, ((lo + 180) / 360) * W, ((90 - la) / 180) * H, r); };
  for (let i = 0; i < 2600; i++) { const lo = rnd() * 360 - 180, la = rnd() * 118 - 52, id = land[fineAt(vec(lo, la))]; if (id >= 0 && !COLD[COUNTRIES[id][0]] && (Math.abs(la - 38) < 20 || rnd() < 0.35)) light(lo, la, 0.6 + rnd() * 0.6); }
  for (const p of PORTS) if (!p.ice) light(p.at[0], p.at[1], 2.2);
  return cv;
}
const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
const FRAG = `precision highp float;
uniform vec2 ctr; uniform float R, t, glow; uniform vec3 rt, up, fw, sun; uniform sampler2D map, fx, hi;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 p = (gl_FragCoord.xy - ctr) / R; float r = length(p);
  vec2 cell = floor(gl_FragCoord.xy / 26.0); float h = hash(cell);
  vec2 off = fract(gl_FragCoord.xy / 26.0) - vec2(0.3 + 0.4 * hash(cell + 3.0), 0.3 + 0.4 * hash(cell + 7.0));
  vec3 sky = vec3(0.03, 0.05, 0.13) + step(0.86, h) * smoothstep(0.07, 0.0, length(off)) * (0.6 + 0.4 * sin(t * 1.5 + h * 90.0));
  sky += vec3(0.25, 0.55, 0.95) * exp(-(r - 1.0) * 16.0) * 0.75;
  vec3 col = sky;
  if (r < 1.0) {
    float z = sqrt(1.0 - r * r);
    vec3 n = rt * p.x + up * p.y + fw * z;
    vec2 uv = vec2(atan(n.x, n.z) / 6.2831853 + 0.5, 0.5 - asin(clamp(n.y, -1.0, 1.0)) / 3.14159265);
    vec3 m = texture2D(map, uv).rgb; vec3 f = texture2D(fx, uv).rgb;
    float w = sin(uv.x * 900.0 + t * 1.3 + sin(uv.y * 500.0 + t)) * sin(uv.y * 700.0 - t * 1.1 + sin(uv.x * 400.0));
    m += (1.0 - f.b) * smoothstep(0.72, 1.0, w) * 0.10;
    
    float cl = texture2D(fx, uv + vec2(t * 0.0012, 0.0)).r; m = mix(m, vec3(1.0), smoothstep(0.25, 1.0, cl) * 0.55);
    float day = smoothstep(-0.16, 0.2, dot(n, sun));
    vec3 night = m * vec3(0.42, 0.48, 0.74) + vec3(1.0, 0.8, 0.35) * f.g * 0.8;
    m = mix(night, m, day);
    m = mix(m, vec3(1.0, 0.93, 0.35), texture2D(hi, uv).r * glow) * (0.72 + 0.28 * sqrt(z));
    m += vec3(0.35, 0.65, 1.0) * pow(1.0 - z, 3.0) * 0.55;
    col = mix(m, sky, smoothstep(1.0 - 1.5 / R, 1.0, r));
  }
  gl_FragColor = vec4(col, 1.0);
}`;
function makeGlobe(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;
  const [hiCv, hc] = canvasOf(2048, 1024);
  let u = null, hiTex = null;
  const texture = (unitNo, src) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  function init() {
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    u = {}; for (const k of ['ctr', 'R', 't', 'glow', 'rt', 'up', 'fw', 'sun', 'map', 'fx', 'hi']) u[k] = gl.getUniformLocation(pr, k);
    texture(0, paintMap()); texture(1, paintFx()); hiTex = texture(2, hiCv);
    gl.uniform1i(u.map, 0); gl.uniform1i(u.fx, 1); gl.uniform1i(u.hi, 2);
  }
  hc.fillRect(0, 0, 2048, 1024);
  init();
  const lost = (e) => { e.preventDefault(); u = null; };
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', init);
  return {
    light(id) {
      hc.fillStyle = '#000'; hc.fillRect(0, 0, 2048, 1024);
      if (id >= 0) { hc.beginPath(); for (const r of rings(COUNTRIES[id])) trace(hc, r, 2048, 1024); hc.fillStyle = '#fff'; hc.fill('evenodd'); }
      if (!u) return;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, hiTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, hiCv);
    },
    draw(cam, k, H, t, sun, glow) {
      if (!u) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.ctr, cam.cx * k, (H - cam.cy) * k); gl.uniform1f(u.R, cam.R * k); gl.uniform1f(u.t, (t * 0.001) % 4000); gl.uniform1f(u.glow, glow);
      gl.uniform3fv(u.rt, cam.rt); gl.uniform3fv(u.up, cam.up); gl.uniform3fv(u.fw, cam.fw); gl.uniform3fv(u.sun, sun);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', init); },
  };
}

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let out = null;                  // everything goes through a limiter
let noiseBuf = null;
function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const lim = actx.createDynamicsCompressor();
    lim.threshold.value = -10; lim.ratio.value = 12; lim.connect(actx.destination);
    out = actx.createGain(); out.gain.value = LOUD; out.connect(lim);
    const n = actx.sampleRate;
    noiseBuf = actx.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (actx.state === 'suspended') actx.resume();
}
function tone(type, f0, f1, dur, vol, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(freq, dur, vol) {
  if (!actx) return;
  const t0 = actx.currentTime;
  const src = actx.createBufferSource(), lp = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out);
  src.start(t0); src.stop(t0 + dur);
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const SFX = {
  pop: () => tone('sine', 180, 760, 0.13, 0.18),
  boing: () => { tone('triangle', 190, 430, 0.09, 0.12); tone('sine', 430, 240, 0.2, 0.08); },
  ding: () => { tone('sine', 1046, 1046, 0.6, 0.12); tone('sine', 1568, 1568, 0.4, 0.05); },
  bong: () => { tone('sine', 262, 260, 1.4, 0.22); tone('sine', 655, 650, 0.8, 0.07); },
  honk: () => { tone('square', 370, 365, 0.14, 0.05); tone('square', 370, 365, 0.2, 0.05, 0.19); },
  toot: () => { tone('sawtooth', 147, 146, 0.9, 0.09); tone('sawtooth', 220, 219, 0.9, 0.06); tone('square', 110, 110, 0.9, 0.05); },
  quack: () => { tone('sawtooth', 420, 250, 0.14, 0.06); tone('square', 430, 260, 0.14, 0.03, 0.17); },
  baa: () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); },
  splash: () => { noise(1400, 0.5, 0.25); tone('sine', 500, 180, 0.18, 0.08); },
  roar: () => { tone('sawtooth', 130, 62, 0.7, 0.13); noise(500, 0.6, 0.2); },
  grunt: () => tone('sawtooth', 150, 85, 0.35, 0.1),
  bark: () => { for (const w of [0, 0.22, 0.44]) tone('sawtooth', 280, 190, 0.13, 0.08, w); },
  squawk: () => { tone('sawtooth', 700, 1100, 0.12, 0.05); tone('sawtooth', 1000, 600, 0.2, 0.05, 0.13); },
  meow: () => { tone('triangle', 560, 820, 0.2, 0.1); tone('triangle', 820, 480, 0.35, 0.1, 0.2); },
  trumpet: () => { tone('sawtooth', 330, 620, 0.25, 0.08); tone('sawtooth', 620, 540, 0.4, 0.08, 0.25); },
  boom: () => { noise(300, 0.9, 0.5); tone('sine', 90, 35, 0.8, 0.3); },
  crack: () => { noise(3200, 0.08, 0.25); tone('square', 900, 300, 0.05, 0.04); },
  strum: () => [52, 57, 62, 67, 71, 76].forEach((m, i) => tone('triangle', hz(m), hz(m), 0.7, 0.07, i * 0.045)),
  sing: () => [72, 76, 79, 84].forEach((m, i) => tone('sine', hz(m), hz(m) * 1.01, 0.5, 0.1, i * 0.2)),
  drum: () => { for (const w of [0, 0.2, 0.4, 0.5]) tone('sine', 150, 60, 0.18, 0.25, w); },
  slurp: () => tone('sine', 220, 900, 0.5, 0.1),
  whoosh: () => { noise(2200, 0.8, 0.22); tone('sine', 300, 700, 0.6, 0.05); },
  bonk: () => { tone('sine', 170, 80, 0.14, 0.2); noise(500, 0.1, 0.12); },
  step: () => { noise(420, 0.05, 0.09); tone('sine', 150, 90, 0.05, 0.05); },
  wave: () => noise(520, 1.6, 0.045),
  bang: () => { noise(900, 0.45, 0.16); tone('sine', 900, 300, 0.25, 0.04); },
};

const sprites = new Map();       // small pictures for the globe, drawn once
function sprite(name, px) {
  const key = name + px;
  if (!sprites.has(key)) {
    const [w, h, fn] = ART[name], s = px / Math.max(w * 0.72, h), pad = 26;
    const [cv, c] = canvasOf(Math.ceil((w + pad * 2) * s), Math.ceil((h + pad * 2) * s));
    c.scale(s, s); c.translate(w / 2 + pad, h + pad); fn(c, 900);
    sprites.set(key, { cv, ox: (w / 2 + pad) * s, oy: (h + pad) * s });
  }
  return sprites.get(key);
}

const DEBUG = [
  ['Next', (a) => a.next()], ['Day / night', (a) => a.sun()], ['+creature', (a) => a.creature()], ['Reset', (a) => a.reset()],
  ...PORTS.map((p) => [p.city, (a) => a.visit(p.id)]),
];

export default function CruiseShip() {
  const wrapRef = useRef(null);
  const globeRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const readoutRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current, canvas = canvasRef.current, ctx = canvas.getContext('2d');
    const sea = chart();
    for (const p of PORTS) {
      p.v = vec(...p.at); p.cell = sea.nearestSea(p.v); p.dock = sea.cellV(p.cell);
      p.mapId = p.on ? COUNTRIES.findIndex((c) => c[0] === p.on) : -1;
    }
    const sights = SIGHTS.map(([art, lo, la, say, sfx]) => ({ art, v: vec(lo, la), say, sfx, hop: -1e9 }));
    const byId = (id) => PORTS.find((p) => p.id === id);
    const globe = makeGlobe(globeRef.current);

    let VW = 960, VH = 540, k = 1, gk = 1;
    const S = {
      phase: 'port', stage: 'board', since: 0, t: 0, next: null, nextAt: 0, iris: 1,
      port: null, goal: null, wish: null, from: null, left: false, rider: null, riderN: 0, walker: null, guest: null, visits: {},
      p: vec(0, 0), v: [0, 0, 0], face: 1, route: null, done: 0, speed: 5, manualAt: -1e9, routedAt: 0,
      hold: null, aim: null, aimUntil: 0, bumpAt: -1e9, still: 0,
      cam: { at: vec(0, 0), R: 300 }, sunLon: -40, lit: -1, litUntil: 0, footAt: 0, waveAt: 0,
      trail: [], creatures: [], creatureAt: 0, creatureN: 0, region: '', regionNew: '', regionAt: 0,
      shipX: -170, tuneAt: 0, noteI: 0, noteAt: 0, beatN: 0, lastTap: -1e9, hops: {}, goAt: 0, folk: [],
      items: [],
      sparks: [], birds: [], rings: [], fireAt: 0,
      queue: [], line: null, lineEnd: 0, tapLine: null, caption: null, trips: 0, log: [],
    };
    let voice = null;            // held, or some browsers forget to call onend

    // --- talking -----------------------------------------------------------
    // One voice, and nobody interrupts it. Story lines queue up; of the names
    // that taps ask for, only the newest waits, and not for long.
    function say(text, o = {}) {
      if (o.tap) S.tapLine = { text, ...o, asked: S.t };
      else if (S.queue.length < 5) S.queue.push({ text, ...o });
    }
    const done = (l) => S.t - l.at >= lineMin(l.text) && (l.ended || S.t - l.at >= lineMax(l.text));
    function stepVoice() {
      if (S.line && done(S.line)) { S.lineEnd = S.t; S.line = null; }
      if (S.line || S.next) return;
      if (S.queue.length) start(S.queue.shift());
      else if (S.tapLine) { const l = S.tapLine; S.tapLine = null; if (S.t - l.asked < TAP_LINE_MS) start(l); }
    }
    function start(l) {
      S.line = l; l.at = S.t; l.ended = true;
      S.caption = l;
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        let text = l.text, lang = 'en-US', v = null;
        if (l.hi) {
          const all = ss.getVoices();
          v = all.find((x) => x.lang.replace('_', '-') === l.hi[0]) || all.find((x) => x.lang.slice(0, 2) === l.hi[0].slice(0, 2));
          if (v) { text = l.hi[1]; lang = v.lang; } else text = l.hi[2];
        }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang; if (v) u.voice = v;
        u.pitch = l.pitch || 1.1; u.rate = 0.95;
        voice = u;
        l.ended = false;
        u.onend = u.onerror = () => { l.ended = true; };
        ss.speak(u);
      } catch (e) { l.ended = true; /* speech is a nice-to-have */ }
    }
    const quiet = () => !S.queue.length && !(S.line && !S.line.tap);
    const wishLine = () => say('I want to go to ' + S.wish.ask + '!', { flag: S.wish.flag, pitch: S.rider.pitch });
    function goTo(fn) { if (!S.next) { S.next = fn; S.nextAt = S.t + 520; } }
    function setStage(s) { S.stage = s; S.since = S.t; S.log.push([S.phase + ' ' + s, Math.round(S.t)]); if (S.log.length > 400) S.log.shift(); }
    const newRider = () => { const n = S.riderN++ % PEOPLE.length; return { ...PEOPLE[n], case: true, pitch: [1.5, 1, 1.6, 1.2, 0.8, 1.1, 1.1, 0.75, 1.2, 0.6][n] }; };

    // The one visited least, a decent sail away.
    function nextWish(from) {
      if (!S.visits[FIRST] && from.id !== FIRST) return byId(FIRST);
      let best = null, score = -1e9;
      for (const p of PORTS) {
        if (p === from) continue;
        const d = deg(p.dock, from.dock);
        const s = -(S.visits[p.id] || 0) * 10 - (d < 25 ? 6 : 0) - Math.abs(d - 75) * 0.02 + Math.random() * 2.5;
        if (s > score) { score = s; best = p; }
      }
      return best;
    }

    // --- in a harbour ------------------------------------------------------
    function openPort(port, sailIn) {
      Object.assign(S, { phase: 'port', port, from: port, left: false, shipX: sailIn ? -760 : -170, walker: null, guest: null, tuneAt: 0, hops: {}, goAt: S.t + 2600, sparks: [], birds: [], hold: null, aim: null, lastTap: -1e9, goWait: 0 });
      S.p = port.dock; S.v = [0, 0, 0];
      const n = PORTS.indexOf(port);
      // Whatever is small stands in the line with the people, not behind them.
      S.items = port.items.map(([art, x, y, s, say, sfx]) => ({ art, x, y, s, say, sfx, row: y > -9 && ART[art][1] * s < 118 }));
      const small = S.items.filter((q) => q.row), wide = (q) => (q.art ? ART[q.art][0] * q.s : 56);
      const people = clamp(Math.round((330 - small.reduce((m, q) => m + wide(q), 0)) / 56), 2, 5);
      S.folk = Array.from({ length: people }, (_, i) => ({ ...PEOPLE[(n * 3 + i * 2 + (i > 2 ? 1 : 0)) % PEOPLE.length], y: 22 + (i % 2) * 6, flag: i % 3 === 1 ? port.flag : null, bird: port.ice && i !== 1, hop: -1e9 }));
      const row = [];
      for (let i = 0; i < Math.max(people, small.length); i++) { if (S.folk[i]) row.push(S.folk[i]); if (small[i]) row.push(small[i]); }
      const total = row.reduce((m, q) => m + wide(q), 0), gap = Math.min(16, (322 - total) / Math.max(1, row.length - 1));
      let x = 190 - (total + gap * (row.length - 1)) / 2;
      for (const q of row) { q.x = x + wide(q) / 2; x += wide(q) + gap; if (q.art) q.y = 27; }
      if (sailIn) S.visits[port.id] = (S.visits[port.id] || 0) + 1;
      setStage(sailIn ? 'in' : 'board');
      if (!sailIn) askToBoard();
    }
    function askToBoard() { S.guest = S.walker ? { ...S.walker, at: S.t } : null; S.rider = null; S.wish = nextWish(S.port); S.walker = { ...newRider(), on: true, at: S.t, said: false }; }
    function stepPort() {
      const P = S.port, t = S.t - S.since;
      const bySea = (x) => { S.shipX = x; };
      if (S.stage === 'in') {
        const q = clamp(t / IN_MS, 0, 1);
        bySea(-170 - 590 * (1 - q) ** 2.2);
        if (q >= 1) {
          SFX.toot();
          const here = S.wish === P;
          say(P.place + '!', { flag: P.flag });
          say(P.hi[2], { hi: P.hi, show: P.hi[3] || P.hi[1], pitch: 1.4, hello: true });
          if (here) say('Hooray! Thank you!', { pitch: S.rider.pitch });
          if (here) { S.walker = { ...S.rider, on: false, at: S.t + 900 }; S.rider = null; S.trips++; }
          setStage('dance');
        }
      } else if (S.stage === 'dance') {
        if (!S.tuneAt && ((S.line && S.line.hello) || t > 5000)) { S.tuneAt = S.t + 700; S.noteAt = S.tuneAt; S.noteI = 0; S.beatN = 0; }
        const danced = S.tuneAt ? S.t - S.tuneAt : 0;
        if ((danced > DANCE_MS && S.t - S.lastTap > 2600 && quiet()) || danced > DANCE_MAX_MS) startBoarding();
      } else if (S.stage === 'board') {
        const w = S.walker;
        if (w && w.on) { if (S.t - w.at > 2600) { S.rider = w; S.walker = null; S.since = S.t; wishLine(); } } else if (S.rider && t > 1500 && quiet()) { SFX.toot(); setStage('out'); }
      } else {
        const q = clamp(t / OUT_MS, 0, 1);
        bySea(-170 + 1100 * q * q);
        if (q > 0.72) goTo(openGlobe);
      }
      const wk = S.walker, wt = wk ? S.t - wk.at : -1;
      if (wt > 0 && wt < 2400 && S.t > S.footAt && (wk.on ? wt < 1800 : wt > 600)) { S.footAt = S.t + 230; SFX.step(); }
      if (wk && !wk.boinged && wt > (wk.on ? 1800 : 0) && wt < 2400) { wk.boinged = true; SFX.boing(); }
      stepTune();
      // whatever goes by
      if (S.t > S.goAt + 9000) S.goAt = S.t + 1500;
      const d = nightAt(P);
      if (d > 0.55 && S.tuneAt && S.t > S.fireAt) { S.fireAt = S.t + rand(700, 1300); firework(rand(-300, 330), rand(-330, -200)); }
    }
    function startBoarding() {
      if (S.stage !== 'dance') return;
      setStage('board');
      if (S.rider) wishLine(); else askToBoard();
    }
    function stepTune() {
      if (!S.tuneAt || S.t < S.noteAt || S.stage === 'out') return;
      const T = TUNES[S.port.tune], n = T.notes.length / 2, i = S.noteI % n;
      const m = T.notes[i * 2], b = T.notes[i * 2 + 1], vol = { square: 0.03, sawtooth: 0.034, triangle: 0.1, sine: 0.13 }[T.wave] * MUSIC * (S.stage === 'board' ? 0.4 : 1);
      if (S.t - S.noteAt < 200) {
        if (m) { tone(T.wave, hz(m), hz(m), Math.min(0.9, (b * T.beat) / 1000 + 0.12), vol); tone('sine', hz(m + 12), hz(m + 12), 0.2, vol * 0.4); }
        for (let q = 0; q < b; q += 1) if (b >= 1) tone('triangle', hz(T.root + (S.beatN++ % 2 ? 7 : 0)), hz(T.root), 0.22, 0.1 * MUSIC, (q * T.beat) / 1000);
      }
      S.noteAt += b * T.beat; S.noteI++;
    }
    function firework(x, y) {
      const h = rand(0, 360);
      SFX.bang();
      for (let i = 0; i < 26 && S.sparks.length < 260; i++) { const a = (i / 26) * TAU, r = i % 2 ? 2.6 : 1.7; S.sparks.push({ x, y, vx: Math.cos(a) * r, vy: Math.sin(a) * r, c: `hsl(${h + (i % 2) * 40},95%,68%)`, life: 1 }); }
    }

    // --- at sea ------------------------------------------------------------
    function openGlobe() {
      S.phase = 'globe'; S.goal = S.wish; S.route = routeTo(S.goal, S.p); S.done = 0; S.manualAt = -1e9;
      S.speed = clamp(S.route.len / TRIP_S, SPEED[0], SPEED[1]);
      S.creatures = []; S.creatureAt = S.t + SHOW_MS + 1500; S.region = seaName(S.p); S.regionNew = S.region; S.hold = null; S.aim = null;
      S.trail.push(null);
      S.cam.at = S.goal.dock; S.cam.R = baseR() * 1.6;
      light(S.goal.mapId, 1e12);
      setStage('show');
      say((S.goal.ask === S.goal.city ? '' : S.goal.ask + ' is here! ') + S.goal.place + '!', { flag: S.goal.flag });
    }
    function light(id, ms) { if (globe && S.lit !== id) globe.light(id); S.lit = id; S.litUntil = S.t + ms; }
    const baseR = () => 270 + clamp((VH - 540) * 0.12, 0, 70);
    function setGoal(port) {
      if (S.goal === port) return;
      S.goal = port; replan(); light(port.mapId, 1e12);
    }
    function replan() { S.route = routeTo(S.goal, S.p); S.done = 0; S.routedAt = S.t; }
    function arrive(port) { S.goal = port; goTo(() => openPort(port, true)); }

    function stepSea(dt) {
      if (S.next) return;
      const now = S.t;
      let want = null, held = false; // where a finger asks to go
      const h = S.hold;
      if (h && h.steer && now - h.movedAt < RESTING_MS) { want = fromScreen(h.x, h.y); held = now - h.at > 350; }
      else if (S.aim && now < S.aimUntil) want = S.aim;
      if (want && deg(S.p, want) < 0.7) want = null;
      if (want) {
        if (now - S.routedAt > 700) replan();
        S.manualAt = now;
        const pull = toward(S.p, along(S.route, 2.5));
        const current = held ? CURRENT : sea.near[sea.cellAt(S.p)] || sea.near[sea.cellAt(along(S.route, 3))] ? RACE : TAP_CURRENT;
        const dir = toward(S.p, want), sp = HAND_SPEED * dt;
        let wish = [0, 1, 2].map((i) => dir[i] + pull[i] * current);
        if (Math.hypot(...wish) > 1) wish = unit(wish);
        S.v = S.v.map((v, i) => lerp(v, wish[i], 0.09));
        let q = move(S.p, S.v, sp);
        if (!sea.open(S.p)) { replan(); q = along(S.route, 0.15); } // the route clips a cape
        else if (!sea.open(q)) {      // slide along the coast, or stop against it
          const n = S.p, s = [n[1] * S.v[2] - n[2] * S.v[1], n[2] * S.v[0] - n[0] * S.v[2], n[0] * S.v[1] - n[1] * S.v[0]];
          q = null;
          for (const a of [0.5, -0.5, 0.95, -0.95, 1.35, -1.35]) {
            const d = [0, 1, 2].map((i) => S.v[i] * Math.cos(a) + s[i] * Math.sin(a)), r = move(S.p, d, sp * Math.cos(a) + 0.02);
            if (sea.open(r)) { q = r; break; }
          }
          if (now - S.bumpAt > 900) { S.bumpAt = now; SFX.bonk(); }
        }
        if (q) S.p = q;
        if (S.from && deg(S.p, S.from.dock) > 5) S.from = null;
        if (held) for (const o of PORTS) if (o !== S.from && o !== S.goal && deg(S.p, o.dock) < CALL_DEG) return arrive(o);
      } else {
        if (now - S.manualAt < 1e8) { S.manualAt = -1e9; replan(); }
        S.done = Math.min(S.route.len, S.done + S.speed * dt * clamp(0.35 + S.done / 4, 0.35, 1));
        const q = along(S.route, S.done);
        if (deg(q, S.p) > 1e-4) S.v = S.v.map((v, i) => lerp(v, toward(S.p, q)[i], 0.2));
        S.p = q;
      }
      if (deg(S.p, S.goal.dock) < DOCK_DEG || (!want && S.done >= S.route.len)) return arrive(S.goal);
      const sx = dotp(S.v, S.cam.rt || [1, 0, 0]);
      if (Math.abs(sx) > 0.12) S.face = sx > 0 ? 1 : -1;

      const last = S.trail[S.trail.length - 1];
      if (!last || deg(last, S.p) > 1) { S.trail.push(S.p); if (S.trail.length > TRAIL_MAX) S.trail.shift(); }
      const r = seaName(S.p);
      if (r !== S.regionNew) { S.regionNew = r; S.regionAt = now; }
      if (r !== S.region && now - S.regionAt > 450 && quiet()) { S.region = r; say(r + '!'); }
      if (now > S.creatureAt) addCreature();
      if (now > S.waveAt) { S.waveAt = now + 3300; SFX.wave(); }
      return undefined;
    }
    function addCreature() {
      S.creatureAt = S.t + CREATURE_MS;
      S.creatures = S.creatures.filter((c) => S.t < c.until);
      if (S.creatures.length > 5) return;
      for (let i = 0; i < 14; i++) {
        const ahead = along(S.route, S.done + rand(9, 17)), v = unit(ahead.map((a) => a + rand(-0.09, 0.09)));
        const c = sea.cellAt(v), la = lonLat(v)[1];
        if (!sea.sea[c] || sea.near[c] || S.creatures.some((o) => deg(o.v, v) < 7)) continue;
        let kind = null;
        for (let j = 0; j < CREATURES.length && !kind; j++) { const q = CREATURES[S.creatureN++ % CREATURES.length]; if (la >= q[3] && la <= q[4]) kind = q; }
        if (kind) S.creatures.push({ art: kind[0], say: kind[1], sfx: kind[2], v, from: S.t, until: S.t + 13000, hop: -1e9 });
        return;
      }
    }

    // --- camera and sun ----------------------------------------------------
    function stepCam() {
      const c = S.cam;
      let at, R;
      if (S.stage === 'show') {
        const q = ease(clamp((S.t - S.since - 1900) / (SHOW_MS - 2100), 0, 1));
        c.at = along(S.route, S.route.len * (1 - q)); at = c.at;
        R = baseR() * lerp(1.6, 1.25, Math.sin(q * Math.PI));
      } else {
        const lead = S.done < S.route.len && S.manualAt < 0 ? along(S.route, S.done + 7) : S.p;
        at = lead;
        const near = clamp(1 - (deg(S.p, S.goal.dock) - 5) / 14, 0, 1);
        R = baseR() * lerp(1.6, 2.15, ease(near));
      }
      const [lo, la] = lonLat(at);
      const goal = vec(lo, clamp(la, -62, 62));
      if (S.stage === 'show') c.at = goal; else c.at = between(c.at, goal, 0.035);
      c.R = lerp(c.R, R, 0.03);
      setCam();
    }
    function setCam() {
      const c = S.cam, [lo] = lonLat(c.at);
      c.fw = c.at; c.rt = [Math.cos(lo * RAD), 0, -Math.sin(lo * RAD)];
      c.up = [c.fw[1] * c.rt[2] - c.fw[2] * c.rt[1], c.fw[2] * c.rt[0] - c.fw[0] * c.rt[2], c.fw[0] * c.rt[1] - c.fw[1] * c.rt[0]];
      c.cx = VW / 2; c.cy = VH / 2;
    }
    const proj = (v) => { const c = S.cam; return [c.cx + dotp(v, c.rt) * c.R, c.cy - dotp(v, c.up) * c.R, dotp(v, c.fw)]; };
    function fromScreen(x, y, strict) {
      const c = S.cam; let a = (x - c.cx) / c.R, b = (c.cy - y) / c.R; const r = Math.hypot(a, b);
      if (r > 0.98) { if (strict) return null; a *= 0.98 / r; b *= 0.98 / r; }
      const z = Math.sqrt(1 - a * a - b * b);
      return unit([0, 1, 2].map((i) => c.rt[i] * a + c.up[i] * b + c.fw[i] * z));
    }
    const sunV = () => vec(S.sunLon, 12);
    const nightAt = (port) => ease(clamp(0.5 - dotp(port.v, sunV()) * 2.2, 0, 1));

    // --- one step ----------------------------------------------------------
    function step(now) {
      S.t = now;
      const dt = 1 / 60;
      stepVoice();
      if (S.next) {
        S.iris = clamp(1 - (S.nextAt - now) / 480, 0, 1);
        if (now >= S.nextAt) { const f = S.next; S.next = null; f(); S.iris = 1; }
      } else S.iris = Math.max(0, S.iris - 0.032);
      if (S.phase === 'port') stepPort();
      else {
        S.sunLon = ((S.sunLon - (360 / DAY_S) * dt + 540) % 360) - 180;
        if (S.stage === 'show') { if (now - S.since > SHOW_MS && quiet()) { setStage('sail'); SFX.toot(); } } else stepSea(dt);
        if (S.phase === 'globe') stepCam();
        if (S.t > S.litUntil) light(S.goal.mapId, 1e12);
      }
      for (const q of S.sparks) { q.x += q.vx; q.y += q.vy; q.vx *= 0.975; q.vy = q.vy * 0.975 + 0.022; q.life -= 0.013; }
      S.sparks = S.sparks.filter((q) => q.life > 0);
      for (const b of S.birds) { b.x += b.vx; b.y += b.vy; } S.birds = S.birds.filter((b) => b.y > -900);
      for (const q of S.rings) q.life -= 0.045; S.rings = S.rings.filter((q) => q.life > 0);
    }

    // --- taps --------------------------------------------------------------
    const place = () => { const s = clamp(Math.min(VW / 960, VH / 540), 540 / 700, 1.4); return { s, x: VW / 2, y: VH > VW ? VH * 0.6 : VH * 0.71 }; };
    function tapAt(x, y) {
      S.rings.push({ x, y, life: 1 }); S.lastTap = S.t;
      if (S.next) return 'fade';
      return S.phase === 'port' ? tapPort(x, y) : tapGlobe(x, y);
    }
    function tapPort(sx, sy) {
      const o = place(), x = (sx - o.x) / o.s, y = (sy - o.y) / o.s, P = S.port;
      if (Math.abs(x - S.shipX) < 155 && y > -52 && y < 112) {
        SFX.toot(); S.hops.ship = S.t;
        if (S.stage === 'dance' && S.t - S.since > 2500 && quiet()) startBoarding();
        return 'ship';
      }
      for (const f of S.folk) if (Math.abs(x - f.x) < 26 && y < f.y + 6 && y > f.y - 88) {
        f.hop = S.t; SFX[f.bird ? 'quack' : 'boing'](); say(P.hi[2], { hi: P.hi, show: P.hi[3] || P.hi[1], tap: true, pitch: 1.4 }); return 'folk';
      }
      const g = goX();
      if (g !== null && Math.abs(x - g) < 70 && y > goY() - 90 && y < goY() + 8) { SFX[P.go[2]](); S.hops.go = S.t; say(P.go[1] + '!', { tap: true }); return 'go'; }
      const order = S.items.map((q, i) => i).sort((a, b) => S.items[b].row - S.items[a].row || b - a);
      for (const i of order) {
        const q = S.items[i], [w, h] = ART[q.art];
        if (Math.abs(x - q.x) < (w * q.s) / 2 + 6 && y < q.y + 6 && y > q.y - h * q.s - 6) { S.hops[i] = S.t; SFX[q.sfx](); say(q.say + '!', { tap: true }); return 'item'; }
      }
      if (y > 40) { SFX.splash(); for (let i = 0; i < 9; i++) S.sparks.push({ x, y, vx: rand(-1.6, 1.6), vy: rand(-3, -1), c: '#dff4ff', life: 0.6 }); return 'water'; }
      if (nightAt(P) > 0.4) firework(x, Math.min(y, -120)); else { SFX.pop(); for (let i = 0; i < 3; i++) S.birds.push({ x: x + i * 22, y: y + (i % 2) * 14, vx: rand(1, 2.2), vy: rand(-1.7, -1), p: rand(0, 6) }); }
      return 'sky';
    }
    const goX = () => { const q = (S.t - S.goAt) / 7000; return q < 0 || q > 1 ? null : lerp(-900, 900, q); };
    const goY = () => (S.port.go[0] === 'gondola' || S.port.go[0] === 'dragonboat' ? 66 : -22);

    function tapGlobe(x, y) {
      if (S.rider && x < 214 && y < 82) { setGoal(S.wish); if (quiet()) wishLine(); SFX.pop(); return 'wish'; }
      if (S.stage === 'show') { if (S.t - S.since > 900) S.since = Math.min(S.since, S.t - SHOW_MS); return 'show'; }
      const [px, py] = proj(S.p);
      if (Math.abs(x - px) < 40 && y > py - 46 && y < py + 14) { SFX.toot(); S.hops.ship = S.t; return 'ship'; }
      const hit = (v, r) => { const q = proj(v); return q[2] > 0.15 && Math.hypot(x - q[0], y - q[1] + 18) < r; };
      for (const c of S.creatures) if (S.t < c.until && hit(c.v, 32)) { c.hop = S.t; SFX[c.sfx](); say(c.say, { tap: true }); return 'creature'; }
      let best = null, bd = 30;
      for (const p of PORTS) { const q = proj(p.v); if (q[2] < 0.15) continue; const d = Math.hypot(x - q[0], y - q[1] + 16); if (d < bd) { bd = d; best = p; } }
      if (best) { 
        const again = S.t - (best.hop || -1e9) < AGAIN_MS && best !== S.goal && best !== S.from;
        best.hop = S.t; SFX[again ? 'toot' : 'ding']();
        say(again ? "Let's go to " + best.ask + '!' : best.place + '!', { tap: true, flag: best.flag });
        if (again) setGoal(best);
        return 'port';
      }
      for (const s of sights) if (hit(s.v, 28)) { s.hop = S.t; SFX[s.sfx](); say(s.say + '!', { tap: true }); return 'sight'; }
      const v = fromScreen(x, y, true);
      if (!v) return 'space';
      const id = sea.land[sea.fineAt(v)];
      if (id >= 0 && !sea.open(v)) { light(id, 2200); SFX.pop(); say(COUNTRIES[id][0] + '!', { tap: true }); return 'land'; }
      S.aim = v; S.aimUntil = S.t + TAP_STEER_MS; SFX.splash();
      return 'sea';
    }

    // --- drawing: a harbour ------------------------------------------------
    function drawPort(now) {
      const P = S.port, night = nightAt(P), o = place();
      const dusk = clamp(1 - Math.abs(night - 0.5) * 2, 0, 1);
      const g = ctx.createLinearGradient(0, 0, 0, o.y);
      const top = [lerp(88, 14, night), lerp(172, 20, night), lerp(232, 62, night)], low = [lerp(212, 58, night) + dusk * 90, lerp(240, 58, night) + dusk * 30, lerp(250, 118, night) - dusk * 30];
      g.addColorStop(0, mix(top, top, 0)); g.addColorStop(1, mix(low, low, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(o.s, o.s);
      const L = VW / 2 / o.s + 20, up = o.y / o.s;
      if (night > 0.3) {
        ctx.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { ctx.globalAlpha = (night - 0.3) * (0.6 + 0.4 * Math.sin(now * 0.002 + i)); dot(ctx, ((i * 137) % (L * 2)) - L, -90 - ((i * 71) % Math.max(200, up - 90)), 1 + (i % 3) * 0.6); } ctx.globalAlpha = 1;
      }
      if (P.aurora && night > 0.45) {
        for (let j = 0; j < 3; j++) { ctx.strokeStyle = ['rgba(90,240,170,0.20)', 'rgba(110,220,240,0.16)', 'rgba(190,120,240,0.14)'][j]; ctx.lineWidth = 60; ctx.beginPath(); for (let x = -L; x <= L; x += 30) ctx.lineTo(x, -270 - j * 36 + Math.sin(x * 0.008 + now * 0.0007 + j) * 34); ctx.stroke(); }
      }
      const sx = 210, sy = -Math.min(330, up - 60);
      ctx.fillStyle = mix([255, 226, 110], [246, 244, 226], night); dot(ctx, sx, sy + dusk * 90, 34); if (night > 0.5) { ctx.fillStyle = 'rgba(200,196,176,0.6)'; dot(ctx, sx - 9, sy + dusk * 90 - 6, 6); dot(ctx, sx + 10, sy + dusk * 90 + 9, 5); }
      ctx.fillStyle = `rgba(255,255,255,${0.85 - night * 0.7})`;
      for (let i = 0; i < 4; i++) { const x = ((now * 0.008 + i * 330) % (L * 2 + 240)) - L - 120, y = sy + 20 + (i % 3) * 52; for (const [a, b, r] of [[-26, 5, 17], [0, -4, 24], [27, 4, 18]]) oval(ctx, x + a, y + b, r * 1.25, r * 0.7); }

      // everything in the harbour sways in time with the tune
      const T = TUNES[P.tune], beat = S.tuneAt && now > S.tuneAt && S.stage !== 'out' ? ((now - S.tuneAt) / T.beat / (T.beat < 345 ? 2 : 1)) * Math.PI : null;
      const sway = (i) => (beat === null ? 0 : Math.sin(beat + (i % 2) * Math.PI) * 0.035);
      const water = [lerp(52, 24, night), lerp(158, 60, night), lerp(204, 118, night)];
      const landC = P.land.map((v) => lerp(v, v * 0.42 + 14, night));
      const down = (VH - o.y) / o.s + 4;
      ctx.fillStyle = mix(water, [255, 255, 255], 0.16); ctx.fillRect(-L, -44, L * 2, down + 44);
      ctx.fillStyle = P.water ? mix(water, [255, 255, 255], 0.08) : mix(landC, [255, 255, 255], 0.12); ctx.beginPath(); ctx.moveTo(-L, -24); ctx.quadraticCurveTo(0, -42, L, -24); ctx.lineTo(L, 40); ctx.lineTo(-L, 40); ctx.fill();
      const goer = () => {
        const x = goX(); if (x === null) return;
        const hop = clamp((now - (S.hops.go || -1e9)) / 420, 0, 1);
        ctx.save(); ctx.translate(x, goY() - Math.sin(hop * Math.PI) * 22 + Math.sin(now * 0.012) * 1.2); ctx.scale(P.go[0] === 'shinkansen' ? 0.9 : 1.05, P.go[0] === 'shinkansen' ? 0.9 : 1.05); ART[P.go[0]][2](ctx, now); ctx.restore();
      };
      const item = (i) => {
        const { art, x, y, s } = S.items[i], q = clamp((now - (S.hops[i] || -1e9)) / 650, 0, 1), b = Math.sin(q * Math.PI * 3) * (1 - q) * 0.22;
        ctx.save(); ctx.translate(x, y - Math.sin(clamp(q * 2, 0, 1) * Math.PI) * 16); ctx.rotate(sway(i)); ctx.scale(s * (1 + b), s * (1 - b)); ART[art][2](ctx, now); ctx.restore();
      };
      S.items.forEach((it, i) => { if (!it.row && it.y <= -12) item(i); });
      if (night > 0.02) { ctx.fillStyle = `rgba(16,20,70,${night * 0.42})`; ctx.fillRect(-L, -up, L * 2, up + 40); }
      if (goY() < 0) goer();
      ctx.fillStyle = mix(landC, [255, 255, 255], 0); ctx.beginPath(); ctx.moveTo(-L, -8); ctx.quadraticCurveTo(0, -20, L, -8); ctx.lineTo(L, 40); ctx.lineTo(-L, 40); ctx.fill();
      ctx.fillStyle = mix([196, 184, 166], [70, 72, 110], night * 0.8); ctx.fillRect(-L, 10, L * 2, 26);
      ctx.fillStyle = mix([150, 138, 122], [44, 46, 84], night * 0.8); ctx.fillRect(-L, 34, L * 2, 13);
      S.items.forEach((it, i) => { if (!it.row && it.y > -12) item(i); });
      for (const q of S.sparks) { ctx.globalAlpha = clamp(q.life * 1.4, 0, 1); ctx.fillStyle = q.c; dot(ctx, q.x, q.y, 3.4); } ctx.globalAlpha = 1;
      for (const b of S.birds) { const f = Math.sin(now * 0.016 + b.p) * 7; line(ctx, [[b.x - 13, b.y - f], [b.x, b.y], [b.x + 13, b.y - f]], '#ffffff', 4); }

      const sing = beat === null ? 0 : Math.abs(Math.sin(beat));
      S.folk.forEach((f, i) => {
        const h = clamp((now - f.hop) / 460, 0, 1), y = f.y - Math.sin(h * Math.PI) * 34 - sing * 5;
        ctx.save(); ctx.translate(f.x, y); ctx.rotate(sway(i) * 2.6);
        if (f.bird) { ctx.scale(0.95, 0.95); ART.penguin[2](ctx, now + i * 130); if (f.flag) { ctx.translate(20, -78); ctx.scale(0.5, 0.5); drawFlag(ctx, f.flag, now); } } else person(ctx, { ...f, wave: S.stage === 'in' || S.stage === 'out' || S.tuneAt ? 2 : 1, sing: S.stage === 'dance' ? sing : 0 }, 0, 0, 0.9, now + i * 90);
        ctx.restore();
      });

      S.items.forEach((it, i) => { if (it.row) item(i); });

      // sea, ship, and whoever is getting on or off
      for (let j = 0; j < Math.ceil(down / 24); j++) {
        ctx.fillStyle = mix(water, [10, 40, 90], j * 0.045); const y = 50 + j * 24;
        ctx.beginPath(); ctx.moveTo(-L, down); for (let x = -L; x <= L; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.03 + now * 0.0016 + j * 1.7) * 3.5); ctx.lineTo(L, down); ctx.fill();
        if (j === 0 && goY() > 0) goer();
        if (j === 1) {
          const q = clamp((now - (S.hops.ship || -1e9)) / 500, 0, 1);
          ctx.save(); ctx.translate(S.shipX, 92 + Math.sin(now * 0.002) * 2.5 - Math.sin(q * Math.PI) * 12); ctx.rotate(Math.sin(now * 0.0015) * 0.012);
          if (S.rider) person(ctx, { ...S.rider, wave: 1, case: false }, 108, -48, 0.72, now);
          drawShip(ctx, now, night); ctx.restore();
        }
      }
      if (S.guest) { // off to see the place
        const x = 10 + (now - S.guest.at) * 0.13;
        if (x < L + 40) person(ctx, { ...S.guest, walk: true, wave: 1, face: 1 }, x, 38, 0.95, now);
      }
      const w = S.walker;
      if (w) {
        // along the quay, and one hop over the rail
        const q = clamp((now - w.at) / 2400, 0, 1), r = w.on ? q : 1 - q;
        const ship = [S.shipX + 108, 44], quay = [2, 33], far = w.on ? 420 : 10;
        let x, y, walk = true;
        if (r < 0.75) { x = lerp(far, quay[0], r / 0.75); y = quay[1]; } else { const m = (r - 0.75) / 0.25; x = lerp(quay[0], ship[0], m); y = lerp(quay[1], ship[1], m) - Math.sin(m * Math.PI) * 60; walk = false; }
        const landed = !w.on && q >= 1;
        if (landed) y -= sing * 6;
        person(ctx, { ...w, walk: walk && !landed, wave: landed ? 2 : 0, face: w.on ? -1 : 1, sing: landed ? sing : 0 }, x, y, 0.95, now);
      }
      ctx.restore();
    }

    // --- drawing: the globe ------------------------------------------------
    function drawGlobe(now) {
      setCam();
      ctx.clearRect(0, 0, VW, VH);
      if (globe) globe.draw(S.cam, gk, VH, now, sunV(), 0.45 + 0.25 * Math.sin(now * 0.005));
      const path = (pts, from = 0) => { ctx.beginPath(); let pen = false; for (let i = from; i < pts.length; i++) { const q = pts[i] && proj(pts[i]); if (!q || q[2] < 0.05) { pen = false; continue; } if (pen) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); pen = true; } };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      path(S.trail); ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 3; ctx.stroke();
      let i0 = 0; while (i0 < S.route.cum.length - 1 && S.route.cum[i0] < S.done) i0++;
      path(S.route.pts, i0); ctx.setLineDash([2, 13]); ctx.lineDashOffset = -now * 0.02; ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 5.5; ctx.stroke(); ctx.setLineDash([]);

      const things = [];
      for (const s of sights) things.push({ v: s.v, draw: (x, y, a) => stand(s.art, x, y, 34 * a, s.hop) });
      for (const p of PORTS) things.push({ v: p.v, port: p, draw: (x, y, a) => {
        const goal = p === S.goal, b = goal ? 1.35 + Math.sin(now * 0.006) * 0.08 : 1;
        if (goal) { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; for (const f of [0, 0.5]) { const q = (now * 0.0006 + f) % 1; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(x, y, 8 + q * 34, 4 + q * 17, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
        ctx.fillStyle = '#e8402f'; dot(ctx, x, y, 4.5); ctx.fillStyle = '#fff'; dot(ctx, x, y, 2);
        stand(p.icon, x + (p.dx || 0) * 0.6, y - 3, 44 * a * b, p.hop || -1e9);
        name(p.city, x + (p.dx || 0), y + 15, goal ? 17 : 12.5, goal, clamp((a - 0.45) * 3, 0, 1));
        if (goal) { ctx.save(); ctx.translate(x - 17, y + 24); ctx.scale(0.57, 0.57); drawFlag(ctx, p.flag, now); ctx.restore(); }
      } });
      for (const c of S.creatures) if (now < c.until) things.push({ v: c.v, draw: (x, y, a) => {
        const q = clamp(Math.min(now - c.from, c.until - now) / 500, 0, 1), h = clamp((now - c.hop) / 700, 0, 1);
        const s = (52 / Math.max(ART[c.art][0], ART[c.art][1])) * a * q;
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; oval(ctx, x, y + 1, 28 * q * a, 6 * q * a);
        ctx.save(); ctx.translate(x, y - Math.sin(h * Math.PI) * 30 + Math.sin(now * 0.003 + c.from) * 1.5); ctx.rotate(h < 1 ? h * TAU : 0); ctx.scale(s, s); ART[c.art][2](ctx, now);
        ctx.restore();
      } });
      things.push({ v: S.p, ship: true, draw: (x, y) => {
        const q = clamp((now - (S.hops.ship || -1e9)) / 500, 0, 1);
        const sp = Math.min(1, Math.hypot(...S.v));
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; for (let i = 0; i < 5; i++) { const w = (now * 0.0011 + i / 5) % 1; ctx.globalAlpha = (1 - w) * 0.7 * sp; dot(ctx, x - S.face * (30 + w * 26), y + 2 + Math.sin(i * 9) * 3, 2.5 + w * 4); } ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(x, y + Math.sin(now * 0.004) * 1.4 - Math.sin(q * Math.PI) * 14); ctx.scale(0.27 * S.face, 0.27); ctx.rotate(Math.sin(now * 0.003) * 0.05);
        if (S.rider) person(ctx, { ...S.rider, case: false, wave: 1 }, 104, -46, 1.15, now);
        drawShip(ctx, now, 0); ctx.restore();
      } });
      for (const o of things) o.q = proj(o.v);
      things.sort((a, b) => (a.ship ? 1 : 0) - (b.ship ? 1 : 0) || a.q[1] - b.q[1]);
      for (const { q, draw: d } of things) {
        if (q[2] < 0.08 || q[0] < -60 || q[0] > VW + 60 || q[1] < -20 || q[1] > VH + 70) continue;
        d(q[0], q[1], clamp(q[2] * 1.7, 0.15, 1) * clamp(S.cam.R / 430, 0.8, 1.25));
      }
      drawWish(now);
    }
    function stand(art, x, y, px, hop) {
      const sp = sprite(art, Math.round(88 * Math.min(2, gk))), s = px / Math.round(88 * Math.min(2, gk)), h = clamp((S.t - hop) / 600, 0, 1), b = Math.sin(h * Math.PI * 3) * (1 - h) * 0.25;
      ctx.save(); ctx.translate(x, y - Math.sin(clamp(h * 2, 0, 1) * Math.PI) * 12); ctx.scale(s * (1 + b), s * (1 - b)); ctx.drawImage(sp.cv, -sp.ox, -sp.oy); ctx.restore();
    }
    const font = (n) => 'bold ' + n + "px 'IBM Plex Sans', system-ui, sans-serif";
    function name(text, x, y, size, goal, alpha) {
      if (alpha < 0.05) return;
      ctx.globalAlpha = alpha; ctx.font = font(size); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(14,30,66,0.85)'; ctx.fillStyle = goal ? '#ffe27a' : '#ffffff'; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); ctx.globalAlpha = 1;
    }
    function drawWish(now) {
      if (!S.rider) return;
      ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.beginPath(); ctx.roundRect(64, 12, 142, 58, 18); ctx.fill(); dot(ctx, 60, 52, 7);
      ctx.save(); ctx.beginPath(); ctx.arc(36, 44, 30, 0, TAU); ctx.fillStyle = '#8fd0ee'; ctx.fill(); ctx.clip(); person(ctx, { ...S.rider, h: 1, case: false }, 36, 110, 1.0, now); ctx.restore();
      ctx.save(); ctx.translate(76, 23); ctx.scale(0.62, 0.62); drawFlag(ctx, S.wish.flag, now); ctx.restore();
      ctx.fillStyle = '#24406e'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; let z = 18; ctx.font = font(z); const w = ctx.measureText(S.wish.ask).width; if (w > 78) { z = Math.max(9, Math.floor((z * 78) / w)); ctx.font = font(z); } ctx.fillText(S.wish.ask, 121, 41);
    }

    function drawCaption(now) {
      const c = S.caption; if (!c) return;
      const over = S.line === c ? 0 : now - S.lineEnd; if (over > 500) return;
      const text = c.show || c.text;
      let size = 40; ctx.font = font(size); const extra = c.flag ? 70 : 0, w = ctx.measureText(text).width + extra;
      const room = VW - 40; if (w > room) size = Math.max(15, Math.floor((size * (room - extra)) / (w - extra)));
      ctx.font = font(size); const tw = ctx.measureText(text).width, y = S.phase === 'port' ? (VH > VW ? VH * 0.17 : 62) : VH - (VH > VW ? 90 : 34), x = VW / 2 + extra / 2;
      ctx.globalAlpha = clamp((500 - over) / 300, 0, 1); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)'; ctx.fillStyle = '#24406e'; ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
      if (c.flag) { ctx.save(); ctx.translate(x - tw / 2 - 72, y - size * 0.36 - 19); ctx.scale(0.95, 0.95); drawFlag(ctx, c.flag, now); ctx.restore(); }
      ctx.globalAlpha = 1;
    }
    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      if (S.phase === 'port') drawPort(now); else drawGlobe(now);
      if (S.iris > 0.002) { // a porthole closing
        ctx.fillStyle = '#12264a'; ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(VW / 2, VH / 2, Math.max(0, (Math.hypot(VW, VH) / 2) * (1 - ease(S.iris))), 0, TAU, true); ctx.fill();
      }
      drawCaption(now);
      for (const q of S.rings) { ctx.globalAlpha = q.life; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(q.x, q.y, 10 + (1 - q.life) * 40, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * VW, ((e.clientY - r.top) / r.height) * VH]; };
    function press(x, y, id = 1) {
      const what = tapAt(x, y);
      if (S.phase === 'globe' && what !== 'wish') S.hold = { id, x, y, x0: x, y0: y, at: S.t, movedAt: S.t, steer: what === 'sea' };
      return what;
    }
    function drag(x, y, id = 1) {
      const h = S.hold; if (!h || h.id !== id) return;
      if (Math.hypot(x - h.x, y - h.y) > 3) h.movedAt = S.t;
      h.x = x; h.y = y; if (Math.hypot(x - h.x0, y - h.y0) > 18) h.steer = true;
    }
    function release(id = 1) { if (S.hold && S.hold.id === id) { if (S.hold.steer && S.t - S.hold.at > 350) S.aim = null; S.hold = null; } }
    let greeted = false;
    function onDown(e) {
      e.preventDefault(); if (e.button > 0) return;
      unlockAudio();
      if (!greeted) { greeted = true; if (S.rider && S.stage === 'board') { S.queue = []; S.line = null; wishLine(); } }
      press(...toScene(e), e.pointerId);
    }
    const onMove = (e) => { if (S.hold) drag(...toScene(e), e.pointerId); };
    const onUp = (e) => release(e.pointerId);
    function onKey(e) {
      if (e.code !== 'Space' || (e.target.closest && e.target.closest('button, a, input'))) return;
      e.preventDefault(); if (e.repeat) return;
      unlockAudio();
      if (S.phase === 'port') tapAt(VW / 2 + S.shipX * place().s, place().y + 70 * place().s); else if (S.stage === 'show') tapAt(VW - 5, VH - 5); else { const q = proj(S.p); tapAt(q[0], q[1] - 10); }
    }
    const swallow = (e) => e.preventDefault();
    const onHide = () => { if (!actx) return; if (document.hidden) actx.suspend(); else actx.resume(); };
    canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false }); canvas.addEventListener('contextmenu', swallow);
    window.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onHide);

    // --- sizing: the short side is always 540 --------------------------------
    function resize() {
      const w = wrap.clientWidth || 960, h = wrap.clientHeight || 540, css = Math.min(w, h) / 540, dpr = Math.min(window.devicePixelRatio || 1, 2);
      VW = w / css; VH = h / css; k = css * dpr; gk = css * Math.min(dpr, 1.5);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      globeRef.current.width = Math.round(VW * gk); globeRef.current.height = Math.round(VH * gk);
    }
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap);

    // --- loop: fixed step ----------------------------------------------------
    let raf = 0, acc = 0, last = performance.now();
    function frame(now) {
      raf = requestAnimationFrame(frame);
      acc += clamp(now - last, 0, 120); last = now;
      let guard = 0; while (acc >= 16.666 && guard++ < 8) { step(now); acc -= 16.666; }
      draw(now);
      if (readoutRef.current) readoutRef.current.textContent = S.phase + ' ' + S.stage + '  wish ' + S.wish.city + (S.phase === 'globe' ? '  goal ' + S.goal.city + '  ' + S.done.toFixed(0) + '/' + S.route.len.toFixed(0) + ' deg' : '') + '  trips ' + S.trips;
    }
    function reset() {
      S.t = performance.now();
      Object.assign(S, { next: null, iris: 1, visits: { [HOME]: 1 }, rider: null, riderN: 0, trail: [], trips: 0, log: [], queue: [], line: null, caption: null, tapLine: null, sunLon: -40, creatureN: 0 });
      openPort(byId(HOME), false);
    }
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      reset, tapAt, press, drag, release, byId, PORTS, routeTo, chart: sea,
      next() { if (S.phase === 'port') { if (S.stage === 'dance') startBoarding(); else goTo(() => { if (!S.rider) { S.rider = S.walker || newRider(); S.walker = null; } openGlobe(); }); } else arrive(S.goal); },
      sun() { S.sunLon += S.sunLon > 0 ? -180 : 180; },
      creature() { if (S.phase === 'globe') addCreature(); },
      visit(id) { if (!S.rider) { S.rider = newRider(); S.walker = null; } S.queue = []; arrive(byId(id)); },
    };
    if (import.meta.env && import.meta.env.DEV) window.__cruise = { S, step, draw, api: apiRef.current, size: () => [VW, VH] };

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); if (globe) globe.dispose();
      document.removeEventListener('visibilitychange', onHide); window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('touchstart', swallow); canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh',
        zIndex: 9999, background: '#080d22', overflow: 'hidden', touchAction: 'none',
        userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
      }}
    >
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap" />
      <canvas ref={globeRef} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
      <canvas ref={canvasRef} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', touchAction: 'none' }} />
      <div
        style={{
          position: 'absolute', top: 10, right: 10, zIndex: 2,
          display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 'min(420px, 60%)',
          font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
        }}
      >
        <button style={{ ...chip, opacity: 0.6 }} onClick={() => setShowDebug((v) => !v)}>{showDebug ? 'hide debug' : 'debug'}</button>
        {showDebug && DEBUG.map(([label, run]) => (
          <button key={label} style={chip} onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}>{label}</button>
        ))}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default', whiteSpace: 'pre-wrap' }} />}
      </div>
    </div>
  );
}

const chip = {
  padding: '6px 9px', borderRadius: 7, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5', font: 'inherit', cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
};
