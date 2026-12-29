import { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { drawDuckOnFoot, drawEater, drawSheepPushing, headLift, isEater } from './silly-supper-art.js';

const { Engine, Bodies, Body, Composite } = Matter;

// ---------------------------------------------------------------------------
// SILLY SUPPER
//
// A sheep pushes a cart through a shop. Tap a food and it jumps in. At home it
// all goes in one pot (or in a bowl and then the oven, for what is baked), and
// what was bought is what is for dinner.
//
// Ordinary food makes an ordinary dinner: the cart is matched against real
// recipes (RECIPES), and whatever the recipe has no use for is served on the
// side. Dinner is only silly if somebody put something silly in the cart, which
// nobody but the player ever does. Nothing about it is random.
//
// Everything written is spoken, in the same words, and the game waits for the
// voice to finish rather than running on a timer. There are several ways to say
// most things (SAY), taken in turn so that none comes twice running.
//
// Quantity is taken seriously: food for sixty pizzas makes sixty pizzas, and they
// have to go somewhere. The cart gets heavy, the pot heaps up, the dinner is a
// tower, and whoever eats it is round. None of that waits for a number to be
// reached; it is all there, too small to see, in an ordinary supper.
//
// The cart is a real box of real bodies: too much shopping falls off it, and
// the duck walking behind eats whatever reaches the floor.

// --- TUNABLES --------------------------------------------------------------
const VW = 960, VH = 540;        // virtual canvas, scaled to fit any screen
const FLOOR = 490;

// The basket, which stays put on the screen while the shop goes by.
const CL = 392, CR = 568, CT = 352, CB = 442;
const CX = (CL + CR) / 2;
const WALL = 14;
const DUCK_X = 170;

const SCROLL = 1.15;             // px per step
const SHOP_LEN = 1750;           // so about 25 s of shopping
const SLOT = 104;                // between things on a shelf
const SHELVES = [150, 268];      // the boards
const EGGS = 0;                  // eggs that hatch a guest, each trip. Off for now
                                 // (was 4): dinner had too much going on
const HAD = 12;                  // dinners the cook remembers, and would rather not make again yet
const AGAIN = 0.25;              // how much rather: this part of the shopping may go unused for it
const FEAST = 2;                 // more dinners, at most, that are made of what is left over
const DINNERS = 14;               // recipes on the shelves each trip; the rest is extras
const SILLY = 4;                 // silly things on the shelves each trip
const FLY_STEPS = 50;            // shelf to cart
const REACH = 80;                // how near a tap must be to a food
const SILLY_REACH = 34;          // nearer for silly things: they are never an accident

const IDLE_PICK_MS = 3200;       // nobody choosing: the sheep shops for a recipe
const IDLE_PICK_UNTIL = 5;
const HOP_MS = 520;
const COOK_MS = 9000;            // to the boil, if nobody stirs
const STIR = 0.022;              // heat added by one tap
const MIX_MS = 4500;             // a bowl of batter, if nobody stirs
const MIX = 0.05;                // mixing done by one tap
const DOOR_MS = 500;             // the oven door
const TRAY_MS = 800;             // from the bowl into the oven
const HATCH_MS = 2600;           // each animal gets its moment
// The next four are the least time; all of them also wait for the voice.
const COUNT_MS = 950;
const REVEAL_MS = 4200;
const BITE_MS = 2500;
const CHEW_MS = 430;              // and within a turn, from one bite to the next
const GOBBLE_UP = 260;            // when they finish it all together
const REST_MS = 7000;            // a quiet end: a good place to stop
const FADE_MS = 450;
const DUCK_FULL = 0.12;          // how much one food swells the duck while it is empty
const DUCK_HOLDS = 3.4;          // it stretches less the fuller it is, and never past this
const BURP_MS = 1400;            // it gets its breath back this long after the last bite
const GAG_MS = 6500;             // at least this from one burp, sneeze or hiccup to the next
const HEAVY = [6, 22];           // things in the cart: from here it is felt, to here it is hard
const DRAG = 0.4;                // the part of its speed that a full cart costs the sheep

// Food that comes down from the ceiling (the debug panel), however much of it.
const ROOM = 130;                // the more there is already, the less of what a button adds still fits
const POT_HOLDS = 140;           // with this much on its way into the pot, any more is for the eaters
const POUR_MS = 24;              // from one to the next
const SHOWER_MS = 170;           // and at the dinner table, when there are only a few
const POUR_Y = -50;              // where it comes from, just out of sight
const CROWD = 170;               // real bodies at once. The rest waits above the ceiling
const GUARD = 130;               // walls nobody can see on top of the cart's own, so that it can be
                                 // heaped up. At home they go up to the ceiling
const LEAK = 14;                 // at home, one in so many gets past them, for the duck
const DRIBBLE_MS = 600;          // from one to the next on to a cart that is full up in the shop
const GOBBLE_MS = 260;           // food on the dinner table: from one bite to an eater's next
const GOBBLE = 20;               // and with this much lying there it takes two at a time, and so on

const NAMES_WAIT = 2;            // names waiting to be read out while shopping. Mashing
                                 // drops the oldest; all are named again at the pot
// A line lasts until the voice says it has ended, within these limits. With no
// voice it is on the screen for the shorter one.
const lineMin = (text) => 500 + 45 * text.length;
const lineMax = (text) => 2000 + 95 * text.length;
// The voice cannot be made any louder than it is, so the sound effects have to be softer.
const LOUD = 2;                  // all the sound effects, before the limiter
const HUSH = 0.3;                // what is left of them while somebody is talking
const BUDGET = 0.22;             // sounds at the same time share about this much
const BUSY = 12;                 // with so many sounding, the later notes of a sound are left out,
const FULL = 26;                 // and with so many, all of it
const LATE_MS = 900;             // a remark on something that has just happened is not made later than this
const STILL_MS = 500;            // nothing has moved for this long: what is still waiting to be said is old
const GAP_MS = 700;              // no frame for this long: the tab was away, or the device could not keep up
const VOICE_SLOW_MS = 1100;      // a voice that takes this long to start, three times running, is replaced

// The kitchen
const POT = { x: 310, rim: 288, bottom: 388, r: 88 };
// what dinner is made in, where the pot stands. The oven's mixing bowl is as big as the pot
const VESSEL = {
  pot: POT, oven: POT, pan: { x: 316, rim: 360, bottom: 388, r: 92 },
  blender: { x: 310, rim: 236, bottom: 386, r: 44 }, bowl: { x: 310, rim: 306, bottom: 386, r: 100 },
};
const IN_POT = 10;               // foods that fit below the rim
const HEAP = 190, HEAP_SOFT = 45; // the heap on top: its height if there were no end to it,
                                 // and how soon its own weight starts to press it down
const SLIP = 0.3;                // on the steepest heap, the part that finds no place and rolls off
const HEAP_SEEN = 48;            // foods drawn in the heap
const OVEN = { x: 330, y: 446, w: 196, h: 62 };
const NEST = { x: 462, y: 372 };
const SWAP_MS = 1100;            // from one pan or pot to another
const REPLAN_MS = 450;           // nobody has added anything for this long: what will it be?
const REPLAN_MAX = 3000;         // or they never stop
const RACKS = 3, ON_RACK = 3;    // what the oven holds. With more, the rest comes out at the door
const SPILL = 26;                // and no more than this many of them are drawn
const HANDLE = [CL - 38, CT + 62]; // where the sheep has hold of the cart
const CART_DX = 100 - CX;
const SEATS = { l: 575, r: 922, y: 312 };
const PLATE = { x: 748, y: 446 };
// ---------------------------------------------------------------------------

const GRAV = 0.001 * 16.666 * 16.666; // Matter's gravity, px per step squared

// say: spoken and written when it is picked. n: its name inside a dish's name.
// some: "some rice", not "a rice". one / many: how it is counted into the pot.
// silly: goes in the dish whatever the dish is. does: what it does to an eater.
// likes: who is happy with it, always the same ones. The others make a face, and spit it
// out for one who does like it, or gulp it down.
const FOODS = {
  dough: { say: 'pizza dough', n: 'dough', c: [240, 220, 180], some: true, one: 'ball of pizza dough', many: 'balls of pizza dough' },
  tomato: { say: 'red tomato', n: 'tomato', c: [228, 66, 44], many: 'red tomatoes' },
  cheese: { say: 'yellow cheese', n: 'cheese', c: [250, 200, 70], box: [42, 28], some: true, one: 'piece of cheese', many: 'pieces of cheese' },
  noodles: { say: 'long noodles', n: 'noodle', c: [240, 212, 130], box: [44, 26], some: true, one: 'pack of noodles', many: 'packs of noodles' },
  bread: { say: 'soft bread', n: 'bread', c: [214, 160, 96], box: [44, 34], some: true, one: 'slice of bread', many: 'slices of bread' },
  lettuce: { say: 'green lettuce', n: 'lettuce', c: [140, 200, 90], some: true, one: 'head of lettuce', many: 'heads of lettuce' },
  carrot: { say: 'orange carrot', n: 'carrot', c: [240, 140, 50], box: [48, 18] },
  broccoli: { say: 'green broccoli', n: 'broccoli', c: [86, 160, 70], some: true, one: 'piece of green broccoli', many: 'pieces of green broccoli' },
  flour: { say: 'bag of flour', n: 'flour', c: [246, 240, 228], box: [32, 38], many: 'bags of flour' },
  egg: { say: 'brown egg', n: 'egg', c: [250, 220, 130] },
  milk: { say: 'cold milk', n: 'milk', c: [248, 248, 250], box: [26, 42], some: true, one: 'bottle of milk', many: 'bottles of milk' },
  rice: { say: 'white rice', n: 'rice', c: [244, 240, 226], box: [34, 36], some: true, one: 'bag of rice', many: 'bags of rice' },
  beans: { say: 'can of beans', n: 'bean', c: [190, 96, 50], box: [30, 38], many: 'cans of beans' },
  fish: { say: 'silver fish', n: 'fish', c: [140, 170, 200], box: [50, 24], many: 'silver fish' },
  lemon: { say: 'yellow lemon', n: 'lemon', c: [246, 232, 80] },
  banana: { say: 'yellow banana', n: 'banana', c: [250, 214, 70], box: [46, 20] },
  apple: { say: 'red apple', n: 'apple', c: [220, 60, 60] },
  strawberry: { say: 'red strawberry', n: 'strawberry', c: [232, 60, 90], many: 'red strawberries' },
  blueberry: { say: 'sweet blueberries', n: 'blueberry', c: [80, 96, 200], some: true, one: 'bunch of blueberries', many: 'bunches of blueberries' },
  icecream: { say: 'cold ice cream', n: 'ice cream', c: [250, 226, 210], box: [28, 44], some: true, one: 'scoop of ice cream', many: 'scoops of ice cream' },
  oats: { say: 'box of oats', n: 'oat', c: [226, 200, 158], box: [30, 38], many: 'boxes of oats' },
  potato: { say: 'brown potato', n: 'potato', c: [214, 176, 116], many: 'brown potatoes' },
  popcorn: { say: 'crunchy popcorn', n: 'popcorn', c: [250, 238, 200], box: [32, 38], some: true, one: 'box of popcorn', many: 'boxes of popcorn' },

  corn: { say: 'yellow corn', n: 'corn', c: [250, 208, 70], box: [46, 20], some: true, one: 'ear of corn', many: 'ears of corn' },
  pumpkin: { say: 'big pumpkin', n: 'pumpkin', c: [238, 136, 44] },
  sausage: { say: 'long sausage', n: 'sausage', c: [196, 92, 62], box: [48, 18] },
  patty: { say: 'burger meat', n: 'burger', c: [142, 88, 58], box: [42, 20], some: true, one: 'burger patty', many: 'burger patties' },
  tortilla: { say: 'round tortilla', n: 'tortilla', c: [244, 220, 160] },
  seaweed: { say: 'crispy seaweed', n: 'seaweed', c: [44, 92, 70], box: [36, 36], some: true, one: 'sheet of seaweed', many: 'sheets of seaweed' },
  chocolate: { say: 'sweet chocolate', n: 'chocolate', c: [124, 76, 48], box: [32, 40], some: true, one: 'bar of chocolate', many: 'bars of chocolate' },
  orange: { say: 'juicy orange', n: 'orange', c: [250, 156, 40] },
  grapes: { say: 'purple grapes', n: 'grape', c: [140, 86, 180], some: true, one: 'bunch of grapes', many: 'bunches of grapes' },
  watermelon: { say: 'slice of watermelon', n: 'watermelon', c: [240, 92, 96], box: [46, 26], many: 'slices of watermelon' },

  sock: { say: 'stinky sock', c: [130, 150, 90], box: [34, 38], silly: true, does: 'stink', likes: ['mushroom'], cry: ['Yum, says the mushroom! Stinky, stinky!', 'The mushroom loves stinky socks!', 'Pew! What a smell!'] },
  soap: { say: 'slippery soap', c: [150, 214, 230], box: [42, 26], silly: true, some: true, one: 'bar of slippery soap', many: 'bars of slippery soap', does: 'bubbles', likes: ['duck'], cry: ['Blub, blub! Bubbles!', 'Look at all the bubbles!', 'The duck loves a bath! Bubbles!'] },
  toyduck: { say: 'rubber duck', c: [250, 210, 60], silly: true, does: 'squeak', likes: ['duck', 'sheep'], cry: ['Squeak, squeak, squeak!', 'Now the {g} squeaks!', 'Squeak! What a funny tummy!'] },
  chili: { say: 'super hot pepper', c: [214, 40, 30], box: [46, 18], silly: true, does: 'fire', likes: ['mushroom'], cry: ['Hot, hot, hot!', 'Wow! That’s spicy!', 'Fire! Blow, blow, blow!'] },
  umbrella: { say: 'big umbrella', c: [96, 130, 220], silly: true, does: 'float', likes: ['sheep', 'duck'], cry: ['Up, up, up! And down! Boom!', 'Whee! The {g} can fly!', 'Bump! What a landing!'] },
  trumpet: { say: 'shiny trumpet', c: [246, 196, 60], box: [48, 22], silly: true, does: 'music', likes: ['sheep'], cry: ['Toot, toot, toot! Let’s dance!', 'Music! Everybody dance!', 'Now the {g} goes toot!'] },
  star: { say: 'twinkly star', c: [255, 226, 110], silly: true, does: 'glow', likes: ['sheep', 'mushroom'], cry: ['Ooh! The {g} glows!', 'Twinkle, twinkle! So bright!', 'Shiny! Everybody glows!'] },
};
// What a tummy full of it does, besides the silly things, and the turns that ordinary food takes.
const OUT = { beans: 'jet', icecream: 'shiver', popcorn: 'pops' };
const TURNS = ['burp', 'hiccups', 'sneeze', 'rumble'];
const TEMPO = 0.21;              // seconds from one toot of the trumpet to the next
const MOOD = { fire: 'fire', stink: 'stink', bubbles: 'wow', squeak: 'wow', float: 'wow', music: 'yum', glow: 'wow' };
const TINT = { fire: '#e8442e', stink: '#a8bf62' };
const SILLY_KINDS = Object.keys(FOODS).filter((k) => FOODS[k].silly);
const FRUIT = ['banana', 'apple', 'strawberry', 'blueberry', 'orange', 'grapes'];
const SIDES = [...FRUIT, 'watermelon', 'milk', 'popcorn'];   // nice next to anything

// needs: one of each, all different. opt: goes in too, if it was bought.
// show: what can be seen in the dish, repeated up to fill pieces.
// a: one of it is "a" something. of: how several are
// counted ("two plates of spaghetti"); without it, "two pizzas".
// how: made in the frying pan, the blender or a cold bowl; without it, in the pot.
// bake: goes in the oven. whole: goes in as it is, not stirred into a batter.
// one: all of it is made with the same fruit, which gives it its name.
// Any order; the one that uses most of the cart wins.
const listed = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' : '') + a[a.length - 1];
const names = (kinds) => listed(kinds.map((k) => FOODS[k].n));
const RECIPES = [
  { id: 'pizza', draw: 'pizza', bake: true, needs: [['dough'], ['tomato'], ['cheese']], opt: ['broccoli'], show: ['tomato', 'broccoli'], fill: 5,
    name: (h) => (h.includes('broccoli') ? 'broccoli pizza' : 'pizza') },
  { id: 'spaghetti', draw: 'spaghetti', needs: [['noodles'], ['tomato']], opt: ['cheese'], show: [], sauce: [214, 70, 48], name: () => 'spaghetti', of: ['plate', 'plates'] },
  { id: 'macaroni', draw: 'spaghetti', needs: [['noodles'], ['cheese']], opt: [], show: [], sauce: [250, 190, 60], name: () => 'macaroni and cheese', of: ['plate', 'plates'] },
  { id: 'sandwich', draw: 'sandwich', how: 'pan', needs: [['bread'], ['cheese']], opt: ['tomato', 'lettuce'], show: ['cheese', 'tomato', 'lettuce'],
    name: (h) => names(['cheese', 'tomato', 'lettuce'].filter((k) => h.includes(k))) + ' sandwich', a: true },
  { id: 'soup', draw: 'soup', needs: [['carrot'], ['broccoli']], opt: ['tomato'], show: ['carrot', 'broccoli', 'tomato'], fill: 6, sauce: [236, 160, 74], name: () => 'vegetable soup', of: ['bowl', 'bowls'] },
  { id: 'salad', draw: 'soup', how: 'bowl', needs: [['lettuce'], ['tomato']], opt: ['carrot'], show: ['lettuce', 'tomato', 'carrot'], fill: 8, sauce: [120, 180, 80], name: () => 'salad', of: ['bowl', 'bowls'] },
  { id: 'fruit', draw: 'soup', how: 'bowl', needs: [FRUIT, FRUIT], opt: [...FRUIT, 'watermelon'], show: [...FRUIT, 'watermelon'], fill: 8, sauce: [250, 214, 160], name: () => 'fruit salad', of: ['bowl', 'bowls'] },
  { id: 'cake', draw: 'cake', bake: true, one: true, needs: [['flour'], ['egg'], FRUIT], opt: ['milk'], show: FRUIT, fill: 5,
    name: (h) => names(h.filter((k) => FRUIT.includes(k)).slice(0, 1)) + ' cake', a: true },
  { id: 'pancakes', draw: 'pancakes', how: 'pan', needs: [['flour'], ['egg'], ['milk']], opt: FRUIT, show: FRUIT, fill: 4,
    name: (h) => { const f = h.filter((k) => FRUIT.includes(k)); return (f.length ? names(f.slice(0, 1)) + ' ' : '') + 'pancakes'; }, of: ['stack', 'stacks'] },
  { id: 'omelet', draw: 'omelet', how: 'pan', needs: [['egg'], ['cheese']], opt: ['tomato', 'broccoli'], show: ['tomato', 'broccoli'], name: () => 'cheese omelet', a: true },
  { id: 'sundae', draw: 'sundae', how: 'bowl', needs: [['icecream'], FRUIT], opt: FRUIT, show: FRUIT, fill: 3, sauce: [120, 70, 44], name: () => 'ice cream sundae', a: true },
  { id: 'fishrice', draw: 'rice', needs: [['fish'], ['rice']], opt: ['lemon', 'broccoli'], show: ['lemon', 'broccoli', 'fish'], name: () => 'fish and rice', of: ['plate', 'plates'] },
  { id: 'ricebeans', draw: 'rice', needs: [['rice'], ['beans']], opt: [], show: ['beans'], fill: 5, name: () => 'rice and beans', of: ['plate', 'plates'] },
  // last, so that in a draw the older dinners win
  { id: 'pie', draw: 'pie', bake: true, one: true, needs: [['flour'], FRUIT], opt: [], show: FRUIT, fill: 1,
    name: (h) => names(h.filter((k) => FRUIT.includes(k)).slice(0, 1)) + ' pie', a: true },
  { id: 'cookies', draw: 'cookies', bake: true, needs: [['oats'], ['flour'], ['egg']], opt: [], show: [], name: () => 'oatmeal cookies', of: ['plate', 'plates'] },
  { id: 'bakedfish', draw: 'bakedfish', bake: true, whole: true, needs: [['fish'], ['lemon']], opt: ['broccoli'], show: ['lemon', 'broccoli'], name: () => 'baked fish', of: ['plate', 'plates'] },
  { id: 'potatoes', draw: 'potatoes', bake: true, whole: true, needs: [['potato'], ['cheese']], opt: ['broccoli'], show: ['broccoli'], fill: 2, name: () => 'baked potato', a: true },
  { id: 'burger', draw: 'sandwich', how: 'pan', needs: [['bread'], ['patty']], opt: ['cheese', 'tomato', 'lettuce'], show: ['patty', 'cheese', 'tomato', 'lettuce'], order: true,
    name: (h) => (h.includes('cheese') ? 'cheeseburger' : 'hamburger'), a: true },
  { id: 'hotdog', draw: 'hotdog', how: 'pan', needs: [['bread'], ['sausage']], opt: [], show: [], name: () => 'hot dog', a: true },
  { id: 'tacos', draw: 'tacos', how: 'pan', needs: [['tortilla'], ['beans', 'patty']], opt: ['cheese', 'lettuce', 'tomato', 'corn'], show: ['beans', 'patty', 'cheese', 'lettuce', 'tomato', 'corn'], name: () => 'tacos', of: ['plate', 'plates'] },
  { id: 'sushi', draw: 'sushi', how: 'bowl', needs: [['rice'], ['seaweed'], ['fish']], opt: [], show: [], name: () => 'sushi', of: ['plate', 'plates'] },
  { id: 'friedrice', draw: 'rice', how: 'pan', needs: [['rice'], ['egg']], opt: ['carrot', 'broccoli', 'corn'], show: ['egg', 'carrot', 'broccoli', 'corn'], fill: 4, name: () => 'fried rice', of: ['plate', 'plates'] },
  { id: 'noodlesoup', draw: 'soup', needs: [['noodles'], ['carrot']], opt: ['egg', 'broccoli', 'corn'], show: ['noodles', 'carrot', 'egg', 'broccoli', 'corn'], fill: 6, sauce: [240, 206, 120], name: () => 'noodle soup', of: ['bowl', 'bowls'] },
  { id: 'cornsoup', draw: 'soup', needs: [['corn'], ['potato']], opt: ['milk'], show: ['corn', 'potato'], fill: 6, sauce: [250, 226, 130], name: () => 'corn soup', of: ['bowl', 'bowls'] },
  { id: 'chococake', draw: 'cake', bake: true, needs: [['flour'], ['egg'], ['chocolate']], opt: ['milk'], show: ['chocolate'], fill: 5, sauce: [104, 60, 38], name: () => 'chocolate cake', a: true },
  { id: 'pumpkinpie', draw: 'pie', bake: true, needs: [['flour'], ['pumpkin']], opt: ['egg', 'milk'], show: ['pumpkin'], fill: 1, name: () => 'pumpkin pie', a: true },
  { id: 'milkshake', draw: 'shake', how: 'blender', needs: [['milk'], ['icecream']], opt: [...FRUIT, 'chocolate'], show: [...FRUIT, 'chocolate'], fill: 1,
    name: (h) => { const f = h.filter((k) => FRUIT.includes(k) || k === 'chocolate'); return (f.length ? names(f.slice(0, 1)) + ' ' : '') + 'milkshake'; }, a: true },
  { id: 'smoothie', draw: 'shake', how: 'blender', needs: [['milk'], FRUIT, FRUIT], opt: FRUIT, show: FRUIT, fill: 1,
    name: (h) => names(h.filter((k) => FRUIT.includes(k)).slice(0, 1)) + ' smoothie', a: true },
];
// What it is like to eat.
const TASTE = {
  pizza: ['So cheesy!', 'Hot and cheesy!'], spaghetti: ['Slurp, slurp!', 'Long noodles!'], macaroni: ['So cheesy!', 'Soft and warm!'],
  sandwich: ['Crunchy bread!', 'Melty cheese!'], soup: ['Nice and warm!', 'Sip, sip!'], salad: ['Crunch, crunch!', 'So green!'], fruit: ['So sweet!', 'So juicy!'],
  cake: ['Soft and sweet!', 'Yum, cake!'], pancakes: ['Soft and warm!', 'So fluffy!'], omelet: ['Eggs and cheese!', 'So fluffy!'], sundae: ['Brrr, cold and sweet!', 'So creamy!'],
  fishrice: ['Fishy and yummy!', 'So tasty!'], ricebeans: ['Warm beans!', 'So tasty!'], pie: ['Sweet and warm!', 'Crunchy crust!'], cookies: ['Crunch, crunch!', 'So crunchy!'],
  bakedfish: ['Hot and fishy!', 'So tasty!'], potatoes: ['Hot, hot! Blow on it!', 'So soft!'], burger: ['So juicy!', 'What a big bite!'], hotdog: ['Chomp, chomp!', 'So tasty!'],
  tacos: ['Crunch, crunch!', 'So crunchy!'], sushi: ['Little fish rolls!', 'So tasty!'], friedrice: ['Hot and tasty!', 'So many bits!'], noodlesoup: ['Slurp, slurp!', 'Nice and warm!'],
  cornsoup: ['So yellow!', 'Nice and warm!'], chococake: ['So much chocolate!', 'Soft and sweet!'], pumpkinpie: ['Sweet and orange!', 'Soft and sweet!'],
  milkshake: ['Cold and creamy!', 'Slurp, slurp!'], smoothie: ['So smooth!', 'Slurp, slurp!'],
  carrot: ['Crunch, crunch!'], apple: ['Crunch, crunch!'], lettuce: ['So green!'], broccoli: ['Little green trees!'], tomato: ['So juicy!'], cheese: ['So cheesy!'], lemon: ['Ooh, so sour!'],
  popcorn: ['Crunch, crunch!'], banana: ['So soft!'], strawberry: ['So sweet!'], blueberry: ['So sweet!'], grapes: ['Pop, pop!'], orange: ['So juicy!'], watermelon: ['Drip, drip! So juicy!'],
  icecream: ['Brrr! So cold!'], milk: ['Glug, glug!'], chocolate: ['So sweet!'], corn: ['Chomp, chomp!'], fish: ['So fishy!'], bread: ['So soft!'], potato: ['So soft!'], pumpkin: ['What a big bite!'],
};
// What a recipe still needs. Each entry is a list of foods that would do.
function missing(r, have) {
  const left = new Set(have);
  return r.needs.filter((alt) => {
    const k = alt.find((q) => left.has(q));
    if (k) left.delete(k);
    return !k;
  });
}
// Makes as many of a dinner as the shopping is enough for. n: how many (0: none).
// used: what went in, in the order it was picked. by: how much of the shopping that
// is, where what does not have to go in counts for half. left: what is still there.
function make(r, count) {
  const left = { ...count }, picked = Object.keys(count), went = new Set();
  let n = 0, by = 0, only = null;
  for (;;) {
    const got = [];
    for (const alt of r.needs) {
      const can = r.one && only && alt.length > 1 ? [only] : alt;
      const k = can.filter((q) => left[q] > 0 && !got.includes(q)).sort((a, b) => left[b] - left[a] || picked.indexOf(a) - picked.indexOf(b))[0];
      if (!k) break;
      if (r.one && alt.length > 1) only = k;
      got.push(k);
    }
    if (got.length < r.needs.length) break;
    for (const k of got) { left[k]--; went.add(k); by++; }
    n++;
  }
  if (n) for (const k of r.opt) { const q = Math.min(n, left[k] || 0); if (q) { left[k] -= q; by += q / 2; went.add(k); } }
  return { r, n, by, left, used: picked.filter((k) => went.has(k)) };
}
// The dinner that makes the most of the shopping. A draw goes to the one already
// being talked about (now). What they had lately has to be better by some way: a
// big cart is good for nearly anything, and would be the same thing every night.
// stay: how much better another dinner has to be, to take over from that one.
function bestOf(count, now, had, stay = 0.1) {
  const all = Object.values(count).reduce((s, n) => s + n, 0);
  let best = null, most = -1;
  for (const r of RECIPES) {
    const m = make(r, count);
    if (!m.n) continue;
    const v = m.by / all + (r.id === now ? stay : 0) - (had.includes(r.id) ? AGAIN : 0);
    if (v > most) { most = v; best = m; }
  }
  return best;
}
// What it looks like and what it is called.
function served({ r, n, used }) {
  const seen = used.filter((k) => r.show.includes(k));
  if (r.order) seen.sort((a, b) => r.show.indexOf(a) - r.show.indexOf(b));
  const show = seen.length ? Array.from({ length: Math.max(r.one ? 0 : seen.length, r.fill || 0) }, (_, i) => (r.fill === 1 ? seen[0] : seen[i % seen.length])) : [];
  const plain = r.name(used);
  return {
    id: r.id, type: r.draw, bake: !!r.bake, how: r.bake ? 'oven' : r.how || 'pot', r, plain, name: helpings(r, plain, n), bite: 'some ' + plain, n, tops: show,
    odds: [], heap: [], sides: [], more: [], rest: [], sauce: r.sauce || average(show, r.draw === 'shake' ? [252, 244, 228] : [246, 170, 196]),
  };
}
const plural = (text) => text + (/(ch|potato)$/.test(text) ? 'es' : 's');
// "pizza", "a cheese omelet", "sixty pizzas", "two plates of spaghetti"
const helpings = (r, name, n) => (n > 1 ? toWords(n) + ' ' + (r.of ? r.of[1] + ' of ' + name : plural(name)) : r.a ? an(name) : name);
const oneOf = (r, name, n) => (n === 1 ? 'one ' + (r.of ? r.of[0] + ' of ' + name : name) : helpings(r, name, n));
const tally = (all) => all.reduce((m, k) => { m[k] = (m[k] || 0) + 1; return m; }, {});

// The shell tells you who is inside.
const HATCH = {
  tiger: { egg: 'stripy egg', noise: 'Roar!', a: 'a', c: '#f59a3c', shell: '#f7a94e', mark: '#3a2a22' },
  pig: { egg: 'pink egg', noise: 'Oink oink!', a: 'a', c: '#f6a6b8', shell: '#f8b4c4', mark: '#e67f98' },
  cow: { egg: 'patchy egg', noise: 'Moo!', a: 'a', c: '#fbf8f2', shell: '#fbf8f2', mark: '#3b3436' },
  frog: { egg: 'green egg', noise: 'Ribbit!', a: 'a', c: '#6fc24e', shell: '#86d364', mark: '#4a9a35' },
  elephant: { egg: 'gray egg', noise: 'Toot-toot!', a: 'an', c: '#a3adbd', shell: '#b4bdcb', mark: '#8791a3' },
  penguin: { egg: 'black and white egg', noise: 'Honk honk!', a: 'a', c: '#2f3546', shell: '#ffffff', mark: '#2f3546' },
  giraffe: { egg: 'spotty egg', noise: 'Munch munch!', a: 'a', c: '#f6cf62', shell: '#f8d876', mark: '#a9692c' },
  dinosaur: { egg: 'zigzag egg', noise: 'Rarrr!', a: 'a', c: '#58b7a4', shell: '#76cdbb', mark: '#7b4fb0' },
};
const EGG_KINDS = Object.keys(HATCH);
const REGULARS = {
  sheep: { noise: 'Baa!', a: 'a', c: '#4a4250' },
  duck: { noise: 'Quack!', a: 'a', c: '#ffd23e' },
  mushroom: { noise: 'Boing!', a: 'a', c: '#fbf0dc' },
};
const ANIMAL = { ...HATCH, ...REGULARS };

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
// American: "one hundred thirteen", with no "and".
const toWords = (n) => (n < 20 ? ONES[n]
  : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
    : n < 1000 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + toWords(n % 100) : '')
      : toWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + toWords(n % 1000) : ''));

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rgb = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const average = (kinds, dflt) => (kinds.length
  ? [0, 1, 2].map((i) => kinds.reduce((s, k) => s + FOODS[k].c[i], 0) / kinds.length) : dflt);
const an = (text) => (/^[aeiou]/.test(text) ? 'an ' : 'a ') + text;
const withArticle = (k) => {
  const f = FOODS[k];
  return f.some ? 'some ' + f.say : an(f.say);
};
const counted = (k, n) => {
  const f = FOODS[k];
  return toWords(n) + ' ' + (n === 1 ? f.one || f.say : f.many || f.say + 's');
};
const some = (k, n) => (n > 1 ? counted(k, n) : withArticle(k));
const several = (k) => (FOODS[k].some ? FOODS[k].say : FOODS[k].many || FOODS[k].say + 's'); // "stinky socks", "slippery soap"
const inAll = (a) => a.reduce((s, q) => s + q.n, 0);
// "nine red tomatoes and a brown egg", or "thirty-one other things"
const restOf = (a) => (a.length < 3 ? listed(a.map((q) => some(q.k, q.n))) : toWords(inAll(a)) + ' other things');

// --- what is said -------------------------------------------------------------
// Whole, short sentences that a small child can say back. Every line of a kind is
// used once before any comes again. Only real words: a voice spells out "Mmm".
const SAY = {
  open: ['Let’s go shopping!', 'What should we have for dinner?', 'Time to go to the store!', 'What looks yummy today?'],
  again: ['Good morning! Let’s go shopping!', 'It’s a new day! What should we eat?', 'Good morning! Who is hungry?'],
  pick: ['{A}!', 'Let’s get {a}!', 'Ooh, {a}!', 'I see {a}!', 'We need {a}!'],
  odd: ['Uh-oh! {A}!', 'Oh no! {A}!', 'That’s silly! {A}!', 'Wait! {A}? That’s not food!', 'Uh-oh! Who wants {a}?', 'Oh dear! {A}!', 'No, no, no! Not {a}!', 'Yucky! {A}!'],
  oddAgain: ['Uh-oh! Now {n}!', 'Oh no! {N}!', 'Oh dear! That makes {n}!', 'Silly, silly! {N}!', 'Not again! {N}!'],
  oddIn: ['Uh-oh! In {go} {n}!', 'Oh no! {N} in our dinner!', 'Wait! We can’t eat that! {N}!', 'Yucky, yucky! {N}!', 'Oh dear! {N} in the {v}!', 'Silly! Who put in {n}?', 'Uh-oh! {N}! That’s not food!'],
  tally: ['Now we have {n}!', '{N}!', 'That makes {n}!'],
  plan: ['We can make {d}!', 'Now we can make {d}!', 'Yum! We can make {d}!', 'Look! We can make {d}!'],
  heavy: ['This cart is heavy!', 'Push, sheep, push!', 'So much food! Push hard!'],
  dropped: ['The duck ate {a}!', 'Oops! {A} for the duck!', 'Gulp! The duck ate {a}!'],
  burp: ['Burp! Excuse me!', 'Burp! That’s better!', 'Oh my! What a big burp!'],
  hiccups: ['Hic! The {g} has the hiccups!', 'Hiccup! Hiccup! Excuse me!', 'Hic, hic, hic! Silly hiccups!'],
  sneeze: ['Ah, ah, achoo! Bless you, {g}!', 'Achoo! What a big sneeze!', 'Achoo! Bless you!'],
  rumble: ['Rumble, rumble! Wiggle, wiggle!', 'Wibble, wobble! What a big tummy!', 'Rumble, rumble! Noisy tummy!'],
  jet: ['Toot! Up goes the duck!', 'Toot, toot! There it goes!'],
  shiver: ['Brrr! Brain freeze!', 'Brrr! Too much ice cream!', 'Brain freeze! So cold!'],
  pops: ['Pop, pop, pop! Popcorn tummy!', 'Pop! Pop! Pop!'],
  toPot: ['Time to cook! Everything goes in the pot!', 'We’re home! Let’s start cooking!', 'Let’s make dinner! Into the pot!'],
  toBowl: ['Time to bake! Everything goes in the bowl!', 'We’re home! Let’s start baking!', 'Let’s bake! Into the bowl!'],
  change: ['Wait! Now it’s {d}! Get the {v}!', 'New plan! {D}! We need the {v}!', 'Uh-oh! So much food! Now it’s {d}! Get the {v}!'],
  intoFast: ['{N}!'],
  into: ['{N}!', 'In {go} {n}!', '{N}!', 'Plop! {N}!'],
  intoMany: ['Wow! {N}!', 'So many! {N}!', 'Look at that! {N}!'],
  stir: ['Stir the pot! Round and round!', 'Cook, cook, cook! Stir the pot!', 'Bubble, bubble! Stir the pot!'],
  mix: ['Mix, mix, mix! Stir the bowl!', 'Mix it all up! Round and round!', 'Stir the bowl! Around it goes!'],
  toPan: ['Time to cook! Everything goes in the pan!', 'We’re home! Let’s get the frying pan!', 'Let’s make dinner! Into the pan!'],
  toBlender: ['Let’s get the blender! In it all goes!', 'We’re home! Everything goes in the blender!'],
  toToss: ['Let’s get the big bowl! In it all goes!', 'We’re home! Everything goes in the bowl!'],
  fry: ['Sizzle, sizzle! Flip it over!', 'Flip, flip! Up it goes!', 'Hot pan! Sizzle, sizzle, flip!'],
  blend: ['Whirr! Round and round it goes!', 'Push the button! Whirr!', 'Buzz, buzz! Blend it all up!'],
  tossing: ['Toss, toss, toss! Up and down!', 'Toss it all around!', 'Up it goes! Toss, toss, toss!'],
  hat: ['Oops! The {g} has {a} for a hat!', 'Look! {A} on the {g}!', 'Plop! The {g} has a new hat!'],
  splat: ['Splat! Right on the {g}!', 'Splat! What a messy {g}!', 'Oops! Put the lid on!'],
  toss: ['Mix it all up! Round and round!', 'Round and round! Mix it up!'],
  oven: ['Now it goes in the oven!', 'Into the hot oven!', 'Open the oven! In it goes!'],
  bake: ['Look! It’s getting bigger!', 'It’s baking! It smells so good!', 'Look in the window! It’s baking!'],
  bakeWhole: ['It’s baking! It smells so good!', 'Look in the window! It’s baking!', 'Can you smell it? It’s baking!'],
  spill: ['Uh-oh! Too many {p}! Out they fall!', 'Oh no! The oven is full of {p}!', 'Look out! {P} everywhere!'],
  ready: ['{D}!', 'Look! {D}!', 'Dinner is ready! {D}!', 'Yum! {D}!'],
  readyOdd: ['Uh-oh! {D}!', 'Oh no! {D}!', 'Oh my! {D}!'],
  readyMany: ['Wow! {D}!', 'Oh my! {D}!', 'That’s a lot of food! {D}!'],
  sides: ['With {a} on the side.', 'And {a} on the side.'],
  rest: ['And {a} in the big bowl!', 'And look! {A}, too!'],
  andMore: ['And {a}!', 'And look! {A}!', 'And also {a}!'],
  bite: ['The {g} eats {a}. {y}', 'Munch, munch! The {g} eats {a}!', 'The {g} tries {a}. {y}', 'Now the {g} has {a}. {y}'],
  biteOf: ['The {g} takes a big bite of {m}! {y}', 'The {g} loves the {m}! {y}'],
  many: ['The {g} eats {a}! {y}', 'The {g} gobbles up {a}!', 'Look! The {g} eats {a}! {y}'],
  biteOdd: ['Oh no! The {g} eats {a}!', 'Uh-oh! The {g} eats {a}!', 'Wait, {g}! That’s {a}!', 'Oh dear! The {g} gets {a}!', 'Uh-oh! {A} for the {g}!', 'Stop, {g}! Don’t eat {a}!'],
  // it does not like that
  blech: ['Blech! That’s not food!', 'Yuck! No, thank you!', 'Blech! The {g} does not like {p}!', 'Ew! The {g} spits it out!', 'Yucky, yucky! Take it away!', 'Blech! Here, {o}, you have it!'],
  gulped: ['Blech! Down it goes!', 'Yuck! The {g} makes a silly face!', 'Ew! {P}! Yucky, yucky!', 'Blech! The {g} needs some water!', 'Yuck! Never again!'],
  passed: ['The {o} loves {p}!', 'Yum, says the {o}!', 'Gulp! The {o} eats it all up!'],
  // everybody together
  last: ['Everybody shares the last of the {m}!', 'They finish the {m} together!'],
  share: ['Everybody eats {a}!', 'And now {a}!', 'They gobble up {a}!', 'Munch, munch! {A}!'],
  allGone: ['Munch, munch, munch! All gone!', 'Gobble, gobble! They eat it all up!', 'Yum, yum, yum! Every last bite!'],
  toot: ['Toot! Excuse me!', 'Toot, toot! Too many beans!'],
  night: ['Yum, yum! Everybody is full. Good night!', 'All done! That was a good dinner. Good night!', 'Everybody is sleepy now. Good night!'],
  nightMany: ['We ate it all! Good night!', 'So full! Time for bed. Good night!', 'What a big dinner! Good night!'],
  nightAgain: ['Back to sleep! Good night!', 'Now everybody is really full! Good night!', 'No more food! Good night!', 'Shh! Good night, again!'],
  more: ['Wait! There’s more food!', 'More food! In it goes!', 'Stop! We forgot some food!'],
  rain: ['It’s raining food!', 'Food from the sky! Open wide!', 'Food from the sky! Eat, eat, eat!'],
  wake: ['Wake up! It’s raining food!', 'Wake up! Food from the sky!', 'What’s that? Food from the sky!'],
  raining: ['It’s raining {p}!', '{P} from the sky!', 'Look up! {P}!'],
  caught: ['The {g} catches {a}!', 'Chomp! {A} for the {g}!', 'Got it! The {g} eats {a}!', 'Gulp! {A}!'],
  caughtOdd: ['Blech! The {g} got {a}!', 'Uh-oh! {A} for the {g}!', 'Yuck! {A} from the sky!'],
  rained: ['{N} more bites! All gone!', 'They ate {n} more! Wow!', '{N} bites from the sky! All gone!'],
  hello: ['The {g} says {s}!', 'Hello, {g}! {S}!'],
};
const decks = {};
function phrase(key, words = {}) {
  const deck = decks[key] || (decks[key] = { left: [], last: null });
  if (!deck.left.length) {
    deck.left = shuffle(SAY[key]);
    if (deck.left.length > 1 && deck.left[deck.left.length - 1] === deck.last) deck.left.unshift(deck.left.pop());
  }
  deck.last = deck.left.pop();
  // {a}: as it is.  {A}: with a capital, also when a sentence before it has ended.
  return deck.last.replace(/\{(\w+)\}/g, (_, w) => (w in words ? words[w] : cap(words[w.toLowerCase()])));
}

// The best American voice on the device. Left to itself, Windows reads everything
// in Microsoft David: deep and flat. Edge has far better ones ("Natural", from the
// network), Chrome has Google's, and nearly every PC has Zira. The names are the
// better ones that Microsoft, Google and Apple supply; the higher, the better.
const VOICES = [
  [/(ava|emma|jenny|aria|michelle)\b.*natural/i, 9], [/natural|neural|premium/i, 8], [/google us english/i, 7],
  [/enhanced/i, 6], [/\b(ava|samantha|allison|susan|zoe|joelle|nicky)\b/i, 5], [/\bzira\b/i, 4], [/\b(david|mark|fred)\b/i, 1],
];
const badVoices = new Set();     // a network voice that did not answer
let chosen = null;               // picked by hand in the debug panel, by name
const scoreOf = (v) => (VOICES.find(([re]) => re.test(v.name)) || [0, 2])[1] + (v.default ? 0.5 : 0);
function voices() {
  const ss = window.speechSynthesis;
  const all = ss && ss.getVoices ? ss.getVoices() : [];
  return all.filter((v) => /^en[-_]US/i.test(v.lang)).sort((a, b) => scoreOf(b) - scoreOf(a));
}
// null, and the device decides, only when it has not one American voice.
function bestVoice() {
  const all = voices();
  return all.find((v) => v.name === chosen && !badVoices.has(v.name)) || all.find((v) => !badVoices.has(v.name)) || null;
}
const VOICE_KEY = 'silly-supper-voice';
try { chosen = window.localStorage.getItem(VOICE_KEY); } catch (e) { /* private browsing */ }
const VOICE_LATE_MS = 2500;      // a voice from the network that has said nothing by now will not

// all is in the order it was picked: the first fruit names the cake.
// What is for dinner: the recipe that uses most of the shopping (bestOf), then more
// dinners out of what is left. Food with no use at all is served on the side; silly
// things go in regardless. No recipe at all: a plate of food.
//   n: how many of it there are (sixty pizzas).   odds, sides, heap: [{ k, n }]
//   more: the other dinners, each like this one.   had: the ones made lately
//   rest: whatever finds no place on a plate, all in one bowl.   extra: went in on top
// Everything that was bought is in one of these, once, except what a recipe used up.
function dishOf(all, now = null, had = [], stay = 0.1) {
  const kinds = [...new Set(all)];
  const count = tally(all);
  const odds = kinds.filter((k) => FOODS[k].silly).map((k) => ({ k, n: count[k] }));
  const have = kinds.filter((k) => !FOODS[k].silly);
  const food = {};
  for (const k of have) food[k] = count[k];
  const best = bestOf(food, now, had, stay);
  // leftover flour and dough have been baked
  const baked = (a, of = count) => {
    const m = tally([]);
    for (const k of a) { const q = k === 'flour' || k === 'dough' ? 'bread' : k; m[q] = (m[q] || 0) + of[k]; }
    return Object.entries(m).map(([k, n]) => ({ k, n }));
  };
  const say = (a) => listed(a.map((q) => some(q.k, q.n)));
  // three kinds of silly things or more are too much to say in one breath
  const sayOdds = () => (odds.length > 2 ? toWords(odds.reduce((m, q) => m + q.n, 0)) + ' silly things' : say(odds));
  let heap = [], sides, name;
  if (best) {
    const d = served(best), ids = [best.r.id], fits = {};
    const uses = (m) => { for (const k of m.used) fits[k] = (fits[k] || 0) + m.n; };
    let { left } = best;
    uses(best);
    for (let i = 0; i < FEAST; i++) {
      const next = bestOf(left, null, [...had, ...ids]);
      if (!next || ids.includes(next.r.id)) break;
      d.more.push(served(next)); ids.push(next.r.id); left = next.left;
      uses(next);
    }
    // One more piece of cheese for every pizza is just more cheese on the pizza. More than
    // that is served beside it, as is what was not used at all.
    d.extra = {};
    const over = {};
    for (const k of have) { const q = Math.min(left[k], fits[k] || 0); if (q) d.extra[k] = q; over[k] = left[k] - q; }
    const beside = baked(have.filter((k) => over[k] > 0), over), room = [4, 2, 0][d.more.length];
    d.sides = beside.slice(0, room); d.rest = beside.slice(room);
    d.odds = odds;
    if (odds.length) d.name += ' with ' + sayOdds();
    return d;
  } else {
    const plate = have.length || odds.length ? baked(have) : [{ k: 'bread', n: 1 }];
    heap = plate.slice(0, 3); sides = plate.slice(3);
    name = heap.length ? say(heap) : '';
  }
  if (odds.length) name = (name ? name + ' with ' : '') + sayOdds();
  return {
    id: null, type: 'plate', bake: false, how: 'pot', r: null, plain: null, name, bite: null, n: 1, odds, heap,
    tops: [], sides: sides.slice(0, 4), more: [], rest: sides.slice(4), sauce: [246, 170, 196],
  };
}

// --- sound: all synthesised, unlocked by the first touch --------------------
let actx = null;
let noiseBuf = null;
let out = null, room = null;
let playing = [];                // [from, to, how loud], of what is sounding or about to

function unlockAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    const lim = actx.createDynamicsCompressor();
    lim.threshold.value = -8; lim.ratio.value = 12; lim.attack.value = 0.002;
    // (it makes everything louder by itself, by about this much)
    const back = actx.createGain(); back.gain.value = 0.7; lim.connect(back); back.connect(actx.destination);
    room = actx.createGain(); room.connect(lim);
    out = actx.createGain(); out.gain.value = LOUD; out.connect(room);
    const n = actx.sampleRate;
    noiseBuf = actx.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (actx.state === 'suspended') actx.resume();
}
// A hundred plops are not a hundred times as loud as one: whatever sounds together
// shares the room, and what could not be heard any more is not played.
let boost = 1;                   // for what is meant to be heard: the high point of a gag
function loudly(f, q = 1.6) { const was = boost; boost = was ? q : 0; f(); boost = was; }
function silently(f) { const was = boost; boost = 0; f(); boost = was; }
let later = [];                  // the notes that are still to come: [when, node]
// The next gag does not wait for the end of the last one, and does not mix with it.
function cutShort() {
  if (!actx) return;
  for (const [t, g] of later) if (t > actx.currentTime + 0.03) g.disconnect();
  later = []; playing = playing.filter((q) => q[0] <= actx.currentTime + 0.03);
}
let choked = 0;                  // until when the sound has to be kept thin, because it fell behind
function share(t0, dur, vol0) {
  if (!boost) return 0;
  const now = actx.currentTime, vol = vol0 * boost;
  playing = playing.filter((q) => q[1] > now);
  // behind already: rather nothing than something late
  if (playing.length > (now < choked ? 5 : t0 > now + 0.15 && boost === 1 ? BUSY : FULL)) return 0;
  let sum = 0;
  for (const [a, b, v] of playing) if (a < t0 + dur * 0.5 && b > t0) sum += v;
  const v = vol / (1 + sum / (BUDGET * boost));
  if (v < 0.006) return 0;
  playing.push([t0, t0 + dur, v]);
  return v;
}
let hushed = false;
function hush(on) {
  if (!actx || on === hushed) return;
  hushed = on;
  room.gain.setTargetAtTime(on ? HUSH : 1, actx.currentTime, on ? 0.04 : 0.25);
}
function tone(type, f0, f1, dur, loud, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait, vol = share(t0, dur, loud);
  if (!vol) return;
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
  if (wait > 0.05) coming(t0, g);
}
function coming(t0, g) {
  if (later.length > 40) later = later.filter((q) => q[0] > actx.currentTime);
  later.push([t0, g]);
}
function noise(freq, dur, loud, wait = 0) {
  if (!actx) return;
  const t0 = actx.currentTime + wait, vol = share(t0, dur, loud);
  if (!vol) return;
  const src = actx.createBufferSource();
  const lp = actx.createBiquadFilter();
  const g = actx.createGain();
  src.buffer = noiseBuf;
  lp.type = 'lowpass'; lp.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp); lp.connect(g); g.connect(out);
  src.start(t0); src.stop(t0 + dur);
  if (wait > 0.05) coming(t0, g);
}
const pop = (p = 1) => tone('sine', 180 * p, 760 * p, 0.13, 0.18);
const boing = (p = 1, vol = 0.09) => {
  tone('triangle', 190 * p, 430 * p, 0.09, vol);
  tone('sine', 430 * p, 240 * p, 0.2, vol * 0.7);
};
const plop = (p = 1) => { tone('sine', 520 * p, 120 * p, 0.16, 0.2); noise(700, 0.12, 0.1); };
const gulp = () => { tone('sine', 300, 110, 0.12, 0.2); tone('sine', 160, 380, 0.1, 0.14, 0.12); };
const quack = () => { tone('sawtooth', 420, 250, 0.14, 0.06); tone('square', 430, 260, 0.14, 0.03, 0.17); };
const baa = () => { tone('sawtooth', 330, 270, 0.5, 0.05); tone('square', 345, 280, 0.5, 0.02); };
const bubble = () => tone('sine', rand(200, 340), rand(500, 800), 0.09, 0.08);
const crack = () => { noise(3200, 0.07, 0.25); tone('square', 900, 300, 0.05, 0.04); };
const bang = () => { noise(500, 0.5, 0.5); tone('sine', 140, 50, 0.4, 0.3); tone('sine', 500, 1600, 0.6, 0.06); };
const tada = () => [392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f * 1.003, i === 3 ? 0.7 : 0.16, 0.12, i * 0.12));
const munch = () => [0, 0.2, 0.4].forEach((w) => { noise(2600, 0.09, 0.3, w); tone('triangle', 210, 120, 0.07, 0.1, w); });
const thud = () => { noise(420, 0.1, 0.3); tone('triangle', 240, 140, 0.1, 0.12); };
const ding = () => { tone('sine', 1047, 1047, 0.5, 0.12); tone('sine', 1568, 1568, 0.7, 0.1, 0.14); };
const doorbell = () => { tone('sine', 784, 784, 0.6, 0.12); tone('sine', 622, 622, 0.8, 0.12, 0.35); };
const slosh = () => { noise(800, 0.22, 0.16); bubble(); };
const step1 = (p) => { tone('sine', 130 * p, 80 * p, 0.06, 0.07); noise(1500, 0.03, 0.03); };
const squeak = () => [0, 0.28].forEach((w) => { tone('sine', 900, 1700, 0.09, 0.14, w); tone('sine', 1700, 800, 0.1, 0.12, w + 0.1); });
const blub = () => [0, 0.12, 0.25, 0.37].forEach((w) => tone('sine', rand(250, 400), rand(700, 1100), 0.1, 0.13, w));
const whoosh = () => { noise(1800, 0.7, 0.4); noise(600, 0.9, 0.4); };
const yuck = () => tone('sawtooth', 240, 90, 0.6, 0.09);
const boom = (q = 1) => { tone('sine', 150, 48, 0.28, 0.26 * q); noise(260, 0.16, 0.2 * q); };
const slide = (up, dur = 0.45) => { tone('sine', up ? 330 : 1500, up ? 1500 : 260, dur, 0.13); tone('triangle', up ? 332 : 1506, up ? 1508 : 262, dur, 0.05); };
// tongue out
const raspberry = (dur = 0.55) => { for (let i = 0; i * 0.034 < dur; i++) tone('sawtooth', 150 - i * 3 + (i % 2) * 34, 92, 0.032, 0.1, i * 0.034); noise(900, dur, 0.12); };
const wahwah = () => [294, 277, 262, 233].forEach((f, i) => { tone('sawtooth', f, f * 0.96, i === 3 ? 0.42 : 0.12, 0.07, i * 0.15); tone('square', f * 0.5, f * 0.48, i === 3 ? 0.42 : 0.12, 0.03, i * 0.15); });
const kettle = () => { tone('sine', 900, 2300, 0.5, 0.08); tone('square', 1350, 3400, 0.5, 0.012); noise(5200, 0.55, 0.12); };
// longer and lower the more there is behind it
const belch = (q) => {
  const n = Math.round(5 + q * 16);
  for (let i = 0; i < n; i++) tone('sawtooth', rand(95, 125) - q * 25 - i, 62, 0.08, 0.05 + 0.09 * q, i * 0.052);
  noise(300, 0.05 * n, 0.12 + 0.2 * q);
};
const toot = (q) => { for (let i = 0; i < 4 + q * 9; i++) tone('square', 170 - q * 50 + (i % 3) * 14, 110 - q * 30, 0.07, 0.05, i * 0.06); };
const sizzle = () => { noise(5200, 0.35, 0.08); bubble(); };
const clunk = () => { noise(700, 0.12, 0.35); tone('triangle', 170, 90, 0.14, 0.16); };
const puffing = () => noise(1000, 0.25, 0.08);
const hic = (p = 1) => { tone('sine', 380 * p, 900 * p, 0.07, 0.2); tone('sine', 700 * p, 420 * p, 0.05, 0.08, 0.08); };
const sniff = () => [0, 0.32].forEach((w) => noise(2400, 0.2, 0.12, w));
const achoo = (q) => { noise(3000, 0.4, 0.3 + q * 0.2); tone('sawtooth', 420, 120, 0.22, 0.08); };
const rumbling = (q) => { for (let i = 0; i < 7; i++) tone('triangle', rand(70, 105), 55, 0.2, 0.16 + q * 0.1, i * 0.2); };
const brr = () => { for (let i = 0; i < 9; i++) tone('triangle', 520 + (i % 2) * 60, 500, 0.06, 0.08, i * 0.09); };
const brass = (f, dur, loud, wait = 0) => { tone('sawtooth', f * 0.93, f, dur, loud, wait); tone('square', f * 1.005, f * 1.002, dur, loud * 0.4, wait); };
// ta, ta, ta, TAAA! and then one that comes out all wrong
const tune = (p = 1) => { [523, 523, 659, 784].forEach((f, i) => brass(f * p, i === 3 ? 0.42 : 0.1, i === 3 ? 0.13 : 0.1, i * TEMPO * 0.62)); [0, 0.07, 0.14, 0.21, 0.28].forEach((w, i) => tone('sawtooth', (150 - i * 14) * p, 78 * p, 0.075, 0.13, TEMPO * 1.86 + 0.5 + w)); };
const toots = (p = 1) => { brass(523 * p, 0.07, 0.07); brass(784 * p, 0.12, 0.07, 0.09); };
const twinkle = () => [1047, 1319, 1568, 2093].forEach((f, i) => tone('sine', f, f, 0.4, 0.07, i * 0.06));
const whirr = (q) => { tone('sawtooth', 120 + q * 70, 150 + q * 90, 0.26, 0.05 + q * 0.03); noise(1900, 0.24, 0.05 + q * 0.03); };
const lullaby = () => [523, 440, 392, 330].forEach((f, i) => tone('sine', f, f, 0.5, 0.07, i * 0.42));

// --- pictures ---------------------------------------------------------------
const TAU = 6.2832;
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const line = (c, pts, col, w) => {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
};
const fillPath = (c, col, d) => { c.fillStyle = col; c.fill(new Path2D(d)); };

// Every food is drawn about 44 px across, round its middle.
const DRAW_FOOD = {
  banana(c) {
    fillPath(c, '#e0ac22', 'M-24 -9 Q0 22 24 -9 L21 -13 Q0 8 -20 -12 Z');
    fillPath(c, '#fbd845', 'M-23 -10 Q0 17 23 -10 L20 -13 Q0 5 -19 -12 Z');
    c.fillStyle = '#6b4a22'; dot(c, -21, -12, 3); dot(c, 22, -12, 2.6);
  },
  apple(c) {
    c.fillStyle = '#dc3c3c'; dot(c, -7, 2, 14); dot(c, 7, 2, 14); oval(c, 0, 6, 15, 14);
    c.fillStyle = '#f58b84'; oval(c, -11, -3, 3, 5, 0.4);
    line(c, [[0, -9], [2, -19]], '#6b4a22', 3); c.fillStyle = '#6cb648'; oval(c, 9, -17, 7, 3.6, -0.4);
  },
  carrot(c) {
    fillPath(c, '#f08c32', 'M-14 -9 Q-20 0 -14 9 Q8 9 26 1 Q8 -9 -14 -9 Z');
    line(c, [[-6, -8], [-5, -3]], '#cf6f1c', 2); line(c, [[5, 6], [6, 2]], '#cf6f1c', 2);
    for (const y of [-8, 0, 8]) line(c, [[-15, 0], [-26, y]], '#5aa83e', 5);
  },
  tomato(c) {
    c.fillStyle = '#e4422c'; oval(c, 0, 2, 20, 17); c.fillStyle = '#f7988a'; oval(c, -9, -5, 4, 3, -0.5);
    for (const a of [0.3, 1.2, 1.95, 2.85]) line(c, [[0, -13], [Math.cos(a) * 11, -14 + Math.sin(a) * 6]], '#4c9a3a', 4);
  },
  broccoli(c) {
    c.fillStyle = '#a5cf7c'; box(c, -6, 0, 12, 20, 4); c.fillStyle = '#4d9a40';
    for (const [x, y, r] of [[-13, 0, 9], [13, 0, 9], [-6, -10, 11], [8, -10, 10], [0, 0, 11]]) dot(c, x, y, r);
    c.fillStyle = '#74bd5e'; for (const [x, y] of [[-12, -3], [-4, -13], [8, -13], [12, -2]]) dot(c, x, y, 3);
  },
  strawberry(c) {
    fillPath(c, '#e83c5a', 'M-16 -8 Q0 -16 16 -8 Q18 8 0 20 Q-18 8 -16 -8 Z');
    c.fillStyle = '#ffe08a'; for (const [x, y] of [[-8, -2], [0, 3], [8, -2], [-3, 11], [5, 10]]) oval(c, x, y, 1.4, 2.2);
    for (const x of [-11, 0, 11]) line(c, [[0, -11], [x, -15 + Math.abs(x) * 0.3]], '#4c9a3a', 5);
  },
  blueberry(c) {
    for (const [x, y] of [[-10, 6], [10, 6], [0, -8]]) {
      c.fillStyle = '#4b5fc4'; dot(c, x, y, 11); c.fillStyle = '#2f3f94'; dot(c, x, y - 3, 4); c.fillStyle = '#a3b0f2'; dot(c, x - 5, y - 4, 2);
    }
  },
  fish(c) {
    fillPath(c, '#7d9cbd', 'M12 0 L27 -13 L24 0 L27 13 Z'); c.fillStyle = '#a5c2dc'; oval(c, -3, 0, 21, 12);
    c.fillStyle = '#ffffff'; dot(c, -14, -3, 4.4); c.fillStyle = '#26222c'; dot(c, -15, -3, 2.2);
    for (const x of [-4, 3]) { c.strokeStyle = '#7d9cbd'; c.lineWidth = 2; c.beginPath(); c.arc(x - 4, 0, 6, -0.9, 0.9); c.stroke(); }
  },
  lemon(c) {
    c.fillStyle = '#f3dc3a'; oval(c, 0, 0, 19, 14); oval(c, 18, 0, 6, 4); oval(c, -18, 0, 5, 4);
    c.fillStyle = '#fdf4a4'; oval(c, -6, -5, 6, 3, -0.3);
  },
  chili(c) {
    fillPath(c, '#d62a1e', 'M-18 -9 Q-22 4 -8 8 Q12 13 26 -3 Q8 4 -4 -6 Q-12 -13 -18 -9 Z');
    line(c, [[-17, -5], [-25, -12]], '#4c9a3a', 5); line(c, [[-12, -3], [-3, 4]], '#f58b7a', 2.5);
  },
  beans(c) {
    c.fillStyle = '#b9c0ca'; box(c, -15, -19, 30, 38, 4); c.fillStyle = '#3c8fd0'; c.fillRect(-15, -12, 30, 24);
    c.fillStyle = '#c2622f'; for (const [x, y] of [[-6, -3], [5, 0], [-3, 6]]) oval(c, x, y, 5, 3.3, 0.5);
    c.fillStyle = '#e4e8ee'; oval(c, 0, -18, 14, 3.4);
  },
  umbrella(c) {
    line(c, [[0, -4], [0, 15]], '#8a5a2a', 3.5); c.strokeStyle = '#8a5a2a'; c.lineWidth = 3.5; c.beginPath(); c.arc(-4, 15, 4, 0, Math.PI); c.stroke();
    fillPath(c, '#5b78d8', 'M-24 0 Q-22 -23 0 -23 Q22 -23 24 0 Q20 -5 16 0 Q12 -5 8 0 Q4 -5 0 0 Q-4 -5 -8 0 Q-12 -5 -16 0 Q-20 -5 -24 0 Z');
    fillPath(c, '#fbd45e', 'M-8 0 Q-9 -16 0 -23 Q9 -16 8 0 Q4 -5 0 0 Q-4 -5 -8 0 Z'); c.fillStyle = '#5b78d8'; dot(c, 0, -23, 2.6);
  },
  trumpet(c) {
    line(c, [[-22, 0], [12, 0]], '#d9a02a', 6); c.strokeStyle = '#d9a02a'; c.lineWidth = 4; c.beginPath(); c.roundRect(-13, 0, 21, 11, 5); c.stroke();
    fillPath(c, '#f6c43c', 'M6 -3 Q16 -4 25 -13 L25 13 Q16 4 6 3 Z'); c.fillStyle = '#c98a1c'; oval(c, 25, 0, 3, 13);
    for (const x of [-8, -2, 4]) line(c, [[x, -3], [x, -9]], '#f6e3a0', 3.6); line(c, [[-24, -4], [-24, 4]], '#f6c43c', 4);
  },
  star(c) {
    c.fillStyle = '#ffdc5a'; c.strokeStyle = '#ffdc5a'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * 0.6283 - Math.PI / 2, q = i % 2 ? 9 : 19; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff4bf'; oval(c, -5, -5, 5, 3.4, -0.6); c.fillStyle = '#5a4630'; dot(c, -4, 1, 1.8); dot(c, 4, 1, 1.8);
  },
  sock(c) {
    fillPath(c, '#dfe6ce', 'M-8 -20 L10 -20 L10 4 Q10 18 -6 18 L-14 18 Q-23 15 -18 7 Q-8 6 -8 -2 Z');
    c.fillStyle = '#e06a6a'; c.fillRect(-8, -17, 18, 4); c.fillRect(-8, -9, 18, 4);
    c.fillStyle = '#9fb06a'; dot(c, -14, 13, 5); c.fillStyle = '#6d7a45'; dot(c, 5, 8, 2.5);
  },
  popcorn(c) {
    c.fillStyle = '#fff3cf'; for (const [x, y] of [[-10, -11], [0, -16], [10, -11], [-4, -9], [6, -8]]) dot(c, x, y, 7);
    fillPath(c, '#ffffff', 'M-16 -7 L16 -7 L12 20 L-12 20 Z');
    for (const x of [-12, 0, 12]) fillPath(c, '#dc3c3c', `M${x - 3.4} -7 L${x + 3.4} -7 L${x * 0.78 + 2.6} 20 L${x * 0.78 - 2.6} 20 Z`);
  },
  noodles(c) {
    c.strokeStyle = '#e3bb58'; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(-21, i * 2.4); c.quadraticCurveTo(0, i * 1.2, 21, i * 2.8); c.stroke(); }
    c.fillStyle = '#dc4b4b'; box(c, -5, -9, 10, 18, 3);
  },
  bread(c) {
    fillPath(c, '#b9793c', 'M-20 17 L-20 -4 Q-26 -18 -8 -17 L8 -17 Q26 -18 20 -4 L20 17 Z');
    fillPath(c, '#f7deb0', 'M-16 13 L-16 -5 Q-20 -13 -7 -13 L7 -13 Q20 -13 16 -5 L16 13 Z');
  },
  cheese(c) {
    fillPath(c, '#fbc63e', 'M-21 14 L-21 0 L18 -14 Q22 -8 21 14 Z'); fillPath(c, '#fde08a', 'M-21 0 L18 -14 L21 -4 L-20 3 Z');
    c.fillStyle = '#dfa31f'; dot(c, -9, 8, 3.6); dot(c, 5, 4, 4.4); dot(c, 14, 10, 2.6);
  },
  cake(c) {
    c.fillStyle = '#e8b878'; box(c, -19, -4, 38, 21, 4); c.fillStyle = '#f7a8c4'; box(c, -20, -10, 40, 13, 6);
    for (const x of [-13, 0, 13]) box(c, x - 4, -4, 8, 12, 4);
    c.fillStyle = '#d8304c'; dot(c, 0, -14, 5.5);
  },
  icecream(c) {
    fillPath(c, '#d99a50', 'M-11 -1 L11 -1 L0 23 Z'); line(c, [[-5, 1], [3, 14]], '#b9793c', 1.6); line(c, [[5, 1], [-3, 14]], '#b9793c', 1.6);
    c.fillStyle = '#f9b9cf'; dot(c, 0, -9, 13); c.fillStyle = '#fdd9e5'; dot(c, -5, -14, 4);
    c.fillStyle = '#f9b9cf'; for (const x of [-9, 0, 9]) dot(c, x, 0, 4.4);
  },
  dough(c) {
    c.fillStyle = '#d9bd8c'; oval(c, 0, 5, 22, 15); c.fillStyle = '#f3e0b8'; oval(c, 0, 2, 21, 15);
    c.fillStyle = '#fdf3da'; oval(c, -7, -4, 7, 4, -0.3); line(c, [[4, 6], [10, 4]], '#d9bd8c', 2);
  },
  lettuce(c) {
    c.fillStyle = '#5da43c'; for (let i = 0; i < 8; i++) dot(c, Math.cos(i * 0.785) * 13, Math.sin(i * 0.785) * 11, 8);
    c.fillStyle = '#8fce5a'; for (let i = 0; i < 6; i++) dot(c, Math.cos(i * 1.05) * 7, Math.sin(i * 1.05) * 6, 7);
    c.fillStyle = '#c9ec9a'; oval(c, 0, 0, 6, 7); line(c, [[0, 16], [0, 0]], '#e6f7cc', 2.5);
  },
  oats(c) {
    c.fillStyle = '#c8553d'; box(c, -15, -17, 30, 36, 4); c.fillStyle = '#f3e3c3'; oval(c, 0, -17, 15, 4.5); c.fillStyle = '#fbf3e0'; oval(c, 0, 3, 11, 11);
    c.fillStyle = '#d3ad72'; for (const [x, y, a] of [[-4, 0, 0.5], [4, -1, -0.5], [0, 5, 0.1], [-5, 7, -0.4], [6, 6, 0.6]]) oval(c, x, y, 3.8, 2.1, a);
  },
  potato(c) {
    c.fillStyle = '#b98a50'; oval(c, 0, 2, 21, 14, -0.15); c.fillStyle = '#cfa066'; oval(c, -1, 0, 19, 12, -0.15);
    c.fillStyle = '#9c7038'; for (const [x, y] of [[-9, -2], [4, 4], [10, -4], [-3, 6]]) oval(c, x, y, 1.8, 1.2);
    c.fillStyle = 'rgba(255,240,210,0.45)'; oval(c, -7, -6, 6, 2.6, -0.3);
  },
  corn(c) {
    c.fillStyle = '#f8cf3c'; oval(c, 2, 0, 23, 10);
    c.fillStyle = '#fbe58a'; for (let i = 0; i < 6; i++) for (const y of [-5, 0, 5]) oval(c, -8 + i * 5.4, y * (1 - Math.abs(i - 2) * 0.08), 2, 1.7);
    fillPath(c, '#6cb648', 'M-26 0 Q-14 -17 4 -11 Q-8 -4 -7 0 Q-8 4 4 11 Q-14 17 -26 0 Z');
  },
  pumpkin(c) {
    line(c, [[0, -12], [4, -21]], '#5d8a3a', 6);
    c.fillStyle = '#dd7420'; oval(c, -12, 3, 11, 15); oval(c, 12, 3, 11, 15); c.fillStyle = '#ee8a2e'; oval(c, -6, 3, 10, 16); oval(c, 6, 3, 10, 16); c.fillStyle = '#f8a24a'; oval(c, 0, 3, 7, 16);
  },
  sausage(c) {
    line(c, [[-18, 3], [-6, -3], [6, -3], [18, 3]], '#a8442e', 17); line(c, [[-18, 2], [-6, -4], [6, -4], [18, 2]], '#cf6a48', 12);
    line(c, [[-14, -3], [-5, -7]], '#f0a688', 3);
  },
  patty(c) {
    c.fillStyle = '#6b3f28'; box(c, -21, -7, 42, 17, 8); c.fillStyle = '#8f5a3c'; oval(c, 0, -5, 21, 8);
    c.strokeStyle = '#5a3220'; c.lineWidth = 2.6; for (const x of [-9, 0, 9]) { c.beginPath(); c.moveTo(x - 4, -1); c.lineTo(x + 4, -9); c.stroke(); }
  },
  tortilla(c) {
    c.fillStyle = '#d9b671'; dot(c, 0, 1, 20); c.fillStyle = '#f7e3b0'; dot(c, 0, 0, 18.5);
    c.fillStyle = '#d9ac64'; for (const [x, y, r] of [[-8, -6, 3], [5, -9, 2], [9, 3, 3.2], [-4, 8, 2.6], [1, 0, 1.8], [-12, 3, 1.6]]) oval(c, x, y, r, r * 0.8);
  },
  seaweed(c) {
    c.fillStyle = '#1f4a38'; box(c, -17, -17, 34, 34, 3); c.fillStyle = '#2f6b50'; box(c, -14, -14, 28, 28, 2);
    for (const [x, y] of [[-9, -8], [3, -4], [-5, 5], [7, 8]]) line(c, [[x - 4, y], [x + 4, y + 1]], '#4d9270', 2);
  },
  chocolate(c) {
    c.fillStyle = '#6b3d22'; box(c, -15, -19, 30, 34, 3); c.fillStyle = '#8f5a36'; for (const x of [-12, 1]) for (const y of [-16, -6]) box(c, x, y, 11, 8, 2);
    c.fillStyle = '#d8405e'; box(c, -16, 3, 32, 17, 2); c.fillStyle = '#ffffff'; box(c, -9, 8, 18, 6, 3);
  },
  orange(c) {
    c.fillStyle = '#ef8a1e'; dot(c, 0, 2, 18); c.fillStyle = '#fba63c'; dot(c, -1, 0, 16); c.fillStyle = '#fdd08c'; oval(c, -7, -6, 4.5, 3, -0.5);
    c.fillStyle = '#5aa83e'; oval(c, 6, -17, 7, 3.4, -0.4); dot(c, 0, -15, 2.4);
  },
  grapes(c) {
    line(c, [[0, -13], [3, -21]], '#6b8a3a', 3.5);
    for (const [x, y] of [[-11, -8], [0, -10], [11, -8], [-6, 1], [6, 1], [0, 11]]) { c.fillStyle = '#7a45a8'; dot(c, x, y, 7.6); c.fillStyle = '#b98be0'; dot(c, x - 2.4, y - 2.6, 2.1); }
  },
  watermelon(c) {
    for (const [r, col] of [[24, '#3f8f46'], [20.5, '#dff0c0'], [18, '#f0545e']]) { c.fillStyle = col; c.beginPath(); c.arc(0, -10, r, 0, Math.PI); c.fill(); }
    c.fillStyle = '#3a2430'; for (const [x, y] of [[-10, -5], [0, -5], [10, -5], [-5, 1], [5, 1]]) oval(c, x, y, 1.5, 2.4);
  },
  flour(c) {
    c.fillStyle = '#f7f1e2'; box(c, -16, -19, 32, 38, 5); c.fillStyle = '#d9c9a6'; box(c, -16, -19, 32, 8, 3);
    line(c, [[0, 14], [0, -5]], '#c98f36', 2.5);
    c.fillStyle = '#dca548'; for (const y of [-5, 1, 7]) { oval(c, -5, y, 5, 2.6, 0.6); oval(c, 5, y, 5, 2.6, -0.6); }
  },
  egg(c) { c.save(); c.scale(0.82, 0.82); eggShape(c); c.fillStyle = '#e9b98a'; c.fill(); c.fillStyle = '#f7dcbf'; oval(c, -6, -8, 4, 7, 0.4); c.restore(); },
  milk(c) {
    c.fillStyle = '#ffffff'; box(c, -12, -9, 24, 30, 6); box(c, -6, -20, 12, 16, 3);
    c.fillStyle = '#4d8fd0'; box(c, -7, -22, 14, 6, 2); box(c, -12, 1, 24, 11, 0);
    c.strokeStyle = '#a9bdd2'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(-12, -9, 24, 30, 6); c.stroke();
  },
  rice(c) {
    c.fillStyle = '#6fb3a0'; box(c, -17, -18, 34, 36, 6); c.fillStyle = '#ffffff'; oval(c, 0, 3, 12, 10);
    c.fillStyle = '#cfc7ad'; for (const [x, y] of [[-5, 0], [3, -2], [6, 5], [-2, 7], [-7, 6], [1, 3]]) oval(c, x, y, 2.6, 1.2, x);
    line(c, [[-15, -13], [15, -13]], '#3f8a76', 3);
  },
  soap(c) {
    c.fillStyle = '#6cbfd6'; box(c, -21, -10, 42, 25, 11); c.fillStyle = '#a4e2f0'; box(c, -20, -12, 40, 22, 11);
    c.fillStyle = '#e2f8fd'; oval(c, -7, -5, 8, 3, -0.1);
    for (const [x, y, r] of [[-15, -16, 5], [-5, -19, 4], [14, -16, 6]]) { c.fillStyle = 'rgba(255,255,255,0.85)'; dot(c, x, y, r); c.strokeStyle = '#7fcbe0'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  },
  toyduck(c) {
    fillPath(c, '#ffcf2e', 'M-23 -2 Q-18 18 2 18 Q22 17 19 2 Q8 -4 0 3 Q-12 6 -23 -2 Z');
    c.fillStyle = '#ffcf2e'; dot(c, 8, -8, 12); c.fillStyle = '#f07a24'; oval(c, 21, -6, 7, 3.6);
    c.fillStyle = '#2a2430'; dot(c, 11, -11, 2.4); c.fillStyle = '#f2b51e'; oval(c, -5, 8, 9, 5, 0.2);
  },
};
function drawFood(c, kind, x, y, a = 0, s = 1) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); DRAW_FOOD[kind](c); c.restore();
}
// The same food once it is on a plate, for the ones that come in a packet.
const COOKED = {
  noodles(c) {
    c.fillStyle = '#dfb551'; c.beginPath(); c.ellipse(0, 12, 22, 24, 0, Math.PI, TAU); c.fill();
    c.strokeStyle = '#f6dc92'; c.lineWidth = 3; for (const [x, y] of [[-10, 6], [0, -2], [10, 6], [0, 8]]) { c.beginPath(); c.arc(x, y, 6, x, x + 3.6); c.stroke(); }
  },
  rice(c) {
    c.fillStyle = '#fffdf4'; c.beginPath(); c.ellipse(0, 12, 22, 22, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#d6cfb8'; for (const [x, y] of [[-10, 4], [-2, -4], [8, 1], [2, 6], [13, 8], [-15, 9]]) oval(c, x, y, 3, 1.3, x);
  },
  beans(c) { for (const [x, y] of [[-12, 8], [0, 9], [12, 8], [-6, 1], [7, 1], [0, -6]]) { c.fillStyle = '#9c4a22'; oval(c, x, y, 7, 4.6, 0.4); c.fillStyle = '#d98a5c'; oval(c, x - 2, y - 1.5, 2, 1); } },
  egg(c) { c.fillStyle = '#ffffff'; oval(c, 0, 3, 22, 13); oval(c, 9, -2, 12, 9); c.fillStyle = '#ffbf2e'; dot(c, 1, 0, 8); c.fillStyle = '#ffe08a'; dot(c, -2, -3, 2.4); },
};
function drawServed(c, kind, x, y, a = 0, s = 1) {
  if (!COOKED[kind]) { drawFood(c, kind, x, y, a, s); return; }
  c.save(); c.translate(x, y); c.scale(s, s); COOKED[kind](c); c.restore();
}

const eggShape = (c) => { c.beginPath(); c.moveTo(0, -24); c.bezierCurveTo(16, -24, 27, 20, 0, 21); c.bezierCurveTo(-27, 20, -16, -24, 0, -24); };
function drawEgg(c, kind, x, y, a = 0, s = 1, cracks = 0) {
  const h = HATCH[kind];
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  c.save();
  eggShape(c); c.fillStyle = h.shell; c.fill(); c.clip();
  c.fillStyle = h.mark;
  if (kind === 'tiger') for (const yy of [-12, 0, 12]) { fillPath(c, h.mark, `M-24 ${yy - 5} L-4 ${yy} L-24 ${yy + 3} Z M24 ${yy - 5} L4 ${yy} L24 ${yy + 3} Z`); }
  else if (kind === 'cow') { oval(c, -9, -7, 8, 7, 0.4); oval(c, 10, 6, 8, 9); oval(c, -10, 15, 6, 4); }
  else if (kind === 'penguin') { c.fillRect(-24, -26, 48, 20); oval(c, -19, 4, 8, 22); oval(c, 19, 4, 8, 22); }
  else if (kind === 'giraffe') for (const [px, py] of [[-9, -8], [4, -14], [8, 0], [-5, 5], [-14, 14], [5, 14], [16, 11]]) box(c, px - 4, py - 4, 9, 8, 3);
  else if (kind === 'dinosaur') for (const yy of [-7, 8]) line(c, [-22, -13, -4, 4, 13, 22].map((xx, i) => [xx, yy + (i % 2 ? 4 : -4)]), h.mark, 4.5);
  else if (kind === 'pig') { oval(c, 0, 3, 9, 7); c.fillStyle = '#b8506c'; dot(c, -3, 3, 2); dot(c, 3, 3, 2); }
  else if (kind === 'frog') { dot(c, -8, -4, 4); dot(c, 8, 4, 5); dot(c, -5, 12, 3); } else { c.globalAlpha = 0.6; for (const yy of [-6, 4, 13]) line(c, [[-9, yy], [9, yy]], h.mark, 2.4); c.globalAlpha = 1; }
  c.fillStyle = 'rgba(255,255,255,0.4)'; oval(c, -7, -12, 3.4, 6, 0.4);
  if (cracks > 0) line(c, [-20, -12, -5, 2, 9, 20].slice(0, 2 + Math.ceil(cracks * 4)).map((xx, i) => [xx, -2 + (i % 2 ? 5 : -5)]), '#2a2430', 2.2);
  c.restore();
  eggShape(c); c.strokeStyle = 'rgba(42,36,48,0.45)'; c.lineWidth = 1.8; c.stroke();
  c.restore();
}

// A guest, seen from the front, from the chest up. Origin: middle of the face.
function drawGuest(c, g, now) {
  const { kind } = g;
  if (isEater(kind)) { drawEater(c, { ...g, air: g.y < SEATS.y - 6 }, now); return; }
  const col = ANIMAL[kind].c;
  const face = g.tint ? g.tint : col;
  c.fillStyle = face; c.strokeStyle = 'rgba(42,36,48,0.35)'; c.lineWidth = 1.8;
  // body, which fills up
  const fat = 24 + g.full * 9;
  c.fillStyle = col;
  oval(c, 0, 58, fat, 38);
  if (kind === 'penguin') { c.fillStyle = '#ffffff'; oval(c, 0, 60, fat * 0.7, 34); }
  c.fillStyle = face;
  const ears = (x, y, a, b, rot, inner) => {
    for (const d of [-1, 1]) {
      c.fillStyle = face; oval(c, d * x, y, a, b, d * rot);
      if (inner) { c.fillStyle = inner; oval(c, d * x, y, a * 0.55, b * 0.55, d * rot); }
    }
    c.fillStyle = face;
  };
  if (kind === 'tiger') ears(20, -22, 10, 10, 0, '#fff0d8');
  if (kind === 'pig') ears(18, -25, 8, 12, 0.5, '#e67f98');
  if (kind === 'cow') { ears(33, -8, 12, 7, 0.3, '#f6b9c4'); line(c, [[-14, -24], [-19, -36]], '#e2cfa4', 6); line(c, [[14, -24], [19, -36]], '#e2cfa4', 6); }
  if (kind === 'elephant') ears(34, -3, 17, 23, 0.1, '#c9a9b8');
  if (kind === 'giraffe') { ears(28, -18, 11, 6, -0.4); for (const d of [-1, 1]) { line(c, [[d * 9, -22], [d * 11, -40]], '#d9a93e', 5); c.fillStyle = '#7a4a20'; dot(c, d * 11, -41, 5); } c.fillStyle = face; }
  if (kind === 'frog') { for (const d of [-1, 1]) { c.fillStyle = face; dot(c, d * 15, -23, 12); } }
  if (kind === 'dinosaur') { for (const [x, y] of [[-17, -23], [0, -31], [17, -23]]) { c.fillStyle = '#7b4fb0'; c.beginPath(); c.moveTo(x - 9, y + 8); c.lineTo(x, y - 12); c.lineTo(x + 9, y + 8); c.fill(); } }
  c.fillStyle = face;
  if (kind === 'giraffe') oval(c, 0, 0, 23, 29);
  else oval(c, 0, 0, 29, 27);
  if (kind === 'cow') { c.fillStyle = '#3b3436'; oval(c, -14, -8, 10, 12, 0.3); c.fillStyle = '#f6b9c4'; oval(c, 0, 13, 19, 12); }
  if (kind === 'tiger') { for (const d of [-1, 1]) for (const y of [-4, 5]) line(c, [[d * 27, y], [d * 18, y + 1]], '#3a2a22', 4); line(c, [[0, -25], [0, -16]], '#3a2a22', 4); line(c, [[-8, -23], [-6, -17]], '#3a2a22', 3); line(c, [[8, -23], [6, -17]], '#3a2a22', 3); c.fillStyle = '#fff3e0'; oval(c, 0, 11, 14, 10); }
  if (kind === 'giraffe') { c.fillStyle = '#a9692c'; dot(c, -14, -16, 5); dot(c, 13, -17, 4); dot(c, 0, -23, 4); c.fillStyle = '#fbe7b2'; oval(c, 0, 14, 17, 12); }
  if (kind === 'penguin') { c.fillStyle = '#ffffff'; oval(c, -9, 1, 12, 15); oval(c, 9, 1, 12, 15); oval(c, 0, 12, 15, 11); }

  // eyes: wide when something is about to happen
  const ey = kind === 'frog' ? -25 : -6, ex = kind === 'frog' ? 15 : 10;
  const { mood } = g;
  if (mood === 'sleepy' || mood === 'yum' || (now + g.blink) % 3900 < 130) {
    c.strokeStyle = '#2a2430'; c.lineWidth = 2.6; c.lineCap = 'round';
    for (const d of [-1, 1]) { c.beginPath(); if (mood === 'yum') c.arc(d * ex, ey + 2, 5, 3.4, 6.0); else c.arc(d * ex, ey - 2, 5, 0.3, 2.84); c.stroke(); }
  } else {
    const r = mood === 'wow' ? 8 : 6;
    for (const d of [-1, 1]) {
      c.fillStyle = '#ffffff'; dot(c, d * ex, ey, r);
      c.fillStyle = '#2a2430'; dot(c, d * ex + (g.look || 0) * 2.6, ey + (mood === 'wow' ? 0 : 1), r * 0.55);
    }
  }
  // mouth, and whatever is around it
  const open = mood === 'wow' || mood === 'fire' ? 1 : g.chew > 0.1 ? 0.5 + 0.5 * Math.sin(now * 0.02) : 0;
  const my = 13;
  if (kind === 'penguin') {
    c.fillStyle = '#f08a24'; oval(c, 0, 9 - open * 2, 14, 5.5); if (open > 0.1) oval(c, 0, 12 + open * 5, 11, 4.5);
  } else if (kind === 'elephant') {
    c.lineCap = 'round';
    for (const [w, col2] of [[19, '#8791a3'], [15, g.tint || '#b4bdcb']]) {
      c.strokeStyle = col2; c.lineWidth = w; c.beginPath(); c.moveTo(0, 8);
      c.quadraticCurveTo(-4, 36, 13 + open * 12, 30 - open * 20); c.stroke();
    }
    c.strokeStyle = '#8791a3'; c.lineWidth = 2; for (const y of [15, 21]) { c.beginPath(); c.moveTo(-6, y); c.lineTo(5, y); c.stroke(); }
  } else {
    if (kind === 'pig') { c.fillStyle = '#e67f98'; oval(c, 0, 6, 11, 8); c.fillStyle = '#b8506c'; dot(c, -4, 6, 2.2); dot(c, 4, 6, 2.2); }
    if (kind === 'cow') { c.fillStyle = '#b8506c'; dot(c, -7, 9, 2.2); dot(c, 7, 9, 2.2); }
    if (kind === 'tiger') { c.fillStyle = '#c2506a'; oval(c, 0, 5, 5, 3.4); }
    if (kind === 'giraffe') { c.fillStyle = '#a9692c'; dot(c, -5, 9, 2); dot(c, 5, 9, 2); }
    const yy = my + (kind === 'pig' ? 5 : kind === 'cow' || kind === 'giraffe' ? 4 : 0);
    if (open > 0.1) { c.fillStyle = '#7a2334'; oval(c, 0, yy + 1, 7, 2 + 6 * open); } else {
      c.strokeStyle = '#2a2430'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
      if (mood === 'stink') { c.moveTo(-8, yy + 1); c.lineTo(-4, yy - 2); c.lineTo(0, yy + 1); c.lineTo(4, yy - 2); c.lineTo(8, yy + 1); }
      else c.arc(0, yy - 5, 8, 0.4, 2.74);
      c.stroke();
    }
  }
}

// The dinner. Origin: middle of the bottom of the plate; about 180 wide.
//
// It is drawn as many times as there is of it, one on top of another, so sixty
// pizzas are a tower of sixty. base: how tall one is. step: what the next adds
// (squashed when there are very many, so that the tower can still be looked at).
const TALLEST = 900;
const BUILD = {
  cookies: { base: 62, step: 24 }, bakedfish: { base: 66, step: 34 }, potatoes: { base: 60, step: 34 },
  pizza: { base: 48, step: 15 }, pie: { base: 66, step: 30 }, cake: { base: 100, step: 34 }, pancakes: { base: 84, step: 52 },
  sandwich: { base: 100, step: 0 }, omelet: { base: 62, step: 30 }, soup: { base: 86, step: 44 },
  hotdog: { base: 58, step: 30 }, tacos: { base: 70, step: 36 }, sushi: { base: 56, step: 34 }, shake: { base: 116, step: 44 },
  spaghetti: { base: 72, step: 26 }, rice: { base: 78, step: 26 }, sundae: { base: 128, step: 46 }, plate: { base: 66, step: 0 },
};
const stepOf = (d) => Math.min(d.type === 'sandwich' ? 34 + 12 * (d.tops.length - 1) : BUILD[d.type].step, TALLEST / d.n);
const heapTall = (n) => 26 * Math.sqrt(Math.max(0, Math.min(n, 60) - 3));
// left: the part of the dinner not eaten yet, 0..1. odd: the silly things on top.
const BESIDE = 0.5;              // the size of the other dinners, next to the first
function dishTall(d, left = 1, odd = 1, seen = {}) {
  const n = odd > 0 ? d.odds.reduce((s, q) => s + Math.min(q.n, Math.ceil(40 / d.odds.length)), 0) : 0;
  return Math.max(foodTall(d, left) + (n ? 14 + heapTall(n) * 0.8 : 0), ...d.more.map((q, i) => foodTall(q, partLeft(seen, 'more' + i)) * BESIDE));
}
function foodTall(d, left) {
  if (d.type === 'plate') return BUILD.plate.base + heapTall(d.heap.reduce((s, q) => s + q.n, 0) * left);
  return BUILD[d.type].base + stepOf(d) * (Math.max(1, d.n * left) - 1);
}
const partLeft = (left, k) => (k in left ? left[k] : 1);

// left: { main, and each food that is not part of it: 0..1 }. sideX: where the
// two plates beside it stand. d.held: a piece on its way to a mouth, so no plate.
let nod = { tag: null, at: 0 };
// three hops, on its plate
const nods = (tag, now) => { const t = now - nod.at; return nod.tag === tag && t < 1800 ? Math.abs(Math.sin((t / 600) * Math.PI)) * (1 - t / 2400) : 0; };
function drawDish(c, d, left, now, sideX = [-146, 146]) {
  for (const side of [0, 1]) {
    if (d.more[side]) {
      const q = nods('more', now - side * 150);
      c.save(); c.translate(sideX[side], -q * 26); c.scale(BESIDE * (1 + q * 0.16), BESIDE * (1 + q * 0.16)); drawDish(c, d.more[side], { main: partLeft(left, 'more' + side) }, now); c.restore();
      continue;
    }
    const on = d.more.length ? d.sides : d.sides.filter((_, i) => i % 2 === side);
    if (!on.length) continue;
    const x0 = sideX[side], q0 = nods('sides', now - side * 150);
    c.save(); c.translate(x0, -q0 * 18); c.scale(1 + q0 * 0.2, 1 + q0 * 0.2); c.translate(-x0, 0);
    c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, x0, 0, 46, 7);
    c.fillStyle = '#ffffff'; oval(c, x0, -6, 44, 10); c.fillStyle = '#dfe7f0'; oval(c, x0, -7, 33, 6);
    // a little heap of each
    on.forEach(({ k, n }, i) => {
      const seen = Math.min(10, Math.ceil(n * partLeft(left, k) - 1e-6)), x = x0 + (on.length < 2 ? 0 : i ? 17 : -17);
      const s = seen < 2 ? 0.92 : seen < 5 ? 0.7 : 0.56;
      for (let j = seen - 1; j >= 0; j--) {
        const row = j < 4 ? 0 : j < 7 ? 1 : j < 9 ? 2 : 3, of = Math.min(4 - row, seen - [0, 4, 7, 9][row]), at = j - [0, 4, 7, 9][row];
        drawServed(c, k, x + (at - (of - 1) / 2) * 24 * s, -25 + (0.92 - s) * 22 - row * 26 * s, 0, s);
      }
    });
    c.restore();
  }
  const crumbs = () => {
    // the bowl with whatever found no other place, in front
    const n = inAll(d.rest), here = Math.min(14, Math.ceil(n * partLeft(left, 'rest') - 1e-6)), x0 = clamp(sideX[0] / 146, -1, 1) * 88, kinds = d.rest.length, q0 = nods('rest', now);
    c.save(); c.translate(x0, -q0 * 18); c.scale(1 + q0 * 0.2, 1 + q0 * 0.2); c.translate(-x0, 0);
    c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, x0, 6, 50, 7); c.fillStyle = '#c98f3c'; oval(c, x0, -24, 50, 11);
    for (let i = here - 1; i >= 0; i--) { const row = i < 6 ? 0 : i < 11 ? 1 : 2, at = i - [0, 6, 11][row], of = Math.min([6, 5, 3][row], here - [0, 6, 11][row]); drawServed(c, d.rest[i % kinds].k, x0 + (at - (of - 1) / 2) * 15, -28 - row * 14 - (at % 2) * 3, Math.sin(i * 4) * 0.4, 0.55); }
    c.fillStyle = '#f0b84e'; c.beginPath(); c.moveTo(x0 - 50, -24); c.bezierCurveTo(x0 - 44, 16, x0 + 44, 16, x0 + 50, -24); c.ellipse(x0, -24, 50, 11, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#fff3d6'; for (const x of [-26, 0, 26]) dot(c, x0 + x, -4 - Math.abs(x) * 0.1, 4);
    c.restore();
  };
  const main = partLeft(left, 'main');
  const N = d.n > 1 ? Math.ceil(d.n * main - 1e-6) : main > 0 ? 1 : 0;   // how many are left
  const p = stepOf(d);
  // a tower sways, more toward the top
  const sway = (y) => Math.sin(now * 0.0016) * 13 * (y / 420) ** 2 + (d.n > 2 ? Math.sin(y * 0.13) * 2.5 : 0);
  const each = (fn) => d.tops.forEach((k, i) => fn(k, i));
  const crust = '#d99a50';
  const wob = (i) => Math.sin(now * 0.003 + i * 2) * 2;
  let top = -20; // where the silly things go
  if (!d.held) { c.fillStyle = 'rgba(40,20,40,0.18)'; oval(c, 0, 0, 100, 11); }
  const bowls = d.type === 'soup';
  if (!bowls && !d.held) {
    c.fillStyle = '#ffffff'; oval(c, 0, -8, 96, 15); c.fillStyle = '#dfe7f0'; oval(c, 0, -10, 76, 10);
    if (!N && d.type !== 'plate') { c.fillStyle = crust; for (const [x, y] of [[-30, -9], [-8, -13], [14, -8], [36, -12], [2, -7]]) dot(c, x, y, 2); }
  }
  c.save();
  // the only one there is gets smaller with every bite
  if (d.n < 2 && !bowls) { const q = lerp(0.62, 1, main); c.translate(0, -10); c.scale(q, q); c.translate(0, 10); }
  const stack = (fn) => { for (let i = 0; i < N; i++) { const y = i * p; c.save(); c.translate(sway(y), -y); fn(i, i === N - 1); c.restore(); } };
  if (bowls) {
    for (let i = 0; i < Math.max(1, N); i++) {
      const y = i * p, last = i >= N - 1, full = d.n > 1 ? (N ? 1 : 0) : main;
      c.save(); c.translate(sway(y), -y);
      c.fillStyle = '#3d76b0'; oval(c, 0, -58, 90, 23); c.fillStyle = '#c9dcf0'; oval(c, 0, -57, 84, 20);
      if (full > 0) {
        c.save(); c.beginPath(); c.ellipse(0, -57, 84, 70, 0, Math.PI, TAU); c.ellipse(0, -57, 84, 20, 0, 0, Math.PI); c.clip();
        const down = (1 - full) * 17;
        c.fillStyle = rgb(d.sauce); oval(c, 0, -58 + down, 84 - down * 0.8, 21);
        c.fillStyle = 'rgba(255,255,255,0.25)'; oval(c, -30, -63 + down, 22, 5);
        if (last) each((k, j) => { if (j < d.tops.length * full + 0.01) drawFood(c, k, ((j * 47) % 130) - 64, -68 - (j % 3) * 5 + wob(j) + down, Math.sin(j * 1.3) * 0.6, 0.78); });
        c.restore();
      }
      c.fillStyle = '#4d8fd0'; c.beginPath(); c.moveTo(-90, -58); c.bezierCurveTo(-84, 14, 84, 14, 90, -58); c.ellipse(0, -58, 90, 23, 0, 0, Math.PI); c.fill();
      c.fillStyle = '#ffffff'; for (const x of [-48, -16, 16, 48]) dot(c, x, -20 + Math.abs(x) * -0.12, 6);
      c.restore();
    }
    top = -64 - (Math.max(1, N) - 1) * p;
  } else if (!N && d.type !== 'plate') top = -16;
  else if (d.type === 'spaghetti' || d.type === 'rice') {
    // a hill, then a mountain
    const h = d.type === 'rice' ? 44 : 48, H = h + (Math.max(1, d.n * main) - 1) * p, W = 74 + Math.min(16, (N - 1) * 3), noodles = d.type === 'spaghetti';
    const peak = clamp((H - 60) / 160, 0, 1); // a round hill becomes a pointed one
    const half = (q) => W * lerp(Math.sqrt(Math.max(0, 1 - q * q)), 1 - q * 0.86, peak); // half its width, q of the way up
    c.fillStyle = noodles ? '#dfb551' : '#fffdf4';
    c.beginPath(); c.moveTo(-W, -12);
    for (let i = 1; i <= 24; i++) c.lineTo(-half(i / 24) + sway(H * (i / 24)), -12 - H * (i / 24));
    for (let i = 24; i >= 0; i--) c.lineTo(half(i / 24) + sway(H * (i / 24)), -12 - H * (i / 24));
    c.fill(); oval(c, 0, -12, W, 10);
    const bits = Math.round(17 * Math.min(9, H / 48));
    for (let i = 0; i < bits; i++) {
      const q = (i + 0.5) / bits * 0.93, u = ((i * 0.618) % 1) * 2 - 1, x = u * (half(q) - 9) + sway(H * q), y = -12 - H * q;
      if (noodles) { c.strokeStyle = '#f6dc92'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, Math.min(13, half(q) * 0.6 + 2), i, i + 3.4); c.stroke(); } else { c.fillStyle = '#d6cfb8'; const mid = sway(H * q); oval(c, x, y + 2, 3.6, 1.5, i); oval(c, mid - (x - mid) * 0.7, y - 5, 3.6, 1.5, i * 2); }
    }
    top = -12 - H + 4;
    const tx = sway(H);
    if (noodles) {
      // sauce runs down it like snow on a mountain
      const run = Math.min(H * 0.55, 90);
      c.fillStyle = rgb(d.sauce);
      c.beginPath(); c.moveTo(tx - half(1) - 3, -12 - H);
      for (let i = 0; i <= 8; i++) { const q = 1 - (i / 8) * (run / H); c.lineTo(-half(q) * 0.96 + sway(H * q), -12 - H * q); }
      const wide = half(1 - run / H);
      for (let i = 1; i <= 6; i++) c.lineTo(-wide * 0.96 + (wide * 1.92 * i) / 6 + sway(H - run), -12 - H + run + (i % 2 ? 15 : -7));
      for (let i = 8; i >= 0; i--) { const q = 1 - (i / 8) * (run / H); c.lineTo(half(q) * 0.96 + sway(H * q), -12 - H * q); }
      c.fill(); oval(c, tx, -12 - H + 5, half(0.96) * 0.9 + 6, 10);
      each((k, i) => drawFood(c, k, tx + ((i * 41) % 104) - 50, top - 12, Math.sin(i) * 0.5, 0.8));
    } else {
      each((k, i) => {
        if (k === 'fish') { drawFood(c, k, tx, top - 4, -0.08, 1.7); return; }
        const x = ((i * 53) % 116) - 54;
        if (d.n < 2) { drawServed(c, k, x, -44 + Math.abs(x) * 0.3, 0, 0.66); return; }
        // all the way up the mountain
        const lots = Math.ceil(Math.min(50, N * d.tops.length) / d.tops.length);
        for (let j = 0; j < lots; j++) { const q = (j + (i + 0.5) / d.tops.length) / lots * 0.86, u = (((j * d.tops.length + i) * 0.618) % 1) * 2 - 1; drawServed(c, k, u * (half(q) - 12) + sway(H * q), -20 - H * q, 0, 0.6); }
      });
      if (d.tops.includes('fish')) top -= 16;
    }
  } else if (d.type === 'sandwich') {
    const slices = d.tops.length, unit = d.n > 1 ? Math.min(1, p / 34) : 1;
    const bun = (y) => { c.fillStyle = '#b9793c'; box(c, -62, y - 20 * unit, 124, 20 * unit, 8 * unit); c.fillStyle = '#f7deb0'; box(c, -59, y - 22 * unit, 118, 9 * unit, 4 * unit); };
    let yy = -12;
    for (let j = 0; j < N; j++) {
      const x = sway(-yy - 12); c.save(); c.translate(x, 0);
      bun(yy);
      const gap = (d.n > 1 ? 12 : 20) * Math.min(1, d.n > 1 ? p / (34 + 12 * (slices - 1)) : 1);
      each((k, i) => {
        const y = yy - 28 * unit - i * gap;
        if (k === 'lettuce') { c.fillStyle = '#7cc24a'; for (let q = -54; q <= 54; q += 12) dot(c, q, y + (q % 24 ? 2 : -1), 8 * unit); } else if (k === 'patty') { c.fillStyle = '#6b3f28'; box(c, -60, y - 9 * unit, 120, 18 * unit, 9 * unit); c.fillStyle = '#8f5a3c'; box(c, -56, y - 9 * unit, 112, 7 * unit, 4 * unit); } else if (k === 'tomato') { c.fillStyle = '#e4422c'; box(c, -52, y - 5 * unit, 48, 11 * unit, 5 * unit); box(c, 4, y - 5 * unit, 48, 11 * unit, 5 * unit); } else { c.save(); c.translate(0, y); c.scale(1, unit); fillPath(c, '#fbc63e', 'M-60 -4 L60 -4 L58 3 L34 14 L16 3 L-24 3 L-42 13 L-60 3 Z'); c.restore(); }
      });
      c.restore();
      yy -= d.n > 1 ? p : 34 + (slices - 1) * 20;
    }
    c.save(); c.translate(sway(-yy), yy + 2); c.rotate(Math.sin(now * 0.004) * 0.03);
    c.fillStyle = crust; c.beginPath(); c.moveTo(-64, 6); c.bezierCurveTo(-68, -34, 68, -34, 64, 6); c.fill();
    c.fillStyle = '#fbeac4'; for (const [x, y] of [[-30, -10], [-8, -16], [14, -9], [34, -13]]) oval(c, x, y, 4, 2.4, 0.4);
    c.restore(); top = yy - 16;
  } else if (d.type === 'pizza') {
    stack((_, last) => {
      c.fillStyle = '#b87734'; oval(c, 0, -18, 92, 27); c.fillStyle = '#dc9f55'; oval(c, 0, -21, 92, 27); c.fillStyle = '#d8462e'; oval(c, 0, -23, 82, 21); c.fillStyle = '#fbd05a'; oval(c, 0, -24, 77, 18);
      c.fillStyle = '#fbd05a'; for (const [x, l] of [[-54, 16], [-12, 22], [38, 18]]) box(c, x - 6, -14, 12, Math.min(l, p + 6), 6);
      if (last) each((k, i) => (k === 'tomato' ? (() => { const x = ((i * 53) % 128) - 62, y = -28 - ((i * 7) % 12); c.fillStyle = '#d8301f'; oval(c, x, y, 13, 6); c.fillStyle = '#f2705c'; oval(c, x, y - 1, 9, 3.6); })()
        : drawFood(c, k, ((i * 53) % 128) - 62, -32 - ((i * 7) % 12), Math.sin(i * 1.7) * 0.5, 0.6)));
    });
    top = -26 - (N - 1) * p;
  } else if (d.type === 'hotdog') {
    stack(() => {
      c.fillStyle = '#b9793c'; box(c, -66, -42, 132, 30, 15); c.fillStyle = '#e8b56a'; box(c, -64, -44, 128, 20, 10);
      line(c, [[-64, -38], [64, -38]], '#a8442e', 19); line(c, [[-64, -40], [64, -40]], '#cf6a48', 14);
      line(c, Array.from({ length: 13 }, (_, i) => [-54 + i * 9, -41 + (i % 2 ? 4 : -4)]), '#fbd03c', 4.5);
      c.fillStyle = '#d99a50'; box(c, -64, -30, 128, 19, 10); c.fillStyle = '#f0c684'; box(c, -58, -28, 116, 5, 3);
    });
    top = -48 - (N - 1) * p;
  } else if (d.type === 'tacos') {
    stack(() => {
      for (const x of [-44, 0, 44]) {
        c.fillStyle = '#d9a441'; c.beginPath(); c.arc(x + 4, -12, 33, Math.PI, TAU); c.fill();
        c.fillStyle = '#7cc24a'; for (let i = 0; i < 6; i++) { const a = Math.PI + 0.35 + i * 0.49; dot(c, x + 2 + Math.cos(a) * 30, -14 + Math.sin(a) * 30, 6.5); }
        each((k, i) => { const a = Math.PI + 0.5 + ((i + 0.5) / d.tops.length) * 2.1; drawServed(c, k, x + 2 + Math.cos(a) * 29, -15 + Math.sin(a) * 30, i, 0.34); });
        c.fillStyle = '#f6cf6e'; c.beginPath(); c.arc(x, -10, 31, Math.PI, TAU); c.fill();
        c.fillStyle = '#e0ac48'; for (const [u, v] of [[-14, -18], [4, -28], [15, -17], [-2, -14]]) dot(c, x + u, v, 2.2);
      }
    });
    top = -46 - (N - 1) * p;
  } else if (d.type === 'sushi') {
    stack(() => {
      for (const [x, y] of [[-26, -34], [26, -34], [-52, -18], [0, -18], [52, -18]]) {
        c.fillStyle = '#1f4a38'; box(c, x - 23, y - 12, 46, 23, 7); oval(c, x, y - 11, 23, 10); c.fillStyle = '#fffdf4'; oval(c, x, y - 12, 19, 7.6);
        c.fillStyle = '#f58a6a'; oval(c, x, y - 12, 9, 4); c.fillStyle = '#fbc0a8'; oval(c, x - 2, y - 13, 4, 1.4);
      }
    });
    top = -52 - (N - 1) * p;
  } else if (d.type === 'shake') {
    stack((_, last) => {
      const col = d.tops.length ? d.sauce.map((v) => lerp(v, 255, 0.45)) : [255, 244, 222];
      if (last) { line(c, [[12, -70], [30, -128]], '#ffffff', 8); line(c, [[17, -86], [26, -115]], '#e0506e', 4); }
      c.fillStyle = rgb(col); c.beginPath(); c.moveTo(-37, -88); c.lineTo(37, -88); c.lineTo(25, -14); c.lineTo(-25, -14); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.45)'; oval(c, -20, -56, 5, 22, -0.13);
      c.strokeStyle = '#b8d8ea'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-39, -92); c.lineTo(-26, -12); c.lineTo(26, -12); c.lineTo(39, -92); c.stroke();
      c.fillStyle = '#ffffff'; for (const [x, y, r] of [[-22, -90, 14], [0, -94, 17], [22, -90, 14]]) dot(c, x, y, r);
      if (last) { c.fillStyle = '#ffffff'; dot(c, -2, -106, 12); each((k) => drawFood(c, k, -6, -120, 0, 0.62)); }
    });
    top = -112 - (N - 1) * p;
  } else if (d.type === 'cookies') {
    stack(() => {
      for (const [x, y] of [[-46, -16], [46, -16], [0, -18], [-24, -21 - Math.min(9, p * 0.4)], [24, -21 - Math.min(9, p * 0.4)]]) {
        c.fillStyle = '#a86c30'; oval(c, x, y + 4, 27, 9); c.fillStyle = '#d29a55'; oval(c, x, y, 27, 9);
        c.fillStyle = '#efd3a0'; for (const [u, v] of [[-14, 0], [-4, -4], [8, -3], [15, 2], [1, 3]]) oval(c, x + u, y + v, 3.6, 1.6, u);
        c.fillStyle = '#6e4424'; for (const [u, v] of [[-8, 2], [4, 0], [11, 4]]) oval(c, x + u, y + v, 2.4, 1.6);
      }
    });
    top = -34 - (N - 1) * p;
  } else if (d.type === 'bakedfish') {
    stack((_, last) => {
      c.fillStyle = '#c96f4a'; c.beginPath(); c.moveTo(-84, -30); c.lineTo(-70, -8); c.lineTo(70, -8); c.lineTo(84, -30); c.fill();
      c.fillStyle = '#e08a62'; oval(c, 0, -30, 85, 15); c.fillStyle = '#f6e6c4'; oval(c, 0, -30, 75, 11);
      c.save(); c.translate(0, -36); c.scale(1.9, 1.25); fillPath(c, '#c98a45', 'M12 0 L27 -13 L24 0 L27 13 Z'); c.fillStyle = '#e2ad66'; oval(c, -3, 0, 21, 12); c.fillStyle = '#f0c98c'; oval(c, -6, -4, 13, 4.5); c.strokeStyle = '#7a4a20'; c.lineWidth = 1.8; c.beginPath(); c.arc(-15, -2.5, 2.8, 0.2, 2.9); c.stroke(); c.restore();
      for (const x of [-8, 12, 32]) { c.fillStyle = '#f3dc3a'; oval(c, x, -42, 11, 7); c.fillStyle = '#fdf6b8'; oval(c, x, -42, 8, 4.8); line(c, [[x - 6, -42], [x + 6, -42]], '#f3dc3a', 1.4); }
      if (last) each((k, i) => { if (k !== 'lemon') drawFood(c, k, i % 2 ? 56 : -58, -36, 0, 0.6); });
    });
    top = -46 - (N - 1) * p;
  } else if (d.type === 'potatoes') {
    stack((_, last) => {
      for (const x of [-37, 37]) {
        c.fillStyle = '#a5743a'; oval(c, x, -24, 39, 19); c.fillStyle = '#c39052'; oval(c, x, -27, 37, 16); c.fillStyle = '#fbeeb9'; oval(c, x, -32, 29, 10);
        c.fillStyle = '#fbbf38'; oval(c, x, -35, 24, 8); for (const [u, l] of [[-15, 15], [2, 20], [16, 13]]) box(c, x + u - 5, -35, 10, l, 5);
      }
      if (last) each((k, i) => drawFood(c, k, i % 2 ? 37 : -37, -47, 0, 0.5));
    });
    top = -44 - (N - 1) * p;
  } else if (d.type === 'pie') {
    stack((_, last) => {
      c.fillStyle = '#9aa7bb'; c.beginPath(); c.moveTo(-80, -30); c.lineTo(-62, -8); c.lineTo(62, -8); c.lineTo(80, -30); c.fill();
      c.fillStyle = '#c4843e'; oval(c, 0, -30, 86, 20); for (let i = -7; i <= 7; i++) dot(c, i * 11.6, -28 + 13 * Math.sqrt(1 - (i / 7.6) ** 2), 7);
      c.fillStyle = '#e0a55a'; oval(c, 0, -33, 82, 17);
      if (!last) return;
      c.fillStyle = rgb(d.sauce); c.beginPath(); c.ellipse(0, -35, 71, 24, 0, Math.PI, TAU); c.fill(); oval(c, 0, -35, 71, 12);
      // a lattice, with the fruit showing through
      c.save(); c.beginPath(); c.ellipse(0, -35, 72, 25, 0, Math.PI, TAU); c.ellipse(0, -35, 72, 13, 0, 0, Math.PI); c.clip();
      for (let i = -4; i <= 4; i++) { line(c, [[i * 22 - 26, -10], [i * 22 + 26, -64]], '#e8b46c', 8); line(c, [[i * 22 + 26, -10], [i * 22 - 26, -64]], '#d99a50', 8); }
      c.restore();
      each((k) => drawFood(c, k, 0, -62, 0, 0.62));
    });
    top = -62 - (N - 1) * p;
  } else if (d.type === 'cake') {
    const tiers = d.n > 1 ? N : 2, h = d.n > 1 ? p : 36, all = d.n > 1 ? d.n : 2;
    let y = -12, w = 74;
    for (let i = 0; i < tiers; i++) {
      w = d.n > 1 ? lerp(76, 44, i / Math.max(4, all - 1)) : 74 - i * 19;
      const x0 = sway(-y - 12), ic = Math.min(15, h * 0.42);
      const dark = d.id === 'chococake';
      c.fillStyle = dark ? '#a56a42' : '#e8b878'; box(c, x0 - w, y - h, w * 2, h, 6);
      c.fillStyle = rgb(d.sauce.map((v) => lerp(v, 255, dark ? 0 : 0.35)));
      box(c, x0 - w - 2, y - h - ic * 0.33, w * 2 + 4, ic, ic * 0.46);
      if (h > 12) for (let x = -w + 9; x < w - 4; x += 19) box(c, x0 + x - 5, y - h, 11, ic + 2 + ((Math.round(x) * 7 + 700) % 5), 5);
      y -= h;
    }
    const x0 = sway(-y - 12);
    each((k, i) => drawFood(c, k, x0 + lerp(-w + 12, w - 12, i / (d.tops.length - 1)), y - 13 - (i % 2) * 7, Math.sin(i * 5) * 0.4, 0.62));
    line(c, [[x0, y - 14], [x0, y - 44]], '#58b4e8', 6); c.fillStyle = '#ffb02e'; oval(c, x0, y - 54, 5, 9 + Math.sin(now * 0.02)); c.fillStyle = '#fff2b0'; oval(c, x0, y - 52, 2.4, 5);
    top = y - 14;
  } else if (d.type === 'pancakes') {
    const q = p / 4;
    stack((_, last) => {
      for (let i = 0; i < 4; i++) { const y = -18 - i * (d.n > 1 ? q : 13); c.fillStyle = '#b9793c'; oval(c, i % 2 ? 3 : -3, y, 68, 13); c.fillStyle = '#edbb72'; oval(c, i % 2 ? 3 : -3, y - 4, 66, 11); }
      if (!last) return;
      c.save(); c.translate(0, d.n > 1 ? (13 - q) * 3 : 0);
      c.fillStyle = '#a4581c'; oval(c, 0, -63, 46, 7); for (const [x, l] of [[-38, 26], [-6, 36], [32, 20]]) box(c, x - 5, -64, 10, l, 5);
      c.fillStyle = '#ffe88a'; box(c, -10, -74, 20, 11, 3);
      each((k, i) => drawFood(c, k, ((i * 37) % 84) - 40, -76 - (i % 2) * 6, Math.sin(i * 3) * 0.4, 0.55));
      c.restore();
    });
    top = -66 - (N - 1) * p;
  } else if (d.type === 'omelet') {
    stack((_, last) => {
      c.fillStyle = '#e0a92c'; c.beginPath(); c.ellipse(0, -14, 76, 40, 0, Math.PI, TAU); c.fill(); oval(c, 0, -14, 76, 8);
      c.fillStyle = '#fbd65e'; c.beginPath(); c.ellipse(0, -18, 71, 35, 0, Math.PI, TAU); c.fill();
      c.fillStyle = '#e9b83c'; oval(c, -26, -34, 11, 4, -0.3); oval(c, 20, -40, 14, 4, 0.2);
      c.fillStyle = '#ffa62e'; for (const [x, l] of [[-44, 12], [-8, 15], [36, 11]]) box(c, x, -17, 13, Math.min(l, p), 5);
      if (last) each((k, i) => drawFood(c, k, ((i * 47) % 100) - 40, -50 - (i % 2) * 8, Math.sin(i * 3) * 0.3, 0.6));
    });
    top = -48 - (N - 1) * p;
  } else if (d.type === 'plate') {
    // a heap of whatever it is: 60 at most are drawn
    const all = d.heap.flatMap(({ k, n }) => { const q = Math.ceil(n * partLeft(left, k) - 1e-6); return Array.from({ length: q }, () => k); });
    const seen = Math.min(60, all.length), few = seen <= 3;
    const s = few ? Math.min(1.5, 4 / Math.max(1, seen)) : Math.max(0.62, 1.05 - seen * 0.012), H = heapTall(all.length);
    for (let i = seen - 1; i >= 0; i--) {
      const k = all[Math.floor((i * all.length) / seen + (i % 3) * all.length / 3) % all.length];
      if (few) { drawServed(c, all[i], seen < 2 ? 0 : lerp(-52, 52, i / (seen - 1)), -36 - (i % 2) * 5, 0, s); continue; }
      const q = 1 - Math.sqrt(1 - (i + 0.5) / seen), u = ((i * 0.618) % 1) * 2 - 1;
      drawServed(c, k, u * (70 * (1 - q) ** 0.7 + 6) + sway(q * H), -26 - q * H, Math.sin(i * 5) * 0.5, s);
    }
    top = !seen ? -15 : few ? -34 : -36 - H;
  } else {
    // sundae: one more scoop on every scoop
    const rows = d.n > 1 ? Math.max(2, Math.round((N * 4) / 2.5)) : 2, q = d.n > 1 ? (p * 2.5) / 4 : 26;
    const COLS = ['#f9b9cf', '#fdf0cf', '#a9714b', '#bfe6b8'];
    let y = -60;
    for (let i = 0; i < rows; i++) {
      const wide = i % 2 === 0; y = -58 - i * Math.max(q, 1) * (rows > 2 ? 1 : 30 / 26);
      (wide ? [-32, 32, 0] : [-16, 16]).forEach((x, j) => { c.fillStyle = COLS[(i * 3 + j) % 4]; dot(c, x + sway(-y), y - (wide && j === 2 ? 4 : 0), 27); });
    }
    const ty = y - 24, tx = sway(-ty);
    c.fillStyle = rgb(d.sauce); oval(c, tx, ty, 26, 9); for (const [x, l] of [[-17, 18], [0, 26], [16, 15]]) box(c, tx + x - 5, ty, 10, l, 5);
    each((k, i) => drawFood(c, k, tx + ((i * 43) % 92) - 45, ty - 8 + Math.abs(((i * 43) % 92) - 45) * 0.75, Math.sin(i * 1.2) * 0.4, 0.66));
    c.fillStyle = 'rgba(150,205,235,0.9)'; c.beginPath(); c.moveTo(-66, -56); c.quadraticCurveTo(-50, -12, 0, -12); c.quadraticCurveTo(50, -12, 66, -56); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; oval(c, -40, -40, 4, 11, -0.4);
    top = ty;
  }
  c.restore();
  // Silly things last, so they are on top: a heap of their own if there are many.
  const odd = d.odds.flatMap(({ k, n }) => Array.from({ length: Math.ceil(Math.min(n, Math.ceil(40 / d.odds.length)) * partLeft(left, k) - 1e-6) }, () => k));
  const s = odd.length > 8 ? 0.62 : 0.85, tx = sway(-top);
  for (let i = odd.length - 1; i >= 0; i--) {
    const k = odd[(i * 7) % odd.length === 0 && odd.length % 7 === 0 ? i : (i * 7) % odd.length];
    if (odd.length <= 5) { drawFood(c, odd[i], tx + (odd.length < 2 ? 0 : lerp(-44, 44, i / (odd.length - 1))), top - 14 - (i % 2) * 6, Math.sin(i * 3) * 0.4, 0.85); continue; }
    const q = 1 - Math.sqrt(1 - (i + 0.5) / odd.length), u = ((i * 0.618) % 1) * 2 - 1;
    drawFood(c, k, tx + u * (58 * (1 - q) ** 0.7 + 5), top - 12 - q * heapTall(odd.length) * 0.8, Math.sin(i * 5) * 0.6, s);
  }
  if (!d.held && d.rest.length) crumbs();
}

// What is in the frying pan. a: how far it has turned over. sides: how brown each side is.
const FRIED = {
  pancakes: { w: 50, h: 11, raw: [252, 236, 196], done: [216, 150, 78] }, omelet: { w: 55, h: 12, raw: [255, 230, 120], done: [240, 178, 58] },
  sandwich: { w: 38, h: 13, raw: [250, 226, 180], done: [204, 138, 70] }, burger: { w: 35, h: 13, raw: [214, 122, 108], done: [122, 74, 50] },
  tacos: { w: 46, h: 9, raw: [250, 232, 184], done: [224, 174, 98] }, hotdog: { w: 44, h: 9, raw: [232, 146, 126], done: [178, 84, 54] },
};
function drawFry(c, id, sides, a, i = 0, grow = 1) {
  if (id === 'friedrice') {
    const brown = sides[1];
    if (i % 6 === 1) { c.fillStyle = '#f08c32'; box(c, -5, -4, 10, 8, 2); } else if (i % 6 === 3) { c.fillStyle = '#ffd84a'; oval(c, 0, 0, 9, 6, a); } else if (i % 6 === 5) { c.fillStyle = '#6cb648'; dot(c, 0, 0, 4.5); } else for (const [x, y] of [[-6, 0], [2, -4], [6, 3], [-1, 5]]) { c.fillStyle = rgb([lerp(255, 236, brown), lerp(253, 206, brown), lerp(244, 150, brown)]); oval(c, x, y, 5.5, 3, a + x); }
    return;
  }
  const f = FRIED[id] || FRIED.pancakes, up = Math.cos(a) > 0 ? 1 : 0, tilt = Math.abs(Math.sin(a));
  const col = [0, 1, 2].map((q) => lerp(f.raw[q], f.done[q], sides[up])), w = f.w * grow, h = (f.h + tilt * w * 0.62) * grow;
  if (id === 'hotdog') { c.save(); c.translate(0, (i % 3) * 7 - 6); c.rotate(a); line(c, [[-w + 8, 0], [w - 8, 0]], rgb(col.map((v) => v * 0.8)), 19); line(c, [[-w + 8, -2], [w - 8, -2]], rgb(col), 14); c.restore(); return; }
  c.fillStyle = rgb(col.map((v) => v * 0.8)); oval(c, 0, 5 * (1 - tilt), w, h);
  c.fillStyle = rgb(col); oval(c, 0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.2)'; oval(c, -w * 0.3, -h * 0.35, w * 0.36, h * 0.25);
  if (id === 'omelet') { c.fillStyle = '#ffb347'; oval(c, 12, h * 0.2, 9, h * 0.22); oval(c, -16, h * 0.3, 7, h * 0.18); }
  if (id === 'sandwich' || id === 'tacos') { c.fillStyle = rgb(f.done.map((v) => v * 0.86)); for (const [x, y] of [[-14, 0.1], [6, -0.2], [18, 0.3], [-4, 0.45]]) oval(c, x, y * h, 5, h * 0.12); }
}

// One of what is baked, by itself, about 26 across. heat: as below.
function drawBaked(c, d, x, y, a, s, heat) {
  const brown = [0, 1, 2].map((i) => lerp([250, 232, 196][i], [214, 146, 70][i], heat)), dark = rgb(brown.map((v) => v * 0.8));
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  if (d.type === 'bakedfish' || d.type === 'potatoes') {
    drawFood(c, d.type === 'bakedfish' ? 'fish' : 'potato', 0, 0, 0, 0.72);
    if (d.type === 'potatoes') { c.fillStyle = 'rgba(251,191,56,' + heat.toFixed(2) + ')'; oval(c, 0, -5, 9, 4); } else { c.fillStyle = 'rgba(190,110,40,' + (heat * 0.4).toFixed(3) + ')'; oval(c, 0, 0, 15, 7); }
  } else if (d.type === 'cookies') {
    c.fillStyle = dark; oval(c, 0, 2, 13, 12.5); c.fillStyle = rgb(brown); dot(c, 0, 0, 12.5);
    c.fillStyle = '#6e4424'; for (const [u, v] of [[-5, -4], [4, -6], [6, 3], [-3, 5], [0, -1]]) dot(c, u, v, 1.9);
  } else if (d.type === 'pizza') {
    c.fillStyle = dark; oval(c, 0, 2, 15, 13); c.fillStyle = rgb(brown); oval(c, 0, 0, 15, 13); c.fillStyle = '#d8462e'; oval(c, 0, 0, 12, 10); c.fillStyle = '#fbd05a'; oval(c, 0, 0, 10.5, 8.6);
    c.fillStyle = '#d8301f'; for (const [u, v] of [[-5, -2], [4, -3], [1, 4]]) dot(c, u, v, 2.4);
  } else {
    // a little cake or pie in its tin
    c.fillStyle = '#8791a3'; c.beginPath(); c.moveTo(-13, 0); c.lineTo(-9, 11); c.lineTo(9, 11); c.lineTo(13, 0); c.fill();
    c.fillStyle = rgb(brown); c.beginPath(); c.ellipse(0, 0.5, 14, d.type === 'pie' ? 7 : 12, 0, Math.PI, TAU); c.fill();
    c.fillStyle = rgb(d.sauce); if (d.type === 'pie') for (const u of [-6, 0, 6]) oval(c, u, -3, 1.6, 2.4, 0.4); else dot(c, 0, -11, 3.4);
  }
  c.restore();
}

// What is in the oven, seen through the window. heat: 0 raw .. 1 baked.
function drawBaking(c, d, heat, now, bounce) {
  const shelves = Math.min(3, d.n), low = d.type !== 'cake', flat = d.type === 'cookies';
  const brown = [0, 1, 2].map((i) => lerp([250, 232, 196][i], [214, 146, 70][i], heat));
  for (let i = 0; i < shelves; i++) {
    c.save();
    c.translate((i - (shelves - 1) / 2) * (shelves > 1 ? 60 : 0), 0); c.scale(shelves > 1 ? 0.62 : 1, (shelves > 1 ? 0.8 : 1) * (1 + bounce * 0.12));
    if (d.r.whole) {
      // it goes in as it is, and browns
      c.fillStyle = '#c96f4a'; c.beginPath(); c.moveTo(-66, -17); c.lineTo(-56, 0); c.lineTo(56, 0); c.lineTo(66, -17); c.fill(); c.fillStyle = '#e08a62'; oval(c, 0, -17, 66, 8);
      if (d.type === 'bakedfish') { c.save(); c.translate(0, -23); c.scale(1.7, 1.05); DRAW_FOOD.fish(c); c.restore(); c.fillStyle = '#f3dc3a'; for (const x of [-20, 2, 22]) oval(c, x, -28, 8, 4.5); } else for (const x of [-36, 0, 36]) { drawFood(c, 'potato', x, -24, 0, 0.85); c.fillStyle = 'rgba(251,191,56,' + heat.toFixed(2) + ')'; oval(c, x, -31, 13, 5); }
      c.fillStyle = 'rgba(190,110,40,' + (heat * 0.28).toFixed(3) + ')'; oval(c, 0, -22, 56, 13);
    } else if (flat) {
      // balls of dough go flat
      c.fillStyle = '#8791a3'; oval(c, 0, -3, 68, 7);
      for (const x of [-44, -15, 15, 44]) { c.fillStyle = rgb(brown.map((v) => v * 0.8)); oval(c, x, -7, 9 + heat * 6, 9 - heat * 4); c.fillStyle = rgb(brown); oval(c, x, -9, 9 + heat * 6, 8 - heat * 4); c.fillStyle = '#6e4424'; for (const u of [-4, 3]) dot(c, x + u, -10 + (u > 0 ? 2 : 0), 1.5); }
    } else if (d.type === 'pizza') {
      c.fillStyle = '#8791a3'; oval(c, 0, -3, 68, 8);
      c.fillStyle = rgb(brown); oval(c, 0, -8 - heat * 3, 62, 11 + heat * 3); c.fillStyle = '#d8462e'; oval(c, 0, -11 - heat * 4, 54, 8 + heat); c.fillStyle = '#fbd05a'; oval(c, 0, -12 - heat * 4, 50, 6.5 + heat);
      c.fillStyle = '#d8301f'; for (const x of [-32, -10, 14, 35]) oval(c, x, -13 - heat * 4 + (x % 3), 8, 3);
      // the cheese bubbles
      for (let j = 0; j < 6; j++) { const q = (now * 0.0012 + j * 0.37) % 1; c.globalAlpha = heat * (1 - q); c.fillStyle = '#ffe9a8'; dot(c, ((j * 41) % 90) - 45, -13 - heat * 4, 1 + q * 5); } c.globalAlpha = 1;
    } else {
      // it rises
      const up = heat * (low ? 15 : 27);
      c.fillStyle = low ? '#8791a3' : '#77839a';
      c.beginPath(); c.moveTo(-50, low ? -17 : -22); c.lineTo(-42, 0); c.lineTo(42, 0); c.lineTo(50, low ? -17 : -22); c.fill();
      c.fillStyle = rgb(brown); c.beginPath(); c.moveTo(-50, low ? -16 : -21); c.bezierCurveTo(-52, (low ? -19 : -24) - up * 1.3, 52, (low ? -19 : -24) - up * 1.3, 50, low ? -16 : -21); c.quadraticCurveTo(0, low ? -11 : -16, -50, low ? -16 : -21); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; oval(c, -18, (low ? -18 : -24) - up * 0.75, 12, 2.5, -0.15);
      if (low) for (const x of [-20, 0, 20]) line(c, [[x - 3, -17 - up * 0.72], [x + 3, -14 - up * 0.5]], rgb(d.sauce), 3);
    }
    c.restore();
  }
}

const DEBUG = [
  ['+8 food', (a) => a.add(8)],
  ['+30 food', (a) => a.add(30)],
  ['+100 food', (a) => a.add(100)],
  ['+guest egg', (a) => a.egg()],
  ...SILLY_KINDS.map((k) => ['+' + k, (a) => a.only(k)]),
  ...RECIPES.map((r) => [r.id, (a) => a.recipe(r.id)]),
  ['Next', (a) => a.next()],
  ['Reset', (a) => a.reset()],
];

export default function SillySupper() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const readoutRef = useRef(null);
  const [showDebug, setShowDebug] = useState(false);
  const [voiceName, setVoiceName] = useState('');

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    const engine = Engine.create();
    engine.positionIterations = 8;
    const { world } = engine;
    const SHOPPING = 2, BASKET = 4, GROUND = 8, RAIL = 16, TALL = 32, TABLE = 64;
    const solid = (x0, y0, x1, y1, category) => Bodies.rectangle(
      (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0,
      { isStatic: true, friction: 0.5, collisionFilter: { category } },
    );
    Composite.add(world, [
      solid(-400, FLOOR, VW + 400, FLOOR + 200, GROUND),
      solid(CL - WALL, CT, CL, CB + WALL, BASKET),
      solid(CR, CT, CR + WALL, CB + WALL, BASKET),
      solid(CL - WALL, CB, CR + WALL, CB + WALL * 1.5, BASKET),
      // the walls nobody can see
      solid(CL - 80, CT - GUARD, CL - 4, CT, RAIL), solid(CR + 4, CT - GUARD, CR + 80, CT, RAIL),
      solid(CL - 80, -900, CL - 4, CT - GUARD, TALL), solid(CR + 4, -900, CR + 80, CT - GUARD, TALL),
      // The dinner table. The kitchen is drawn CART_DX to the side of where it is here.
      solid(540 - CART_DX, 450, 956 - CART_DX, 500, TABLE),
      solid(470 - CART_DX, -900, 550 - CART_DX, 500, TABLE), solid(946 - CART_DX, -900, 1026 - CART_DX, 500, TABLE),
    ]);
    // and three heads for it to bounce off
    const heads = [0, 1, 2].map(() => Bodies.circle(0, 2000, 21, { isStatic: true, restitution: 0.5, collisionFilter: { category: TABLE } }));
    Composite.add(world, heads);

    // --- state -------------------------------------------------------------
    const S = {
      phase: 'shop', since: 0, t: 0, next: null, nextAt: 0, fade: 0,
      soon: [], gag: null, gagAt: -1e9, gags: [], deckOf: [], tummy: {}, came: false, spare: [],
      scroll: 0, stock: [], loose: [], duckFat: 0, duckBite: -1e9, fed: 0, sheepHop: 0,
      queue: [], poured: 0, pours: 0, thudAt: 0, cartX: 0, gulps: [], extra: 0, gulpAt: 0, had: [], deck: [],
      hops: [], pot: [], counted: 0, lastHop: 0, heat: 0, stir: 0, lid: null,
      eggs: [], hatchAt: 0, count: 0, countAt: 0, guests: [], dish: null, bites: [], biteN: 0,
      puffs: [], rings: [], word: null, num: null, wordAt: -1e9, wordMs: 0, shake: 0,
      cooking: null, makes: 0, order: [], turns: [], leave: null, foot: 0,
      push: 0, moaned: false, duckLook: 0, gas: 0, landed: 0,
      bake: false, how: 'pot', jumps: [], sides: [0, 0], thrown: [], threw: -1e9, flipAt: 0, jerk: 0, whirr: 0, pop: 0, tapped: -1e9, quick: 0, sink: 0, slip: 0, floor: [], snack: null, door: 0, trayAt: 0, bounce: 0, shut: false,
      left: {}, seen: {}, built: 0, tall: false, burped: false, finished: false,
      z: 1, cx: VW / 2, cy: VH / 2,
      spilt: 0, movedAt: 0, rainbowTill: 0, low: false, tell: false, cues: [], hold: 0, slow: 0, sours: 0, spits: [], shares: null, swap: null, replan: 0, replanFrom: 0, shower: null, cloud: 0, rainbow: 0, dark: 0, caught: [], quietAt: 0, chat: 0,
      lines: [], line: null, voiced: false, lastPick: 0, suppers: 0, log: [], rescued: 0, heard: [], pressed: -1e9, presses: 0,
    };
    let nextId = 1;

    // One voice, one line at a time, and every line is let finish. What is said
    // is what is written. Phases wait on talking() before they move on.
    //   name: shopping; only the newest few wait.   plan: only the newest waits.
    //   soft: chatter from a tap, only if there is nothing else to say.
    //   count: the number on the screen goes up as each one lands.
    //   now: a remark on what just happened. If it cannot be made soon it is not made.
    //   cut: breaks off whatever is being said.
    //   keep: is said even if nothing moves and the scene has changed: the names of the
    //   dinners, good night. (So is count.) Everything else is dropped by then.
    //   tag: which plate it is about, which nods while it is named.
    function say(text, type = 'line', num = null, tag = null) {
      if (type === 'soft' && talking()) return;
      if (type === 'cut') { S.lines = []; S.line = null; }
      if (type === 'plan') S.lines = S.lines.filter((q) => q.type !== 'plan');
      S.lines.push({ text, type, num, tag, at: S.t });
      const waiting = S.lines.filter((q) => q.type === 'name');
      if (waiting.length > NAMES_WAIT) S.lines.splice(S.lines.indexOf(waiting[0]), 1);
    }
    const KEEP = new Set(['count', 'keep']);
    // Is anything going on that somebody could be talking about?
    const moving = () => !!(S.gag || S.hops.length || S.queue.length || S.swap || S.gulps.length || S.spits.length || S.thrown.length || S.floor.length || S.soon.length
      || S.bites.some((b) => b.q < 1) || S.loose.some((f) => f.body.speed > 1.2) || S.guests.some((g) => g.y < SEATS.y || g.does));
    // Out with everything that waits, and with the notes still to come.
    function forget() { S.lines = S.lines.filter((q) => KEEP.has(q.type)); cutShort(); }
    // After a gap: nothing that belonged to the time before it is said or heard any more.
    function caughtUp() {
      forget();
      const l = S.line;
      if (l && !KEEP.has(l.type)) { l.ended = true; l.at = -1e9; try { window.speechSynthesis.cancel(); } catch (e) { /* no voice */ } }
      S.hold = 0;
    }
    const talking = () => S.line !== null || S.lines.length > 0 || S.cues.length > 0;
    // What has to wait for the voice to finish: the noise comes after the words, not
    // under them, and the next words after the noise (hold).
    const cue = (f, ms = 0) => S.cues.push({ f, at: S.t + ms });
    const holdVoice = (ms) => { S.hold = Math.max(S.hold, S.t + ms); };
    function flushVoice(now) {
      const l = S.line;
      if (l) {
        const age = now - l.at;
        if (!l.ended && !l.started && age > VOICE_LATE_MS && nextVoice(l)) return;
        // still not begun, and what it is about is over
        if (!l.ended && l.started === false && age > 2 * LATE_MS && !KEEP.has(l.type) && now - S.movedAt > STILL_MS) { l.ended = true; l.at = -1e9; try { window.speechSynthesis.cancel(); } catch (e) { /* no voice */ } return; }
        if (age < lineMin(l.text) || (!l.ended && age < lineMax(l.text))) return;
        if (l.type === 'count' && S.hops.length) return; // still counting them in
        S.line = null; S.quietAt = now; S.wordMs = now - S.wordAt + 700;
      }
      if (moving()) S.movedAt = now;
      const still = now - S.movedAt > STILL_MS;
      S.lines = S.lines.filter((q) => KEEP.has(q.type) || now - q.at < (q.type === 'now' ? LATE_MS : still ? 2 * LATE_MS : 5000));
      if (now < S.hold) return;
      if (S.lines.length) speak(S.lines.shift(), now);
      else if (S.cues.length && now >= S.cues[0].at) S.cues.shift().f(now);
    }
    function speak({ text, num, type, tag }, now) {
      const l = { text, num, type, tag, at: now, ended: true };
      if (tag) { nod = { tag, at: now }; pop(0.9); }
      const unfinished = S.line && !S.line.ended;
      S.line = l;
      S.word = text; S.low = !!S.shower; S.num = type === 'count' ? S.landed || null : num; S.wordAt = now; S.wordMs = Infinity;
      S.heard.push(text); if (S.heard.length > 200) S.heard.shift();
      const ss = window.speechSynthesis;
      if (!ss || !actx) return;
      try {
        // only when there is something to cut off: a restart can get swallowed
        if (unfinished || ss.speaking) ss.cancel();
        const u = new SpeechSynthesisUtterance(text.replace(/’/g, "'"));
        const v = bestVoice();
        if (v) u.voice = v;
        // unhurried and near its own pitch: they are repeating it
        // (quicker when there is a lot to get through)
        u.lang = 'en-US'; u.pitch = 1.08; u.rate = S.lines.length > 1 || now - S.pressed < 5000 || (S.phase === 'unload' && S.order.length > 40) ? 1.08 : 0.92;
        l.voice = v; l.started = false;
        u.onstart = () => { S.voiced = true; l.started = true; tooSlow(l, performance.now() - l.at); };
        u.onend = () => { l.ended = true; };
        // offline, say: the same line again in a voice that is on the device
        u.onerror = (e) => { if (S.line !== l || l.started || /interrupted|canceled|not-allowed/.test(e.error) || !nextVoice(l)) l.ended = true; };
        l.ended = false; l.u = u;
        ss.speak(u);
      } catch (e) { l.ended = true; /* speech is a nice-to-have */ }
    }
    // A voice from the network did not answer: go on with another one, from this
    // line on. False if there is no other to try.
    function nextVoice(l) {
      if (!l.voice || l.voice.localService !== false) return false;
      for (const v of voices()) if (v.localService === false) badVoices.add(v.name); // offline: none of them will
      window.speechSynthesis.cancel();
      speak(l, S.t);
      return true;
    }
    // One that answers, but late every time, leaves everything it says behind the
    // picture. Another good one on the device is better.
    function tooSlow(l, ms) {
      S.slow = ms > VOICE_SLOW_MS ? S.slow + 1 : 0;
      if (S.slow < 3 || !l.voice || l.voice.localService !== false || !voices().some((v) => v.localService !== false && scoreOf(v) >= 4)) return;
      S.slow = 0;
      for (const v of voices()) if (v.localService === false) badVoices.add(v.name);
    }
    // The first touch: whatever was being said was said in silence.
    function wake() {
      const before = actx;
      unlockAudio();
      if (!before && actx && S.line) speak(S.line, S.t);
    }
    function puff(x, y, vx, vy, c, r, grow = 0.2, fade = 0.02, g = 0) {
      if (S.puffs.length < 360) S.puffs.push({ x, y, vx, vy, c, r, grow, fade, g, life: 1 });
    }
    function setPhase(p, now) {
      // what was still to be said about the last scene is not said in this one
      if (p !== S.phase) forget();
      S.phase = p; S.since = now; S.log.push([p, Math.round(now)]);
      if (S.log.length > 200) S.log.shift();
    }
    // through a short fade
    function goTo(fn, now) { if (!S.next) { S.next = fn; S.nextAt = now + FADE_MS; } }

    // --- the shop ----------------------------------------------------------
    function openShop(now) {
      clearLoose();
      const slots = [];
      for (let x = 300; x < SHOP_LEN + 520; x += SLOT) for (const row of [0, 1]) slots.push({ x: x + row * SLOT * 0.5, row });
      // spread along the shop: silly things, and the eggs that hatch (if any)
      const spread = (n, off) => Array.from({ length: n }, (_, i) => Math.round(((i + off) / n) * (slots.length - 7)) + 2);
      const eggs = shuffle(EGG_KINDS).slice(0, EGGS), eggAt = spread(EGGS, 0.2);
      const odd = [...shuffle(SILLY_KINDS), ...shuffle(SILLY_KINDS)].slice(0, SILLY), oddAt = spread(SILLY, 0.6);
      // What a recipe needs stands together, so that tapping things next to each
      // other makes a real dinner.
      const food = shuffle(RECIPES).slice(0, DINNERS).flatMap((r) => {
        const got = [];
        for (const alt of r.needs) got.push(shuffle(alt.filter((q) => !got.includes(q)))[0]);
        return got;
      });
      let more = [];
      S.stock = slots.map((s, i) => {
        const e = eggAt.indexOf(i), o = oddAt.indexOf(i);
        if (!more.length) more = shuffle([...SIDES, 'lemon']);
        const kind = e >= 0 ? eggs[e] : o >= 0 ? odd[o] : food.length ? food.shift() : more.pop();
        return { id: nextId++, x: s.x, row: s.row, egg: e >= 0, kind, wob: 0 };
      });
      Object.assign(S, {
        soon: [], gag: null, tummy: {}, came: false, spare: [],
        scroll: 0, duckFat: 0, fed: 0, cartX: 0, gulps: [], extra: 0, gulpAt: 0, hops: [], pot: [], counted: 0, heat: 0, eggs: [], guests: [],
        dish: null, bites: [], biteN: 0, puffs: [], lid: null, stir: 0, count: 0,
        lastPick: now, cooking: null, makes: 0, turns: [], leave: null, foot: 0,
        push: 0, moaned: false, duckLook: 0, gas: 0, landed: 0,
        bake: false, how: 'pot', jumps: [], sides: [0, 0], thrown: [], threw: -1e9, flipAt: 0, jerk: 0, whirr: 0, pop: 0, tapped: -1e9, quick: 0, sink: 0, slip: 0, floor: [], snack: null, door: 0, trayAt: 0, bounce: 0, shut: false,
        left: {}, seen: {}, built: 0, tall: false, burped: false, finished: false,
        spilt: 0, tell: false, cues: [], hold: 0, sours: 0, spits: [], shares: null, swap: null, replan: 0, replanFrom: 0, shower: null, cloud: 0, rainbow: 0, dark: 0, caught: [],
      });
      S.z = 1; S.cx = VW / 2; S.cy = VH / 2;
      setPhase('shop', now);
      say(phrase(S.suppers ? 'again' : 'open')); doorbell();
    }
    function clearLoose() { for (const f of S.loose) Composite.remove(world, f.body); S.loose = []; }
    const shelfAt = (q) => [q.x - S.scroll, SHELVES[q.row] - 23];

    function toBody(kind, egg, x, y) {
      const opts = {
        friction: 0.45, frictionStatic: 0.7, frictionAir: 0.002, restitution: 0.22, density: 0.001,
        collisionFilter: { category: SHOPPING, mask: SHOPPING | BASKET | GROUND },
      };
      const b = !egg && FOODS[kind].box;
      const body = b ? Bodies.rectangle(x, y, b[0], b[1], { ...opts, chamfer: { radius: 7 } }) : Bodies.circle(x, y, egg ? 20 : 18, opts);
      const f = { id: nextId++, kind, egg, body, spilt: false, landed: false, railed: false, at: S.t };
      S.loose.push(f);
      Composite.add(world, body);
      return f;
    }
    function pick(q, now) {
      const [x, y] = shelfAt(q);
      S.stock.splice(S.stock.indexOf(q), 1);
      const f = toBody(q.kind, q.egg, x, y);
      f.thrown = true;
      // thrown so that it comes down in the cart
      const dx = CX + rand(-42, 42) - x, dy = CT - 22 - y;
      Body.setVelocity(f.body, { x: dx / FLY_STEPS, y: dy / FLY_STEPS - 0.5 * GRAV * FLY_STEPS });
      Body.setAngularVelocity(f.body, rand(-0.12, 0.12));
      S.lastPick = now;
      say(q.egg ? cap(HATCH[q.kind].egg) + '!' : naming(q.kind), 'name');
      plan();
      pop(rand(0.9, 1.3));
      for (let i = 0; i < 5; i++) puff(x, y + 10, rand(-1.6, 1.6), rand(-1.4, 0.4), '#ffffff', rand(3, 6));
    }

    // A red tomato! Another red tomato! Now we have three red tomatoes!
    function naming(k) {
      const n = groceries().filter((q) => q === k).length, f = FOODS[k];
      if (n < 2) return phrase(f.silly ? 'odd' : 'pick', { a: withArticle(k) });
      if (f.silly) return phrase('oddAgain', { n: counted(k, n) });
      return n === 2 ? (f.some ? 'More ' : 'Another ') + f.say + '!' : phrase('tally', { n: counted(k, n) });
    }
    const softThud = (now) => { if (now - S.thudAt > 55) { S.thudAt = now; thud(); } };
    const unloose = (f) => { Composite.remove(world, f.body); S.loose.splice(S.loose.indexOf(f), 1); };
    // At the end, whatever is added lands on the dinner table.
    // (while it cooks too, once the cart has been back with more: the pot is full)
    const atTable = () => (S.came && (S.phase === 'mix' || S.phase === 'cook')) || S.phase === 'count' || S.phase === 'reveal' || S.phase === 'eat' || S.phase === 'rest';
    // What has been added comes down one after another, as fast as there is room for
    // it. A pile that reaches the ceiling has the rest of it waiting above.
    function pour(now) {
      const shopping = S.phase === 'shop', table = atTable();
      if (!S.queue.length || S.loose.length >= CROWD || (S.phase === 'unload' && S.cartX < 0)) return;
      const full = shopping && S.loose.some((f) => !f.spilt && f.body.speed < 3 && f.body.position.y > 0 && f.body.position.y < CT - GUARD + 40);
      // (a few at the table come one by one, to be caught)
      if (now - S.poured < (full ? DRIBBLE_MS : table ? Math.max(POUR_MS, SHOWER_MS - 4 * S.queue.length) : POUR_MS)) return;
      const x = table ? rand(575, 920) - CART_DX : rand(CL + 18, CR - 18), y = table ? S.cy - VH / 2 / S.z + POUR_Y : POUR_Y;
      if (S.loose.some((f) => Math.hypot(f.body.position.x - x, f.body.position.y - y) < 40)) return;
      const { kind, egg } = S.queue.shift(), f = toBody(kind, egg, x, y);
      S.poured = now; S.pours++;
      f.railed = true; f.leak = S.phase === 'unload' && S.pours % LEAK === 0;
      f.body.collisionFilter.mask = SHOPPING | (table ? TABLE : BASKET | (shopping ? GROUND | RAIL : f.leak ? 0 : RAIL | TALL));
      Body.setVelocity(f.body, { x: rand(-0.6, 0.6), y: 7 });
      Body.setAngularVelocity(f.body, rand(-0.1, 0.1));
    }
    const inCart = () => S.loose.filter((f) => !f.spilt);
    const groceries = () => inCart().filter((f) => !f.egg).map((f) => f.kind);
    // Safely in the cart: what was thrown there on purpose, and what has come to rest.
    const sure = () => inCart().filter((f) => !f.egg && (f.thrown || f.landed)).map((f) => f.kind);
    // Says so when the cart has turned into a dinner, into a different one, or is
    // enough for one more.
    function plan() {
      const d = dishOf(sure(), S.cooking, S.had), was = S.cooking, made = S.makes;
      S.cooking = d.id; S.makes = d.n;
      if (!d.id || (d.id === was && d.n <= made)) return;
      say(phrase('plan', { d: helpings(d.r, d.plain, d.n) }), 'plan');
      ding();
    }
    // Nobody choosing: finish the dinner that is nearest to done, then add
    // something that goes with it. Never anything silly.
    function sheepPicks() {
      const near = S.stock.filter((q) => { const x = shelfAt(q)[0]; return !q.egg && !FOODS[q.kind].silly && x > 200 && x < 880; });
      const have = [...new Set(groceries())], on = new Set(near.map((q) => q.kind));
      let want = [];
      if (S.cooking) {
        const r = RECIPES.find((q) => q.id === S.cooking);
        want = [...on].filter((k) => !have.includes(k) && (r.opt.includes(k) || SIDES.includes(k)) && dishOf([...have, k], S.cooking, S.had).id === S.cooking);
      } else {
        const can = shuffle(RECIPES).map((r) => ({ r, m: missing(r, have) }))
          .filter(({ m }) => m.every((alt) => alt.some((k) => on.has(k) && !have.includes(k))))
          .map((q) => ({ ...q, started: q.m.length < q.r.needs.length ? 0 : 1 }))
          .sort((a, b) => a.started - b.started || a.m.length - b.m.length);
        // with nothing in the cart any dinner will do, not only the short ones
        const go = have.length ? can[0] : can[Math.floor(Math.random() * can.length)];
        if (go) want = go.m[0].filter((k) => !have.includes(k));
      }
      const from = near.filter((q) => want.includes(q.kind));
      return from.length ? from[Math.floor(Math.random() * from.length)] : null;
    }

    function shop(now) {
      const rolling = S.scroll < SHOP_LEN;
      const speed = SCROLL * (1 - DRAG * S.push);
      S.push += (clamp((inCart().length - HEAVY[0]) / (HEAVY[1] - HEAVY[0]), 0, 1) - S.push) * 0.03;
      if (S.push > 0.5 && rolling) {
        if (!S.moaned) { S.moaned = true; say(phrase('heavy'), 'now'); }
        if (Math.random() < 0.05 * S.push) puff(332, 352, rand(-2.4, -1), rand(-2.6, -1.4), '#8fd0ee', rand(3, 5), 0, 0.03, 0.16);
      }
      if (rolling) {
        S.scroll += speed;
        const foot = Math.floor((S.scroll * 0.12) / Math.PI);
        if (foot !== S.foot) { S.foot = foot; step1(foot % 2 ? 1 : 1.25); if (S.push > 0.5 && foot % 4 === 0) puffing(); }
      } else if (now - S.lastPick > 900 && !talking()) goTo(goHome, now);
      if (rolling && !talking() && now - S.lastPick > IDLE_PICK_MS && inCart().length < IDLE_PICK_UNTIL) {
        const q = sheepPicks();
        if (q) pick(q, now);
      }
      for (const q of S.stock) q.wob *= 0.93;
      pour(now);
      for (const f of [...S.loose]) {
        const b = f.body, p = b.position;
        if (!f.landed && !f.spilt && now - f.at > 300 && p.y > CT - 10 && b.speed < 5) { f.landed = true; softThud(now); if (!f.thrown) plan(); }
        // it can be thrown in through the walls that are not there, but not out again
        if (!f.railed && !f.spilt && p.x > CL + 16 && p.x < CR - 16) { f.railed = true; b.collisionFilter.mask |= RAIL; }
        if (!f.spilt && p.y > CT + 16 && (p.x < CL - 8 || p.x > CR + 8)) {
          f.spilt = true;
          b.collisionFilter.mask = GROUND;
          boing(0.7, 0.05);
          plan();
        }
        if (f.spilt) {
          // lying on the shop floor, which is going by
          const v = -speed * (rolling ? 1 : 0) - 0.9;
          Body.setVelocity(b, { x: lerp(b.velocity.x, p.y > FLOOR - 40 ? v * 1.6 : b.velocity.x, 0.12), y: b.velocity.y });
          if (p.x < DUCK_X + 52 && p.y > FLOOR - 70) {
            unloose(f);
            duckEats(f.egg ? null : f.kind, now);
          }
        }
        if (p.y > VH + 60 || p.x < -80 || p.x > VW + 200) {
          S.rescued++; Body.setPosition(b, { x: CX, y: 200 }); Body.setVelocity(b, { x: 0, y: 0 });
          f.spilt = false; b.collisionFilter.mask = SHOPPING | BASKET | GROUND | RAIL;
        }
      }
      Engine.update(engine, 16.666);
      letOut(now);
    }
    function duckEats(kind, now) {
      S.fed++; S.gas++; S.duckBite = now; gulp();
      S.duckFat += DUCK_FULL * (1 - S.duckFat / DUCK_HOLDS); // tighter and tighter, like a balloon
      if (kind) S.tummy[kind] = (S.tummy[kind] || 0) + 1;
      if (S.fed % 4 === 1) quack();
      if (kind && !talking()) say(phrase('dropped', { a: withArticle(kind) }), 'soft');
    }

    // --- what goes in has to come out -----------------------------------------
    // Whoever has eaten a lot lets some of it out again, and that sets off the others:
    // a burp makes the sheep jump, hiccups are catching, whoever lands makes everybody
    // bounce. What comes out is what went in, if there was enough of it (OUT, and the
    // silly things). Ordinary food takes turns: burp, hiccups, sneeze, rumbling tummy.
    function after(ms, f) { const q = boost || 1; S.soon.push({ at: S.t + ms, f: () => loudly(f, q) }); }
    function nextGag(tummy = {}) {
      const all = Object.values(tummy).reduce((a, b) => a + b, 0);
      const k = Object.keys(tummy).filter((q) => OUT[q] || FOODS[q].silly).sort((a, b) => tummy[b] - tummy[a])[0];
      if (k && tummy[k] >= all * 0.2) return OUT[k] || FOODS[k].does;
      if (!S.deckOf.length) { S.deckOf = shuffle(TURNS); if (S.deckOf[S.deckOf.length - 1] === S.gags[S.gags.length - 1]) S.deckOf.unshift(S.deckOf.pop()); }
      return S.deckOf.pop();
    }
    // Everybody but the one who did it, nearest first. (On foot, the duck did it.)
    const others = (g) => S.guests.filter((o) => o !== g && !o.from && !(S.snack && o.kind === 'duck')).sort((a, b) => Math.abs(a.x - (g ? g.x : 0)) - Math.abs(b.x - (g ? g.x : 0)));
    const hop = (o, v) => { if (o.hop === 0 && !o.up) o.hop = -v; };
    const wow = (o, ms, mood = 'wow') => { if (S.t > o.until || o.mood === 'wow') { o.mood = mood; o.until = S.t + ms; } };
    // The shopping jumps as well, in the shop and at home.
    function jump(q) {
      for (const f of S.loose) if (f.landed && !f.spilt) Body.setVelocity(f.body, { x: f.body.velocity.x + rand(-1, 1) * q, y: f.body.velocity.y - rand(2, 5) * q });
      for (const o of S.stock) o.wob = Math.max(o.wob, q);
    }
    // They jump; the sheep always highest.
    function startle(g, q) {
      if (S.phase === 'shop') { S.sheepHop = 1; baa(); return; }
      others(g).forEach((o, i) => after(i * 130, () => { hop(o, (o.kind === 'sheep' ? 6 : 3) + q * 2.5); wow(o, 900); if (o.kind === 'sheep') baa(); }));
    }
    function thump(g) { clunk(); boom(); S.shake = Math.max(S.shake, 6); jump(0.8); startle(g, 0.4); }

    // What one of them does at the table, done to the others.
    function domino(g, does, big) {
      const all = others(g), note = TEMPO * 620; // ms, as in tune()
      all.forEach((o, i) => {
        const away = Math.sign(o.x - g.x) || 1;
        if (does === 'stink') after(250 + i * 170, () => { o.x += away * 30; o.lagv += away * 0.5; hop(o, 4); o.mood = 'stink'; o.tint = '#cfd9a6'; o.until = S.t + 1300; });
        else if (does === 'squeak') for (let j = 0; j < 2; j++) after(190 + i * 130 + j * 390, () => { hop(o, 5); wow(o, 500); tone('sine', 900 + i * 250 + j * 200, 1700 + i * 250 + j * 200, 0.1, 0.12); });
        else if (does === 'bubbles') for (let j = 0; j < 2; j++) after(420 + i * 170 + j * 420, () => { hop(o, 4); wow(o, 450); pop(1.5 + i * 0.3 + j * 0.2); for (let n = 0; n < 6; n++) puff(o.x + rand(-6, 6), o.y - 44, rand(-2.4, 2.4), rand(-2.4, 1), '#c9f0fa', 3, 0, 0.05); });
        // blow it out!
        else if (does === 'fire') for (let j = 0; j < 2; j++) after(650 + j * 330, () => {
          o.mood = 'wow'; o.until = S.t + 400; noise(1300, 0.22, 0.12);
          for (let n = 0; n < 8; n++) puff(o.x - away * 24, o.y + 14, -away * rand(4, 8), rand(-0.8, 0.4), '#ffffff', rand(4, 8), 0.2, 0.05);
          if (j === 1 && !i) { g.does = null; g.tint = null; g.mood = 'yum'; g.until = S.t + 900; noise(4200, 0.5, 0.16); for (let n = 0; n < 14 + big * 3; n++) puff(g.x + rand(-18, 18), g.y - 10, rand(-0.5, 0.5), rand(-2.4, -0.7), '#ffffff', rand(7, 14), 0.25, 0.015); }
        });
        else if (does === 'float') after(120 + i * 120, () => wow(o, 1300));
        else if (does === 'music') {
          // every toot blows them back a little, the long one a lot
          for (let j = 0; j < 3; j++) after(j * note, () => { o.x += away * 7; o.lagv += away * 0.3; });
          after(3 * note, () => { o.x += away * 40; o.lagv += away * 0.8; hop(o, 5.5); wow(o, 480); });
          after(3 * note + 530, () => { hop(o, 3); o.mood = 'yum'; o.until = S.t + 1500; });
          for (let j = 0; j < 4; j++) after(3 * note + 950 + j * 250, () => { hop(o, 3.4); o.x += ((i + j) % 2 ? 12 : -12); });
        } else if (does === 'glow') after(260 + i * 260, () => { o.glow = true; hop(o, 3); wow(o, 800); tone('sine', 1047 * (1 + i * 0.26), 1047 * (1 + i * 0.26), 0.4, 0.09); });
      });
      if (does === 'music') {
        for (let j = 0; j < 4; j++) after(j * note, () => { g.sqv += j === 3 ? -0.34 : -0.16; g.blow = S.t; for (let n = 0; n < (j === 3 ? 14 : 5); n++) puff(g.x + g.face * 62, g.y + 12, g.face * rand(3, j === 3 ? 12 : 7), rand(-2.4, 2), ['#f6c43c', '#e86a8a', '#7fc4e8'][n % 3], rand(3, 6), 0.02, 0.03); });
        after(3 * note, () => { boom(0.8); S.shake = Math.max(S.shake, 5); });
        // and the last one comes out at the other end
        after(3 * note + 530, () => { hop(g, 6.5); g.sqv += 0.3; wow(g, 420); S.shake = Math.max(S.shake, 6); for (let n = 0; n < 12; n++) puff(g.x - g.face * 26, g.y + 62, -g.face * rand(1, 6), rand(-1.6, 1), n % 2 ? '#d9c79a' : '#e9ddb8', rand(6, 12), 0.3, 0.025); });
        for (let j = 0; j < 4; j++) after(3 * note + 950 + j * 250, () => { hop(g, 3.8); if (j % 2) noise(6000, 0.05, 0.1); else boom(0.5); });
      } else if (does === 'float') {
        after(330, g.kind === 'sheep' ? baa : g.kind === 'duck' ? quack : () => pop(1.6));
        after(1330, () => slide(false, 0.36));
      } else if (does === 'squeak') for (let j = 1; j < 3; j++) after(j * 390, () => { hop(g, 5.4); g.sqv += 0.2; squeak(); });
    }
    // The noise a silly thing makes, and how long until somebody can say something about it.
    const NOISE = { fire: () => { whoosh(); kettle(); }, stink: wahwah, bubbles: blub, squeak, float: () => slide(true), music: tune, glow: twinkle };
    const HOLD = { fire: 950, stink: 850, bubbles: 750, squeak: 950, float: 1700, music: 1250, glow: 600, sneeze: 900, shiver: 650, hiccups: 500 };
    const loves = (g, k) => FOODS[k].likes.includes(g.kind);
    // One of the lines for it, but none that is about somebody else.
    const cryFor = (k, g) => { const all = FOODS[k].cry.filter((q) => !/sheep|duck|mushroom/.test(q) || q.includes(g)); return all[(S.suppers + S.gags.length + S.sours) % all.length].replace('{g}', g); };

    // Somebody at the table who has had a great deal. ask: say it, even if it must wait.
    function tableGag(g, kind, q, now, ask = false) {
      cutShort(); holdVoice(HOLD[kind] || 450); boost = 1.6;
      S.gagAt = now; S.gags.push(kind); g.ate = 0; g.tummy = {}; g.full *= 0.8;
      const line2 = { burp: 'burp', hiccups: 'hiccups', sneeze: 'sneeze', rumble: 'rumble', jet: 'toot', shiver: 'shiver', pops: 'pops' }[kind];
      if (line2 && (ask || !talking())) say(phrase(line2, { g: g.kind }));
      const dir = g.face < 0 ? -1 : 1, set = (mood, ms, tint = null) => { g.mood = mood; g.tint = tint; g.until = S.t + ms; };
      if (kind === 'burp') {
        belch(q); g.sqv = -0.2; g.hop = -2 - q * 3; g.open = 1; set('wow', 900); S.shake = q * 7;
        for (let i = 0; i < 6 + q * 16; i++) puff(g.x + dir * 8, g.y + 14, dir * rand(2, 7) * (0.5 + q * 0.5), rand(-1.6, 0.6), '#eaf6d8', rand(4, 8 + q * 6), 0.3, 0.022);
        startle(g, q);
      } else if (kind === 'hiccups') {
        // and they are catching
        [g, ...others(g)].slice(0, 3).forEach((o, i) => { for (let j = 0; j < 3 - i; j++) after(i * 700 + j * 330, () => { hic(1 + i * 0.25); hop(o, 5); o.sqv = -0.16; o.mood = 'wow'; o.until = S.t + 380; }); });
      } else if (kind === 'sneeze') {
        sniff(); set('stink', 520); g.sqv = -0.12;
        after(520, () => {
          achoo(q); g.sqv = 0.3; g.open = 1; set('wow', 700); S.shake = 5 + q * 6;
          for (let i = 0; i < 16 + q * 20; i++) puff(g.x + dir * 20, g.y + 14, dir * rand(3, 11), rand(-2.4, 1.6), i % 2 ? '#ffffff' : '#d6eef6', rand(3, 7), 0.16, 0.03);
          for (const o of others(g)) { o.x += Math.sign(o.x - g.x) * 30; o.lagv += 0.7; hop(o, 4); wow(o, 900); }
        });
      } else if (kind === 'rumble') {
        rumbling(q); set('wow', 1500);
        for (let j = 0; j < 6; j++) after(j * 170, () => { g.sqv += j % 2 ? 0.16 : -0.16; S.shake = Math.max(S.shake, 2 + q * 3); for (const o of others(g)) hop(o, 2 + q * 1.5); });
      } else if (kind === 'jet') {
        toot(q); g.does = 'float'; set('wow', 1300); g.does = 'float'; after(1300, () => { g.does = null; });
        for (let i = 0; i < 14 + q * 20; i++) puff(g.x + rand(-14, 14), g.y + 60, rand(-2, 2), rand(0.4, 2.4), i % 2 ? '#d9c79a' : '#e9ddb8', rand(6, 12), 0.3, 0.02);
      } else if (kind === 'shiver') {
        brr(); set('stink', 1500, '#9fd0ee'); for (let j = 0; j < 10; j++) after(j * 130, () => { g.x += j % 2 ? 7 : -7; });
        for (const [i, o] of others(g).entries()) after(900 + i * 400, () => { brr(); o.tint = '#bfe0f2'; o.mood = 'stink'; o.until = S.t + 800; o.x += 6; });
      } else if (kind === 'pops') {
        for (let j = 0; j < 6; j++) after(j * 140, () => { const o = j % 2 ? others(g)[(j >> 1) % Math.max(1, others(g).length)] || g : g; pop(1.2 + j * 0.12); hop(o, 4.5); puff(o.x, o.y - 40, rand(-2, 2), -3, '#fff3cf', 9, 0, 0.02, 0.12); });
      } else {
        // something silly has come up again
        g.does = kind; g.big = 1 + q; set(MOOD[kind] || 'wow', kind === 'float' ? 1300 : 1800, TINT[kind] || null); g.does = kind; if (kind === 'glow') g.glow = true;
        (NOISE[kind] || boing)();
        domino(g, kind, g.big);
      }
      boost = 1;
    }

    // The duck on its feet, in the shop or on the kitchen floor.
    const duckAt = () => (S.phase === 'shop' ? { x: DUCK_X - S.duckLook * 22, y: FLOOR, dir: 1 } : S.snack || { x: 545, y: WALK_Y, dir: -1 });
    const duckBig = () => 1 + S.duckLook * 0.45;
    // done: it has nothing else to do.
    function letOut(now, done = false) {
      if (!S.gas || S.gag || (now - S.gagAt < GAG_MS && !done)) return;
      if (now - S.duckBite < (done ? 500 : BURP_MS) && S.duckFat < DUCK_HOLDS * 0.8) return;
      // not under somebody's words, if that can wait
      if (S.line && !S.line.ended && now - S.gagAt < GAG_MS * 1.7) return;
      const silly = Object.keys(S.tummy).some((k) => FOODS[k].silly), q = Math.max(silly ? 0.25 : 0, S.gas / (S.gas + 14)), full = S.tummy;
      S.gas = 0; S.tummy = {}; S.duckFat *= 0.8;
      if (q < 0.15 || now - S.gagAt < 1500) return;
      const kind = nextGag(full);
      S.gagAt = now; S.gags.push(kind);
      S.gag = { kind, at: now, q, ms: { burp: 1000, hiccups: 1300, sneeze: 1150, rumble: 1300, jet: 1300, shiver: 1500, pops: 1050, float: 2200, music: 2000, glow: 1800, fire: 1300, stink: 1400, bubbles: 1500, squeak: 1050 }[kind] };
      cutShort(); holdVoice(HOLD[kind] || 450); boost = 1.6;
      const own = { burp: 'burp', hiccups: 'hiccups', sneeze: 'sneeze', rumble: 'rumble', jet: 'jet', shiver: 'shiver', pops: 'pops' }[kind];
      if (!talking()) say(own ? phrase(own, { g: 'duck' }) : cryFor(Object.keys(full).find((k) => FOODS[k].does === kind), 'duck'), S.phase === 'shop' ? 'line' : 'now');
      const at = () => { const d = duckAt(), b = duckBig(); return [d.x + d.dir * 46 * b, d.y - 58 * b, d.dir]; };
      if (kind === 'burp') {
        const [x, y, dir] = at(); belch(q);
        for (let i = 0; i < 6 + q * 26; i++) puff(x, y + rand(-8, 8), dir * rand(2, 5 + q * 9), rand(-1.6, 1.2) * (0.6 + q), i % 3 ? '#eaf6d8' : '#ffffff', rand(5, 9 + q * 9), 0.35, 0.022);
        jump(q); startle(null, q); S.shake = Math.max(S.shake, q * 9);
      } else if (kind === 'hiccups') {
        // each one makes the sheep hop too, half a beat behind
        for (let j = 0; j < 3; j++) { after(j * 420, () => { hic(0.9); }); after(j * 420 + 200, () => { hic(1.4); startle(null, 0); jump(0.3); }); }
      } else if (kind === 'sneeze') {
        sniff();
        after(520, () => {
          const [x, y, dir] = at(); achoo(q); S.shake = 5 + q * 6; jump(0.5 + q * 0.5); startle(null, q);
          if (S.phase === 'shop') S.scroll += 14; // and off goes the cart
          for (let i = 0; i < 24 + q * 24; i++) puff(x, y + rand(-6, 6), dir * rand(4, 15), rand(-3, 2), i % 2 ? '#ffffff' : '#d6eef6', rand(3, 8), 0.16, 0.026);
        });
      } else if (kind === 'rumble') {
        rumbling(q);
        for (let j = 0; j < 5; j++) after(150 + j * 230, () => { S.shake = Math.max(S.shake, 3 + q * 4); jump(0.35); if (j % 2 === 0) startle(null, 0); });
      } else if (kind === 'jet') { toot(q); after(1250, () => thump(null)); } else if (kind === 'shiver') brr();
      else if (kind === 'pops') { for (let j = 0; j < 5; j++) after(j * 200, () => { pop(1 + j * 0.15); if (j % 2) startle(null, 0); }); } else {
        NOISE[kind]();
        const note = TEMPO * 620;
        if (kind === 'float') { after(300, quack); after(1750, () => slide(false, 0.36)); after(2120, () => thump(null)); }
        else if (kind === 'music') { after(3 * note, () => { boom(0.8); S.shake = Math.max(S.shake, 6); startle(null, 1); jump(0.7); if (S.phase === 'shop') S.scroll += 8; }); after(3 * note + 530, () => { const [x, y, dir] = at(); S.shake = Math.max(S.shake, 6); startle(null, 0.5); jump(0.5); for (let i = 0; i < 14; i++) puff(x - dir * 88 * duckBig(), y + 30 * duckBig(), -dir * rand(2, 7), rand(-1.4, 1), i % 2 ? '#d9c79a' : '#e9ddb8', rand(7, 14), 0.3, 0.024); }); }
        else if (kind === 'fire') after(380, () => startle(null, 1));
        else if (kind === 'stink') after(420, () => startle(null, 0.5));
        else if (kind === 'bubbles') after(600, () => startle(null, 0));
        else if (kind === 'squeak') for (let j = 0; j < 3; j++) after(j * 330, () => { if (j) squeak(); startle(null, 0); });
      }
      boost = 1;
    }
    // While it goes on: smoke, bubbles and so on.
    function gagStep(now) {
      const { kind, at, ms, q } = S.gag, t = now - at, { x, y, dir } = duckAt(), b = duckBig();
      if (t > ms) { S.gag = null; return; }
      const mx = x + dir * 46 * b, my = y - 58 * b - duckLift();
      if (kind === 'fire') for (let i = 0; i < 2; i++) puff(mx, my, dir * rand(4, 9), rand(-1.6, 0.8), i ? '#ff9a2e' : '#ffd84a', rand(6, 12) * (0.8 + q * 0.5), 0.2, 0.035);
      if (kind === 'stink' && Math.random() < 0.3) puff(x + rand(-30, 30) * b, y - rand(20, 70) * b, rand(-0.5, 0.5), -0.9, '#a8bf62', rand(8, 16), 0.15, 0.014);
      if (kind === 'bubbles' && Math.random() < 0.5) puff(mx, my, dir * rand(0.4, 2.6), rand(-2.6, -0.8), Math.random() < 0.5 ? '#c9f0fa' : '#f3d9fa', rand(6, 15), 0.04, 0.009);
      if (kind === 'jet' && t < 700) for (let i = 0; i < 2; i++) puff(x - dir * 34 * b, y - 22 * b - duckLift(), -dir * rand(1, 4), rand(1, 4), i ? '#d9c79a' : '#e9ddb8', rand(7, 14), 0.3, 0.025);
      if (kind === 'pops' && Math.random() < 0.12) puff(x + rand(-10, 20) * b, y - 80 * b, rand(-2.4, 2.4), rand(-5, -3), '#fff3cf', rand(6, 10), 0, 0.016, 0.16);
      if (kind === 'music' && Math.random() < 0.09) puff(mx, my, dir * rand(0.6, 2), rand(-2, -1), Math.random() < 0.5 ? '#f6c43c' : '#e86a8a', 6, 0, 0.012);
    }
    // How far it is off the ground, but never so high that it leaves the picture.
    function duckLift() {
      if (!S.gag) return 0;
      const { kind, at, ms, q } = S.gag, t = S.t - at, u = clamp(t / ms, 0, 1), top = Math.max(16, FLOOR - 110 - 86 * duckBig() * 1.2);
      const beat = (every, h) => Math.max(0, Math.sin(((t % every) / (every * 0.6)) * Math.PI)) * (t % every < every * 0.6 ? h : 0);
      return Math.min(top, { hiccups: beat(420, 26), pops: beat(200, 18), music: t < 900 ? 0 : beat(280, 26), squeak: beat(330, 32), jet: Math.sin(u * Math.PI) * (70 + q * 150), float: ease(clamp(u * 2.2, 0, 1)) * (u < 0.86 ? 1 : ease(clamp((1 - u) / 0.14, 0, 1))) * (190 + Math.sin(t * 0.004) * 10) }[kind] || 0);
    }

    function setHow(d) { S.how = d.how; S.bake = d.bake; S.cooking = d.id; }
    const TOOL = { oven: 'mixing bowl', pot: 'big pot', pan: 'frying pan', blender: 'blender', bowl: 'big bowl' };
    // It is going to be something else, which is not made in this. That happens where
    // everybody can see it: the old one leaves, the new one lands, and the food changes over.
    function swapTo(d, now) {
      const m = VESSEL[S.how], pick14 = S.pot.filter((_, i, all) => i % Math.ceil(all.length / 14) === 0);
      S.swap = { how: S.how, bake: S.bake, at: now, items: pick14.map((k, i) => ({ k, x: m.x + rand(-40, 40), y: m.rim - rand(0, 30), up: rand(120, 230), at: 90 + i * 22, a: rand(0, 6), down: false })) };
      setHow(d); S.stir = 0;
      whoosh(); slide(true, 0.3);
      for (const g of S.guests) { hop(g, 3.5); wow(g, 900); }
      say(phrase('change', { d: d.id ? helpings(d.r, d.plain, d.n) : 'a big plate of food', v: TOOL[d.how] }));
    }
    function swapping(now) {
      const w = S.swap, t = now - w.at, m = VESSEL[S.how];
      if (t > 520 && !w.landed) { w.landed = true; clunk(); boom(0.8); S.shake = 7; for (const g of S.guests) hop(g, 3); for (let i = 0; i < 16; i++) puff(m.x + rand(-90, 90), POT.bottom, rand(-4, 4), rand(-1.6, 0), '#ffffff', rand(6, 13), 0.3, 0.03); }
      for (const q of w.items) if (!q.down && t > q.at + 620) { q.down = true; plop(rand(0.9, 1.4)); }
      if (t > SWAP_MS) S.swap = null;
    }
    // --- the kitchen -------------------------------------------------------
    function goHome(now) {
      S.order = [...groceries(), ...S.queue.filter((q) => !q.egg).map((q) => q.kind)];
      // the shopping comes home as it lies; what is still in the air comes down here
      for (const f of [...S.loose]) {
        const { x } = f.body.position;
        if (f.spilt) unloose(f);
        else if (x < CL || x > CR) { unloose(f); S.queue.push({ kind: f.kind, egg: f.egg }); } else f.body.collisionFilter.mask = SHOPPING | BASKET | RAIL | TALL;
      }
      S.guests = Object.keys(REGULARS).map((kind) => newGuest(kind, 1));
      S.guests.forEach((g, i) => { g.x = seat(i, 3); g.y = SEATS.y; });
      S.guests[1].full = Math.min(2.2, S.duckFat * 1.2); // the duck has been eating already
      S.puffs = [];
      S.lastHop = now + 900;
      setPhase('unload', now);
      setHow(dishOf(S.order, S.cooking, S.had, 0.2));
      say(phrase({ oven: 'toBowl', pot: 'toPot', pan: 'toPan', blender: 'toBlender', bowl: 'toToss' }[S.how]));
    }
    const newGuest = (kind, grown) => ({
      kind, grown, x: NEST.x, y: NEST.y - 20, from: null, hop: 0, full: 0, mood: 'calm', tint: null, blink: rand(0, 3000),
      until: 0, does: null, look: -1, lookY: 0, id: nextId++,
      ate: 0, tummy: {}, glow: false, fuse: false, voice: null, said: 0, blow: -1e9, gaze: 0, hat: null, splat: null, up: false, open: 0, chew: 0, lean: 0, face: -1, sq: 0, sqv: 0, lag: 0, lagv: 0, bang: 0, chewT: 0, after: null, big: 1,
    });
    const mouthY = (g) => g.y - headLift(g)[1];
    const seat = (i, n) => lerp(SEATS.l, SEATS.r, (i + 0.5) / n);
    // everybody moves up to make room for a dinner that they could not see over
    const seatNow = (i, n) => (S.tall ? seat(i + 1, n + 1) : seat(i, n));
    const seatScale = (n) => Math.min(1, (SEATS.r - SEATS.l) / n / 66);

    // Everything of one kind goes in together, counted and named.
    function unload(now) {
      pile(now);
      if (S.swap) swapping(now);
      // once they stop adding things, or after a while: is it still the same dinner?
      if (S.replan && !S.hops.length && !S.swap && (now - S.replan > REPLAN_MS || now - S.replanFrom > REPLAN_MAX)) {
        S.replan = S.replanFrom = 0;
        const d = dishOf(S.order, S.cooking, S.had, 0.2);
        if (d.how !== S.how) swapTo(d, now); else { S.cooking = d.id; if (S.tell) say(phrase('more'), 'now'); }
        S.tell = false;
      }
      if ((S.loose.length || S.queue.length) && !S.hops.length && !S.swap && !talking() && now > S.lastHop && S.cartX === 0) {
        // the top of the heap goes first, and the rest comes down after it
        const top = S.loose.reduce((a, f) => (!a || f.body.position.y < a.body.position.y ? f : a), null) || S.queue[0];
        const alike = (f) => f.kind === top.kind && !!f.egg === !!top.egg;
        const group = [...S.loose.filter(alike).sort((a, b) => a.body.position.y - b.body.position.y), ...S.queue.filter(alike)];
        S.queue = S.queue.filter((f) => !alike(f));
        for (const f of group) f.going = true;
        // (brisker when there are many kinds still to come)
        const waiting = new Set([...S.loose, ...S.queue].map((f) => f.kind)).size, every = Math.min(170, (waiting > 5 ? 1200 : 2600) / group.length);
        S.landed = 0;
        group.forEach((f, i) => S.hops.push({ f, kind: f.kind, egg: f.egg, go: false, at: now + i * every, slot: S.eggs.length + i }));
        if (top.egg) say('An egg for the nest!');
        else {
          const n = counted(top.kind, group.length);
          say(FOODS[top.kind].silly ? phrase('oddIn', { n, go: group.length > 1 ? 'go' : 'goes', v: { oven: 'bowl', pot: 'pot', pan: 'pan', blender: 'blender', bowl: 'bowl' }[S.how] }) : phrase(waiting > 5 ? 'intoFast' : group.length > 19 ? 'intoMany' : 'into', { n, go: group.length > 1 ? 'go' : 'goes' }), 'count', group.length);
        }
        boing(1.2, 0.05);
      }
      for (const h of [...S.hops]) {
        const q = clamp((now - h.at) / HOP_MS, 0, 1);
        if (now < h.at) continue;
        if (!h.go) {
          h.go = true;
          const b = h.f.body;
          h.x0 = b ? b.position.x + CART_DX : rand(30, 170); h.y0 = b ? b.position.y : POUR_Y; h.a = b ? b.angle : 0;
          if (b) unloose(h.f);
        }
        const heap = heapH();
        const tx = h.egg ? eggX(h.slot) : VESSEL[S.how].x + Math.sin(h.x0) * 24, ty = h.egg ? NEST.y - 14 : VESSEL[S.how].rim - heap * 0.7;
        h.x = lerp(h.x0, tx, q); h.y = lerp(h.y0, ty, q) - Math.sin(q * Math.PI) * 150; h.a += 0.1 * (h.egg || !q ? 0 : 1);
        if (h.egg) h.a *= 0.85;
        if (q < 1) continue;
        S.hops.splice(S.hops.indexOf(h), 1);
        S.lastHop = now + (S.order.length > 40 ? 80 : 250);
        if (h.egg) {
          S.eggs.push({ kind: h.kind, wob: 1, slot: h.slot, cracks: 0 });
          boing(1.5, 0.06);
        } else {
          S.counted++; S.landed++;
          if (S.line && S.line.type === 'count') S.num = S.landed;
          // the steeper the heap, the more of it rolls off again (never the last of its kind)
          S.slip = Math.min(1.5, S.slip + (SLIP * heap) / HEAP);
          if (S.slip >= 1 && S.order.filter((q) => q === h.kind).length > 1) { S.slip--; rollOff(h.kind, heap); } else S.pot.push(h.kind);
          plop(1 + Math.min(S.landed, 24) * 0.035); S.stir = 1;
          if (FOODS[h.kind].silly) yuck();
          for (let i = 0; i < 8; i++) puff(tx + rand(-14, 14), ty, rand(-2, 2), rand(-4.5, -1.5), rgb(broth()), rand(3, 6), 0, 0.025, 0.2);
        }
      }
      if (!S.loose.length && !S.queue.length && !S.hops.length && !S.swap && !S.replan && !S.gag && !talking() && now - S.since > 1500 && now > S.lastHop) {
        S.hatchAt = now + 3000;
        S.dish = dishOf(S.order, S.cooking, S.had, 0.2);
        // what the duck got made it something else after all
        if (S.how !== S.dish.how) { swapTo(S.dish, now); return; }
        setHow(S.dish);
        const wet = S.spare.length > 0;
        if (wet) { S.came = true; S.queue = S.spare; S.spare = []; }
        if (S.bake) { setPhase('mix', now); if (wet) rainBegins(now); say(phrase(S.dish.r.whole ? 'toss' : 'mix'), 'now'); return; }
        if (S.how === 'pot') S.lid = { x: POT.x, y: -60, vy: 0, vx: 0, a: 0, on: false };
        else { layOut(S.dish); S.flipAt = now + 700; S.whirr = 0; S.pop = 0; S.threw = now; }
        setPhase('cook', now);
        if (wet) rainBegins(now);
        say(phrase({ pot: 'stir', pan: 'fry', blender: 'blend', bowl: 'tossing' }[S.how]), 'now');
      }
    }
    // The shopping, at home: a pile that comes down as it is taken from.
    function pile(now) {
      pour(now);
      for (const f of [...S.loose]) {
        const b = f.body, p = b.position;
        if (!f.landed && now - f.at > 200 && b.speed < 5) { f.landed = true; softThud(now); }
        // past the edge: on to the floor, for the duck (never the last of its kind)
        if (!f.going && p.y > CT + 10 && (p.x < CL - 8 || p.x > CR + 8)) {
          if (!f.egg && S.order.filter((q) => q === f.kind).length > 1) {
            unloose(f); S.order.splice(S.order.lastIndexOf(f.kind), 1); boing(0.7, 0.05);
            S.floor.push({ kind: f.kind, x: clamp(p.x + CART_DX, 70, 560), y: p.y, vx: p.x < CX ? rand(0.5, 2) : rand(1, 4), vy: b.velocity.y, a: b.angle });
          } else { Body.setPosition(b, { x: CX, y: POUR_Y }); Body.setVelocity(b, { x: 0, y: 0 }); b.collisionFilter.mask = SHOPPING | BASKET | RAIL | TALL; }
        }
      }
      if (S.loose.length) Engine.update(engine, 16.666);
    }
    // Food for a dinner that is already cooking: the cart comes back with it, and what
    // is in the oven comes out again.
    function moreFood(now) {
      S.came = true;
      if (S.lid) { S.lid = null; pop(0.8); for (let i = 0; i < 14; i++) steam(true); }
      if (S.bake && S.phase === 'cook') clunk();
      S.sink = Math.min(S.sink, 0.25); S.heat = S.bake ? 0 : Math.min(S.heat, 0.3);
      S.shut = false; S.spilt = 0; S.lastHop = now + 1100;
      setPhase('unload', now);
      S.tell = true; // unless it turns into something else, which is said instead
    }

    // Food from the sky. A cloud comes, whoever was asleep wakes up, everybody looks up
    // with an open mouth, and what is caught is said by name.
    function rainBegins(now) {
      if (S.shower) return;
      const asleep = S.phase === 'rest', late = asleep || S.finished;
      S.shower = { at: now, n: 0, kinds: {}, named: 0 };
      // (nothing else is worth finishing the sentence for)
      S.shower.line = phrase(asleep ? 'wake' : 'rain');
      say(S.shower.line, late ? 'cut' : 'now');
      if (!late) return;
      cutShort(); S.cues = [];
      loudly(() => { noise(240, 0.7, 0.3); slide(false, 0.5); });
      S.shake = Math.max(S.shake, 7);
      S.guests.forEach((g, i) => { g.does = null; g.tint = null; g.fuse = false; after(60 + i * 90, () => { hop(g, 6); wow(g, 1000); if (g.kind === 'sheep') baa(); if (g.kind === 'duck') quack(); }); });
    }
    function raining(now) {
      const w = S.shower, wet = S.loose.length + S.queue.length + S.gulps.length;
      S.cloud += ((w && S.loose.length + S.queue.length ? 1 : 0) - S.cloud) * 0.09;
      S.rainbow += ((S.rainbowTill > now ? 1 : 0) - S.rainbow) * 0.04;
      if (!w) return;
      // something is worth saying whenever nobody is talking
      const free = !talking() && now > S.hold && (S.finished || now - S.quietAt > 600);
      // (somebody was talking when it began)
      if (free && wet && !S.heard.slice(-8).includes(w.line)) { say(w.line, 'now'); return; }
      if (free && wet && w.n > 5 && w.named < 1) {
        const k = Object.keys(w.kinds).sort((a, b) => w.kinds[b] - w.kinds[a])[0];
        if (k) { w.named++; say(phrase('raining', { p: several(k) }), 'now'); return; }
      }
      if (free && S.caught.length) {
        // the last mouthful, and all it had of that since somebody last spoke
        const { g, k } = S.caught[S.caught.length - 1], n = S.caught.filter((q) => q.g === g && q.k === k).length;
        S.caught = []; say(phrase(FOODS[k].silly && !loves(g, k) ? 'caughtOdd' : 'caught', { g: g.kind, a: some(k, n) }), 'now');
      }
      if (wet || S.extra || talking()) return;
      S.shower = null; S.caught = [];
      if (w.n > 7) { S.rainbowTill = now + 5200; loudly(twinkle, 1.3); }
      if (S.phase === 'rest') { S.since = now - REST_MS + 5200; say(phrase('nightAgain'), 'keep'); lullaby(); }
    }

    // Food for a dinner that is already on the table: it rains on them, bounces off
    // their heads, and whoever is nearest eats it. The more there is, the faster.
    function rainOnTable(now) {
      pour(now);
      raining(now);
      S.guests.slice(0, 3).forEach((g, i) => Body.setPosition(heads[i], { x: g.x - CART_DX, y: g.from || (S.snack && g.kind === 'duck') ? 2000 : mouthY(g) }));
      for (const f of S.loose) {
        const b = f.body;
        if (!f.landed && ((now - f.at > 350 && b.speed < 4) || now - f.at > 4000)) { f.landed = true; softThud(now); }
        if (b.position.y > VH + 60) { Body.setPosition(b, { x: PLATE.x - CART_DX, y: 100 }); Body.setVelocity(b, { x: 0, y: 0 }); }
      }
      if (S.loose.length) Engine.update(engine, 16.666);
      const lots = S.loose.length + S.queue.length;
      if (lots) for (const g of S.guests) {
        if (g.from || (S.snack && g.kind === 'duck') || now < (g.gobbleAt || 0) || S.bites.some((b) => b.g === g && b.q < 1)) continue;
        const near = S.loose.filter((f) => f.landed || (now - f.at > 120 && Math.hypot(f.body.position.x + CART_DX - g.x, f.body.position.y - mouthY(g) + 6) < 66)).sort((a, b) => Math.abs(a.body.position.x + CART_DX - g.x) - Math.abs(b.body.position.x + CART_DX - g.x));
        if (!near.length) continue;
        g.gobbleAt = now + GOBBLE_MS * rand(0.8, 1.2);
        for (const f of near.slice(0, Math.ceil(near.length / GOBBLE))) {
          S.gulps.push({ g, kind: f.kind, x: f.body.position.x + CART_DX, y: f.body.position.y, a: f.body.angle, at: now, q: 0 });
          if (S.shower) { S.shower.n++; S.shower.kinds[f.kind] = (S.shower.kinds[f.kind] || 0) + 1; S.caught.push({ g, k: f.kind }); if (S.caught.length > 60) S.caught.shift(); }
          if (!f.landed) { g.sqv += 0.12; pop(1 + Math.min(12, S.extra) * 0.06); }
          unloose(f);
        }
      }
      for (const u of [...S.gulps]) {
        u.q = clamp((now - u.at) / 240, 0, 1);
        if (u.q < 1) continue;
        S.gulps.splice(S.gulps.indexOf(u), 1);
        const { g } = u, { does, silly } = FOODS[u.kind];
        S.extra++; S.gulpAt = now; g.full = Math.min(4, g.full + 0.02); g.sqv += 0.03;
        g.ate++; g.tummy[u.kind] = (g.tummy[u.kind] || 0) + 1;
        const bad = silly && !loves(g, u.kind);
        if (bad) {
          // down it goes, but not with pleasure
          Object.assign(g, { mood: 'yuck', tint: '#c3cf8a', until: now + 800 }); g.lagv += rand(-0.6, 0.6); g.sqv += 0.12;
        } else if (silly) { if (does === 'squeak' || does === 'music' || does === 'bubbles') g.voice = does; Object.assign(g, { does, big: 1, until: now + (does === 'float' ? 1300 : 900), mood: MOOD[does] || 'wow', tint: TINT[does] || null }); if (does === 'glow') g.glow = true; if (now - S.gagAt > GAG_MS * 0.5) { S.gagAt = now; domino(g, does, 1); } } else if (now > g.until) { g.mood = 'yum'; g.until = now + 500; }
        if (now - S.thudAt > 90) { S.thudAt = now; if (bad) raspberry(0.2); else if (does === 'squeak') squeak(); else if (does === 'music') toots(rand(0.8, 1.3)); else if (does === 'glow') twinkle(); else if (S.extra % 3) gulp(); else munch(); }
      }
      // so much in there that some of it has to come out again
      const full = S.guests.find((g) => g.ate > 26 && g.y === SEATS.y);
      if (full && !S.snack && now - S.gagAt > GAG_MS && (!S.line || S.line.ended || now - S.gagAt > GAG_MS * 1.7)) tableGag(full, nextGag(full.tummy), full.ate / (full.ate + 40), now);
      if (S.extra && !lots && !S.gulps.length && !talking() && now - S.gulpAt > 350) { say(phrase('rained', { n: toWords(S.extra) }), 'keep'); S.extra = 0; S.caught = []; }
    }
    const tableClear = (now) => !S.shower && !S.loose.length && !S.queue.length && !S.gulps.length && !S.extra && now - S.gulpAt > 1500;

    // The heap on top of the pot. Its own weight presses it down, and it cooks down
    // into the pot (sink), as spinach does.
    const heapH = () => HEAP * (S.how === 'blender' ? 0.72 : 1) * (1 - Math.exp(-Math.max(0, S.pot.length - IN_POT) / HEAP_SOFT)) * (1 - ease(clamp(S.sink * 1.25, 0, 1)));
    const heapHalf = (q) => 70 * (1 - q) ** 0.6 + 9; // half its width, q of the way up

    // What rolls off lies on the floor until the duck has got down and eaten it.
    function rollOff(kind, heap) {
      S.order.splice(S.order.lastIndexOf(kind), 1);
      const d = S.floor.length % 2 ? -1 : 1;
      S.floor.push({ kind, x: POT.x + d * 72, y: VESSEL[S.how].rim - heap * 0.4, vx: d * rand(1.4, 3.4), vy: rand(-3, -1), a: rand(0, 6) });
    }
    const WALK_Y = FLOOR + 22;
    function tidy(now) {
      for (const f of S.floor) {
        f.vy += 0.45; f.x += f.vx; f.y += f.vy; f.a += f.vx * 0.05;
        if (f.y > WALK_Y - 14) { f.y = WALK_Y - 14; f.vy = f.vy > 2 ? -f.vy * 0.35 : 0; f.vx *= 0.93; }
        if (f.x < 70 || f.x > 560) { f.x = clamp(f.x, 70, 560); f.vx *= -0.5; }
      }
      const duck = S.guests.find((g) => g.kind === 'duck' && !g.from);
      let w = S.snack;
      if (!w) {
        if (!duck || !S.floor.some((f) => f.y > WALK_Y - 16)) return;
        w = S.snack = { mode: 'down', at: now, x: duck.x, y: duck.y + 60, dir: -1, walk: 0 }; quack();
      }
      const q = clamp((now - w.at) / 550, 0, 1);
      if (w.mode === 'walk' && S.gag) { /* one thing at a time */ } else if (w.mode === 'walk') {
        const next = S.floor.reduce((b, f) => (!b || Math.abs(f.x - w.x) < Math.abs(b.x - w.x) ? f : b), null);
        if (next) {
          const far = next.x - w.x;
          if (Math.abs(far) > 20) w.dir = Math.sign(far);
          if (Math.abs(far) > 34) { w.x += w.dir * 4.6; w.walk += 0.3; } else if (next.y > WALK_Y - 60) {
            S.floor.splice(S.floor.indexOf(next), 1); duckEats(next.kind, now);
            duck.full = Math.min(2.6, duck.full + 0.07);
          }
          letOut(now);
        } else if (S.gas) letOut(now, true);
        else if (now - S.duckBite > 700) { w.mode = 'up'; w.at = now; w.x0 = w.x; }
      } else {
        const i = S.guests.indexOf(duck), x = seatNow(i, S.guests.length), down = w.mode === 'down';
        const a = down ? q : 1 - q;
        w.x = lerp(x, down ? 545 : w.x0, a); w.y = lerp(SEATS.y + 66, WALK_Y, a) - Math.sin(q * Math.PI) * 60;
        w.dir = down ? -1 : 1;
        if (q === 1) { if (down) { w.mode = 'walk'; w.y = WALK_Y; } else { S.snack = null; duck.sqv = 0.3; boing(0.9, 0.07); } }
      }
    }
    const tidied = () => !S.floor.length && !S.snack;

    // --- baking --------------------------------------------------------------
    function mix(now) {
      S.sink = Math.min(1, S.sink + 16.666 / MIX_MS);
      S.stir = Math.max(S.stir, 0.35);
      if (Math.random() < 0.04) slosh();
      if (S.sink >= 1 && !talking() && tidied()) { setPhase('cook', now); S.trayAt = now; say(phrase('oven')); clunk(); }
    }
    // The door opens, the tray goes in, the door shuts. Only then does it get hot.
    function oven(now) {
      const t = now - S.trayAt, inside = t > DOOR_MS + TRAY_MS;
      S.door += ((inside ? 0 : 1) - S.door) * 0.14;
      if (inside && !S.shut) { S.shut = true; clunk(); }
      if (t > DOOR_MS + TRAY_MS + 900 && S.shut === true) { S.shut = 'said'; say(phrase(S.dish.r.whole ? 'bakeWhole' : 'bake')); }
      return t > 2 * DOOR_MS + TRAY_MS;
    }
    // What the oven cannot hold drops out one by one. The i-th of them: under 0 it has not
    // yet, at 1 it is down.
    const tooMany = (d) => Math.max(0, d.n - RACKS * ON_RACK), spills = (extra) => Math.min(SPILL, Math.ceil(extra * 0.8));
    const fallen = (i, out) => (S.heat - 0.22 - (i / out) * 0.62) / 0.075;
    function spill() {
      const out = spills(tooMany(S.dish));
      while (S.spilt < out && fallen(S.spilt, out) >= 1) {
        if (!S.spilt) { const d = S.dish; say(phrase('spill', { p: d.r.of ? d.plain : plural(d.plain) }), 'now'); }
        S.spilt++; plop(rand(0.7, 1.2)); if (S.spilt % 6 === 1) for (const g of S.guests) { hop(g, 3); wow(g, 700); }
      }
    }
    const eggX = (i) => NEST.x + (i - 1.5) * 25;
    const broth = () => average(S.pot, [190, 226, 240]);
    const sillyPot = () => S.pot.filter((k) => FOODS[k].silly);

    // --- frying, blending, tossing ---------------------------------------------
    // What jumps in the pan or in the bowl: each thing by itself, thrown up by a flip
    // and falling back. y: how high above where it lies. a: how far it has turned.
    function layOut(d) {
      S.sides = [0, 0]; S.jumps = [];
      if (S.how === 'pan') {
        const id = d.r.id, grains = id === 'friedrice', m = grains ? 30 : clamp(d.n, id === 'hotdog' ? 3 : 1, 6);
        S.jumps = Array.from({ length: m }, (_, i) => ({
          fry: id, i, x: grains ? ((i * 37) % 120) - 60 : m > 1 ? ((i * 29) % 34) - 17 : 0, rest: grains ? (i % 3) * 3 : id === 'hotdog' ? 0 : i * 8,
          y: 0, vy: 0, a: 0, va: 0, go: 0,
        }));
      } else if (S.how === 'bowl') {
        const some = shuffle(S.pot).slice(0, 15);
        S.jumps = some.map((kind, i) => ({ kind, i, x: ((i * 43) % 130) - 65, rest: (i % 3) * 7, y: 0, vy: 0, a: rand(0, 6), va: 0, go: 0 }));
      }
    }
    // p: how hard. With a lot in there it goes higher, and with quick taps higher still.
    function flip(p, now) {
      const last = S.how === 'pan' && S.jumps.length < 12 ? 75 : 14;
      for (const j of S.jumps) if (!j.y && !j.vy && !j.go) { j.go = now + j.i * last + 1; j.p = p * (S.how === 'pan' && S.jumps.length < 12 ? 1 : rand(0.6, 1.1)); }
      S.jerk = 1;
      if (S.how === 'pan') sizzle(); else { noise(1500, 0.14, 0.12); tone('triangle', 300, 520, 0.09, 0.07); }
      // too high, and it does not come down in the pan
      if (p > 13) throwOne(now);
    }
    // On to somebody's head. It is a hat until dinner is ready, and then it is eaten.
    function throwOne(now) {
      const free = S.guests.filter((g) => !g.hat && !g.from && !(S.snack && g.kind === 'duck') && !S.thrown.some((t) => t.g === g));
      if (!free.length || now - S.threw < 1100 || !S.jumps.length) return;
      S.threw = now;
      const g = free[Math.floor(Math.random() * free.length)], j = S.jumps[Math.floor(Math.random() * S.jumps.length)], T = 58;
      const x = VESSEL[S.how].x, y = VESSEL[S.how].rim - 30, ty = mouthY(g) - (g.kind === 'mushroom' ? 44 : 26);
      S.thrown.push({ g, fry: j.fry, kind: j.kind, x, y, vx: (g.x - x) / T, vy: (ty - y) / T - 0.25 * T, left: T, a: 0 });
      whoosh();
    }
    function fall() {
      for (const t of [...S.thrown]) {
        t.vy += 0.5; t.x += t.vx; t.y += t.vy; t.a += 0.2;
        if (--t.left > 0) continue;
        S.thrown.splice(S.thrown.indexOf(t), 1);
        const { g } = t;
        g.hat = { fry: t.fry, kind: t.kind }; g.sqv += 0.3; plop(0.8); g.mood = 'wow'; g.until = S.t + 1200;
        const what = t.fry ? { pancakes: 'a pancake', omelet: 'an omelet', sandwich: 'a sandwich', burger: 'a hamburger', hotdog: 'a hot dog', tacos: 'a taco', friedrice: 'some rice' }[t.fry] : withArticle(t.kind);
        if (!talking()) say(phrase('hat', { g: g.kind, a: what }));
        for (const [i, o] of others(g).entries()) after(250 + i * 160, () => { hop(o, 3.4); o.mood = 'yum'; o.until = S.t + 900; });
      }
    }
    const much = () => S.pot.length / (S.pot.length + 40); // how full it is, 0..1
    function fryOrToss(now) {
      const pan = S.how === 'pan';
      S.sink = Math.min(1, S.sink + 16.666 / (pan ? 1000 : 1500)); // the heap goes down into it
      if (S.phase === 'cook' && now > S.flipAt && S.sink >= 1) { S.flipAt = now + (pan ? 1700 : 1250); flip(8.5 + much() * 9, now); }
      for (const j of S.jumps) {
        if (j.go && now > j.go) {
          j.go = 0; j.vy = j.p;
          // so many half turns by the time it is down again
          j.va = (Math.PI * (j.kind ? 1 : Math.max(1, Math.round(j.p / 5)))) / ((2 * j.p) / 0.6);
        }
        if (!j.vy && !j.y) continue;
        j.vy -= 0.6; j.y += j.vy; j.a += j.va;
        if (j.y > 0) continue;
        j.y = 0; j.vy = 0; if (!j.kind) j.a = Math.round(j.a / Math.PI) * Math.PI; j.va = 0;
        if (pan && !(j.i % 4)) { sizzle(); for (let i = 0; i < 4; i++) puff(VESSEL.pan.x + j.x + rand(-40, 40), VESSEL.pan.rim, rand(-1.6, 1.6), rand(-2.6, -1), '#ffffff', rand(3, 7), 0.2, 0.035); }
      }
      // the side that is down gets brown
      const down = S.jumps.length ? Math.round(S.jumps[0].a / Math.PI) % 2 : 0;
      if (pan && S.jumps.length && !S.jumps[0].y) S.sides[1 - down] = Math.min(1, S.sides[1 - down] + 16.666 / 4200);
      if (pan && Math.random() < 0.05) sizzle();
    }
    function blend(now) {
      S.sink = S.heat;
      const on = (now - S.since) % 1700 < 1050 && now - S.since > 500;
      S.whirr += (Math.max(on ? 0.75 : 0, S.phase === 'count' ? 0.5 : 0) - S.whirr) * 0.08;
      if (S.whirr > 0.25 && now > S.flipAt) { S.flipAt = now + 230; whirr(S.whirr); }
      // too much, or too fast, and it comes out at the top
      const over = Math.max(much() - 0.35, (S.whirr - 1.1) * 0.7) * (S.whirr > 0.4 ? 1 : 0);
      S.pop += ((over > 0 ? over : 0) - S.pop) * 0.12;
      if (over <= 0) return;
      const { x, rim } = VESSEL.blender, col = rgb(mush());
      if (Math.random() < 0.35 + over) puff(x + rand(-30, 30), rim - 14, rand(-5, 5) * (0.6 + over), rand(-7, -3) * (0.7 + over), col, rand(4, 9), 0, 0.014, 0.24);
      if (now - S.threw > 1500) {
        const g = S.guests.filter((o) => !o.splat && !o.from && !(S.snack && o.kind === 'duck'))[0];
        if (!g) return;
        S.threw = now;
        for (let i = 0; i < 9; i++) { const T = rand(44, 54), gx = g.x + rand(-16, 16); puff(x, rim - 14, (gx - x) / T / 0.64, (g.y - rim) / T - 0.12 * T, col, rand(5, 9), 0, 0.017, 0.24); }
        after(820, () => { g.splat = col; g.sqv += 0.2; g.mood = 'wow'; g.until = S.t + 1100; noise(900, 0.16, 0.25); plop(0.7); if (!talking()) say(phrase('splat', { g: g.kind })); for (const [i, o] of others(g).entries()) after(200 + i * 160, () => { hop(o, 3.4); o.mood = 'yum'; o.until = S.t + 900; }); });
      }
    }
    // the color it turns into
    const mush = () => broth().map((v, i) => lerp(v, S.dish ? lerp(S.dish.sauce[i], 255, 0.3) : v, S.heat)); // (with milk in it)
    // a tap, or a number in the countdown
    function beat(p, now, tap = false) {
      if (S.how === 'blender') { S.whirr = tap ? Math.min(2, S.whirr + 0.25 + p * 0.03) : 1; whirr(S.whirr); } else if (S.how === 'pan' || S.how === 'bowl') flip(p, now);
    }
    // hats are eaten, faces licked clean
    function tidyFaces() {
      S.guests.forEach((g, i) => { if (g.hat || g.splat) after(300 + i * 260, () => { g.hat = null; g.splat = null; munch(); g.mood = 'yum'; g.until = S.t + 900; hop(g, 3); }); });
    }

    function cook(now) {
      const l = S.lid;
      let hot = true;
      if (S.bake) {
        hot = oven(now); spill();
        if (hot && Math.random() < 0.02 + S.heat * 0.05) sizzle();
      } else if (S.how === 'blender') blend(now);
      else if (S.how !== 'pot') fryOrToss(now);
      else {
        // the lid sits on whatever is in the pot, however high that is
        const rest = POT.rim - heapH();
        if (l.on) l.y = rest;
        else {
          l.vy += 0.7; l.y += l.vy;
          if (l.y > rest) { l.y = rest; l.on = true; noise(900, 0.12, 0.2); tone('triangle', 700, 500, 0.3, 0.08); }
        }
        S.sink = S.heat;
      }
      if (S.phase === 'cook' && hot) S.heat = Math.min(1, S.heat + 16.666 / COOK_MS);
      if (hot && S.how !== 'bowl' && S.how !== 'blender' && Math.random() < 0.05 + S.heat * 0.2) steam();
      // the same stove warms the nest
      const e = S.eggs[0];
      if (e) {
        const due = S.hatchAt - now;
        e.cracks = clamp(1 - due / 1500, 0, 1);
        if (e.cracks > 0 && Math.random() < 0.06) { e.wob = 1; crack(); }
        if (due <= 0 && !talking()) hatch(e, now);
      } else if (S.phase === 'cook' && S.heat >= 1 && now > S.hatchAt && !talking() && tidied()) {
        setPhase('count', now); S.count = 4; S.countAt = now;
      }
      if (S.phase === 'count' && now >= S.countAt && !talking()) {
        S.count--; S.countAt = now + COUNT_MS;
        if (S.count > 0) { say(cap(toWords(S.count)) + '!', 'keep', S.count); beat(9 + S.count, now); tone('triangle', 330 + (3 - S.count) * 90, 330 + (3 - S.count) * 90, 0.2, 0.12); } else reveal(now);
      }
    }
    // White, unless there is something in there that should not be.
    function steam(big) {
      const odd = sillyPot();
      const c = odd.length ? FOODS[odd[Math.floor(Math.random() * odd.length)]].c.map((v) => lerp(v, 255, 0.35)) : [255, 255, 255];
      if (S.bake) puff(OVEN.x + rand(-90, 90), OVEN.y - 42, rand(-0.6, 0.6), rand(-1.6, -0.6), rgb(c), rand(4, 8) * (big ? 2 : 1), 0.2, 0.016);
      else puff(POT.x + rand(-80, 80), VESSEL[S.how].rim - heapH() - 6, rand(-0.6, 0.6), rand(-2.4, -1), rgb(c), rand(6, 12) * (big ? 2 : 1), 0.25, 0.012);
      if (Math.random() < 0.3) bubble();
    }
    function hatch(e, now) {
      S.eggs.shift();
      const h = HATCH[e.kind];
      const x = eggX(e.slot);
      const g = newGuest(e.kind, 0);
      g.x = x; g.y = NEST.y - 20; g.from = { x, y: NEST.y - 20, at: now };
      g.mood = 'wow'; g.until = now + 1800;
      S.guests.push(g);
      S.hatchAt = now + HATCH_MS;
      say('It’s ' + h.a + ' ' + e.kind + '! ' + h.noise);
      crack(); pop(1.4);
      for (let i = 0; i < 12; i++) puff(x, NEST.y - 15, rand(-4, 4), rand(-6, -1), i % 2 ? h.shell : h.mark, rand(3, 6), 0, 0.02, 0.25);
    }

    // An ordinary dinner lifts the lid. A silly one blows it off.
    function reveal(now) {
      setPhase('reveal', now);
      const d = S.dish;
      S.named = false; S.leave = null; S.built = 0; S.burped = false; S.finished = false;
      S.left = { main: 1 };
      S.seen = { main: d.n > 2 ? 0 : 1 }; // a tower is built up while you watch
      S.turns = whoEatsWhat(d, S.guests.length);
      const odd = d.odds.length > 0;
      tidyFaces();
      if (S.lid) { S.lid.on = false; S.lid.vy = odd ? -15 : -11; S.lid.vx = odd ? -3.4 : -2.4; }
      if (odd) {
        S.shake = 14; bang();
        for (let i = 0; i < 46; i++) steam(true);
      } else { if (S.bake) ding(); pop(0.8); noise(1400, 0.6, 0.2); }
      for (let i = 0; i < (odd ? 34 : 16); i++) puff(rand(240, 720), rand(150, 380), rand(-1, 1), rand(-1.4, 0), 'rgb(255,250,242)', rand(30, 60), 0.5, 0.013);
    }
    // One turn each, or more if there is a lot that is silly. Anything silly first,
    // then dinner, then what is on the side. A big dinner is shared out fairly.
    //   key: what gets less, and by which part of it.   n: how many are eaten.
    function whoEatsWhat(d, G) {
      // nothing to eat but silly things: those are shared out like any other food
      const only = !d.id && !d.heap.length, plate = only ? d.odds : d.heap;
      const turns = only ? [] : d.odds.map(({ k, n }) => ({ k, key: k, part: 1, n, what: some(k, n) }));
      const share = (n, i, of) => Math.floor(n / of) + (i < n % of ? 1 : 0);
      const sides = d.sides.map(({ k, n }) => ({ k, key: k, part: 1, n, what: some(k, n) }));
      const others = d.more.map((q, i) => ({ d: q, key: 'more' + i, part: 1, n: q.n, many: q.n > 2, what: q.n > 1 ? q.name : q.bite }));
      const free = Math.max(1, G - turns.length);
      if (d.id && d.n >= G) {
        for (let i = 0; i < G; i++) { const n = share(d.n, i, G); turns.push({ key: 'main', part: n / d.n, n, many: true, what: oneOf(d.r, d.plain, n) }); }
        turns.push(...others, ...sides.slice(0, 2 - others.length));
      } else if (d.id) {
        const beside = [...others, ...sides].slice(0, free - 1), m = free - beside.length;
        // (some of it stays on the plate, to finish together)
        const main = Array.from({ length: m }, () => ({ key: 'main', part: 0.65 / m, n: 1, what: d.bite }));
        turns.push(main.shift(), ...beside, ...main);
      } else {
        const slots = Math.max(free, plate.length);
        plate.forEach(({ k, n }, i) => {
          const m = Math.min(n > 1 || !only ? 99 : 1, share(slots, i, plate.length));
          for (let j = 0; j < m; j++) { const q = n >= m ? share(n, j, m) : 1; turns.push({ k, key: k, part: n >= m ? q / n : 1 / m, n: q, many: q > 2, what: n < 2 && m > 1 && !FOODS[k].some ? 'a bite of ' + FOODS[k].say : some(k, q) }); }
        });
      }
      return turns;
    }

    // One turn is said once and eaten in a few bites, one after another.
    const tasteOf = (t) => { const a = t.k ? TASTE[t.k] : t.d ? TASTE[t.d.id] : S.dish.id && TASTE[S.dish.id]; return a ? a[S.biteN % a.length] : 'Yum!'; };
    function guestBite(now) {
      const g = S.guests[S.biteN % S.guests.length], t = S.turns[S.biteN];
      const words = { g: g.kind, a: t.what, m: t.k ? '' : t.what.replace(/^some /, ''), y: tasteOf(t) };
      const own = !t.k && !t.many && (t.d || S.dish).type !== 'soup' && Math.random() < 0.5;
      say(phrase(t.k && FOODS[t.k].silly ? 'biteOdd' : t.many ? 'many' : own ? 'biteOf' : 'bite', words));
      const m = t.k && t.n < 2 ? 1 : t.n > 2 ? 4 : 3;
      for (let i = 0; i < m; i++) after(i * CHEW_MS, () => bite(g, { ...t, part: t.part / m, n: Math.ceil(t.n / m) }, i ? null : t));
      S.biteN++;
    }
    // whole: this is the first bite of that turn, and what it does goes by all of it.
    function bite(g, t, whole) {
      S.left[t.key] = Math.max(0, partLeft(S.left, t.key) - t.part);
      if (S.left[t.key] < 1e-6) S.left[t.key] = 0;
      S.bites.push({ t, g, at: S.t, q: 0, done: false, whole });
    }
    // What is still on the table when everybody has had a turn: they finish it together,
    // one thing after another, and each is said by name, until every plate is empty.
    function sharing() {
      const d = S.dish, on = (q) => partLeft(S.left, q.key) > 0, part = (q) => partLeft(S.left, q.key);
      const main = [{ key: 'main', n: d.n }].filter((q) => d.id && on(q));
      const more = d.more.map((q, i) => ({ d: q, key: 'more' + i, n: q.n, what: q.name })).filter(on);
      const small = [...d.heap, ...d.odds, ...d.sides].map(({ k, n }) => ({ k, key: k, n, what: some(k, n) })).filter(on);
      const groups = main.map((q) => ({ of: [q], say: phrase('last', { m: d.n > 1 && !d.r.of ? plural(d.plain) : d.plain }) }));
      for (const q of more) groups.push({ of: [q], say: phrase('share', { a: q.what }) });
      // two small things in one breath
      for (let i = 0; i < small.length; i += 2) {
        const two = small.slice(i, i + 2);
        groups.push({ of: two, say: phrase('share', { a: listed(two.map((q) => (part(q) < 1 ? 'the last of the ' + FOODS[q.k].say : q.what))) }) });
      }
      if (d.rest.length && partLeft(S.left, 'rest') > 0) groups.push({ of: [{ key: 'rest', n: inAll(d.rest), rest: true }], say: phrase('share', { a: (d.rest.length < 3 ? '' : 'the ') + restOf(d.rest) }) });
      return groups;
    }
    function shareOut(now) {
      const { of, say: line2 } = S.shares.shift();
      say(line2);
      const bites = of.flatMap((q) => {
        const m = q.k && q.n < 3 ? q.n : Math.min(6, Math.max(4, q.n)), all = partLeft(S.left, q.key);
        return Array.from({ length: m }, (_, i) => ({ ...q, i, part: all / m + 1e-7, n: Math.ceil((q.n * all) / m), k: q.rest ? S.dish.rest[i % S.dish.rest.length].k : q.k }));
      }).sort((x, y) => x.i - y.i);
      bites.forEach((t, i) => after(250 + i * GOBBLE_UP, () => bite(S.guests[i % S.guests.length], t, null)));
      S.biteAt = now + 700 + bites.length * GOBBLE_UP;
      if (!S.shares.length) cue(() => say(phrase('allGone')));
    }

    // Something silly has gone in. It chews, and shakes, for as long as the words last.
    // Then it turns out whether it likes that.
    function fuse(g, t) {
      munch(); g.fuse = true; g.mood = 'calm'; g.until = S.t + 9000; g.chewT = S.t + 9000;
      cue(() => { g.fuse = false; g.chewT = 0; g.until = S.t; verdict(g, t); });
    }
    function verdict(g, t) {
      const fan = S.guests.find((o) => o !== g && loves(o, t.k) && !o.from && !(S.snack && o.kind === 'duck'));
      if (loves(g, t.k) || !S.guests.some((o) => loves(o, t.k))) { react(g, t, S.t); return; }
      S.sours++;
      cutShort();
      const words = { g: g.kind, p: several(t.k), o: fan ? fan.kind : '' };
      Object.assign(g, { mood: 'yuck', tint: '#c3cf8a', until: S.t + 2300, open: 1 }); g.sqv += 0.3; g.full = Math.min(4, g.full + 0.1);
      for (let i = 0; i < 7; i++) after(i * 80, () => { g.lagv += i % 2 ? 0.35 : -0.35; g.x += i % 2 ? 7 : -7; });
      if (fan && S.sours % 2) {
        // out with it, and somebody else is delighted
        loudly(() => raspberry(0.4)); holdVoice(520);
        const m = Math.min(7, t.n);
        for (let i = 0; i < m; i++) S.spits.push({ k: t.k, from: g, to: fan, at: S.t + 180 + i * 80, last: i === m - 1, a: rand(0, 6) });
        for (let i = 0; i < 12; i++) puff(g.x + g.face * 24, g.y + 16, g.face * rand(1, 6), rand(-3, 1), '#d6eef6', rand(2, 5), 0, 0.03, 0.2);
        say(phrase('blech', words));
        cue(() => react(fan, t, S.t, phrase('passed', words)));
      } else {
        // down with it, and never again
        loudly(() => { raspberry(0.55); }); after(600, gulp); holdVoice(650);
        say(phrase('gulped', words));
        cue(() => { react(g, t, S.t, null); g.mood = 'yuck'; });
      }
    }
    const SPIT_MS = 560;
    function spitting(now) {
      for (const q of [...S.spits]) {
        if (now < q.at + SPIT_MS) { if (now > q.at) { q.to.open = Math.max(q.to.open, 0.9); q.a += 0.25; } continue; }
        S.spits.splice(S.spits.indexOf(q), 1);
        plop(1.2); q.to.sqv += 0.12; q.to.mood = 'yum'; q.to.until = now + 900;
        if (q.last) { gulp(); q.to.chewT = now + 700; }
      }
    }

    // line: what is said about it, or null for nothing. Without one, one of its own.
    function react(g, t, now, line2) {
      const { k, n } = t;
      const does = (k && FOODS[k].does) || 'yum';
      g.big = Math.min(5, Math.sqrt(n));
      g.does = does; g.until = now + (does === 'yum' ? 3000 + g.big * 300 : does === 'float' ? 1330 : 1700 + g.big * 160); g.full = Math.min(4, g.full + 0.4 + 0.3 * g.big);
      g.mood = MOOD[does] || 'yum'; g.tint = TINT[does] || null;
      if (does === 'yum') { munch(); g.chewT = now + 1500; g.mood = 'calm'; } else {
        // first the noise, then the words
        cutShort(); S.gagAt = now;
        if (line2 !== null) { holdVoice(HOLD[does]); say(line2 || cryFor(k, g.kind)); }
        loudly(() => { NOISE[does](); domino(g, does, g.big); });
        if (does === 'squeak') g.hop = -5.4;
        if (does === 'fire') S.shake = Math.max(S.shake, g.big * 3 - 3);
        if (does === 'glow') g.glow = true;
        // and for the rest of the evening it sounds like that
        if (does === 'squeak' || does === 'music' || does === 'bubbles') g.voice = does;
      }
      // a mountain of beans is a mountain of beans
      const beans = k === 'beans' || (!k && (t.d || S.dish).id === 'ricebeans') ? n / (n + 10) : 0;
      g.after = () => {
        munch(); g.mood = 'yum';
        if (beans > 0.25) {
          toot(beans); g.hop = -3 - beans * 9; S.shake = beans * 8; say(phrase('toot'));
          for (let i = 0; i < beans * 40; i++) puff(g.x + rand(-14, 14), g.y + 70, rand(-3, 3), rand(-2.4, 0.4), i % 2 ? '#d9c79a' : '#e9ddb8', rand(6, 12), 0.35, 0.018);
        }
      };
    }

    // What it has swallowed can be heard with every bite.
    function squeal(g) {
      if (!g.voice || S.t - (g.said || 0) < 380) return;
      g.said = S.t; g.sqv += 0.12;
      if (g.voice === 'squeak') tone('sine', 900, 1750, 0.09, 0.14); else if (g.voice === 'music') { toots(rand(0.9, 1.1)); g.blow = S.t; } else { pop(1.8); puff(g.x + g.face * 24, g.y + 12, g.face * 1.4, -1.6, '#c9f0fa', 9, 0.03, 0.012); }
    }
    function guests(now) {
      const n = S.guests.length;
      const eating = S.phase === 'eat' || S.phase === 'rest';
      const plate = plateNow();
      S.guests.forEach((g, i) => {
        const tx = seatNow(i, n);
        if (g.from) {
          const q = clamp((now - g.from.at - 700) / 900, 0, 1);
          g.x = lerp(g.from.x, tx, ease(q)); g.y = lerp(g.from.y, SEATS.y, q) - Math.sin(q * Math.PI) * 130 - Math.abs(Math.sin((now - g.from.at) * 0.008)) * 14 * (1 - q);
          g.grown = 0.55 + 0.45 * q;
          if (q === 1) { g.from = null; boing(0.9, 0.08); }
          return;
        }
        const dx = (tx - g.x) * 0.08;
        g.x += dx;
        if (g.does === 'float' && now < g.until) {
          // hanging from an umbrella
          g.up = true; g.hop = 0; g.y += (SEATS.y - 84 - Math.sin(now * 0.006 + g.id) * 7 - g.y) * 0.085;
        } else { g.hop += 0.45; g.y += g.hop; }
        if (g.up && g.y >= SEATS.y) { g.up = false; thump(g); }
        if (g.y > SEATS.y) { if (g.hop > 1) g.sqv += g.hop * 0.045; g.y = SEATS.y; g.hop = 0; }
        if (g.fuse) { g.sqv += Math.sin(now * 0.05) * 0.035; g.x += Math.sin(now * 0.07) * 0.9; }
        if (g.after && now > g.chewT) { const f = g.after; g.after = null; f(); }
        if (now > g.until) {
          g.tint = null; g.does = null;
          g.mood = S.phase === 'count' ? 'wow' : S.phase === 'rest' ? (S.shower ? 'calm' : 'sleepy') : S.phase === 'reveal' ? 'wow' : 'calm';
        }
        // The bite on its way to this one: lean over, open wide, fork up.
        const b = S.bites.find((q) => q.g === g && q.q < 1), wow = g.mood === 'wow';
        const side = clamp((plate.x - g.x) / 90, -1, 1);
        const gobbling = S.gulps.some((u) => u.g === g);
        g.gaze += ((S.shower && !g.does ? 1 : 0) - g.gaze) * 0.1;
        g.open += ((b || gobbling ? 1 : g.mood === 'yuck' ? 0.8 : S.shower && !g.does ? 0.75 : g.mood === 'fire' ? 1 : wow ? 0.5 : 0) - g.open) * (gobbling ? 0.35 : b ? 0.2 : 0.16);
        g.chew += ((now < g.chewT ? 1 : 0) - g.chew) * 0.2;
        g.lean += ((b ? side : eating && S.bites.some((q) => q.q < 1) ? side * 0.4 : 0) - g.lean) * 0.12;
        g.face += ((eating && plate.x > g.x + 20 ? 1 : -1) - g.face) * 0.14;
        // they can hardly wait
        if (S.phase === 'count' && g.y === SEATS.y && Math.random() < 0.06) g.hop = -3;
        g.bang += ((S.phase === 'count' ? 1 : 0) - g.bang) * 0.08;
        g.look = eating ? side : S.phase === 'reveal' ? clamp((480 - g.x) / 200, -1, 1) : -1;
        g.lookY = eating && !b ? 1.5 : 0;
        g.sqv += -g.sq * 0.16 - g.sqv * 0.16; g.sq = clamp(g.sq + g.sqv, -1, 1);
        // the floppy parts are a moment behind
        g.lagv += -g.lag * 0.1 - g.lagv * 0.12 - dx * 0.02 + g.hop * 0.012 * (g.id % 2 ? 1 : -1); g.lag = clamp(g.lag + g.lagv, -1, 1);
        const much = g.big; // thirty peppers are not one pepper
        if (g.does === 'fire' && Math.random() < 0.65) for (let j = 0; j < much; j++) puff(g.x + rand(-4, 4), g.y + 14, rand(-1.6, 1.6) * much, rand(-4.5, -2) * (0.8 + much * 0.2), Math.random() < 0.5 ? '#ff9a2e' : '#ffd84a', rand(5, 10) * (0.8 + much * 0.2), 0.1, 0.035);
        if (g.does === 'stink' && Math.random() < 0.1 * much * much) puff(g.x + rand(-20, 20) * much, g.y - 20, rand(-0.3, 0.3) * much, -0.8, '#a8bf62', rand(4, 8) * much, 0.1, 0.015);
        if (g.does === 'bubbles' && Math.random() < 0.3 * much) puff(g.x + rand(-6, 6), g.y + 12, rand(-1.4, 1.4) * much, rand(-2.6, -1.2), Math.random() < 0.5 ? '#c9f0fa' : '#f3d9fa', rand(5, 12) * (0.8 + much * 0.25), 0.03, 0.009);
      });
    }
    // Where dinner stands: in the middle, or at the end of the table if it is tall.
    const plateNow = () => (S.tall ? { x: seat(0, S.guests.length + 1) - 10, y: PLATE.y, s: 0.62, sideX: [150, 262] } : { x: PLATE.x, y: PLATE.y, s: 0.78, sideX: [-146, 146] });

    const isBig = (d) => d.n > 2 || d.more.some((q) => q.n > 2) || d.heap.some((q) => q.n > 9);
    function dinner(now) {
      const t = now - S.since, d = S.dish;
      const grow = d.n > 2 ? 700 + 1100 * (d.n / (d.n + 12)) : 0;
      S.door += ((S.bake && S.phase === 'reveal' ? 1 : 0) - S.door) * 0.14;
      if (S.phase === 'reveal') {
        if (grow && S.seen.main < 1) {
          S.seen.main = clamp((t - 350) / grow, 0.001, 1);
          const at = Math.floor(S.seen.main * Math.min(d.n, 14));
          if (at > S.built) { S.built = at; tone('triangle', 260 + at * 55, 330 + at * 60, 0.09, 0.12); }
        }
        if (!S.named && t > 900 + grow) {
          S.named = true; tada();
          say(phrase(isBig(d) ? 'readyMany' : d.odds.length ? 'readyOdd' : 'ready', { d: d.name }), 'keep');
          if (d.more.length) say(phrase('andMore', { a: listed(d.more.map((q) => q.name)) }), 'keep', null, 'more');
          if (d.sides.length) say(phrase('sides', { a: listed(d.sides.map((q) => some(q.k, q.n))) }), 'keep', null, 'sides');
          if (d.rest.length) say(phrase('rest', { a: restOf(d.rest) }), 'keep', null, 'rest');
        }
        if (S.leave === null && S.named && t > REVEAL_MS + grow && !talking()) { S.leave = now; S.tall = dishTall(d) > 150; }
        if (S.leave !== null && now - S.leave > 800) { setPhase('eat', now); S.biteAt = now + 300; }
      } else if (S.phase === 'eat') {
        if (now > S.biteAt && !talking()) {
          if (S.biteN < S.turns.length) { S.biteAt = now + BITE_MS; guestBite(now); } else if (!S.finished) { S.shares = S.shares || sharing(); S.finished = S.shares.length < 2; if (S.shares.length) shareOut(now); } else if (!tableClear(now)) return; else if (!S.burped) {
            // the one who ate most, if it was enough to hear
            S.burped = true;
            const g = S.guests.reduce((a, b) => (b.full > a.full ? b : a)), q = clamp((g.full - 1.3) / 2.6, 0, 1);
            if (q > 0.1) { S.biteAt = now + 1900; tableGag(g, nextGag(), q, now, true); }
          } else {
            setPhase('rest', now); S.bites = [];
            say(phrase(isBig(d) ? 'nightMany' : 'night'), 'keep'); S.suppers++; lullaby();
            for (const q of [d, ...d.more]) if (q.id) S.had = [...S.had.filter((id) => id !== q.id), q.id].slice(-HAD);
          }
        }
        for (const b of S.bites) {
          b.q = clamp((now - b.at) / 420, 0, 1);
          if (b.q < 1 || b.done) continue;
          b.done = true;
          if (b.whole) { if (b.whole.k && FOODS[b.whole.k].silly) fuse(b.g, b.whole); else { react(b.g, b.whole, now); squeal(b.g); } continue; }
          // one more mouthful
          munch(); squeal(b.g); b.g.chewT = Math.max(b.g.chewT, now + 420); b.g.sqv += 0.05; b.g.full = Math.min(4, b.g.full + 0.03);
          if (!b.g.does && b.g.mood !== 'yum') { b.g.mood = 'yum'; b.g.until = now + 420; }
        }
      } else if (S.phase === 'rest' && t > REST_MS && !talking() && tableClear(now)) goTo(openShop, now);
      if (S.phase !== 'reveal') for (const k2 of Object.keys(S.left)) { const q = lerp(partLeft(S.seen, k2), S.left[k2], 0.09); S.seen[k2] = Math.abs(q - S.left[k2]) < 0.004 ? S.left[k2] : q; }
      const l = S.lid;
      if (l) { l.vy += 0.35; l.x += l.vx; l.y += l.vy; l.a -= 0.13; if (l.y > VH + 100) S.lid = null; }
    }

    function step(now) {
      S.t = now;
      for (const q of S.soon.filter((o) => now >= o.at)) { S.soon.splice(S.soon.indexOf(q), 1); if (now - q.at > 400) silently(() => q.f(now)); else q.f(now); }
      if (S.gag) gagStep(now);
      if (S.phase === 'shop') shop(now);
      else {
        if (S.phase === 'unload') unload(now);
        else if (S.phase === 'mix') mix(now);
        else if (S.phase === 'cook' || S.phase === 'count') cook(now);
        else dinner(now);
        // the cart rolls off when it is empty, and back in if there is more
        S.cartX = S.phase === 'unload' ? Math.min(0, S.cartX + 5) : Math.max(-300, S.cartX - 2.7);
        if (S.phase === 'unload' || S.phase === 'mix') S.door *= 0.86;
        if (atTable()) rainOnTable(now);
        guests(now);
        tidy(now);
      }
      S.duckLook += (S.duckFat - S.duckLook) * 0.12;
      S.bounce *= 0.93;
      const sleeps = S.phase === 'rest' && !S.shower; S.dark += ((sleeps ? 1 : 0) - S.dark) * (sleeps ? 0.022 : 0.12);
      if (S.spits.length) spitting(now);
      for (const e of S.eggs) e.wob *= 0.95;
      // In close for dinner, to see the faces, but far enough back to see all of a
      // tower. A little closer for baking, to see in at the window.
      const close = S.phase === 'eat' || S.phase === 'rest', bakes = S.bake && (S.phase === 'cook' || S.phase === 'count');
      // and a little for the pan and the others, unless there is a mountain on them
      const near = !S.bake && S.how !== 'pot' && (S.phase === 'cook' || S.phase === 'count') && heapH() < 60;
      const plate = plateNow();
      const z = close ? clamp(VH / (dishTall(S.dish, partLeft(S.seen, 'main'), S.dish.odds.some((q) => partLeft(S.seen, q.k) > 0), S.seen) * plate.s + 90), 1, S.guests.some((g) => g.up || g.does === 'float') ? 1.3 : 1.85) : bakes ? 1.3 : near ? 1.2 : 1;
      S.z += (z - S.z) * 0.05;
      S.cx += ((close ? VW - VW / 2 / z : bakes || near ? 545 : VW / 2) - S.cx) * 0.05;
      S.cy += ((close ? Math.max(VH / 2 / z, 484 - VH / 2 / z) : bakes ? 318 : near ? 300 : VH / 2) - S.cy) * 0.05;
      if (S.thrown.length) fall();
      S.jerk *= 0.86;
      S.shake *= 0.9; S.stir *= 0.95;
      S.sheepHop = Math.max(0, S.sheepHop - 0.03);
      for (let i = S.puffs.length - 1; i >= 0; i--) {
        const q = S.puffs[i];
        q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.98; q.r += q.grow; q.life -= q.fade;
        if (q.life <= 0) S.puffs.splice(i, 1);
      }
      for (let i = S.rings.length - 1; i >= 0; i--) { S.rings[i].life -= 0.045; if (S.rings[i].life <= 0) S.rings.splice(i, 1); }
      if (S.next && now >= S.nextAt) { const f = S.next; S.next = null; f(now); }
      S.fade += ((S.next ? 1 : 0) - S.fade) * 0.14;
      flushVoice(now);
      hush(!!S.line && !S.line.ended);
    }

    const hello = (kind) => { const s = ANIMAL[kind].noise.slice(0, -1); return phrase('hello', { g: kind, s: s.toLowerCase(), S: s }); };

    // --- tapping -----------------------------------------------------------
    function tapAt(sx, sy, now) {
      S.rings.push({ x: sx, y: sy, life: 1 });
      const x = (sx - VW / 2) / S.z + S.cx, y = (sy - VH / 2) / S.z + S.cy;
      if (S.phase === 'shop') {
        let best = null, bd = REACH;
        for (const q of S.stock) {
          const [qx, qy] = shelfAt(q);
          const d = Math.hypot(qx - x, qy - y);
          if (!q.egg && FOODS[q.kind].silly && d > SILLY_REACH) continue;
          if (d < bd) { bd = d; best = q; }
        }
        if (best) { pick(best, now); return; }
        if (y > 380 && x < DUCK_X + 60) { quack(); S.duckBite = now; say(hello('duck'), 'soft'); return; }
        if (y > 330 && x < CL - 10) { baa(); S.sheepHop = 1; say(hello('sheep'), 'soft'); return; }
        // a tap on the cart shakes the shopping; anywhere else, the shelves
        if (x > CL - 30 && x < CR + 30 && y > CT - 80) {
          // (what is still flying is not in it yet)
          for (const f of S.loose) {
            const v = f.body.velocity;
            if (!f.spilt && f.body.position.y > CT - 30 && Math.abs(v.y) < 1.5) Body.setVelocity(f.body, { x: v.x + rand(-0.8, 0.8), y: v.y - rand(1, 3) });
          }
        } else for (const q of S.stock) q.wob = 1;
        boing(rand(0.7, 1.1), 0.08);
        return;
      }
      for (const g of S.guests) {
        if (Math.hypot(g.x - x, g.y - y) < 44 && !g.from && !(S.snack && g.kind === 'duck')) {
          if (g.hop === 0) g.hop = -5.5;
          boing(rand(0.8, 1.3), 0.08);
          say(hello(g.kind), 'soft');
          return;
        }
      }
      if (S.phase === 'unload' && x < 200) {
        for (const f of S.loose) if (f.landed) Body.setVelocity(f.body, { x: f.body.velocity.x + rand(-1.5, 1.5), y: f.body.velocity.y - rand(1, 4) });
        boing(rand(0.7, 1.1), 0.08); return;
      }
      for (const e of S.eggs) if (Math.hypot(eggX(e.slot) - x, NEST.y - 14 - y) < 24) { e.wob = 1; boing(1.7, 0.07); say(cap(HATCH[e.kind].egg) + '!', 'soft'); return; }
      if (S.phase === 'mix') { S.sink = Math.min(1, S.sink + MIX); S.stir = 1; slosh(); return; }
      if (S.phase === 'cook' && S.bake) {
        // it jumps in its tin, and is done a little sooner
        S.bounce = 1; sizzle(); boing(1.4, 0.05);
        if (S.shut) S.heat = Math.min(1, S.heat + STIR);
        return;
      }
      if (S.phase === 'cook' || S.phase === 'unload') {
        S.stir = 1;
        if (S.phase === 'cook' && S.how !== 'pot') {
          S.quick = now - S.tapped < 650 ? S.quick + 1 : 0; S.tapped = now;
          S.heat = Math.min(1, S.heat + STIR); beat(Math.min(17, 10 + S.quick * 1.4), now, true);
          return;
        }
        slosh();
        if (S.phase === 'cook') { S.heat = Math.min(1, S.heat + STIR); for (let i = 0; i < 3; i++) steam(); }
      } else boing(rand(0.7, 1.1), 0.06);
    }

    // --- drawing -----------------------------------------------------------
    function drawShop(now) {
      ctx.fillStyle = '#d3ebf4'; ctx.fillRect(0, 0, VW, FLOOR);
      ctx.fillStyle = '#c3e1ed';
      for (let x = -(S.scroll % 80); x < VW; x += 80) ctx.fillRect(x, 0, 40, FLOOR);
      // the way out
      const door = SHOP_LEN + 780 - S.scroll;
      const end = door - 90;
      for (const y of SHELVES) {
        ctx.fillStyle = '#b9793c'; ctx.fillRect(0, y, Math.min(VW, end), 12);
        ctx.fillStyle = '#96602c'; ctx.fillRect(0, y + 12, Math.min(VW, end), 5);
      }
      ctx.fillStyle = '#96602c';
      for (let x = 60 - (S.scroll % 312); x < Math.min(VW, end); x += 312) ctx.fillRect(x, 60, 10, 235);
      if (door < VW + 20) {
        ctx.fillStyle = '#7ecbee'; box(ctx, door, 120, 190, FLOOR - 120, 12);
        ctx.fillStyle = '#6fb956'; ctx.fillRect(door, 420, 190, FLOOR - 420);
        ctx.strokeStyle = '#d8462e'; ctx.lineWidth = 12; ctx.strokeRect(door, 120, 190, FLOOR - 114);
      }
      ctx.fillStyle = '#d9c7a4'; ctx.fillRect(0, FLOOR, VW, VH);
      ctx.fillStyle = '#c9b48c';
      for (let x = -(S.scroll % 120); x < VW; x += 120) ctx.fillRect(x, FLOOR, 60, 26);
      for (const q of S.stock) {
        const [x, y] = shelfAt(q);
        if (x < -40 || x > VW + 40) continue;
        const a = Math.sin(now * 0.025 + q.id) * 0.3 * q.wob + Math.sin(now * 0.002 + q.id) * 0.04;
        if (q.egg) drawEgg(ctx, q.kind, x, y + 2, a, 1.02); else drawFood(ctx, q.kind, x, y, a, 1.12);
      }
      const blows = S.gag && S.gag.kind === 'music'; // in front, or nobody sees the trumpet
      if (!blows) drawDuckWalking(now);
      drawSheepAndCart(now);
      if (blows) drawDuckWalking(now);
      drawCartBack(0);
      for (const f of S.loose) if (!f.spilt) drawThing(f, f.body.position.x, f.body.position.y, f.body.angle);
      drawCartFront(0, S.scroll);
      for (const f of S.loose) if (f.spilt) drawThing(f, f.body.position.x, f.body.position.y, f.body.angle);
    }
    function drawThing(f, x, y, a) { if (f.egg) drawEgg(ctx, f.kind, x, y, a, 0.95); else drawFood(ctx, f.kind, x, y, a); }

    const drawLoose = () => { for (const f of S.loose) { const p = f.body.position; if (p.y > -60) drawThing(f, p.x + CART_DX, p.y, f.body.angle); } };

    function drawCartBack(dx) {
      ctx.fillStyle = 'rgba(90,110,140,0.25)';
      ctx.beginPath(); ctx.moveTo(CL - 12 + dx, CT); ctx.lineTo(CR + 12 + dx, CT); ctx.lineTo(CR + dx, CB); ctx.lineTo(CL + dx, CB); ctx.fill();
      line(ctx, [[CL - 12 + dx, CT - 5], [CR + 12 + dx, CT - 5]], '#8fa0b8', 4);
    }
    function drawCartFront(dx, roll) {
      for (let i = 0; i <= 8; i++) { const q = i / 8; line(ctx, [[lerp(CL - 10, CR + 10, q) + dx, CT + 2], [lerp(CL, CR, q) + dx, CB]], 'rgba(120,140,170,0.75)', 2.5); }
      line(ctx, [[CL - 6 + dx, CT + 45], [CR + 6 + dx, CT + 45]], 'rgba(120,140,170,0.75)', 2.5);
      line(ctx, [[HANDLE[0] + dx, HANDLE[1]], [CL - 5 + dx, HANDLE[1]]], '#dc3b30', 8);
      line(ctx, [[CL - 12 + dx, CT + 2], [CL + dx, CB + 6], [CR + dx, CB + 6], [CR + 12 + dx, CT + 2]], '#dc3b30', 8);
      line(ctx, [[CL - 12 + dx, CT + 2], [CR + 12 + dx, CT + 2]], '#dc3b30', 6);
      for (const x of [CL + 24, CR - 24]) {
        line(ctx, [[x + dx, CB + 8], [x + dx, FLOOR - 14]], '#66748c', 6);
        ctx.fillStyle = '#3a4152'; dot(ctx, x + dx, FLOOR - 14, 14);
        ctx.save(); ctx.translate(x + dx, FLOOR - 14); ctx.rotate(roll / 14); line(ctx, [[-8, 0], [8, 0]], '#cfd8e6', 3); line(ctx, [[0, -8], [0, 8]], '#cfd8e6', 3); ctx.restore();
      }
    }
    function drawSheepAndCart(now) {
      const x = 282, s = 1;
      ctx.save(); ctx.translate(x, FLOOR); ctx.scale(s, s);
      drawSheepPushing(ctx, {
        walk: S.scroll * 0.12, moving: S.scroll < SHOP_LEN, push: S.push, hop: S.sheepHop, now,
        hx: (HANDLE[0] - x) / s, hy: (HANDLE[1] - FLOOR) / s,
      });
      ctx.restore();
    }
    // Swells with everything it has eaten, and does whatever that makes it do.
    function drawDuckWalking(now, x = DUCK_X - S.duckLook * 22, y = FLOOR, walk = S.scroll * 0.16, dir = 1) {
      const big = duckBig(), G = S.gag, t = G ? now - G.at : 0, kind = G ? G.kind : '', lift = duckLift();
      let tilt = Math.sin(walk) * 0.05, sx = 1, dx = 0, open = clamp(1 - (now - S.duckBite) / 380, 0, 1);
      const bite = G ? 0 : open;
      if (kind === 'burp') { open = t < 800 ? 1 : 0; sx = 1 - 0.09 * Math.sin(clamp(t / 500, 0, 1) * Math.PI); }
      if (kind === 'hiccups') open = lift > 4 ? 0.7 : 0;
      if (kind === 'sneeze') { tilt = t < 520 ? -0.26 * ease(t / 520) : 0.24 * (1 - clamp((t - 560) / 450, 0, 1)); open = t < 520 ? 0.4 * (t / 520) : t < 900 ? 1 : 0; }
      if (kind === 'rumble') sx = 1 + Math.sin(t * 0.028) * 0.1 * (1 - t / G.ms);
      if (kind === 'jet') { tilt = -0.3 * Math.sin((t / G.ms) * Math.PI); open = 0.6; }
      if (kind === 'float') { tilt = Math.sin(t * 0.004) * 0.12; open = 0.4; }
      if (kind === 'music') { tilt = Math.sin(t * 0.0112) * 0.16; open = lift > 4 ? 0.8 : 0.2; }
      if (kind === 'shiver') dx = Math.sin(t * 0.09) * 3.5;
      if (kind === 'fire') open = 1;
      const what = SILLY_KINDS.find((q) => FOODS[q].does === kind);
      const mood = (what && !FOODS[what].likes.includes('duck') && t > G.ms * 0.45 ? 'yuck' : MOOD[kind]) || { shiver: 'stink', sneeze: t < 520 ? 'stink' : 'wow', burp: 'yum', music: 'yum' }[kind] || (G ? 'wow' : 'calm');
      ctx.save();
      ctx.translate(x + dir * 6 + dx, y - lift); ctx.rotate(tilt * dir); ctx.scale(big * dir * sx, big * (2 - sx));
      drawDuckOnFoot(ctx, { walk: lift > 4 ? now * 0.03 : walk, bite, open, mood, tint: TINT[kind] || (kind === 'shiver' ? '#9fd0ee' : null), fat: 1 + S.duckLook * 0.35, now });
      if (kind === 'music' && t < 900) drawTrumpet(48 * 0.66 + 2, -62, 1, t);
      if (kind === 'float') drawFood(ctx, 'umbrella', 6, -104 - S.duckLook * 6, Math.sin(t * 0.004) * 0.15, 1.5);
      ctx.restore();
      if (kind === 'glow') glowAt(x, y - 46 * big, 90 * big, 0.38 * Math.sin((t / G.ms) * Math.PI), now);
    }
    // at the mouth, and it swells with every toot. t: since the first one
    function drawTrumpet(x, y, s, t) {
      const n = TEMPO * 620, j = Math.min(3, Math.floor(t / n)), q = Math.max(0, 1 - (t - j * n) / (j === 3 ? 420 : n));
      drawFood(ctx, 'trumpet', x + 14 * s, y - q * 3, -0.12 - q * 0.12, s * (1 + q * (j === 3 ? 0.55 : 0.22)));
    }
    function glowAt(x, y, r, much, now) {
      const c = ctx.createRadialGradient(x, y, 4, x, y, r), h = Math.round(48 + Math.sin(now * 0.0009) * 60), a = Math.max(0, much * (0.85 + 0.15 * Math.sin(now * 0.005)));
      c.addColorStop(0, `hsla(${h},95%,72%,${a.toFixed(3)})`); c.addColorStop(1, `hsla(${h},95%,72%,0)`);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = c; dot(ctx, x, y, r);
      ctx.fillStyle = 'rgba(255,250,210,' + Math.min(0.9, a * 1.6).toFixed(3) + ')';
      for (let i = 0; i < 5; i++) { const q = i * 1.26 + now * 0.0004, s = 1.4 + 1.6 * Math.abs(Math.sin(now * 0.004 + i * 2)); dot(ctx, x + Math.cos(q) * r * 0.72, y + Math.sin(q) * r * 0.6, s); }
      ctx.restore();
    }

    function drawKitchen(now) {
      const night = S.dark > 0.01 ? S.dark : 0;
      ctx.fillStyle = '#cfe8dc'; ctx.fillRect(0, 0, VW, FLOOR);
      ctx.fillStyle = '#c0ddd0'; for (let y = 0; y < FLOOR; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < VW; x += 120) ctx.fillRect(x, y, 60, 60);
      ctx.fillStyle = '#c98f56'; ctx.fillRect(0, FLOOR - 20, VW, VH);
      ctx.fillStyle = '#b57c44'; for (let x = 0; x < VW; x += 110) ctx.fillRect(x, FLOOR - 20, 4, 80);
      // window: evening comes at the end
      ctx.fillStyle = '#ffffff'; box(ctx, 664, 34, 176, 136, 8);
      ctx.fillStyle = rgb([lerp(126, 24, night), lerp(206, 28, night), lerp(243, 74, night)]); ctx.fillRect(674, 44, 156, 116);
      ctx.fillStyle = night > 0.4 ? '#fdf3c0' : '#ffe27a'; dot(ctx, 795, 78 + (night < 0.4 ? night * 130 : (1 - night) * 60), 17);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(748, 44, 8, 116); ctx.fillRect(674, 98, 156, 7);

      drawStove(now);
      if (S.cartX > -260) { ctx.save(); ctx.translate(S.cartX, 0); drawCartBack(CART_DX); if (S.phase === 'unload') drawLoose(); drawCartFront(CART_DX, S.cartX); ctx.restore(); }
      drawPot(now);
      drawFlames(now);
      drawNest(now);
      if (S.rainbow > 0.02) {
        // behind them, from one end of the table to the other
        ctx.save(); ctx.globalAlpha = Math.min(1, S.rainbow) * 0.85; ctx.lineWidth = 11;
        const to = Math.PI + clamp(S.rainbow * 1.15, 0, 1) * Math.PI;
        ['#ef6a5a', '#f8a84a', '#fbe06a', '#7fcf7a', '#6fb4ee', '#b58ae0'].forEach((q, i) => { ctx.strokeStyle = q; ctx.beginPath(); ctx.arc(PLATE.x, 400, 188 - i * 10, Math.PI, to); ctx.stroke(); });
        ctx.restore();
      }
      drawTableAndGuests(now);
      if (atTable()) {
        drawLoose();
        for (const u of S.gulps) { const q = ease(u.q); drawFood(ctx, u.kind, lerp(u.x, u.g.x + u.g.face * 20, q), lerp(u.y, mouthY(u.g) + 14, q) - Math.sin(q * Math.PI) * 26, u.a, 1 - q * 0.6); }
      }
      if (S.cloud > 0.02) drawCloud(now);
      drawTray(now);
      for (const t of S.thrown) { ctx.save(); ctx.translate(t.x, t.y); if (t.kind) drawFood(ctx, t.kind, 0, 0, t.a, 0.9); else drawFry(ctx, t.fry, S.sides, t.a, 0, 0.9); ctx.restore(); }
      for (const f of S.floor) drawFood(ctx, f.kind, f.x, f.y, f.a, 0.9);
      if (S.snack) drawDuckWalking(now, S.snack.x, S.snack.y, S.snack.walk, S.snack.dir);
      for (const h of S.hops) if (h.go) drawThing(h, h.x, h.y, h.a);
      if (night) { ctx.fillStyle = 'rgba(28,24,80,' + (night * 0.38).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
      // whoever has a star inside shines, most of all in the dark
      for (const g of S.guests) if (g.glow && !(S.snack && g.kind === 'duck')) glowAt(g.x, g.y + 14, 66 + g.full * 6, 0.13 + night * 0.2, now + g.id * 900);
    }

    // Over the table, as wide as the table, with a mouth that the food comes out of.
    function drawCloud(now) {
      const x = 748, y = S.cy - VH / 2 / S.z - 60 + S.cloud * 96, s = 0.94 + Math.sin(now * 0.012) * 0.03, c = ctx;
      c.save(); c.translate(x, y); c.scale(1.02 / Math.max(1, S.z * 0.72), s);
      c.fillStyle = '#c7d3e4'; for (const [u, v, q] of [[-150, 6, 32], [-104, 14, 40], [-50, 20, 44], [8, 22, 46], [66, 18, 43], [116, 12, 38], [156, 4, 30]]) dot(c, u, v, q);
      c.fillStyle = '#f7faff'; for (const [u, v, q] of [[-140, -4, 32], [-96, -6, 42], [-40, -10, 50], [26, -8, 52], [84, -6, 44], [136, -4, 34]]) dot(c, u, v, q);
      c.fillStyle = '#4a5262'; dot(c, -26, 8, 4.6); dot(c, 26, 8, 4.6);
      c.fillStyle = 'rgba(240,140,150,0.5)'; oval(c, -42, 18, 8, 5); oval(c, 42, 18, 8, 5);
      c.fillStyle = '#7d5a78'; oval(c, 0, 24, 12 + Math.sin(now * 0.02) * 2, 10 + Math.sin(now * 0.02) * 4);
      c.restore();
    }

    // The oven window glows only when something is baking. What is cooked in the pot
    // is heated by the flame under it.
    function drawStove(now) {
      const { x, y, w, h } = OVEN;
      ctx.fillStyle = '#e9edf2'; box(ctx, 200, POT.bottom, 330, FLOOR - POT.bottom + 8, 8);
      ctx.fillStyle = '#6b7484'; ctx.fillRect(200, POT.bottom, 330, 9);
      const cooking = S.phase === 'cook' || S.phase === 'count';
      for (const kx of [462, 487, 512]) { ctx.fillStyle = '#4a5262'; dot(ctx, kx, 424, 8); line(ctx, [[kx, 424], [kx + (cooking ? 5 : 0), 424 - (cooking ? 3 : 6)]], '#cfd8e6', 2.4); }
      if (S.bake && cooking) { ctx.fillStyle = '#ff8a3c'; dot(ctx, 487, 456, 5 + Math.sin(now * 0.008)); } else { ctx.fillStyle = '#b9c2cf'; dot(ctx, 487, 456, 5); }
      // inside
      const x0 = x - w / 2, y0 = y - h / 2, warm = S.bake ? S.heat : 0;
      ctx.save(); ctx.beginPath(); ctx.roundRect(x0, y0, w, h, 8); ctx.clip();
      ctx.fillStyle = rgb([lerp(58, 150, warm), lerp(56, 62, warm), lerp(68, 34, warm)]); ctx.fillRect(x0, y0, w, h);
      if (S.bake && (cooking || S.phase === 'reveal')) {
        ctx.fillStyle = 'rgba(255,170,70,' + (0.25 + warm * 0.3).toFixed(3) + ')'; oval(ctx, x, y + 34, w * 0.62, 50);
        line(ctx, [[x0 + 8, y + h / 2 - 3], [x0 + w - 8, y + h / 2 - 3]], rgb([lerp(110, 255, warm), lerp(80, 110, warm), 60]), 4);
      }
      line(ctx, [[x0, y + h / 2 - 10], [x0 + w, y + h / 2 - 10]], '#aab4c2', 2.5);
      if (S.bake && cooking && now - S.trayAt >= DOOR_MS + TRAY_MS) {
        // on as many racks as it takes
        const { n } = S.dish, racks = Math.min(RACKS, Math.ceil(n / ON_RACK)), up = (h - 6) / racks;
        for (let i = racks - 1; i >= 0; i--) {
          const at = y + h / 2 - 11 - i * up;
          if (i) line(ctx, [[x0, at + 1], [x0 + w, at + 1]], '#aab4c2', 2);
          ctx.save(); ctx.translate(x, at); ctx.scale(1, [1, 0.72, 0.52][racks - 1]);
          drawBaking(ctx, { ...S.dish, n: Math.min(ON_RACK, n - i * ON_RACK) }, S.heat, now, S.bounce * Math.sin(now * 0.03)); ctx.restore();
        }
      }
      ctx.restore();
      // More than it holds: the door cannot shut, they look out over the top of it, and
      // one after another they drop out and lie in front. (All of it goes by the heat.)
      const extra = S.bake && cooking && S.dish && now - S.trayAt >= DOOR_MS + TRAY_MS ? tooMany(S.dish) : 0;
      const over = (extra / (extra + 14)) * ease(clamp(S.heat * 1.6, 0, 1)), out = spills(extra);
      if (over > 0.02) for (let i = 0; i < Math.min(9, extra); i++) {
        const u = ((i * 4) % 9) - 4;
        drawBaked(ctx, S.dish, x + u * 20, y0 - 1 - over * 8 - Math.abs(Math.sin(now * 0.006 + i)) * 3 * over - S.bounce * 5, Math.sin(i * 3) * 0.5, 1, S.heat);
      }
      // the door: a frame with glass in it, hinged at the bottom
      const shut = (1 - S.door) * (1 - over * 0.2);
      if (shut > 0.04) {
        const jolt = over * Math.sin(now * 0.05) * 3;
        ctx.save(); ctx.translate(x + jolt, y + h / 2 + 12 + over * 5); ctx.scale(1 + over * 0.05, shut);
        ctx.strokeStyle = '#c6cfda'; ctx.lineWidth = 12; ctx.beginPath(); ctx.roundRect(-w / 2 - 2, -h - 14, w + 4, h + 6, 10); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.moveTo(-w / 2 + 16, -h - 8); ctx.lineTo(-w / 2 + 50, -h - 8); ctx.lineTo(-w / 2 + 22, -12); ctx.lineTo(-w / 2 + 4, -12); ctx.fill();
        line(ctx, [[-w / 2 + 14, -h - 14], [w / 2 - 14, -h - 14]], '#7d889a', 6);
        ctx.restore();
      } else { ctx.fillStyle = '#c6cfda'; box(ctx, x - w / 2 - 8, y + h / 2 + 4, w + 16, 14, 5); line(ctx, [[x - w / 2 + 10, y + h / 2 + 15], [x + w / 2 - 10, y + h / 2 + 15]], '#7d889a', 5); }
      if (over > 0.02) for (let i = 0; i < out; i++) {
        // over the door, down, a small bounce, and into the row or on top of it
        const q = fallen(i, out);
        if (q <= 0) continue;
        const row = i < 11 ? 0 : i < 20 ? 1 : 2, at = i - [0, 11, 20][row], wide = [11, 9, 6][row];
        const tx = x + (((at * 5) % wide) - (wide - 1) / 2) * 21, ty = FLOOR + 14 - row * 15, fx = x + (((i * 4) % 9) - 4) * 18, v = Math.min(1, q);
        const by = q < 1 ? lerp(y0, ty, v * v) - Math.sin(v * Math.PI) * 26 : ty - Math.max(0, Math.sin(Math.min(1, (q - 1) * 1.4) * Math.PI)) * 7;
        drawBaked(ctx, S.dish, lerp(fx, tx, v), by, Math.sin(i * 5) * 0.5 + (1 - v) * 4, 1.05, S.heat);
      }
    }
    function drawFlames(now) {
      const cooking = S.phase === 'cook' || S.phase === 'count';
      if ((S.how === 'pot' || S.how === 'pan') && cooking) {
        for (let i = -5; i <= 5; i++) {
          const fh = (9 + S.heat * 15) * (0.8 + 0.2 * Math.sin(now * 0.02 + i * 2)), fx = POT.x + i * 15.5;
          for (const [col, q] of [['#3f8fe0', 1], ['#ffb347', 0.6]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - 6 * q, POT.bottom + 3); ctx.quadraticCurveTo(fx - 6 * q, POT.bottom - fh * q * 0.4, fx, POT.bottom + 1 - fh * q); ctx.quadraticCurveTo(fx + 6 * q, POT.bottom - fh * q * 0.4, fx + 6 * q, POT.bottom + 3); ctx.fill(); }
        }
      }
    }
    // from the bowl, round in front, into the oven
    function drawTray(now) {
      if (!S.bake || S.phase !== 'cook') return;
      const q = (now - S.trayAt - DOOR_MS * 0.6) / TRAY_MS;
      if (q < 0 || now - S.trayAt >= DOOR_MS + TRAY_MS) return;
      const e = ease(clamp(q, 0, 1));
      ctx.save(); ctx.translate(lerp(POT.x, OVEN.x, e), lerp(POT.rim + 16, OVEN.y + OVEN.h / 2 - 11, e) - Math.sin(e * Math.PI) * 34);
      const s = 1.25 - e * 0.25; ctx.scale(s, s); drawBaking(ctx, S.dish, 0, now, 0); ctx.restore();
    }

    // Everything in it, and heaped on top of it. The heap is the newest of it.
    function drawContents(now, dy) {
      const { x, rim, r } = VESSEL[S.how], slim = r / 88, H = heapH(), cooked = clamp(S.sink * 1.25, 0, 1);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, rim, r - 6, 60, 0, Math.PI, TAU); ctx.ellipse(x, rim, r - 6, 15, 0, 0, Math.PI); ctx.clip();
      ctx.fillStyle = rgb(broth()); oval(ctx, x, rim + 3, r - 7, 14);
      const batter = S.phase === 'mix' && !S.dish.r.whole;
      if (batter) {
        // streaks that go round with the spoon
        ctx.globalAlpha = 0.45; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const a = now * 0.006 + i * 2.1; ctx.beginPath(); ctx.ellipse(x, rim + 3, 62 - i * 17, 9.5 - i * 2.6, 0, a, a + 1.7); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
      const s = 0.75 * (1 - (batter ? cooked * 0.85 : 0));
      if (H < 4 && s > 0.14) S.pot.slice(-IN_POT).forEach((k2, i) => {
        const a = i * 2.4 + S.counted * 0.1 + Math.sin(now * 0.001) * 0.3 + S.stir * 1.5 + (S.phase === 'mix' ? now * 0.004 : 0);
        drawFood(ctx, k2, x + Math.cos(a) * 52 * slim, rim - 4 + Math.sin(a) * 7 + Math.sin(now * 0.005 + i) * 2, a, s);
      });
      ctx.restore();
      if (H < 4) return;
      ctx.fillStyle = rgb(broth().map((v) => v * 0.86));
      ctx.beginPath(); ctx.moveTo(x - slim * heapHalf(0), rim + 4);
      for (let i = 0; i <= 10; i++) ctx.lineTo(x - slim * heapHalf(i / 10) * 0.86, rim - H * (i / 10) * 0.96);
      for (let i = 10; i >= 0; i--) ctx.lineTo(x + slim * heapHalf(i / 10) * 0.86, rim - H * (i / 10) * 0.96);
      ctx.lineTo(x + slim * heapHalf(0), rim + 4); ctx.fill();
      const from = Math.max(0, S.pot.length - HEAP_SEEN), seen = S.pot.length - from, jig = S.stir * Math.sin(now * 0.02) * 3;
      const places = [];
      for (let i = from; i < S.pot.length; i++) {
        const j = i % seen, q = 1 - Math.sqrt(1 - (j + 0.5) / seen);
        places.push([q, ((j * 0.618) % 1) * 2 - 1, S.pot[i], i]);
      }
      places.sort((a, b) => b[0] - a[0]);
      for (const [q, u, k2, i] of places) drawFood(ctx, k2, x + u * slim * heapHalf(q) + jig * q, rim - 2 - q * H, Math.sin(i * 5) * 0.8 + jig * 0.03, 0.78);
    }

    function drawPot(now) {
      const w = S.swap;
      if (!w) { drawPotNow(now); return; }
      const t = now - w.at, { pot, how, bake } = S;
      S.pot = [];
      const u = clamp(t / 620, 0, 1);
      if (u < 1) {
        // up, over and away
        S.how = w.how; S.bake = w.bake;
        ctx.save(); ctx.translate(POT.x - u * u * 420, 340 - Math.sin(Math.min(1, u * 1.15) * Math.PI) * 190 - u * 60); ctx.rotate(-u * 4.2); ctx.translate(-POT.x, -340);
        drawPotNow(now); ctx.restore();
        S.how = how; S.bake = bake;
      }
      const d = clamp((t - 200) / 320, 0, 1), sq = t > 520 ? Math.exp(-(t - 520) / 110) * 0.22 : 0;
      ctx.save(); ctx.translate(POT.x, POT.bottom - (1 - d * d) * 460); ctx.scale(1 + sq, 1 - sq); ctx.translate(-POT.x, -POT.bottom); drawPotNow(now); ctx.restore();
      S.pot = pot;
      const m = VESSEL[S.how];
      for (const q of w.items) { const v = clamp((t - q.at) / 620, 0, 1); if (v > 0 && v < 1) drawFood(ctx, q.k, lerp(q.x, m.x + (q.x - m.x) * 0.4, v), lerp(q.y, m.rim, v) - Math.sin(v * Math.PI) * q.up, q.a + v * 6, 0.85); }
    }
    function drawPotNow(now) {
      if (S.how !== 'pot' && S.how !== 'oven') { drawVessel(now); return; }
      const { x, rim, bottom, r } = POT;
      const on = S.lid && S.lid.on, much = Math.min(2, 1 + S.pot.length / 60);
      const rattle = on ? S.heat * S.heat * (S.phase === 'count' ? 2 : 1) * much : 0;
      const full = S.phase !== 'eat' && S.phase !== 'rest' && S.phase !== 'reveal' && !(S.bake && S.phase !== 'unload' && S.phase !== 'mix');
      ctx.save();
      ctx.translate(rand(-1, 1) * rattle * 1.8, 0);
      ctx.fillStyle = S.bake ? '#c9d6e6' : '#b43a30'; oval(ctx, x, rim, r, 19);
      if (S.bake) { ctx.fillStyle = '#dfe9f4'; oval(ctx, x, rim + 2, r - 7, 14); }
      if (full) drawContents(now);
      if (S.bake) {
        ctx.fillStyle = '#f7fafc';
        ctx.beginPath(); ctx.moveTo(x - r, rim); ctx.ellipse(x, rim, r, 19, 0, Math.PI, 0, true);
        ctx.bezierCurveTo(x + r - 4, bottom - 24, x + 46, bottom - 6, x + 40, bottom); ctx.lineTo(x - 40, bottom); ctx.bezierCurveTo(x - 46, bottom - 6, x - r + 4, bottom - 24, x - r, rim); ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = '#5f9fdc'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(x, rim + 22, r + 4, 19, 0, 0, Math.PI); ctx.stroke(); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(x, rim + 35, r + 2, 19, 0, 0, Math.PI); ctx.stroke();
        ctx.fillStyle = 'rgba(120,140,170,0.14)'; oval(ctx, x + 74, rim + 62, 34, 70, 0.3); ctx.restore();
      } else {
        ctx.fillStyle = '#dc4b3e';
        ctx.beginPath(); ctx.moveTo(x - r, rim); ctx.ellipse(x, rim, r, 19, 0, Math.PI, 0, true); ctx.lineTo(x + r - 8, bottom - 12);
        ctx.quadraticCurveTo(x + r - 12, bottom, x + r - 26, bottom); ctx.lineTo(x - r + 26, bottom); ctx.quadraticCurveTo(x - r + 12, bottom, x - r + 8, bottom - 12); ctx.fill();
        ctx.fillStyle = '#ef7a6a'; oval(ctx, x - r + 24, rim + 52, 7, 24, 0.05);
        for (const d of [-1, 1]) line(ctx, [[x + d * r, rim + 26], [x + d * (r + 15), rim + 22], [x + d * (r + 15), rim + 40], [x + d * (r - 2), rim + 42]], '#8f2c24', 7);
      }
      ctx.restore();
      const l = S.lid;
      if (l) {
        const b = Math.abs(Math.sin(now * 0.03)) * rattle;
        ctx.save(); ctx.translate(l.x + rand(-1, 1) * rattle * 2, l.y - b * 11); ctx.rotate(l.a + Math.sin(now * 0.045) * 0.09 * rattle + (on ? Math.sin(now * 0.004) * heapH() * 0.0007 : 0));
        ctx.fillStyle = '#c94438'; ctx.beginPath(); ctx.ellipse(0, 0, r + 4, 36, 0, Math.PI, TAU); ctx.ellipse(0, 0, r + 4, 17, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#ef7a6a'; oval(ctx, -34, -18, 20, 5, -0.35);
        ctx.fillStyle = '#ffd95a'; dot(ctx, 0, -40, 11); ctx.restore();
      } else if (full && S.pot.length) {
        const a = S.phase === 'mix' ? now * 0.006 : now * 0.004, reach = S.phase === 'mix' ? 44 : 20 * S.stir;
        line(ctx, [[x + (S.phase === 'mix' ? 0 : 20) + Math.sin(a) * reach, rim + 2 + (S.phase === 'mix' ? Math.cos(a) * 6 : 0)], [x + 62 + Math.sin(a) * reach * 0.4, rim - 74]], '#a9692c', 9);
      }
    }

    // The pan, the blender and the cold bowl.
    function drawVessel(now) {
      const { x, rim, bottom, r } = VESSEL[S.how], raw = S.phase === 'unload', cooking = S.phase === 'cook' || S.phase === 'count';
      const shown = clamp((S.sink - 0.45) * 2.2, 0, 1);
      if (S.how !== 'pan') { ctx.fillStyle = '#b57c44'; box(ctx, x - 104, bottom - 2, 208, 12, 5); ctx.fillStyle = '#d9a766'; box(ctx, x - 104, bottom - 5, 208, 10, 5); }
      const jump = (j) => {
        ctx.save(); ctx.translate(x + j.x * (1 + j.y * 0.002), rim - 2 - j.rest - j.y);
        if (j.kind) { ctx.rotate(j.a); drawFood(ctx, j.kind, 0, 0, 0, 0.82); } else drawFry(ctx, j.fry, S.sides, j.a, j.i, shown);
        ctx.restore();
      };
      if (S.how === 'pan') {
        const dip = S.jerk * 9;
        ctx.save(); ctx.translate(x, rim + 6); ctx.rotate(-S.jerk * 0.09); ctx.translate(-x, -rim - 6 + dip * 0.3);
        line(ctx, [[x - r + 4, rim + 10], [x - r - 62, rim - 4]], '#4a3a34', 13); line(ctx, [[x - r - 26, rim + 3], [x - r - 60, rim - 4]], '#8a5a3a', 11);
        ctx.fillStyle = '#5b6272'; oval(ctx, x, rim, r, 17); ctx.fillStyle = '#3c4250'; oval(ctx, x, rim + 2, r - 7, 13);
        ctx.fillStyle = 'rgba(255,230,140,0.18)'; oval(ctx, x + 10, rim + 4, r - 26, 8);
        if (raw || (cooking && S.sink < 1)) drawContents(now);
        ctx.fillStyle = '#4a5060'; ctx.beginPath(); ctx.moveTo(x - r, rim); ctx.ellipse(x, rim, r, 17, 0, Math.PI, 0, true); ctx.quadraticCurveTo(x + r - 8, bottom, x + r - 34, bottom); ctx.lineTo(x - r + 34, bottom); ctx.quadraticCurveTo(x - r + 8, bottom, x - r, rim); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; oval(ctx, x - r + 32, rim + 20, 20, 5, 0.2);
        ctx.restore();
        if (cooking && shown > 0) for (const j of S.jumps) jump(j);
        return;
      }
      if (S.how === 'bowl') {
        ctx.fillStyle = '#a8713a'; oval(ctx, x, rim, r, 20); ctx.fillStyle = '#8a5a2c'; oval(ctx, x, rim + 3, r - 8, 15);
        if (raw || (cooking && S.sink < 1)) drawContents(now);
        // two big spoons, in and up
        const lift = S.jerk * 34, spoon = (d) => { ctx.save(); ctx.translate(x + d * (62 - S.jerk * 26), rim + 4 - lift); ctx.rotate(d * (0.55 + S.jerk * 0.35)); line(ctx, [[0, 0], [0, -92]], '#e6bd80', 8); ctx.fillStyle = '#e6bd80'; oval(ctx, 0, 4, 12, 17); ctx.fillStyle = '#d3a565'; oval(ctx, 0, 5, 7.5, 11); ctx.restore(); };
        if (cooking) { spoon(-1); spoon(1); if (shown > 0) { ctx.globalAlpha = shown; for (const j of S.jumps) jump(j); ctx.globalAlpha = 1; } }
        ctx.fillStyle = '#c98a4a'; ctx.beginPath(); ctx.moveTo(x - r, rim); ctx.ellipse(x, rim, r, 20, 0, Math.PI, 0, true);
        ctx.bezierCurveTo(x + r - 2, bottom - 18, x + 52, bottom - 3, x + 40, bottom - 3); ctx.lineTo(x - 40, bottom - 3); ctx.bezierCurveTo(x - 52, bottom - 3, x - r + 2, bottom - 18, x - r, rim); ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(120,70,25,0.28)'; ctx.lineWidth = 3; for (const y of [26, 44, 60]) { ctx.beginPath(); ctx.ellipse(x, rim + y - 12, r + 6, 20, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; oval(ctx, x - 58, rim + 34, 12, 26, 0.45); ctx.restore();
        return;
      }
      // the blender: a glass jar on a motor
      const w = S.whirr, sh = cooking ? Math.sin(now * 0.09) * w * 2.4 : 0, foot = bottom - 44, wide = r + 10;
      const wall = (c) => { c.beginPath(); c.moveTo(x - wide, rim); c.lineTo(x - r + 10, foot); c.lineTo(x + r - 10, foot); c.lineTo(x + wide, rim); c.closePath(); };
      ctx.save(); ctx.translate(sh, 0);
      ctx.strokeStyle = 'rgba(150,190,215,0.9)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x + wide - 5, rim + 22); ctx.bezierCurveTo(x + wide + 34, rim + 20, x + wide + 26, foot - 18, x + r - 4, foot - 20); ctx.stroke();
      ctx.save(); wall(ctx); ctx.fillStyle = 'rgba(215,236,246,0.75)'; ctx.fill(); ctx.clip();
      if (cooking) {
        // it goes round, smaller and smaller, until it is all one color
        const top = lerp(rim + 34, rim + 22, much()) - w * 5;
        ctx.fillStyle = rgb(mush()); ctx.fillRect(x - 90, top, 180, 200);
        ctx.fillStyle = rgb(mush().map((v) => v * 0.88)); oval(ctx, x, top, wide - 7, 8 + w * 3); ctx.fillStyle = rgb(mush().map((v) => v * 0.74)); oval(ctx, x, top + 1 + w * 5, 15 * w + 3, 3 + w * 8);
        const s = 0.72 * (1 - S.heat);
        if (s > 0.12) S.pot.filter((_, i, all) => i % Math.ceil(all.length / 14) === 0).forEach((k2, i) => { const a = now * (0.0016 + w * 0.012) + i * 2.4; drawFood(ctx, k2, x + Math.cos(a) * (34 - (i % 3) * 7), top + 20 + ((i * 17) % 74) + Math.sin(a) * 5, a, s); });
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { const a = now * (0.002 + w * 0.012) + i * 2.1; ctx.beginPath(); ctx.ellipse(x, top + 24 + i * 24, 38 - i * 6, 7, 0, a, a + 1.6); ctx.stroke(); }
      }
      ctx.restore();
      if (raw) drawContents(now);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(x - wide + 12, rim + 12); ctx.lineTo(x - wide + 20, rim + 12); ctx.lineTo(x - r + 26, foot - 12); ctx.lineTo(x - r + 20, foot - 12); ctx.fill();
      ctx.strokeStyle = 'rgba(140,180,205,0.95)'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; wall(ctx); ctx.stroke();
      if (cooking) { ctx.save(); ctx.translate(x, rim - S.pop * 46 - Math.abs(Math.sin(now * 0.05)) * S.pop * 14); ctx.rotate(Math.sin(now * 0.04) * S.pop * 0.4); ctx.fillStyle = '#e0584c'; box(ctx, -wide - 3, -11, wide * 2 + 6, 14, 6); box(ctx, -14, -21, 28, 13, 5); ctx.restore(); }
      ctx.restore();
      ctx.fillStyle = '#e0584c'; ctx.beginPath(); ctx.moveTo(x - r + 6, foot); ctx.lineTo(x + r - 6, foot); ctx.lineTo(x + r + 8, bottom - 4); ctx.lineTo(x - r - 8, bottom - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b9433a'; ctx.fillRect(x - r - 8, bottom - 9, r * 2 + 16, 6);
      ctx.fillStyle = w > 0.2 ? '#ffe27a' : '#f7f0e4'; dot(ctx, x, foot + 20, 9);
    }
    function drawHat(g) {
      const top = { sheep: [6, -23], duck: [6, -22], mushroom: [-6, -39] }[g.kind] || [0, -28];
      if (g.splat) { ctx.fillStyle = g.splat; for (const [x, y, r] of g.kind === 'mushroom' ? [[-12, 18, 8], [22, 38, 9], [2, 44, 6], [-20, -14, 10], [14, -30, 8]] : [[-6, -10, 9], [10, -16, 7], [-2, 12, 7], [-20, 40, 11], [8, 50, 8]]) { dot(ctx, x * (g.face < 0 ? -1 : 1), y, r); ctx.fillRect(x * (g.face < 0 ? -1 : 1) - r * 0.35, y, r * 0.7, r * 1.7); } }
      if (!g.hat) return;
      ctx.save(); ctx.translate(top[0] * (g.face < 0 ? -1 : 1), top[1]); ctx.rotate(-0.12 + g.lag * 0.3);
      if (g.hat.kind) drawFood(ctx, g.hat.kind, 0, -9, 0.2, 1); else { ctx.scale(0.72, 0.9); drawFry(ctx, g.hat.fry, [0.8, 0.8], 0, 0, 1); }
      ctx.restore();
    }

    function drawNest(now) {
      if (!S.eggs.length && !S.hops.some((h) => h.egg)) return;
      ctx.fillStyle = '#8a5a2a'; oval(ctx, NEST.x, NEST.y + 2, 60, 13);
      for (const e of S.eggs) {
        const a = Math.sin(now * 0.03) * 0.3 * e.wob;
        drawEgg(ctx, e.kind, eggX(e.slot), NEST.y - 14, a, 0.86, e.cracks);
      }
      ctx.fillStyle = '#b57c3c'; ctx.beginPath(); ctx.ellipse(NEST.x, NEST.y + 1, 62, 17, 0, 0, Math.PI); ctx.fill();
      for (let i = 0; i < 9; i++) line(ctx, [[NEST.x - 56 + i * 12, NEST.y + 2 + (i % 2) * 5], [NEST.x - 42 + i * 12, NEST.y + 7 - (i % 3) * 4]], i % 2 ? '#d9a45c' : '#8a5a2a', 3);
    }

    function drawTableAndGuests(now) {
      const s = seatScale(S.guests.length);
      const one = (g) => {
        ctx.save();
        ctx.translate(g.x, g.y); ctx.scale(s * g.grown, s * g.grown);
        ctx.rotate(Math.sin(now * 0.0016 + g.id) * 0.05 + (g.does === 'stink' ? Math.sin(now * 0.01) * 0.12 : 0));
        drawGuest(ctx, g, now);
        { const [hx, hy] = headLift(g); ctx.translate(hx * g.face, -hy); }
        drawHat(g);
        if (now - g.blow < 700 || (g.does === 'music' && now < g.until)) { ctx.save(); ctx.scale(g.face < 0 ? -1 : 1, 1); const q = Math.max(0, 1 - (now - g.blow) / 300); drawFood(ctx, 'trumpet', 44 - (g.kind === 'mushroom' ? 10 : 0), (g.kind === 'mushroom' ? 34 : 14) - q * 4, -0.1 - q * 0.14, 1.15 * (1 + q * 0.4)); ctx.restore(); }
        if (g.up) drawFood(ctx, 'umbrella', g.kind === 'mushroom' ? 34 * g.face : 30 * g.face, g.kind === 'mushroom' ? -6 : -34, Math.sin(now * 0.006) * 0.12, 1.9);
        ctx.restore();
      };
      const here = S.guests.filter((g) => !g.from && !(S.snack && g.kind === 'duck'));
      for (const g of here) one(g);
      ctx.fillStyle = '#8a5a2a'; ctx.fillRect(566, 420, 16, 92); ctx.fillRect(914, 420, 16, 92);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(562, 378); ctx.lineTo(934, 378); ctx.lineTo(952, 456); ctx.lineTo(544, 456); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(220,80,80,0.30)';
      for (let x = 540; x < 960; x += 48) ctx.fillRect(x, 378, 24, 80);
      for (const y of [392, 426]) ctx.fillRect(540, y, 420, 15);
      ctx.restore();
      ctx.fillStyle = '#dfe5ea'; box(ctx, 544, 454, 408, 11, 4);
      for (const g of here) {
        if (isEater(g.kind)) continue; // hands free
        const up = g.bang * Math.abs(Math.sin(now * 0.014 + g.id)) * 16;
        line(ctx, [[g.x + 26 * s, 392 - up], [g.x + 26 * s, 366 - up]], '#8f9bb0', 4);
        for (const d of [-4, 0, 4]) line(ctx, [[g.x + 26 * s + d, 366 - up], [g.x + 26 * s + d, 357 - up]], '#8f9bb0', 2);
      }
      if (S.dish && (S.phase === 'eat' || S.phase === 'rest')) {
        const p = plateNow();
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s, p.s); drawDish(ctx, S.dish, S.seen, now, p.sideX); ctx.restore();
        for (const b of S.bites) if (b.q < 1) {
          const q = ease(b.q), { k: food, n } = b.t, dish = b.t.d || S.dish, side = S.dish.sides.findIndex((d) => d.k === food);
          const at = b.t.d ? S.dish.more.indexOf(b.t.d) : side >= 0 && S.dish.more.length ? 1 : side;
          const crumb = b.t.rest, tall = side >= 0 || crumb ? 20 : foodTall(dish, b.t.d ? 1 : partLeft(S.seen, 'main')) * p.s * (b.t.d ? BESIDE : 1);
          const mouth = b.g.kind === 'mushroom' ? b.g.face * 10 : b.g.face * 26;
          const x = lerp(p.x + (crumb ? clamp(p.sideX[0] / 146, -1, 1) * 88 * p.s : at < 0 ? 0 : p.sideX[at % 2] * p.s), b.g.x + mouth, q), y = lerp(p.y - Math.min(tall, 300), mouthY(b.g) + 16, q) - Math.sin(q * Math.PI) * 34;
          // it is going in: smaller all the way
          if (food) for (let i = Math.min(7, n) - 1; i >= 0; i--) drawServed(ctx, food, x + Math.sin(i * 2.4) * i * 5 * (1 - q), y - Math.cos(i * 2.4) * i * 5 * (1 - q), FOODS[food].silly ? q * 6 : 0, 1.05 - q * 0.65);
          else if (dish.type === 'soup') drawServed(ctx, dish.tops[0], x, y, 0, 1.05 - q * 0.65); // a spoonful, not the bowl
          else { ctx.save(); const f = 0.36 - q * 0.2, held = { ...dish, n: Math.min(8, n), sides: [], odds: [], more: [], rest: [], held: true }; ctx.translate(x, y + dishTall(held) * f * 0.5); ctx.scale(f, f); drawDish(ctx, held, {}, now); ctx.restore(); }
        }
      }
      for (const u of S.spits) if (now > u.at) { const q = clamp((now - u.at) / SPIT_MS, 0, 1); drawFood(ctx, u.k, lerp(u.from.x + u.from.face * 26, u.to.x + u.to.face * 14, q), lerp(mouthY(u.from) + 14, mouthY(u.to) + 12, q) - Math.sin(q * Math.PI) * 78, u.a, 1.05 - q * q * 0.5); }
      for (const g of S.guests) if (g.from) one(g);
    }

    function drawPuffs() {
      for (const q of S.puffs) { ctx.globalAlpha = clamp(q.life * 1.3, 0, 0.92); ctx.fillStyle = q.c; dot(ctx, q.x, q.y, q.r); }
      ctx.globalAlpha = 1;
    }
    function drawReveal(now) {
      const t = now - S.since;
      const gone = S.leave === null ? 0 : clamp((now - S.leave) / 800, 0, 1);
      ctx.fillStyle = 'rgba(40,26,60,' + (0.45 * clamp(t / 500, 0, 1) * (1 - gone)).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      const up = ease(clamp(t / 800, 0, 1)), away = ease(gone);
      const from = S.bake ? [OVEN.x, OVEN.y] : [POT.x, VESSEL[S.how].rim + (S.how === 'pan' ? 0 : 20)], to = plateNow();
      // as big as it can be and still be seen to the top
      const tall = dishTall(S.dish, S.seen.main), big = Math.min(1.9, 392 / tall), base = lerp(392, 432, clamp((tall - 110) / 200, 0, 1));
      const x = lerp(lerp(from[0], 480, up), to.x, away), y = lerp(lerp(from[1], base, up), to.y, away);
      const s = lerp(lerp(0.4, big, up), to.s, away);
      const beside = [0, 1].map((i) => lerp([-146, 146][i], to.sideX[i], away));
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * 0.004) * 0.025 * (1 - away)); ctx.scale(s, s);
      drawDish(ctx, S.dish, S.seen, now, beside); ctx.restore();
    }
    function drawWord(now) {
      if (S.word === null) return;
      const age = now - S.wordAt;
      if (age > S.wordMs) return;
      const fresh = clamp(1 - age / 260, 0, 1);
      const font = (n) => 'bold ' + n + "px 'IBM Plex Sans', system-ui, sans-serif";
      ctx.globalAlpha = clamp((S.wordMs - age) / 300, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(255,255,255,0.96)';
      const put = (text, x, y, col) => { ctx.fillStyle = col; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
      if (S.num !== null) { ctx.font = font(Math.round(110 + fresh * 8)); put(String(S.num), (POT.x - S.cx) * S.z + VW / 2, 236, '#dc3b30'); }
      // long lines are broken in two, near the middle
      let size = 52, rows = [S.word];
      ctx.font = font(size);
      if (ctx.measureText(S.word).width > VW - 80) {
        const mid = S.word.length / 2;
        const at = [...S.word].reduce((b, ch, i) => (ch === ' ' && Math.abs(i - mid) < Math.abs(b - mid) ? i : b), 0);
        if (at) rows = [S.word.slice(0, at), S.word.slice(at + 1)];
        size = 44; ctx.font = font(size);
        const w = Math.max(...rows.map((r) => ctx.measureText(r).width));
        if (w > VW - 80) size = Math.floor((size * (VW - 80)) / w);
      }
      ctx.font = font(Math.round(size + fresh * 5));
      const y0 = S.phase === 'reveal' || S.low ? (rows.length > 1 ? 474 : 496) : (rows.length > 1 ? 46 : 72);
      rows.forEach((r, i) => put(r, VW / 2, y0 + i * size * 1.05, '#7a2f6a'));
      ctx.globalAlpha = 1;
    }

    function draw(now) {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.save();
      ctx.translate(VW / 2 + rand(-1, 1) * S.shake, VH / 2 + rand(-1, 1) * S.shake);
      ctx.scale(S.z, S.z);
      ctx.translate(-S.cx, -S.cy);
      if (S.phase === 'shop') drawShop(now); else drawKitchen(now);
      if (S.phase === 'reveal') drawReveal(now);
      drawPuffs();
      ctx.restore();
      drawWord(now);
      for (const q of S.rings) {
        ctx.globalAlpha = q.life; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(q.x, q.y, 10 + (1 - q.life) * 46, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (S.fade > 0.01) { ctx.globalAlpha = clamp(S.fade * 1.05, 0, 1); ctx.fillStyle = '#fff6e6'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    }

    // --- input -------------------------------------------------------------
    const toScene = (e) => {
      const rect = canvas.getBoundingClientRect();
      return [((e.clientX - rect.left) / rect.width) * VW, ((e.clientY - rect.top) / rect.height) * VH];
    };
    function onDown(e) {
      e.preventDefault();
      if (e.button > 0) return;
      wake();
      tapAt(...toScene(e), performance.now());
    }
    // A touch only counts as permission to make sound once the finger lifts, so
    // until the voice has been heard, the line just asked for is asked for again.
    function onUp(e) {
      wake();
      if (e.pointerType !== 'mouse' && !S.voiced && S.line && S.t - S.line.at < 1500) speak(S.line, S.t);
    }
    function onKey(e) {
      if (e.code !== 'Space') return;
      if (e.target.closest && e.target.closest('button, a, input')) return;
      e.preventDefault();
      if (e.repeat) return;
      wake();
      if (S.phase === 'shop') tapAt(rand(200, 860), rand(110, 260), performance.now());
      else tapAt(POT.x, POT.rim, performance.now());
    }
    const swallow = (e) => e.preventDefault();
    const onHide = () => {
      caughtUp();
      if (!actx) return;
      if (document.hidden) actx.suspend(); else actx.resume();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('touchstart', swallow, { passive: false });
    canvas.addEventListener('contextmenu', swallow);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);

    // --- sizing ------------------------------------------------------------
    let k = 1;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssScale = Math.min(wrap.clientWidth / VW, wrap.clientHeight / VH) || 1;
      canvas.style.width = Math.round(VW * cssScale) + 'px';
      canvas.style.height = Math.round(VH * cssScale) + 'px';
      canvas.width = Math.round(VW * cssScale * dpr);
      canvas.height = Math.round(VH * cssScale * dpr);
      k = cssScale * dpr;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- loop: fixed physics step ------------------------------------------
    let raf = 0, acc = 0, last = performance.now(), heardAt = 0, lagWas = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last > GAP_MS) caughtUp();
      acc += clamp(now - last, 0, 120);
      // The sound has a clock of its own. If that loses time, there is too much of it.
      if (actx && now - heardAt > 500) {
        const lag = now / 1000 - actx.currentTime;
        if (heardAt && now - heardAt < 900 && lag - lagWas > 0.12 && actx.state === 'running') { choked = actx.currentTime + 4; cutShort(); }
        lagWas = lag; heardAt = now;
      }
      last = now;
      let guard = 0;
      while (acc >= 16.666 && guard++ < 8) { step(now); acc -= 16.666; }
      draw(now);
      if (readoutRef.current) {
        readoutRef.current.textContent = S.phase + '  cart ' + (S.loose.filter((f) => !f.spilt).length + S.queue.length)
          + '  duck ' + S.fed + '  heat ' + S.heat.toFixed(2) + '  suppers ' + S.suppers;
      }
    }

    function reset() {
      Object.assign(S, { next: null, queue: [], gags: [], gagAt: -1e9, had: [], suppers: 0, log: [], rescued: 0, lines: [], line: null, heard: [], shake: 0 });
      S.t = performance.now();
      openShop(S.t);
    }
    // How much of what a button adds still finds a place: the more there is, the less.
    const roomFor = () => 1 - Math.min(1, (S.queue.length + S.loose.length + S.spare.length + (S.phase === 'unload' ? S.order.length : 0)) / ROOM);
    // Whatever is going on, there is somewhere for it to go.
    function drop(kind, egg) {
      if (egg && atTable()) return;
      if ((S.phase === 'mix' || S.phase === 'cook') && !S.came) moreFood(S.t);
      if (atTable() && !S.queue.length && !S.loose.length) rainBegins(S.t);
      if (S.phase === 'unload' && !egg) {
        if (S.order.length >= POT_HOLDS) { S.spare.push({ kind, egg }); return; }
        S.order.push(kind);
      }
      S.queue.push({ kind, egg });
    }
    // Every press can be seen and heard at once, however full it is: they all look up.
    function hey() {
      const now = S.t, quick = now - S.pressed < 900;
      S.presses = quick ? Math.min(12, S.presses + 1) : 0; S.pressed = now;
      pop(0.8 + S.presses * 0.09);
      if (S.phase === 'shop') { if (S.sheepHop <= 0.4) S.sheepHop = 0.75; return; }
      for (const g of S.guests) if (g.y === SEATS.y && !g.from) { g.hop = -2.4 - (g.id % 3) * 0.5; if (now > g.until) { g.mood = 'wow'; g.until = now + 450; } }
      if (S.spare.length && S.phase === 'unload') jump(0.6);
    }
    function dropped() { if (S.phase === 'unload') { S.replan = S.t; S.replanFrom = S.replanFrom || S.t; } }
    // the list of voices comes late, and again when it changes
    const ss = window.speechSynthesis;
    const heardOf = () => setVoiceName(apiRef.current ? apiRef.current.voiceName() : '');
    if (ss && ss.addEventListener) ss.addEventListener('voiceschanged', heardOf);
    // Coming from the menu, there has been a click already: talk from the start.
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlockAudio();
    reset();
    raf = requestAnimationFrame(frame);

    apiRef.current = {
      reset, tapAt, dishOf,
      // Food for a few different dinners, and other ones the next time: one of
      // everything would be good for the same dinner every night.
      add(n0) {
        const n = Math.max(3, Math.round(n0 * roomFor()));
        hey();
        const from = Array.from({ length: n < 10 ? 1 : n < 50 ? 3 : 4 }, () => {
          if (!S.deck.length) S.deck = shuffle(RECIPES);
          return { r: S.deck.pop(), next: [] };
        });
        for (let i = 0; i < n; i++) {
          const q = from[Math.floor(Math.random() * from.length)];
          if (!q.next.length) {
            for (const alt of shuffle(q.r.needs)) q.next.push(shuffle(alt.filter((k) => !q.next.includes(k)))[0]);
            if (Math.random() < 0.5) q.next.push(shuffle(q.r.opt.length ? q.r.opt : SIDES)[0]);
          }
          drop(q.next.shift(), false);
        }
        dropped();
      },
      egg() {
        const have = new Set(S.loose.filter((f) => f.egg).map((f) => f.kind));
        const left = EGG_KINDS.filter((e) => !have.has(e));
        if (have.size < 4) drop(left[Math.floor(Math.random() * left.length)], true, 0);
      },
      // One dish's worth.
      recipe(id) {
        const got = [];
        hey();
        for (const alt of RECIPES.find((r) => r.id === id).needs) got.push(alt.find((q) => !got.includes(q)));
        for (const f of got) drop(f, false);
        dropped();
      },
      only(f) {
        hey(); drop(f, false); dropped();
        if (!FOODS[f].silly || atTable()) return;
        const n = [...S.loose, ...S.queue].filter((q) => q.kind === f).length;
        say(phrase(n > 1 ? 'oddAgain' : 'odd', n > 1 ? { n: counted(f, n) } : { a: withArticle(f) }), 'soft');
      },
      // The next voice this device has, and what it sounds like. It is remembered.
      voice() {
        const all = voices(), now = bestVoice();
        if (!all.length) return 'none';
        const v = all[(all.findIndex((q) => now && q.name === now.name) + 1) % all.length];
        chosen = v.name; badVoices.delete(v.name);
        try { window.localStorage.setItem(VOICE_KEY, chosen); } catch (e) { /* private browsing */ }
        S.lines = []; speak({ text: 'Look! We have three red tomatoes!', type: 'line', num: null }, S.t);
        return v.name;
      },
      voiceName: () => { const v = bestVoice(); return v ? v.name : 'none'; },
      next() {
        const now = performance.now();
        if (S.phase === 'shop') S.scroll = SHOP_LEN;
        else if (S.phase === 'unload') { for (const f of [...S.loose, ...S.queue, ...S.hops.filter((h) => h.go || !h.f.body)]) if (!f.egg) S.pot.push(f.kind); clearLoose(); S.queue = []; S.hops = []; } else if (S.phase === 'mix') S.sink = 1; else if (S.phase === 'cook') { S.heat = 1; S.hatchAt = Math.min(S.hatchAt, now); } else S.since = -1e9;
      },
    };
    if (import.meta.env && import.meta.env.DEV) {
      window.__supper = { S, engine, step, draw, api: apiRef.current, whoEatsWhat, sharing, FOODS, RECIPES };
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('touchstart', swallow);
      canvas.removeEventListener('contextmenu', swallow);
      apiRef.current = null;
      if (ss && ss.removeEventListener) ss.removeEventListener('voiceschanged', heardOf);
      Composite.clear(world, false);
      Engine.clear(engine);
      if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'fixed', left: 0, top: 0, width: '100%', height: '100dvh',
        zIndex: 9999, background: '#0a0d14',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden', touchAction: 'none',
        userSelect: 'none', WebkitUserSelect: 'none',
        WebkitTapHighlightColor: 'transparent', WebkitTouchCallout: 'none',
      }}
    >
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@700&display=swap"
      />
      <canvas ref={canvasRef} style={{ display: 'block', touchAction: 'none' }} />
      <div
        style={{
          position: 'absolute', top: 10, right: 10, zIndex: 2,
          display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 330,
          // on a phone held upright, no further down than the scene
          maxHeight: 'max(min(45dvh, 60vw), calc(50dvh - 28.2vw - 14px))', overflowY: 'auto', touchAction: 'pan-y',
          font: "500 12px/1 'IBM Plex Mono', ui-monospace, monospace",
        }}
      >
        <button style={{ ...chip, opacity: 0.75 }} onClick={() => { setShowDebug((v) => !v); if (apiRef.current) setVoiceName(apiRef.current.voiceName()); }}>
          {showDebug ? 'hide debug' : 'debug'}
        </button>
        {showDebug && DEBUG.map(([label, run]) => (
          <button
            key={label}
            style={chip}
            onClick={() => { unlockAudio(); if (apiRef.current) run(apiRef.current); }}
          >
            {label}
          </button>
        ))}
        {showDebug && (
          <button style={chip} onClick={() => { unlockAudio(); if (apiRef.current) setVoiceName(apiRef.current.voice()); }}>
            {'next voice (now: ' + (voiceName || 'none') + ')'}
          </button>
        )}
        {showDebug && <div ref={readoutRef} style={{ ...chip, cursor: 'default', whiteSpace: 'pre' }} />}
      </div>
    </div>
  );
}

const chip = {
  padding: '6px 9px',
  borderRadius: 7,
  border: '1px solid rgba(255,255,255,0.18)',
  background: 'rgba(10,13,20,0.62)',
  color: '#cfe0f5',
  font: 'inherit',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
};
