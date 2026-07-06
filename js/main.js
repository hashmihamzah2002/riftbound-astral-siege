/* ============================================================
   main.js — boot. Creates the canvas context, the Game, wires
   resize + audio unlock, and starts the frame loop.
   ============================================================ */

window.addEventListener("load", () => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const game = new Game(canvas, ctx);
  window.game = game;   // console access for debugging (game.debug.*)

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    game.dpr = dpr;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    game.camera.viewW = window.innerWidth;
    game.camera.viewH = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  // browsers only allow audio after a user gesture
  game.input.onFirstGesture = () => {
    game.audio.unlock();
    game.audio.resume();
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) game.audio.resume();
  });

  game.setState(STATE.MENU);

  let last = performance.now();
  function frame(ts) {
    const dt = Math.min((ts - last) / 1000, 0.05); // clamp huge tab-switch gaps
    last = ts;
    if (dt > 0) game.fps = lerp(game.fps, 1 / dt, 0.05);
    game.update(dt);
    game.render();
    game.input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
