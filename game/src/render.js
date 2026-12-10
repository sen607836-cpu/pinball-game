// Renderer: draws the whole 1280x800 scene every frame — the neon
// table, the scoreboard panel on the left, the how-to panel on the
// right, and the attract / pause / game-over overlays. Everything is
// canvas vector art, so the game ships no image files at all.
import { VIEW_W, VIEW_H, TABLE_X, COLORS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowText(ctx, text, x, y, size, color, align = 'left', glow = 12) {
  ctx.save();
  ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, s) {
  const { table } = s;
  const ox = TABLE_X; // table origin on the canvas
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // ---- backdrop ----
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#0a1030');
  bg.addColorStop(1, COLORS.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#35e0ff';
  ctx.lineWidth = 1;
  for (let x = 0; x < VIEW_W; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); ctx.stroke();
  }
  for (let y = 0; y < VIEW_H; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
  }
  ctx.restore();

  drawLeftPanel(ctx, s);
  drawRightPanel(ctx, s);
  drawTable(ctx, s, ox);
  drawBalls(ctx, s, ox);
  if (s.phase === 'attract') drawAttract(ctx, s);
  if (s.phase === 'gameover') drawGameOver(ctx, s);
  if (s.paused) drawPaused(ctx);
}

function drawLeftPanel(ctx, s) {
  panel(ctx, 16, 16, 360, 768);
  glowText(ctx, 'NEON', 196, 62, 44, '#35e0ff', 'center', 18);
  glowText(ctx, 'FOUNDRY', 196, 108, 44, '#ff5d8f', 'center', 18);
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— pinball —', 196, 146);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 40, 196);
  ctx.fillText('HIGH SCORE', 40, 296);
  ctx.restore();
  glowText(ctx, String(s.score).padStart(7, '0'), 40, 238, 40, '#ffd23f');
  glowText(ctx, String(Math.max(s.highScore, s.score)).padStart(7, '0'), 40, 338, 30, COLORS.text);

  // Multiplier meter.
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MULTIPLIER', 40, 396);
  ctx.restore();
  for (let i = 1; i <= 5; i++) {
    const lit = i <= s.multiplier;
    ctx.save();
    ctx.fillStyle = lit ? '#ffd23f' : '#22305e';
    ctx.shadowColor = lit ? '#ffd23f' : 'transparent';
    ctx.shadowBlur = lit ? 14 : 0;
    roundRect(ctx, 40 + (i - 1) * 62, 414, 52, 30, 6);
    ctx.fill();
    ctx.fillStyle = lit ? '#201500' : '#5a6ea8';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`x${i}`, 66 + (i - 1) * 62, 430);
    ctx.restore();
  }

  // Balls left + locks.
  ctx.save();
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.textAlign = 'left';
  ctx.fillText('BALLS', 40, 486);
  ctx.fillText('LOCKS', 40, 556);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(56 + i * 44, 516, 12, 0, Math.PI * 2);
    ctx.fillStyle = i < s.ballsLeft ? '#ffffff' : '#22305e';
    ctx.shadowColor = i < s.ballsLeft ? '#9fdcff' : 'transparent';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 2; i++) {
    const lit = i < s.locks;
    ctx.save();
    ctx.beginPath();
    ctx.arc(56 + i * 44, 586, 12, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#b388ff' : '#22305e';
    ctx.shadowColor = lit ? '#b388ff' : 'transparent';
    ctx.shadowBlur = lit ? 14 : 0;
    ctx.fill();
    ctx.fillStyle = lit ? '#fff' : '#5a6ea8';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('L', 56 + i * 44, 587);
    ctx.restore();
  }

  // Mode banner.
  if (s.meltdown > 0) {
    ctx.save();
    ctx.fillStyle = '#ff5d5d';
    ctx.shadowColor = '#ff5d5d';
    ctx.shadowBlur = 20;
    roundRect(ctx, 40, 624, 312, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`MELTDOWN  ${Math.ceil(s.meltdown)}s`, 196, 647);
    ctx.restore();
  } else if (s.lockLit) {
    glowText(ctx, 'LOCK IS LIT —', 40, 640, 17, '#b388ff');
    glowText(ctx, 'HIT THE LEFT RAMP', 40, 666, 17, '#b388ff');
  } else {
    ctx.save();
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Light F-O-R-G-E to raise the', 40, 640);
    ctx.fillText('multiplier. Both ramps light', 40, 664);
    ctx.fillText('the LOCK. Two locks = multiball.', 40, 688);
    ctx.restore();
  }

  if (s.ballSave > 0) {
    glowText(ctx, `BALL SAVE ${Math.ceil(s.ballSave)}`, 196, 736, 20, '#7dff5e', 'center');
  }
}

function drawRightPanel(ctx, s) {
  panel(ctx, 904, 16, 360, 768);
  glowText(ctx, 'HOW TO PLAY', 1084, 56, 24, COLORS.text, 'center', 8);
  const lines = [
    ['Z  /  ←', 'left flipper'],
    ['/  /  →', 'right flipper'],
    ['SPACE hold', 'charge plunger'],
    ['SPACE release', 'launch ball'],
    ['ENTER', 'start / restart'],
    ['P', 'pause    M  mute'],
    ['Click table', 'flippers work too'],
  ];
  ctx.save();
  ctx.font = '16px Arial, sans-serif';
  ctx.textAlign = 'left';
  lines.forEach(([k, v], i) => {
    const y = 100 + i * 34;
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText(k, 928, y);
    ctx.fillStyle = COLORS.text;
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText(v, 1064, y);
  });
  ctx.restore();

  glowText(ctx, 'SHOT GUIDE', 1084, 356, 24, COLORS.text, 'center', 8);
  const shots = [
    ['Pop bumper', '100'],
    ['Slingshot', '50'],
    ['Rollover letter', '150'],
    ['Drop target', '250'],
    ['Spinner', '100'],
    ['Ramp', '500'],
    ['F-O-R-G-E complete', '1000 + x1'],
    ['Skill shot', '1000'],
    ['Multiball jackpot', '2500'],
  ];
  ctx.save();
  ctx.font = '16px Arial, sans-serif';
  shots.forEach(([k, v], i) => {
    const y = 392 + i * 30;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText(k, 928, y);
    ctx.fillStyle = COLORS.gold;
    ctx.textAlign = 'right';
    ctx.fillText(v, 1240, y);
  });
  ctx.restore();

  // Event feed: the last few things that happened.
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAST EVENTS', 928, 692);
  ctx.font = '15px Arial, sans-serif';
  ctx.fillStyle = COLORS.text;
  s.feed.slice(-4).forEach((line, i) => ctx.fillText(line, 928, 718 + i * 22));
  ctx.restore();
}

function drawTable(ctx, s, ox) {
  const { table } = s;
  // Playfield slab.
  ctx.save();
  ctx.fillStyle = '#0a0f24';
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, ox, 0, 480, 800, 18);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, ox, 0, 480, 800, 18);
  ctx.clip();
  // Faint starfield inside the table.
  ctx.fillStyle = 'rgba(120,180,255,0.16)';
  for (const [sx, sy, sr] of [[60, 90, 1.6], [300, 60, 1.2], [420, 150, 1.8], [90, 480, 1.4], [380, 520, 1.2], [200, 600, 1.6], [450, 700, 1.4]]) {
    ctx.beginPath(); ctx.arc(ox + sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  // Ramps: translucent tubes drawn above the table, below the ball.
  for (const ramp of table.ramps) {
    ctx.save();
    ctx.strokeStyle = ramp.lit ? '#d9c2ff' : 'rgba(179,136,255,0.55)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#b388ff';
    ctx.shadowBlur = ramp.lit ? 18 : 6;
    ctx.beginPath();
    ramp.path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(ox + x, y) : ctx.lineTo(ox + x, y)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  // Rollover lanes.
  for (const r of table.rollovers) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fillStyle = r.lit ? '#ffd23f' : '#16224d';
    ctx.shadowColor = r.lit ? '#ffd23f' : 'transparent';
    ctx.shadowBlur = r.lit ? 16 : 0;
    ctx.fill();
    ctx.strokeStyle = r.lit ? '#ffd23f' : '#35e0ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = r.lit ? '#201500' : '#8fa8d8';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.letter, ox + r.x, r.y + 1);
    ctx.restore();
  }
  // Inlane rollovers.
  for (const lane of table.inlanes) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + lane.x, lane.y, lane.r, 0, Math.PI * 2);
    ctx.fillStyle = lane.lit ? '#ffd23f' : '#16224d';
    ctx.shadowColor = lane.lit ? '#ffd23f' : 'transparent';
    ctx.shadowBlur = lane.lit ? 12 : 0;
    ctx.fill();
    ctx.strokeStyle = '#35e0ff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  // Walls.
  ctx.save();
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.shadowColor = COLORS.wall;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (const w of table.walls) {
    if (w.sling) continue; // slings drawn separately
    ctx.moveTo(ox + w.x1, w.y1);
    ctx.lineTo(ox + w.x2, w.y2);
  }
  ctx.stroke();
  ctx.restore();
  // Slingshots.
  for (const sl of table.slings) {
    ctx.save();
    ctx.beginPath();
    sl.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(ox + x, y) : ctx.lineTo(ox + x, y)));
    ctx.closePath();
    ctx.fillStyle = sl.flash > 0 ? '#ffcf5e' : '#3a2405';
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = sl.flash > 0 ? 18 : 4;
    ctx.fill();
    ctx.strokeStyle = COLORS.sling;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  // Pop bumpers.
  for (const b of table.bumpers) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.flash > 0 ? COLORS.bumperLit : '#4d1030';
    ctx.shadowColor = COLORS.bumper;
    ctx.shadowBlur = b.flash > 0 ? 26 : 10;
    ctx.fill();
    ctx.strokeStyle = COLORS.bumper;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd7e8';
    ctx.fill();
    ctx.restore();
  }
  // Drop targets.
  for (const t of table.targets) {
    ctx.save();
    const y = t.down ? t.y + 14 : t.y;
    ctx.fillStyle = t.down ? COLORS.targetDown : COLORS.target;
    ctx.shadowColor = t.down ? 'transparent' : COLORS.target;
    ctx.shadowBlur = t.down ? 0 : 12;
    roundRect(ctx, ox + t.x, y, t.w, t.h, 3);
    ctx.fill();
    ctx.restore();
  }
  // Spinner.
  ctx.save();
  ctx.translate(ox + table.spinner.x, table.spinner.y);
  ctx.rotate(table.spinner.angle);
  ctx.strokeStyle = '#7dff5e';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#7dff5e';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(0, 20);
  ctx.stroke();
  ctx.restore();
  // Posts.
  for (const p of table.posts) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = '#cfe9ff';
    ctx.fill();
    ctx.restore();
  }
  // Flippers.
  for (const f of [s.flippers.left, s.flippers.right]) {
    const tip = f.tip();
    ctx.save();
    ctx.strokeStyle = COLORS.flipperEdge;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.shadowColor = COLORS.flipper;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(ox + f.px, f.py);
    ctx.lineTo(ox + tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = COLORS.flipper;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(ox + f.px, f.py);
    ctx.lineTo(ox + tip.x, tip.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + f.px, f.py, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
    ctx.restore();
  }
  // Plunger: lane + power meter + resting ball handled by drawBalls.
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(ox + 438, 620, 26, 180);
  if (s.phase === 'ready' || s.phase === 'playing') {
    const charge = s.plungerCharge;
    if (charge > 0) {
      const h = 150 * charge;
      const grad = ctx.createLinearGradient(0, 800, 0, 650);
      grad.addColorStop(0, '#7dff5e');
      grad.addColorStop(0.6, '#ffd23f');
      grad.addColorStop(1, '#ff3b30');
      ctx.fillStyle = grad;
      ctx.fillRect(ox + 441, 795 - h, 20, h);
    }
  }
  ctx.restore();
  // Drain glow.
  ctx.save();
  ctx.fillStyle = 'rgba(255,59,48,0.25)';
  ctx.fillRect(ox + 150, 786, 180, 14);
  ctx.fillStyle = COLORS.drain;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DRAIN', ox + 240, 796);
  ctx.restore();
  ctx.restore(); // unclip
}

function drawBalls(ctx, s, ox) {
  for (const ball of s.balls) {
    // Trail.
    if (ball.trail) {
      ctx.save();
      for (let i = 0; i < ball.trail.length; i++) {
        const [tx, ty] = ball.trail[i];
        ctx.globalAlpha = (i / ball.trail.length) * 0.3;
        ctx.fillStyle = COLORS.ballTrail;
        ctx.beginPath();
        ctx.arc(ox + tx, ty, 9 * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#9fdcff';
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ox + ball.x - 3, ball.y - 3, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#cfe9ff';
    ctx.fill();
    ctx.restore();
  }
}

function drawAttract(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.72)';
  ctx.fillRect(400, 0, 480, 800);
  glowText(ctx, 'NEON FOUNDRY', 640, 300, 46, '#35e0ff', 'center', 22);
  glowText(ctx, 'PINBALL', 640, 352, 46, '#ff5d8f', 'center', 22);
  ctx.save();
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Keep the ball alive. Light the letters.', 640, 420);
  ctx.fillText('Ride both ramps. Lock two balls.', 640, 450);
  ctx.fillText('Survive the MELTDOWN.', 640, 480);
  ctx.restore();
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) glowText(ctx, 'PRESS ENTER OR CLICK TO START', 640, 560, 24, '#ffd23f', 'center', 16);
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Z / ←  left flipper      /  /  →  right flipper', 640, 620);
  ctx.fillText('SPACE — charge and launch the plunger', 640, 648);
  ctx.restore();
  ctx.restore();
}

function drawGameOver(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.78)';
  ctx.fillRect(400, 0, 480, 800);
  glowText(ctx, 'GAME OVER', 640, 300, 48, '#ff5d8f', 'center', 22);
  ctx.save();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINAL SCORE', 640, 380);
  ctx.restore();
  glowText(ctx, String(s.score).padStart(7, '0'), 640, 430, 52, '#ffd23f', 'center', 20);
  if (s.score >= s.highScore && s.score > 0) {
    glowText(ctx, '★ NEW HIGH SCORE ★', 640, 490, 24, '#7dff5e', 'center', 16);
  } else {
    ctx.save();
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '17px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`High score: ${String(s.highScore).padStart(7, '0')}`, 640, 490);
    ctx.restore();
  }
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) glowText(ctx, 'PRESS ENTER TO PLAY AGAIN', 640, 570, 22, '#ffd23f', 'center', 14);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  glowText(ctx, 'PAUSED', 640, 400, 48, COLORS.text, 'center', 18);
  ctx.restore();
}
