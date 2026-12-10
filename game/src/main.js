// Bootstrap: wires the canvas, the input, the sound and the game
// together and runs the frame loop. The canvas is fixed at 1280x800
// logical pixels and scaled by CSS to fill the window, so the table
// looks the same on any desktop browser.
//
// ?shot=start|play|ramp|end stages a fixed state for screenshots:
// the same states the game reaches by playing, rendered by its own
// code (see Game.applyShot).
import { Game } from './game.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawScene } from './render.js';
import { VIEW_W, VIEW_H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sound = new SoundEngine();
const game = new Game(sound);

const input = new Input(canvas, {
  sound,
  onLaunch: (power) => game.launch(power),
  onStart: () => {
    sound.unlock();
    if (game.phase === 'attract' || game.phase === 'gameover') game.startGame();
  },
  onPause: () => {
    if (game.phase === 'playing' || game.phase === 'ready') game.paused = !game.paused;
  },
  onMute: () => sound.toggleMute(),
});

canvas.addEventListener('pointerdown', () => {
  if (game.phase === 'attract' || game.phase === 'gameover') game.startGame();
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// Staged screenshot states, and the attract table otherwise.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) game.applyShot(shot);
// ?debug=1 exposes the game for automated play-testing; off by default.
if (params.has('debug')) window.__pinball = game;

let last = performance.now();
let statusTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt, input);
  drawScene(ctx, gameState());
  statusTimer += dt;
  if (statusTimer > 1) {
    statusTimer = 0;
    status.textContent =
      game.phase === 'gameover'
        ? `Game over. Final score ${game.score}. Press Enter to play again.`
        : `Score ${game.score}. Ball ${3 - game.ballsLeft + 1} of 3. Multiplier x${game.multiplier}.`;
  }
  requestAnimationFrame(frame);
}

// The renderer reads one flat object; keep the mapping in one place.
function gameState() {
  return {
    table: game.table,
    flippers: game.flippers,
    balls: game.balls,
    phase: game.phase,
    paused: game.paused,
    score: game.score,
    highScore: game.highScore,
    ballsLeft: game.ballsLeft,
    multiplier: game.multiplier,
    locks: game.locks,
    lockLit: game.lockLit,
    meltdown: game.meltdown,
    ballSave: game.ballSave,
    feed: game.feed,
    plungerCharge: game.plungerCharge,
  };
}

requestAnimationFrame(frame);
