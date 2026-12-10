// buildTable: the whole playfield as collision geometry plus the
// scoring features that sit on it. Table coordinates are 0..480 wide,
// 0..800 tall; the page offsets them by TABLE_X when drawing.
// Walls are segments, bumpers are circles, targets are short segments
// that drop when hit, rollovers and ramp entries are sensors.
import { TABLE_W } from './config.js';

const LETTERS = ['F', 'O', 'R', 'G', 'E'];

function arcSegments(cx, cy, rx, ry, a0, a1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({ x1: pts[i].x, y1: pts[i].y, x2: pts[i + 1].x, y2: pts[i + 1].y });
  }
  return segs;
}

export function buildTable() {
  // Outer walls: left side, top arc, right side, plunger lane divider.
  const walls = [
    { x1: 14, y1: 800, x2: 14, y2: 205 },
    { x1: 466, y1: 800, x2: 466, y2: 205 },
    // Plunger lane divider: the lane is the strip x 436..466.
    { x1: 436, y1: 800, x2: 436, y2: 620 },
    // Bottom guides: outlane dividers and the slopes into the flippers.
    { x1: 60, y1: 640, x2: 60, y2: 700 },
    { x1: 420, y1: 640, x2: 420, y2: 700 },
    { x1: 60, y1: 700, x2: 120, y2: 712 },
    { x1: 420, y1: 700, x2: 360, y2: 712 },
    // Inlane-to-flipper guides: the floor descends gently to the
    // divider, then runs flat to just above the flipper pivot, so the
    // ball drops a short way onto the bat. The junction must never be
    // the lowest point, or the ball parks in a valley and never drains
    // or reaches the flipper.
    { x1: 120, y1: 712, x2: 164, y2: 710 },
    { x1: 360, y1: 712, x2: 316, y2: 710 },
    // Slingshot faces (the inner edges kick the ball).
    { x1: 100, y1: 625, x2: 112, y2: 692, sling: 'left' },
    { x1: 380, y1: 625, x2: 368, y2: 692, sling: 'right' },
    { x1: 100, y1: 625, x2: 158, y2: 658, sling: 'left' },
    { x1: 380, y1: 625, x2: 322, y2: 658, sling: 'right' },
    { x1: 158, y1: 658, x2: 112, y2: 692, sling: 'left' },
    { x1: 322, y1: 658, x2: 368, y2: 692, sling: 'right' },
  ];
  // Flattened top arc, from the left wall over the top to the right wall.
  walls.push(...arcSegments(240, 205, 226, 165, Math.PI, 2 * Math.PI, 28));

  return {
    walls,
    bumpers: [
      { x: 135, y: 235, r: 25, flash: 0 },
      { x: 240, y: 185, r: 25, flash: 0 },
      { x: 345, y: 235, r: 25, flash: 0 },
    ],
    slings: [
      { side: 'left', pts: [[100, 625], [158, 658], [112, 692]], flash: 0 },
      { side: 'right', pts: [[380, 625], [322, 658], [368, 692]], flash: 0 },
    ],
    // Drop targets on the left wall: three in a bank.
    targets: [
      { x: 24, y: 380, w: 12, h: 26, down: false },
      { x: 24, y: 416, w: 12, h: 26, down: false },
      { x: 24, y: 452, w: 12, h: 26, down: false },
    ],
    // Rollover lanes spelling F-O-R-G-E across the top.
    rollovers: LETTERS.map((letter, i) => ({
      letter,
      x: 110 + i * 55,
      y: 108,
      r: 11,
      lit: false,
    })),
    // Inlane rollovers light the same letters from below.
    inlanes: [
      { x: 84, y: 694, r: 10, lit: false, letter: 'F' },
      { x: 396, y: 694, r: 10, lit: false, letter: 'E' },
    ],
    posts: [
      { x: 60, y: 636, r: 5 },
      { x: 420, y: 636, r: 5 },
      { x: 122, y: 766, r: 4 },
      { x: 358, y: 766, r: 4 },
    ],
    spinner: { x: 398, y: 320, angle: 0, spin: 0 },
    ramps: [
      {
        name: 'left',
        entry: { x: 48, y: 300, w: 48, h: 60 },
        path: [
          [72, 330], [80, 210], [130, 120], [240, 85],
          [350, 115], [405, 210], [408, 400], [400, 600],
        ],
        exitVx: -160, exitVy: 340,
        lit: false, hits: 0,
      },
      {
        name: 'right',
        entry: { x: 384, y: 300, w: 48, h: 60 },
        path: [
          [408, 330], [400, 210], [350, 120], [240, 85],
          [130, 115], [75, 210], [72, 400], [80, 600],
        ],
        exitVx: 160, exitVy: 340,
        lit: false, hits: 0,
      },
    ],
    flippers: {
      left: { px: 168, py: 730 },
      right: { px: 312, py: 730 },
    },
    plunger: { x: 451, y: 758 },
    // The drain is the open bottom: any ball with y > 798 is gone.
    drainY: 798,
    width: TABLE_W,
  };
}
