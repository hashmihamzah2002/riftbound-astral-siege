/* ============================================================
   input.js — keyboard + mouse state.
   Systems read input through this object; nothing else touches
   raw browser events. justPressed() is true for one frame only.
   ============================================================ */

class InputSys {
  constructor() {
    this.down = new Set();        // KeyboardEvent.code values currently held
    this.pressed = new Set();     // codes pressed since last frame (cleared each frame)
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseClicked = false;    // one frame
    this.onFirstGesture = null;   // used to unlock WebAudio
    this._gestureFired = false;

    window.addEventListener("keydown", (e) => {
      // keep browser shortcuts working, but stop arrows/space from scrolling the page
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "F3"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      this._gesture();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => { this.down.clear(); this.mouseDown = false; });

    window.addEventListener("mousemove", (e) => { this.mouseX = e.clientX; this.mouseY = e.clientY; });
    window.addEventListener("mousedown", () => { this.mouseDown = true; this.mouseClicked = true; this._gesture(); });
    window.addEventListener("mouseup", () => { this.mouseDown = false; });
  }

  _gesture() {
    if (!this._gestureFired && this.onFirstGesture) {
      this._gestureFired = true;
      this.onFirstGesture();
    }
  }

  isDown(code) { return this.down.has(code); }
  justPressed(code) { return this.pressed.has(code); }

  /** Movement axis from WASD + arrows, normalized to length <= 1. */
  moveAxis(out) {
    let x = 0, y = 0;
    if (this.isDown("KeyA") || this.isDown("ArrowLeft")) x -= 1;
    if (this.isDown("KeyD") || this.isDown("ArrowRight")) x += 1;
    if (this.isDown("KeyW") || this.isDown("ArrowUp")) y -= 1;
    if (this.isDown("KeyS") || this.isDown("ArrowDown")) y += 1;
    if (x !== 0 && y !== 0) { const inv = 1 / Math.SQRT2; x *= inv; y *= inv; }
    out.x = x; out.y = y;
    return out;
  }

  pausePressed() { return this.justPressed("Escape") || this.justPressed("KeyP"); }
  confirmPressed() { return this.justPressed("Enter") || this.justPressed("Space") || this.justPressed("NumpadEnter"); }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }
}
