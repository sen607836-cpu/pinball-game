// Input: keyboard, mouse and touch, all funneled into one small state
// object the game reads every frame. Nothing here knows about scoring;
// it only reports which controls are held or were just pressed.
//
// Keys: Z / Left arrow = left flipper, / (slash) / Right arrow = right
// flipper, Space = hold to charge the plunger, release to launch,
// Enter = start / restart, P = pause, M = mute.
export class Input {
  constructor(canvas, hooks) {
    this.hooks = hooks; // { onLaunch(power), onStart(), onPause(), onMute() }
    this.leftFlipper = false;
    this.rightFlipper = false;
    this.plungerHeld = false;
    this.plungerPower = 0; // 0..1 while Space is held
    this._plungerTime = 0;
    this._mouseLeft = false;
    this._mouseRight = false;
    this._canvas = canvas;
    this._bind(canvas);
  }

  _bind(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Space') e.preventDefault();
        return;
      }
      this.hooks.sound?.unlock();
      switch (e.code) {
        case 'KeyZ':
        case 'ArrowLeft':
          this.leftFlipper = true;
          this.hooks.sound?.flipper();
          e.preventDefault();
          break;
        case 'Slash':
        case 'ArrowRight':
          this.rightFlipper = true;
          this.hooks.sound?.flipper();
          e.preventDefault();
          break;
        case 'Space':
          this.plungerHeld = true;
          this._plungerTime = performance.now();
          e.preventDefault();
          break;
        case 'Enter':
          this.hooks.onStart?.();
          break;
        case 'KeyP':
          this.hooks.onPause?.();
          break;
        case 'KeyM':
          this.hooks.onMute?.();
          break;
      }
    });
    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyZ':
        case 'ArrowLeft':
          this.leftFlipper = false;
          break;
        case 'Slash':
        case 'ArrowRight':
          this.rightFlipper = false;
          break;
        case 'Space': {
          this.plungerHeld = false;
          const held = (performance.now() - this._plungerTime) / 1000;
          const power = Math.min(1, 0.25 + held * 0.9);
          this.hooks.onLaunch?.(power);
          break;
        }
      }
    });
    // Mouse / touch: left half of the table flips left, right half flips
    // right; pressing in the plunger lane charges the plunger.
    const press = (x, y) => {
      this.hooks.sound?.unlock();
      const rect = canvas.getBoundingClientRect();
      const cx = ((x - rect.left) / rect.width) * 1280;
      if (cx > 1200) {
        this.plungerHeld = true;
        this._plungerTime = performance.now();
        return;
      }
      if (cx < 640) {
        this._mouseLeft = true;
        this.leftFlipper = true;
        this.hooks.sound?.flipper();
      } else {
        this._mouseRight = true;
        this.rightFlipper = true;
        this.hooks.sound?.flipper();
      }
    };
    const release = () => {
      if (this._mouseLeft) { this._mouseLeft = false; this.leftFlipper = false; }
      if (this._mouseRight) { this._mouseRight = false; this.rightFlipper = false; }
      if (this.plungerHeld) {
        this.plungerHeld = false;
        const held = (performance.now() - this._plungerTime) / 1000;
        this.hooks.onLaunch?.(Math.min(1, 0.25 + held * 0.9));
      }
    };
    canvas.addEventListener('pointerdown', (e) => press(e.clientX, e.clientY));
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', () => {
      this.leftFlipper = false;
      this.rightFlipper = false;
      this.plungerHeld = false;
    });
  }

  // Plunger charge 0..1, for the on-screen power meter.
  charge() {
    if (!this.plungerHeld) return 0;
    return Math.min(1, 0.25 + ((performance.now() - this._plungerTime) / 1000) * 0.9);
  }
}
