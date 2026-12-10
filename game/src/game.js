// Game: the state machine and the scoring rules. Physics lives in
// physics.js and drawing in render.js; this file decides what a hit is
// worth, when balls are lost or saved, and when the modes change.
//
// Phases: attract -> ready (ball on the plunger) -> playing ->
// gameover. Multiball adds balls to `balls` without changing phase.
import { buildTable } from './table.js';
import { stepBall, Flipper } from './physics.js';
import { POINTS, BALL_R, BALLS_PER_GAME, BALL_SAVE_SECONDS, PLUNGER_MAX_POWER } from './config.js';

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.table = buildTable();
    this.flippers = {
      left: new Flipper(this.table.flippers.left.px, this.table.flippers.left.py, 'left'),
      right: new Flipper(this.table.flippers.right.px, this.table.flippers.right.py, 'right'),
    };
    this.phase = 'attract';
    this.paused = false;
    this.score = 0;
    this.highScore = this.loadHighScore();
    this.ballsLeft = BALLS_PER_GAME;
    this.multiplier = 1;
    this.locks = 0;
    this.lockLit = false;
    this.meltdown = 0; // seconds remaining of double points
    this.ballSave = 0;
    this.balls = [];
    this.feed = ['Welcome to Neon Foundry'];
    this.plungerCharge = 0;
    this.letterCompletions = 0;
    this.lettersLit = [false, false, false, false, false]; // F O R G E
    this.launchPower = 0;
    this.launchTime = 0;
    this.time = 0;
    this._stuckTimer = 0;
    this._skillAwarded = false;
    this._prevSpinnerX = null;
  }

  loadHighScore() {
    try {
      return Number(window.localStorage.getItem('neon-foundry-high') || 0) || 0;
    } catch {
      return 0;
    }
  }

  saveHighScore() {
    try {
      window.localStorage.setItem('neon-foundry-high', String(this.highScore));
    } catch {
      // Storage may be unavailable; the score still shows this session.
    }
  }

  // ---- scoring -------------------------------------------------------
  addPoints(base, label) {
    let pts = base * this.multiplier;
    if (this.meltdown > 0) pts *= 2;
    this.score += pts;
    this.feed.push(`${label} +${pts.toLocaleString('en-US')}`);
    if (this.feed.length > 8) this.feed.shift();
  }

  // ---- flow ----------------------------------------------------------
  startGame() {
    if (this.phase === 'playing' || this.phase === 'ready') return;
    this.score = 0;
    this.ballsLeft = BALLS_PER_GAME;
    this.multiplier = 1;
    this.locks = 0;
    this.lockLit = false;
    this.meltdown = 0;
    this.lettersLit = [false, false, false, false, false];
    this.letterCompletions = 0;
    this.feed = ['New game — good luck'];
    this.table.targets.forEach((t) => { t.down = false; });
    this.table.ramps.forEach((r) => { r.lit = false; r.hits = 0; });
    this.table.rollovers.forEach((r) => { r.lit = false; });
    this.sound.start();
    this.serveBall();
  }

  serveBall() {
    this.balls = [this.restingBall()];
    this.phase = 'ready';
    this.ballSave = BALL_SAVE_SECONDS;
    this._skillAwarded = false;
  }

  restingBall() {
    return {
      x: this.table.plunger.x, y: this.table.plunger.y,
      vx: 0, vy: 0, trail: [], riding: null,
    };
  }

  launch(power) {
    if (this.phase !== 'ready' || this.balls.length === 0) return;
    const ball = this.balls[0];
    ball.vy = -PLUNGER_MAX_POWER * (0.35 + 0.65 * power);
    ball.vx = 0;
    this.launchPower = power;
    this.launchTime = this.time;
    this.phase = 'playing';
    this.sound.launch();
  }

  drainBall(ball) {
    this.sound.drain();
    this.balls.splice(this.balls.indexOf(ball), 1);
    if (this.balls.length > 0) return; // multiball: other balls still live
    if (this.ballSave > 0) {
      this.feed.push('BALL SAVED');
      this.serveBall();
      return;
    }
    this.ballsLeft -= 1;
    if (this.ballsLeft > 0) {
      this.feed.push(`Ball ${BALLS_PER_GAME - this.ballsLeft + 1} ready`);
      this.serveBall();
    } else {
      this.phase = 'gameover';
      if (this.score > this.highScore) {
        this.highScore = this.score;
        this.saveHighScore();
      }
      this.sound.gameOver();
    }
  }

  // ---- per-frame update ----------------------------------------------
  update(dt, input) {
    this.time += dt;
    // Flash decay.
    for (const b of this.table.bumpers) b.flash = Math.max(0, b.flash - dt * 4);
    for (const s of this.table.slings) s.flash = Math.max(0, s.flash - dt * 4);
    this.table.spinner.angle += this.table.spinner.spin * dt;
    this.table.spinner.spin *= Math.max(0, 1 - dt * 2);
    if (this.meltdown > 0) this.meltdown = Math.max(0, this.meltdown - dt);
    if (this.ballSave > 0) this.ballSave = Math.max(0, this.ballSave - dt);
    if (this.paused || this.phase === 'attract' || this.phase === 'gameover') return;

    this.flippers.left.setActive(input.leftFlipper);
    this.flippers.right.setActive(input.rightFlipper);
    this.flippers.left.update(dt);
    this.flippers.right.update(dt);
    this.plungerCharge = this.phase === 'ready' ? input.charge() : 0;

    if (this.phase !== 'playing') return;
    const sub = 1 / 240;
    let steps = Math.ceil(dt / sub);
    steps = Math.min(steps, 8);
    for (let i = 0; i < steps; i++) {
      this.stepPhysics(sub, input);
    }
    this.checkStuck(dt);
  }

  stepPhysics(dt, input) {
    for (const ball of [...this.balls]) {
      if (ball.riding) {
        this.advanceRide(ball, dt);
        continue;
      }
      stepBall(ball, this.table, this.flippers, dt, (ev) => this.onPhysicsEvent(ev, ball));
      this.checkSensors(ball);
      if (ball.y > this.table.drainY) this.drainBall(ball);
    }
    // Trails.
    for (const ball of this.balls) {
      ball.trail.push([ball.x, ball.y]);
      if (ball.trail.length > 14) ball.trail.shift();
    }
  }

  onPhysicsEvent(ev, ball) {
    if (ev.type === 'bumper') {
      this.addPoints(POINTS.bumper, 'Pop bumper');
      this.sound.bumper();
    } else if (ev.type === 'sling') {
      this.addPoints(POINTS.sling, 'Slingshot');
      const sl = this.table.slings.find((x) => x.side === ev.side);
      if (sl) sl.flash = 1;
      this.sound.sling();
    } else if (ev.type === 'target') {
      this.addPoints(POINTS.target, 'Drop target');
      this.sound.target();
      if (this.table.targets.every((t) => t.down)) {
        this.addPoints(1000, 'Bank cleared');
        this.table.targets.forEach((t) => { t.down = false; });
        this.feed.push('Targets reset');
      }
    }
  }

  checkSensors(ball) {
    // Rollover lanes (top) and inlane buttons share the F-O-R-G-E set.
    const letters = ['F', 'O', 'R', 'G', 'E'];
    for (const r of this.table.rollovers) {
      if (!r.lit && Math.hypot(ball.x - r.x, ball.y - r.y) < BALL_R + r.r) {
        r.lit = true;
        this.lightLetter(letters.indexOf(r.letter));
        this.addPoints(POINTS.rollover, `Rollover ${r.letter}`);
        this.sound.rollover();
        this.maybeSkillShot();
      }
    }
    for (const lane of this.table.inlanes) {
      if (!lane.lit && Math.hypot(ball.x - lane.x, ball.y - lane.y) < BALL_R + lane.r) {
        lane.lit = true;
        this.lightLetter(letters.indexOf(lane.letter));
        this.addPoints(POINTS.rollover, `Inlane ${lane.letter}`);
        this.sound.rollover();
      }
    }
    // Spinner: the ball crossing the spinner's line spins it.
    const sp = this.table.spinner;
    if (this._prevSpinnerX !== null && ball.y > sp.y - 22 && ball.y < sp.y + 22) {
      if ((this._prevSpinnerX < sp.x && ball.x >= sp.x) || (this._prevSpinnerX > sp.x && ball.x <= sp.x)) {
        sp.spin = 14;
        this.addPoints(POINTS.spinner, 'Spinner');
        this.sound.rollover();
      }
    }
    this._prevSpinnerX = ball.x;
    // Ramp entries: only a ball travelling up fast enough rides a ramp.
    for (const ramp of this.table.ramps) {
      const e = ramp.entry;
      if (
        ball.vy < -120 &&
        ball.x > e.x && ball.x < e.x + e.w &&
        ball.y > e.y && ball.y < e.y + e.h
      ) {
        this.startRide(ball, ramp);
      }
    }
  }

  lightLetter(i) {
    if (i < 0 || this.lettersLit[i]) return;
    this.lettersLit[i] = true;
    if (this.lettersLit.every(Boolean)) {
      this.letterCompletions += 1;
      this.lettersLit = [false, false, false, false, false];
      this.table.rollovers.forEach((r) => { r.lit = false; });
      this.table.inlanes.forEach((l) => { l.lit = false; });
      if (this.multiplier < 5) this.multiplier += 1;
      this.addPoints(POINTS.letterComplete, 'F-O-R-G-E complete');
      this.sound.letter();
      if (this.letterCompletions >= 2 && this.meltdown <= 0) {
        this.meltdown = 20;
        this.addPoints(POINTS.meltdownBonus, 'MELTDOWN!');
        this.feed.push('MELTDOWN — double points 20s');
      }
    }
  }

  maybeSkillShot() {
    if (this._skillAwarded) return;
    if (this.time - this.launchTime < 4 && this.launchPower >= 0.55 && this.launchPower <= 0.78) {
      this._skillAwarded = true;
      this.addPoints(POINTS.skillShot, 'SKILL SHOT');
      this.sound.lock();
    }
  }

  // ---- ramps & multiball ---------------------------------------------
  startRide(ball, ramp) {
    if (this.lockLit && ramp.name === 'left') {
      this.lockBall(ball);
      return;
    }
    ramp.hits += 1;
    ramp.lit = true;
    if (this.balls.length > 1) {
      this.addPoints(POINTS.jackpot, 'JACKPOT');
      this.sound.jackpot();
    } else {
      this.addPoints(POINTS.ramp, `${ramp.name} ramp`);
      this.sound.ramp();
    }
    if (this.table.ramps.every((r) => r.lit)) {
      this.lockLit = true;
      this.feed.push('LOCK IS LIT — left ramp locks a ball');
    }
    // Ride the tube: follow its path, then come out at the far inlane.
    const pts = ramp.path;
    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    ball.riding = { ramp, pts, cum, total: cum[cum.length - 1], dist: 0, speed: 720 };
    ball.vx = 0;
    ball.vy = 0;
  }

  advanceRide(ball, dt) {
    const ride = ball.riding;
    ride.dist += ride.speed * dt;
    if (ride.dist >= ride.total) {
      const last = ride.pts[ride.pts.length - 1];
      ball.x = last[0];
      ball.y = last[1];
      ball.vx = ride.ramp.exitVx;
      ball.vy = ride.ramp.exitVy;
      ball.riding = null;
      return;
    }
    let i = 1;
    while (i < ride.cum.length - 1 && ride.cum[i] < ride.dist) i++;
    const segLen = ride.cum[i] - ride.cum[i - 1] || 1;
    const f = (ride.dist - ride.cum[i - 1]) / segLen;
    ball.x = ride.pts[i - 1][0] + (ride.pts[i][0] - ride.pts[i - 1][0]) * f;
    ball.y = ride.pts[i - 1][1] + (ride.pts[i][1] - ride.pts[i - 1][1]) * f;
  }

  lockBall(ball) {
    this.balls.splice(this.balls.indexOf(ball), 1);
    this.locks += 1;
    this.lockLit = false;
    this.table.ramps.forEach((r) => { r.lit = false; });
    this.addPoints(POINTS.lockLit, `Ball ${this.locks} locked`);
    this.sound.lock();
    if (this.locks >= 2) {
      this.startMultiball();
    } else if (this.balls.length === 0) {
      this.serveBall();
    }
  }

  startMultiball() {
    this.locks = 0;
    this.feed.push('MULTIBALL!');
    // The two locked balls come back out plus one fresh ball: three live.
    this.balls.push(
      { x: 200, y: 200, vx: -120, vy: 60, trail: [], riding: null },
      { x: 280, y: 200, vx: 120, vy: 60, trail: [], riding: null },
      { x: 240, y: 140, vx: 0, vy: 140, trail: [], riding: null },
    );
    this.sound.jackpot();
  }

  checkStuck(dt) {
    const ball = this.balls[0];
    if (!ball || ball.riding || this.phase !== 'playing') return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 8 && ball.y < 700) {
      this._stuckTimer += dt;
      if (this._stuckTimer > 2.5) {
        ball.vy = -260;
        ball.vx = (Math.random() - 0.5) * 120;
        this._stuckTimer = 0;
        this.feed.push('Nudged a stuck ball');
      }
    } else {
      this._stuckTimer = 0;
    }
  }

  // ---- staged states for the screenshots ------------------------------
  // ?shot=start|play|ramp|end puts the table in a fixed, readable state.
  // These are the game's own states, rendered by its own code.
  applyShot(shot) {
    if (shot === 'start') {
      this.phase = 'attract';
      this.score = 0;
      this.balls = [this.restingBall()];
      return;
    }
    if (shot === 'play') {
      this.phase = 'playing';
      this.score = 12450;
      this.multiplier = 2;
      this.lettersLit = [true, true, false, false, false];
      this.table.rollovers[0].lit = true;
      this.table.rollovers[1].lit = true;
      this.table.bumpers[1].flash = 1;
      this.ballSave = 6;
      this.balls = [
        { x: 240, y: 260, vx: 180, vy: -320, trail: [[230, 300], [235, 280], [238, 270]], riding: null },
      ];
      return;
    }
    if (shot === 'ramp') {
      this.phase = 'playing';
      this.score = 48300;
      this.multiplier = 4;
      this.meltdown = 14;
      this.locks = 1;
      this.table.ramps[0].lit = true;
      this.table.ramps[1].lit = true;
      this.lettersLit = [true, true, true, true, false];
      this.table.rollovers.forEach((r, i) => { r.lit = i < 4; });
      this.balls = [
        { x: 300, y: 150, vx: 0, vy: 0, trail: [], riding: null },
        { x: 180, y: 420, vx: -140, vy: 260, trail: [[190, 380], [185, 400]], riding: null },
        { x: 330, y: 520, vx: 120, vy: 300, trail: [[320, 480], [325, 500]], riding: null },
      ];
      // Put the first ball on the left ramp's tube for the shot.
      const ramp = this.table.ramps[0];
      const pts = ramp.path;
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      this.balls[0].riding = { ramp, pts, cum, total: cum[cum.length - 1], dist: cum[3], speed: 0 };
      this.balls[0].x = pts[3][0];
      this.balls[0].y = pts[3][1];
      return;
    }
    if (shot === 'end') {
      this.phase = 'gameover';
      this.score = 52750;
      this.highScore = Math.max(this.highScore, 52750);
      this.ballsLeft = 0;
      this.multiplier = 3;
      this.balls = [];
    }
  }
}
