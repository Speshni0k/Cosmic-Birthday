// Draws the shareable birthday card on a <canvas>.
import { fitText, wrapText } from "./text.js";
import { formatLongDate } from "./dates.js";

const CARD_SIZES = {
  square: { width: 1080, height: 1080, titleLines: 3, storyLines: 0 },
  // The tall card has room for the start of the APOD explanation, the "story" behind the photo.
  story: { width: 1080, height: 1920, titleLines: 4, storyLines: 7 },
};

const COLORS = { bg: "#0B1026", text: "#F4F1E8", muted: "rgba(244, 241, 232, 0.72)", accent: "#F2C14E" };
const DISPLAY_FONT = '"Mona Sans", system-ui, sans-serif';
const BODY_FONT = DISPLAY_FONT;
const MONO_FONT = '"Geist Mono", ui-monospace, monospace';
const PADDING = 80;

/**
 * Loads the first image that works, with CORS enabled so the canvas can be exported.
 * Resolves to null if none load; the card then uses a starfield instead of the photo.
 */
export async function loadCardImage(sources) {
  for (const src of sources) {
    const image = await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    if (image) return image;
  }
  return null;
}

/** Makes sure the web fonts are ready, otherwise the first card would use a fallback font. */
export async function loadCardFonts() {
  // Each family is one variable font file, so loading one weight loads them all.
  await Promise.allSettled([document.fonts.load(`600 80px ${DISPLAY_FONT}`), document.fonts.load(`500 26px ${MONO_FONT}`)]);
}

/** Draws the image scaled to cover the whole area, cropping the overflow (like CSS object-fit: cover). */
function drawCover(ctx, image, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

/** Background for cards without a photo. */
function drawStarfield(ctx, width, height) {
  const random = Math.random;
  const glow = ctx.createRadialGradient(width * 0.7, height * 0.25, 0, width * 0.7, height * 0.25, width);
  glow.addColorStop(0, "#2B3570");
  glow.addColorStop(0.5, "#141B3B");
  glow.addColorStop(1, COLORS.bg);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 420; i++) {
    ctx.globalAlpha = 0.3 + random() * 0.7;
    ctx.fillStyle = random() > 0.9 ? COLORS.accent : COLORS.text;
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, random() * 2.2 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draws the full card. `image` may be null. */
export function drawCard(canvas, { entry, image, format = "square" }) {
  const { width, height, titleLines, storyLines } = CARD_SIZES[format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const maxWidth = width - PADDING * 2;
  const measureWith = (font) => (str) => {
    ctx.font = font;
    return ctx.measureText(str).width;
  };

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);
  if (image) drawCover(ctx, image, width, height);
  else drawStarfield(ctx, width, height);

  // Lay out the text block first so we know how tall the dark overlay must be.
  const title = fitText(entry.title, {
    maxWidth,
    maxLines: titleLines,
    maxSize: 84,
    minSize: 48,
    step: 4,
    measureAt: (size) => measureWith(`600 ${size}px ${DISPLAY_FONT}`),
  });
  const creditFont = `400 28px ${BODY_FONT}`;
  const creditLines = wrapText(entry.credit, maxWidth, measureWith(creditFont)).slice(0, 2);
  const titleLineHeight = title.size * 1.12;
  const storyFont = `400 32px ${BODY_FONT}`;
  const story = storyLines
    ? fitText(entry.explanation, { maxWidth, maxLines: storyLines, maxSize: 32, minSize: 32, measureAt: () => measureWith(storyFont) }).lines
    : [];

  const footerY = height - 64;
  const creditTop = footerY - 72 - creditLines.length * 38;
  const storyTop = creditTop - (story.length ? 40 + story.length * 46 : 0);
  const titleTop = storyTop - 28 - title.lines.length * titleLineHeight;
  const dateY = titleTop - 28;
  const eyebrowY = dateY - 72;

  const overlay = ctx.createLinearGradient(0, eyebrowY - 260, 0, height);
  overlay.addColorStop(0, "rgba(11, 16, 38, 0)");
  overlay.addColorStop(0.35, "rgba(11, 16, 38, 0.75)");
  overlay.addColorStop(1, "rgba(11, 16, 38, 0.96)");
  ctx.fillStyle = overlay;
  ctx.fillRect(0, eyebrowY - 260, width, height);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  ctx.fillStyle = COLORS.accent;
  ctx.font = `500 26px ${MONO_FONT}`;
  ctx.letterSpacing = "5px"; // browsers without letterSpacing just ignore it
  ctx.fillText("MY COSMIC BIRTHDAY", PADDING, eyebrowY);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = COLORS.text;
  ctx.font = `500 52px ${DISPLAY_FONT}`;
  ctx.fillText(formatLongDate(entry.date), PADDING, dateY);

  ctx.font = `600 ${title.size}px ${DISPLAY_FONT}`;
  title.lines.forEach((line, i) => ctx.fillText(line, PADDING, titleTop + title.size + i * titleLineHeight));

  ctx.font = storyFont;
  story.forEach((line, i) => ctx.fillText(line, PADDING, storyTop + 32 + i * 46));

  ctx.fillStyle = COLORS.muted;
  ctx.font = creditFont;
  creditLines.forEach((line, i) => ctx.fillText(line, PADDING, creditTop + 28 + i * 38));

  // The site's ring mark, then its name.
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(PADDING + 10, footerY - 8, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `500 24px ${MONO_FONT}`;
  ctx.fillText("cosmic-birthday", PADDING + 32, footerY);
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    // toBlob throws if the canvas is tainted by a non-CORS image.
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create PNG"))), "image/png");
    } catch (error) {
      reject(error);
    }
  });
}
