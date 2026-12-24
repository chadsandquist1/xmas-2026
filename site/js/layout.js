// The real place, in metres. +x is east, +z is south, and the origin is the house.
// Positions come from the aerial photo (px, py) and OpenStreetMap: 0.342 m per pixel east-west, 0.335 north-south.
export const P = (px, py) => [(px - 860) * 0.342, (py - 300) * 0.335];

// The square of world the ground, shadows and light map cover.
export const WORLD = { cx: -117, cz: 77, w: 390, d: 390 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Ground height: the museum sits on a rise and the meadow falls away into the sledding bowl.
export function height(x, z) {
  const r = Math.hypot((x + 122) / 62, (z - 52) / 66);
  let h = -11.5 * (1 - ss(0.12, 1.05, r)); // the meadow bowl: a 13 m drop from the back gate
  h += 2.6 * Math.exp(-((x + 95) ** 2 / 800 + (z + 30) ** 2 / 600));
  h += 1.3 * ss(35, 60, -x) * (1 - ss(64, 88, -x)) * (1 - ss(30, 70, Math.abs(z)));
  h -= 0.55 * ss(9, 22, x);
  // the patio and pool sit a metre above the street; the garden and junipers lie 6 ft (1.83 m) below them, at the foot of a grassy knoll
  const low = (1 - ss(-8.3, -2.6, z)) * (1 - ss(31, 38, -x));
  h += ((1 - low) * ss(-4.4, 2.5, -x) - low * .83 * ss(3, 14, -x)) * (1 - ss(34, 60, -x)) * (1 - ss(13, 17, z)) * (1 - ss(17, 22, -z));
  h += 1.7 * (1 - ss(.15, 1, Math.hypot((x + 189.07) / 8.7, (z - 171.6) / 4.1))); // the planted mound in the middle of the Tranquility Garden
  const wild = ss(66, 90, -x) * ss(6, 20, Math.abs(x + 217));
  h += wild * 0.28 * (Math.sin(x * 0.11 + z * 0.05) + Math.sin(z * 0.13 - x * 0.04));
  return h;
}

// The snow is drawn as a grid of triangles, a little coarser on phones. Paths lie on that surface, not the ideal curve, so none sink into it.
export const GRID = { nx: matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600 ? 220 : 300, get nz() { return Math.round(this.nx * WORLD.d / WORLD.w); } };
export function drawnHeight(x, z) {
  const sx = WORLD.w / GRID.nx, sz = WORLD.d / GRID.nz, x0 = WORLD.cx - WORLD.w / 2, z0 = WORLD.cz - WORLD.d / 2, i = Math.floor((x - x0) / sx), j = Math.floor((z - z0) / sz), u = (x - x0) / sx - i, v = (z - z0) / sz - j;
  const h = (a, b) => height(x0 + (i + a) * sx, z0 + (j + b) * sz), B = h(0, 1), D = h(1, 0);
  if (u + v < 1) { const A = h(0, 0); return A + (D - A) * u + (B - A) * v; }
  const C = h(1, 1); return C + (B - C) * (1 - u) + (D - C) * (1 - v);
}

// Tranquility Garden, traced from the park's own plan. Plan pixels to metres, tied to the ring path at the moon door.
export const TG = (px, py) => [-175 + (px - 1255) * 0.029, 170 + (py - 420) * 0.029];
const to = (px, py, y) => { const [x, z] = TG(px, py); return [x, y, z]; };
const tg = (w, ...pts) => [w, ...pts.map(p => TG(...p))];
export const GARDEN = {
  entries: [[[748, 125], [838, 145]], [[222, 975], [292, 1050]], [[1405, 975], [1350, 1040]]],
  // living barriers of arborvitae along the north side, from arch to arch and on to the moon door
  barriers: [[[360, 230], [390, 188], [430, 150], [475, 124], [520, 108], [565, 99], [610, 97], [670, 102], [730, 117]], [[872, 155], [980, 185], [1090, 245], [1140, 282], [1190, 322], [1246, 340]]],
  conifers: [[220, 232], [302, 200], [258, 305], [155, 548], [103, 632], [97, 733], [1485, 540]],
  arborvitae: [[343, 250], [325, 296], [316, 340], [314, 388], [306, 437], [288, 484], [261, 517], [238, 563], [203, 605], [181, 657], [174, 710], [193, 760]],
  columnar: [[975, 150], [1040, 170], [1097, 197], [1148, 235], [1190, 270], [420, 127], [468, 97], [530, 80], [597, 75], [662, 77]],
  small: [[310, 614], [255, 656], [247, 729], [437, 643], [526, 883], [457, 963], [550, 963], [1126, 495], [1215, 460], [1203, 541], [1186, 645], [1132, 708], [1140, 783], [1167, 883], [1118, 968]],
  // the mound: plan px, py, height, kind, colour, lights
  mound: [[735, 400, 5.6, 'fir', 'silver', 'cool'], [860, 372, 6.8, 'fir', 'green', 'multi'], [930, 352, 4.6, 'column', 'green', 'warm'], [978, 402, 5.4, 'fir', 'gold', 'gold'], [910, 440, 5.6, 'bare', 'birch', 'warm'], [960, 540, 3.2, 'fir', 'green', 'red'], [890, 520, 4.3, 'column', 'silver', 'cool'], [832, 512, 3, 'fir', 'silver', 'blue'], [760, 466, 3.8, 'bare', 'maple', 'red'], [702, 398, 4.2, 'column', 'green', 'cool'], [792, 350, 5.2, 'bare', 'birch', 'cool'], [1034, 520, 3.3, 'fir', 'gold', 'warm'], [926, 490, 6, 'fir', 'silver', 'warm'],
    [600, 420, 7, 'fir', 'green', 'warm'], [540, 432, 5, 'column', 'gold', 'green'], [480, 445, 4.6, 'bare', 'birch', 'warm'], [560, 492, 5.8, 'fir', 'silver', 'cool'], [622, 522, 4.6, 'bare', 'maple', 'multi'], [500, 520, 3.7, 'fir', 'gold', 'gold'], [662, 560, 6.2, 'fir', 'silver', 'blue'], [600, 592, 4.3, 'column', 'green', 'warm'], [722, 590, 4.8, 'bare', 'birch', 'cool'], [572, 650, 3.3, 'fir', 'green', 'red'], [642, 652, 5, 'fir', 'green', 'multi'], [782, 604, 2.9, 'fir', 'gold', 'warm']],
  stones: [[555, 193], [583, 180], [658, 188], [684, 214], [725, 212], [853, 305], [1027, 438], [1013, 463], [1040, 468], [1017, 500], [975, 505], [1152, 338], [545, 826], [305, 793], [328, 793], [313, 822], [368, 993], [375, 1016], [620, 957], [642, 980], [613, 980], [1110, 660], [1100, 686], [1284, 875], [1270, 577], [1220, 940], [1247, 970], [1210, 968]],
  benches: [[1062, 283, 1.0 + Math.PI], [297, 718, .3], [1376, 695, 3.1]],
  swing: [435, 262], specimen: [800, 457], sculpture: [1045, 580], fan: [760, 690], moon: [1255, 418],
};

// The fire on the patio; the playset, 9 m (30 ft) in front of the back gate, its slide pointing 25 degrees off towards the pool; and the sledding runs: top, bottom, which side they walk back up.
export const STOVE = [-9.9, -1.4];
export const PLAYSET = { at: [-52.9, 6], turn: 25 * Math.PI / 180 };
// a line under the swing beam, midway between the two seats: s metres on the pool side of it
const SWINGS = (s, y) => { const c = Math.cos(PLAYSET.turn), n = Math.sin(PLAYSET.turn), x = PLAYSET.at[0] + c * s - n * 2.4, z = PLAYSET.at[1] - n * s - c * 2.4; return y === undefined ? [x, z] : [x, y, z]; };
export const RUNS = [[[-84, 5.5], [-110, 31], 1], [[-90, -1.5], [-117, 24], 1], [[-94, -7], [-121, 18], 1], [[-77, 21], [-98, 46], -1]];

// Guided walk. look = where to gaze from that point; none means straight ahead. pace = share of normal walking speed.
export const ROUTE = [
  { p: [29, 1], look: [6, 3.0, 0.5] },
  { p: [23.4, -3.8], look: [6, 3.2, 0], name: '7000 West Shore Drive' },
  { p: [16.5, -6], look: [6, 3.4, -1] },
  { p: [10.5, -10], look: [2, 2.2, -10.7] },
  { p: [3, -10.55], look: [-8, 1.5, -8.6] },
  { p: [-3.4, -10.3], look: [-12, 1.5, -7.6] },
  { p: [-7.4, -8], look: [-9.9, 1.1, -1.4], pace: .6, name: 'The patio' },
  { p: [-8.9, -5.1], look: [-9.9, .95, -1.2], pace: .28, name: 'Egg nog by the fire' },
  { p: [-11.4, -4.7], look: [-9.9, .95, -1.2], pace: .32 },
  { p: [-14.5, -5.85], look: [-19, 1, 2], pace: .8 },
  { p: [-19.5, -4.9], look: [-25, .9, 3], name: 'The snowed-in pool' },
  { p: [-26.5, -3.4], look: [-38, 1.4, -7], pace: .75 },
  { p: [-32.5, -2.4], look: [-40, 1.4, -5.6], pace: .85 },
  { p: [-39.5, -1.6], look: [-53.5, 1.8, 4] },
  // between the two swings and out to the gate
  { p: SWINGS(6), look: SWINGS(-4, 1.7), pace: 1.1, name: 'Between the swings' },
  { p: SWINGS(2.5), look: SWINGS(-7, 1.6), pace: 1.3 },
  { p: SWINGS(0), look: [-64, 1.6, 6], pace: 1.3 },
  { p: SWINGS(-2.6), look: [-66, 1.6, 6], pace: 1.2 },
  { p: [-59.2, 5.9], look: [-72, 1.6, 6] },
  { p: [-64, 6], look: [-88, 2, 8], name: 'Into the park' },
  { p: [-74, 9], look: [-98, 1.5, 18], pace: .7, name: 'The sledding hill' },
  { p: [-84, 13], look: [-122, 3.5, 46], name: 'Arneson Acres Park' },
  { p: [-96, 27], look: [-124, 3.5, 47] },
  { p: [-106, 42], look: [-125, 4, 46], name: 'The great tree' },
  { p: [-113, 60], look: [-126, 3, 44] },
  { p: [-132, 64], look: [-128, 4, 45] },
  { p: [-149, 52], look: [-172, 1, 38] },
  { p: [-168, 38] },
  { p: [-184, 25], look: [-216, 2.4, 33] },
  { p: [-195, 29], look: [-218, 2.4, 34], name: 'The gazebo' },
  { p: [-206, 37], look: [-218, 2.2, 38] },
  { p: [-213, 44], look: [-222, 1.8, 68] },
  { p: [-219.6, 53], name: 'The tunnel of lights' },
  { p: [-223, 68] },
  { p: [-223.6, 83] },
  { p: [-221.6, 99], look: [-218, 2, 120] },
  { p: [-217.9, 110.5], look: [-218, 2, 120], name: 'The fountain' },
  { p: [-215.6, 115.9], look: [-218.3, 1.8, 121.5] }, // round the basin, inside the potted firs
  { p: [-213.6, 120], look: [-218.4, 1.6, 126] },
  { p: [-215.5, 124.2], look: [-215.5, 1.5, 143] },
  { p: [-216.3, 129.5], look: [-214.5, 1.5, 150] },
  { p: [-214.8, 142], look: [-217.4, 1, 152], pace: .75, name: 'Deer in the corridor' },
  { p: [-212.5, 157] },
  { p: [-211.9, 168], look: [-216.5, .2, 197] },
  { p: [-213, 178], look: [-217.5, -.6, 198] },
  { p: [-216, 186.6], look: [-217.5, -1.2, 198], name: 'The labyrinth' },
  { p: [-215.2, 189.8], look: [-217.5, -1.2, 198.5] },
  { p: [-209.5, 188.6], look: to(330, 940, 1.8) },
  { p: TG(230, 1030), look: to(420, 860, 1.8) },
  { p: TG(400, 893), look: to(800, 457, 2.6), name: 'The Tranquility Garden' },
  { p: TG(478, 822), look: to(800, 457, 2.6) },
  { p: TG(548, 782), look: to(1000, 830, 1.9) },
  { p: TG(612, 868), look: to(1000, 840, 1.9) },
  { p: TG(760, 984), look: to(1000, 850, 2) },
  { p: TG(900, 958), look: to(1040, 790, 1.9) },
  { p: TG(974, 893), look: to(1050, 660, 1.7) },
  { p: TG(1023, 821), look: to(1050, 590, 1.7) },
  { p: TG(1058, 670), look: to(1060, 540, 1.7) },
  { p: TG(1118, 562), look: to(1180, 420, 1.6) },
  { p: TG(1082, 470), look: to(1200, 410, 1.5) },
  { p: TG(1105, 366), look: to(1255, 418, 1.5) },
  { p: TG(1185, 408), look: to(1300, 417, 1.5), name: 'The moon door' },
  { p: TG(1255, 418) },
  { p: [-172, 167.6], look: [-161.5, .9, 159] },
  { p: [-168.9, 163.4], look: [-161.8, .7, 159], name: 'Indy’s Xmas Cameo' },
  { p: [-168.8, 155.5], look: [-162, .8, 158.6] },
  { p: [-161, 145], look: [-158, 1, 161] },
  { p: [-143, 136], look: [-106, 1.2, 108] },
  { p: [-124, 116], look: [-103, .9, 106] },
  { p: [-112, 100], look: [-120, 4, 46], name: 'Merry Christmas' },
];

// Smooth line through hand-placed points, about half a metre between samples.
function smooth(pts) {
  const out = [], g = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / .5));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  }
  out.push(pts.at(-1)); return out;
}
// The concrete walk: a soft S down the long lawn, gazebo to fountain to labyrinth, bowing west and then east.
export const LAWN_N = smooth([[-218, 38], [-219.6, 53], [-223, 68], [-223.6, 83], [-221.6, 99], [-218.4, 113.5]]);
export const LAWN_S = smooth([[-217, 126.5], [-214.8, 142], [-212.5, 157], [-211.9, 168], [-213, 178], [-216, 186.6], [-217.5, 192.3]]);
export const WALKS = [ // width, points
  [2.4, LAWN_N], [2.4, LAWN_S],
  [2, smooth([[-212, 7], [-212, 17], [-212, 27], [-215, 30.5]])],
  [2, smooth([[-184, 9], [-185, 19], [-192, 22], [-194, 28], [-197, 31], [-203, 33], [-213.5, 34]])],
  [2, smooth([[-223, 9], [-224, 13], [-227, 24], [-226, 30], [-222, 33]])],
  [2, smooth([[-232, 176], [-222, 179.5], [-213.4, 180], [-209, 183.2], TG(230, 1030)])], // cross path, and the new way to the Tranquility Garden
];
export const PLAZA = { x: -218, z: 120, r: 6.4 };
export const onConcrete = (x, z, pad = 0) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + pad || WALKS.some(([w, p]) => p.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < (w / 2 + pad) ** 2));

// Garden paths and trodden trails: [width, ...points]
export const PATHS = [
  [1.6, [-172, 153], [-168, 149], [-161, 147], [-154, 152], [-152, 160], [-156, 167], [-164, 169], [-171, 164], [-172, 153]],
  tg(1.7, [795, 60], [795, 100], [780, 235], [880, 245], [960, 255], [1030, 300], [1060, 370], [1080, 470], [1130, 565], [1230, 590], [1285, 650], [1278, 740], [1250, 840], [1290, 920], [1390, 1000], [1440, 1040]),
  tg(1.7, [780, 235], [745, 290], [690, 345], [600, 346], [500, 335], [420, 370], [390, 440], [430, 530], [500, 590], [520, 670], [500, 760], [470, 830], [390, 900], [230, 1030]),
  tg(1.7, [1130, 565], [1065, 640], [1045, 740], [1035, 830], [985, 905], [900, 960], [770, 985], [670, 950], [610, 860], [540, 800], [500, 780]),
  tg(.9, [650, 360], [665, 450], [740, 520], [850, 570], [870, 610]), tg(.9, [400, 540], [380, 610], [320, 680], [297, 718]),
  tg(.8, [640, 860], [655, 790], [720, 700], [800, 645], [880, 612], [960, 600], [1025, 615], [1040, 660]),
  [1.3, TG(1062, 283), TG(1110, 350), TG(1190, 400), TG(1255, 417), [-173, 168.2], [-171, 164]], tg(1, [1300, 700], [1376, 696]), tg(1.2, [540, 315], [435, 262]),
  [1.4, [-113, 92], [-109, 88.5], [-104, 88.5], [-100, 92]],
  [1.4, [-104, 88.5], [-103, 94], [-104, 97]],
  [1.8, [-119, -41], [-112, -36], [-107, -33]],
  [1.8, [-119, -37], [-116, -41], [-105, -52], [-98, -51], [-96, -40]],
];
export const ROADS = [
  [13.5, [-330, -66], [100, -66]],
  [9, [28, -130], [28, 6], [26, 36], [23, 68], [12, 136], [-5, 239]],
  [8, [27, 34], [60, 41], [110, 43]],
  [6, [-188, -66], [-190, -46], [-195, -44], [-207, -27], [-217, -24], [-216, -4], [-203, -2], [-192, 2], [-184, 9]],
  [6, [-195, -44], [-175, -41]],
  [15, [-172, -41], [-126, -41]],
  [6, [-190, -44], [-182, -19], [-184, 9]],
];
export const DRIVES = [ // [x0, z0, x1, z1]
  [7.5, -9.2, 25, -2.6], [7, 26, 24, 31], [7, -40, 25, -35], [31, 10, 44, 15], [5, 66, 20, 71], [28, 74, 40, 79],
];

// South of the park: the fence line and its length, the white house, and 1960s two-storeys: x, z, kind, wall, base, lights, turn
export const SOUTH = { fence: 209, span: [-288, -28], house: [-217.5, 229.5], homes: [
  [-282, 229, 'shed', 0x7c8a86, 0xa8866a, 'warm'], [-257, 232, 'jetty', 0xd8cfb8, 0x9a6a52, 'multi', .06], [-190, 232, 'box', 0x8a9a8c, 0xb08a6c, 'warm', -.05], [-166, 229, 'jetty', 0x6f8796, 0xb9a48c, 'cool'], [-141, 231, 'shed', 0xc9a765, 0x8e6450, 'multi', .05],
  [-116, 229, 'box', 0xd9d2c2, 0x8c6a58, 'red'], [-91, 232, 'jetty', 0x8c5f48, 0xc2b49e, 'warm', -.06], [-66, 229, 'shed', 0x5f7482, 0xa98468, 'cool'], [-41, 231, 'box', 0xb7a88a, 0x7f5c4c, 'multi'],
] };

export const HOUSES = [ // neighbours: x, z, facing (radians, 0 = faces east), length, depth, wall colour, trim lights
  [1, -34, 0, 17, 9, 0x9a8a72, 'multi'], [0, 24, 0, 16, 11, 0x7d8894, 'warm'], [-1, 49, 0, 17, 9, 0xb9b2a2, 'cool'],
  [-5, 72, 0, 15, 9, 0x6d6a66, 'multi'], [-10, 95, 0, 15, 9, 0x8d8272, 'warm'], [-13, 123, 0, 15, 9, 0x9aa0a0, 'red'],
  [49, -36, Math.PI, 17, 9, 0xa09080, 'warm'], [55, 14, Math.PI, 15, 10, 0x8a8f96, 'multi'],
  [50, 63, Math.PI, 16, 9, 0x9c9484, 'cool'], [42, 100, Math.PI, 16, 9, 0x77716a, 'warm'],
  [-24, -40, -Math.PI / 2, 15, 9, 0x8f8672, 'warm'], [-46, -40, -Math.PI / 2, 15, 9, 0x7a7e80, 'multi'],
  ...[-300, -270, -240, -210, -180, -150, -122, -95, -70, -44, -18, 6, 48].map((x, i) =>
    [x, -92, Math.PI / 2 * -1 + Math.PI, 15, 9, [0x9a9080, 0x7f8790, 0xa8a090, 0x746f69][i % 4], ['warm', 'multi', 'cool', 'warm', 'red'][i % 5]]),
];

// Tree stands read off the aerial: centre px, py, spread rx, ry, count, share that are evergreens
// 7000 West Shore Drive's lot lines. North and south from the landscape plan; the back line from the aerial.
export const LOT = { n: -12.4, s: 11.6, rear: -62 };
export const STANDS = [
  [235, 170, 22, 40, 6, .8], [270, 255, 32, 22, 7, .9], [325, 235, 22, 45, 8, .9], [380, 320, 42, 48, 14, .95],
  [415, 270, 28, 22, 4, .8], [385, 470, 46, 42, 13, .85], [300, 415, 20, 14, 3, 0], [340, 440, 22, 20, 3, .1],
  [330, 560, 45, 40, 11, .85], [450, 545, 24, 18, 4, .9], [312, 670, 34, 40, 11, .9], [430, 640, 48, 46, 13, .8],
  [525, 622, 16, 14, 2, 1], [575, 622, 18, 12, 3, 1], [640, 628, 20, 14, 3, 1], [125, 490, 46, 66, 18, .75],
  [120, 700, 50, 50, 14, .7], [35, 480, 36, 60, 9, .4], [45, 350, 34, 50, 8, .5], [110, 340, 30, 36, 6, .7],
  [40, 660, 30, 60, 8, .5], [130, 800, 45, 30, 9, .8], [655, 195, 26, 40, 6, .5], [640, 245, 26, 20, 3, .6],
  [648, 330, 22, 26, 5, .95], [645, 390, 24, 26, 5, .9], [612, 372, 18, 14, 2, 1], [700, 445, 60, 24, 7, .3],
  [735, 545, 45, 45, 9, .4], [760, 650, 40, 45, 8, .3], [740, 770, 45, 50, 11, .35], [520, 745, 60, 50, 11, .35],
  [610, 755, 55, 50, 12, .4], [475, 830, 60, 26, 7, .5], [600, 860, 80, 25, 9, .6],
  [780, 400, 30, 14, 3, .2], [795, 200, 30, 24, 4, .2], [1090, 220, 60, 40, 8, .2], [1080, 380, 30, 14, 2, .2],
];
// Deer beside the long corridor's path: where, which way they face, and size (1 stands about a metre at the shoulder)
export const DEER = [{ kind: 'buck', at: [-217.8, 150], turn: -.25, size: 1.12 }, { kind: 'doe', at: [-217.4, 155.6], turn: .35, size: 1 }, { kind: 'yearling', at: [-215.8, 160.4], turn: 2.9, size: .74 }];
export const SOLO = [ // px, py, height, type (d = bare hardwood, c = evergreen)
  [905, 322, 26, 'd', 1.2], [905, 390, 14, 'd'], [893, 441, 9, 'd'], [812, 357, 11, 'd'], [893, 246, 13, 'd'], [862, 690, 11, 'd'],
  [985, 350, 14, 'd'], [975, 200, 13, 'd'], [975, 490, 9, 'd'], [992, 280, 14, 'd'], [935, 640, 9, 'd'],
  [603, 305, 9, 'd'], [628, 303, 8, 'd'], [498, 260, 8, 'c'], [445, 215, 9, 'c'], [488, 215, 7, 'd'],
];

// Natural garden, in a clearing on the hillside above the great tree, on the right of the walk's last stretch and behind its closing view. evergreens: offset x, z, height, kind, lights
export const MEADOW = { at: [-102, 106], rx: 7.6, rz: 6, evergreens: [
  [-1.2, .6, 5.4, 'fir', 'warm'], [1.1, -1.3, 4.3, 'fir', 'cool'], [.9, 1.9, 3.5, 'fir', 'multi'], [-3.3, -1.4, 3.1, 'fir', 'warm'], [-3.6, 2, 2.3, 'fir', 'green'], [3.4, .9, 2.7, 'fir', 'warm'],
  [3.9, -1.9, 3.4, 'column', 'cool'], [4.7, -1.2, 2.8, 'column', 'cool'], [-5.4, .2, 1.7, 'fir', 'cool'], [-.9, 3.9, 1.8, 'fir', 'warm'], [-1.2, -3.4, 2, 'fir', 'red'], [5.6, 2.1, 1.5, 'fir', 'multi'],
] };

export const DOGS = [ // h = height in metres, hat = [x, y, width] as fractions of the photo
  { id: 'nilla', name: 'Nilla', at: [-79, 66], h: 0.86, sink: 0.12, hat: [0.72, 0.03, 0.36], where: 'nose-deep in a drift at the edge of the meadow' },
  { id: 'otto', name: 'Otto', at: [-240, 41], h: 0.72, sink: 0.05, hat: [0.6, 0.05, 0.42], where: 'keeping watch in the garden behind the gazebo' },
  { id: 'abbey', name: 'Abbey', at: [-108, -14], h: 0.92, sink: 0.04, hat: [0.75, 0.05, 0.3], where: 'out on patrol below the museum' },
  { id: 'river', name: 'River', at: [-223.6, 203.4], h: 0.98, sink: 0.04, hat: [0.47, 0.04, 0.5], where: 'sitting politely beside the labyrinth' },
  { id: 'indy', name: 'Indy', at: [-163, 159], h: 0.74, sink: 0.1, hat: [0.41, 0.05, 0.3], where: 'guarding Santa’s sleigh' },
];
