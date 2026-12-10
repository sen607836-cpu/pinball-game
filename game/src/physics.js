// Physics: a small fixed-step engine for one ball. The ball is a
// circle; everything it can touch is a segment (walls, slings, targets,
// flippers) or a circle (bumpers, posts). Collisions push the ball out
// and reflect the velocity along the contact normal. Events (bumper hit,
// sling kick, target hit) are reported through `onEvent` so the game
// can score them; physics never scores anything itself.
import { GRAVITY, BALL_R, MAX_BALL_SPEED, WALL_BOUNCE, BUMPER_KICK, SLING_KICK } from './config.js';

function clampSpeed(ball) {
  const s = Math.hypot(ball.vx, ball.vy);
  if (s > MAX_BALL_SPEED) {
    ball.vx = (ball.vx / s) * MAX_BALL_SPEED;
    ball.vy = (ball.vy / s) * MAX_BALL_SPEED;
  }
}

// Closest point on segment (x1,y1)-(x2,y2) to (px,py), plus distance.
function closestOnSegment(px, py, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - s.x1) * dx + (py - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  return { cx, cy, t, d: Math.hypot(px - cx, py - cy) };
}

function collideSegment(ball, s, bounce, onEvent) {
  const { cx, cy, d } = closestOnSegment(ball.x, ball.y, s);
  if (d >= BALL_R || d === 0) return;
  const nx = (ball.x - cx) / d;
  const ny = (ball.y - cy) / d;
  ball.x = cx + nx * BALL_R;
  ball.y = cy + ny * BALL_R;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;
    if (s.sling) {
      ball.vx += nx * SLING_KICK;
      ball.vy += ny * SLING_KICK;
      onEvent?.({ type: 'sling', side: s.sling });
    }
  }
  clampSpeed(ball);
}

function collideCircle(ball, c, bounce, onEvent) {
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const d = Math.hypot(dx, dy);
  const min = BALL_R + c.r;
  if (d >= min || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  ball.x = c.x + nx * min;
  ball.y = c.y + ny * min;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;
  }
  clampSpeed(ball);
  return true;
}

export class Flipper {
  constructor(px, py, side) {
    this.px = px;
    this.py = py;
    this.side = side; // 'left' | 'right'
    this.len = 58;
    this.angle = side === 'left' ? 0.52 : Math.PI - 0.52; // rest, radians
    this.target = this.angle;
    this.omega = 0; // current angular velocity
  }

  setActive(active) {
    const rest = this.side === 'left' ? 0.52 : Math.PI - 0.52;
    const up = this.side === 'left' ? -0.45 : Math.PI + 0.45;
    this.target = active ? up : rest;
  }

  // Tip position for the current angle.
  tip() {
    return {
      x: this.px + Math.cos(this.angle) * this.len,
      y: this.py + Math.sin(this.angle) * this.len,
    };
  }

  update(dt) {
    const speed = 26; // rad/s swing
    const prev = this.angle;
    if (Math.abs(this.target - this.angle) > 0.001) {
      const dir = Math.sign(this.target - this.angle);
      this.angle += dir * speed * dt;
      if ((dir > 0 && this.angle > this.target) || (dir < 0 && this.angle < this.target)) {
        this.angle = this.target;
      }
    }
    this.omega = (this.angle - prev) / dt;
  }

  // Collide the ball with the flipper bat. The contact point moves with
  // the swing, so a rising flipper throws the ball, not just blocks it.
  collide(ball) {
    const tip = this.tip();
    const seg = { x1: this.px, y1: this.py, x2: tip.x, y2: tip.y };
    const { cx, cy, t, d } = closestOnSegment(ball.x, ball.y, seg);
    if (d >= BALL_R + 4 || d === 0) return;
    const nx = (ball.x - cx) / d;
    const ny = (ball.y - cy) / d;
    ball.x = cx + nx * (BALL_R + 4);
    ball.y = cy + ny * (BALL_R + 4);
    // Velocity of the contact point on the bat: omega x radius.
    const rx = cx - this.px;
    const ry = cy - this.py;
    const pvx = -this.omega * ry;
    const pvy = this.omega * rx;
    const rvx = ball.vx - pvx;
    const rvy = ball.vy - pvy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const bounce = 0.4;
      ball.vx -= (1 + bounce) * vn * nx;
      ball.vy -= (1 + bounce) * vn * ny;
      // A fast upward swing adds extra lift so shots reach the top.
      if (Math.abs(this.omega) > 4) {
        ball.vy -= Math.abs(this.omega) * 14;
      }
    }
    clampSpeed(ball);
  }
}

export function stepBall(ball, table, flippers, dt, onEvent) {
  if (ball.riding) return; // on a ramp ride: game.js moves it
  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  for (const w of table.walls) collideSegment(ball, w, WALL_BOUNCE, onEvent);
  for (const b of table.bumpers) {
    if (collideCircle(ball, b, 1.0, onEvent)) {
      // Pop bumpers throw the ball back harder than it came in.
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const s = Math.hypot(ball.vx, ball.vy);
      const kick = Math.max(s, BUMPER_KICK);
      ball.vx = (dx / d) * kick;
      ball.vy = (dy / d) * kick;
      b.flash = 1;
      onEvent?.({ type: 'bumper', bumper: b });
    }
  }
  for (const p of table.posts) collideCircle(ball, p, WALL_BOUNCE, onEvent);
  for (const t of table.targets) {
    if (t.down) continue;
    const seg = { x1: t.x, y1: t.y, x2: t.x, y2: t.y + t.h };
    const { d } = closestOnSegment(ball.x, ball.y, seg);
    if (d < BALL_R + t.w / 2) {
      t.down = true;
      ball.vx = -ball.vx * 0.4;
      onEvent?.({ type: 'target', target: t });
    }
  }
  flippers.left.collide(ball);
  flippers.right.collide(ball);
  clampSpeed(ball);
}
