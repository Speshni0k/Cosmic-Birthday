// Full-page starfield that drifts slowly sideways, like the sky turning overhead.
// Three depth layers move at different speeds; nothing blinks at random.
// Cheap on purpose: one canvas, a few hundred small dots, capped pixel ratio,
// and no drawing at all while the tab is hidden.

const MAX_PIXEL_RATIO = 2;
const AREA_PER_STAR = 6000; // CSS px² per star
const MAX_STARS = 320;
const LAYERS = [
  { share: 0.6, radius: 0.5, alpha: 0.45, speed: 2 }, // far: px per second
  { share: 0.3, radius: 0.85, alpha: 0.7, speed: 4 },
  { share: 0.1, radius: 1.25, alpha: 0.95, speed: 7 }, // near
];

export function startStars(canvas) {
  const ctx = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let stars = [];
  let frameId = null;
  let lastTime = null;
  let width = 0;
  let height = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = Math.min(MAX_STARS, Math.round((width * height) / AREA_PER_STAR));
    stars = LAYERS.flatMap((layer) =>
      Array.from({ length: Math.round(count * layer.share) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        layer,
        gold: Math.random() < 0.06,
      })),
    );
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const { x, y, layer, gold } of stars) {
      ctx.globalAlpha = layer.alpha;
      ctx.fillStyle = gold ? "#F2C14E" : "#F4F1E8";
      ctx.fillRect(x, y, layer.radius * 2, layer.radius * 2);
    }
    ctx.globalAlpha = 1;
  }

  function frame(time) {
    const seconds = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, 0.1);
    lastTime = time;
    for (const star of stars) {
      star.x -= star.layer.speed * seconds;
      if (star.x < -2) star.x += width + 4;
    }
    draw();
    frameId = requestAnimationFrame(frame);
  }

  function start() {
    if (reducedMotion) draw();
    else if (frameId === null) {
      lastTime = null;
      frameId = requestAnimationFrame(frame);
    }
  }

  function stop() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
  }

  let resizePending = false;
  window.addEventListener("resize", () => {
    // Mobile browsers resize the viewport while the address bar hides on scroll; skip that.
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 160) return;
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => {
      resizePending = false;
      resize();
      if (reducedMotion) draw();
    });
  });

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  resize();
  start();
}
