// Full-page twinkling starfield with an occasional shooting star.
// Cheap on purpose: one canvas, a few hundred small dots, capped pixel ratio,
// and no drawing at all while the tab is hidden.

const MAX_PIXEL_RATIO = 2;
const AREA_PER_STAR = 6000; // CSS px² per star
const MAX_STARS = 320;

export function startStars(canvas) {
  const ctx = canvas.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let stars = [];
  let shooting = null;
  let nextShootingAt = performance.now() + 4000;
  let frameId = null;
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
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.2 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0004 + Math.random() * 0.0012,
      gold: Math.random() < 0.06,
    }));
  }

  function drawStars(time) {
    ctx.clearRect(0, 0, width, height);
    for (const star of stars) {
      // Twinkle: brightness follows a slow sine wave with a per-star phase.
      ctx.globalAlpha = reducedMotion ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(star.phase + time * star.speed));
      ctx.fillStyle = star.gold ? "#F2C14E" : "#F4F1E8";
      ctx.fillRect(star.x, star.y, star.radius * 2, star.radius * 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawShootingStar(time) {
    if (!shooting && time > nextShootingAt) {
      shooting = { x: Math.random() * width * 0.7, y: Math.random() * height * 0.4, start: time };
    }
    if (!shooting) return;

    const progress = (time - shooting.start) / 900;
    if (progress >= 1) {
      shooting = null;
      nextShootingAt = time + 6000 + Math.random() * 9000;
      return;
    }
    const headX = shooting.x + progress * 320;
    const headY = shooting.y + progress * 140;
    const tail = ctx.createLinearGradient(headX - 120, headY - 52, headX, headY);
    tail.addColorStop(0, "rgba(244, 241, 232, 0)");
    tail.addColorStop(1, `rgba(244, 241, 232, ${0.9 * (1 - progress)})`);
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(headX - 120, headY - 52);
    ctx.lineTo(headX, headY);
    ctx.stroke();
  }

  function frame(time) {
    drawStars(time);
    drawShootingStar(time);
    frameId = requestAnimationFrame(frame);
  }

  function start() {
    if (reducedMotion) drawStars(0);
    else if (frameId === null) frameId = requestAnimationFrame(frame);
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
      if (reducedMotion) drawStars(0);
    });
  });

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  resize();
  start();
}
