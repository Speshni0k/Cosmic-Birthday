# The card

After a result appears, **Create card** opens a panel with a card drawn on a `<canvas>`. The visitor can switch between two sizes, download a PNG, or share it from a phone.

| Square, 1080×1080 | Story, 1080×1920 |
|---|---|
| ![Square card](images/card-square.png) | ![Story card](images/card-story.png) |

## What's on it

From top to bottom, over the photo:

- "MY COSMIC BIRTHDAY" in gold
- the date
- the APOD title: up to 3 lines on the square card, 4 on the story card
- **story card only:** the first 7 lines of the APOD explanation, the story behind the photo
- the credit line
- a small "✦ cosmic-birthday" footer

A dark gradient rises behind the text, as tall as the text block needs, so the text stays readable on bright photos.

## How it's drawn

1. **Fonts.** `loadCardFonts` waits for Mona Sans and Geist Mono, otherwise the first card would use a fallback font.
2. **Photo.** `loadCardImage` loads the picture with `crossOrigin = "anonymous"` and tries each image link in turn. It's drawn like CSS `object-fit: cover`: scaled to fill the card and cropped. With no photo (a video without a thumbnail, or every link failed), a starfield with a soft glow is drawn instead.
3. **Text.** `fitText` from `text.js` tries the title at 84 px and steps down to 48 px until it fits the line limit. At the smallest size the last line ends with "…". `wrapText` breaks text into lines using the canvas's own measurements.
4. **Export.** `canvas.toBlob` makes the PNG. If the photo came from a server without CORS headers, the canvas is "tainted" and export fails. The card is then redrawn with the starfield, so download always works.

The photo is loaded once per date. Switching Square/Story only redraws the card, with a short fade (skipped with reduced motion).

## Download and share

- **Download PNG** saves `cosmic-birthday-YYYY-MM-DD-square.png` (or `-story.png`).
- **Share** appears only when `navigator.canShare({ files })` says the browser can share files, which mostly means phones. It opens the system share sheet with the PNG, a title and a short text. If sharing fails, the visitor is told to download instead. Closing the share sheet is not treated as an error.
