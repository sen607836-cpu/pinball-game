// Neon Foundry pinball: every tuning number for the table lives here.
// The table is drawn on a 1280x800 canvas. The playfield itself is a
// 480x800 rectangle starting at TABLE_X; the strips on either side are
// the scoreboard (left) and the how-to-play panel (right).
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TABLE_X = 400;
export const TABLE_W = 480;
export const TABLE_H = 800;

export const GRAVITY = 1500; // px per second squared, table coordinates
export const BALL_R = 9;
export const MAX_BALL_SPEED = 1500;
export const SUBSTEPS = 4; // physics steps per animation frame (240 Hz)
export const WALL_BOUNCE = 0.35;
export const BUMPER_KICK = 560; // speed a pop bumper throws the ball away at
export const SLING_KICK = 420;
export const FLIPPER_LEN = 58;
export const FLIPPER_REST_DEG = 30;
export const FLIPPER_ACTIVE_DEG = -26;
export const FLIPPER_SWING_SPEED = 22; // radians per second while flipping
export const BALL_SAVE_SECONDS = 12;
export const BALLS_PER_GAME = 3;
export const PLUNGER_MAX_POWER = 1800;

// Points. The multiplier (x1..x5) applies to the starred rows.
export const POINTS = {
  bumper: 100, // *
  sling: 50, // *
  rollover: 150, // *
  target: 250, // *
  spinner: 100, // *
  ramp: 500,
  letterComplete: 1000,
  skillShot: 1000,
  lockLit: 500,
  jackpot: 2500,
  meltdownBonus: 500,
};

export const COLORS = {
  bg: '#070b1a',
  panel: '#0c1230',
  panelEdge: '#1d2a5e',
  wall: '#35e0ff',
  wallDim: '#1b6f86',
  flipper: '#ffd23f',
  flipperEdge: '#ff9f1c',
  ball: '#ffffff',
  ballTrail: 'rgba(120, 220, 255, 0.35)',
  bumper: '#ff5d8f',
  bumperLit: '#ff9ec6',
  sling: '#ff9f1c',
  target: '#7dff5e',
  targetDown: '#2c5e2a',
  ramp: '#b388ff',
  lane: '#35e0ff',
  drain: '#ff3b30',
  text: '#eaf6ff',
  textDim: '#8fa8d8',
  gold: '#ffd23f',
  meltdown: '#ff5d5d',
};
