// Keyboard and mouse stick: arrows / WASD fly, R/F or Shift/Ctrl work the
// throttle, and holding the mouse button turns the pointer into the stick.
export class Input {
  constructor(canvas, onKey) {
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.onKey = onKey;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.onKey(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      this.mouseDown = true;
      this.setMouse(e, canvas);
      this.onKey('PointerDown');
    });
    window.addEventListener('pointerup', () => { this.mouseDown = false; });
    canvas.addEventListener('pointermove', (e) => this.setMouse(e, canvas));
  }

  setMouse(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    this.mouseX = (e.clientX - rect.left) / rect.width;
    this.mouseY = (e.clientY - rect.top) / rect.height;
  }

  has(...codes) { return codes.some((c) => this.keys.has(c)); }

  // Stick position for this frame: pitch pull +1, roll right +1.
  stick() {
    let pitch = 0, roll = 0;
    if (this.has('ArrowDown', 'KeyS')) pitch += 1;   // pull back, nose up
    if (this.has('ArrowUp', 'KeyW')) pitch -= 1;     // push, nose down
    if (this.has('ArrowRight', 'KeyD')) roll += 1;
    if (this.has('ArrowLeft', 'KeyA')) roll -= 1;
    if (this.mouseDown) {
      roll += (this.mouseX - 0.5) * 2.4;
      pitch += (this.mouseY - 0.5) * 2.4;
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return { pitch: clamp(pitch), roll: clamp(roll) };
  }

  throttleDelta() {
    let d = 0;
    if (this.has('KeyR', 'ShiftLeft', 'ShiftRight', 'Equal')) d += 1;
    if (this.has('KeyF', 'ControlLeft', 'ControlRight', 'Minus')) d -= 1;
    return d;
  }

  get brake() { return this.has('Space', 'KeyB'); }
}
