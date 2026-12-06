# Architecture

Plain HTML, CSS and JavaScript ES modules. **No framework, no bundler, no build step and no backend.** The files in the repository are exactly the files the browser loads, so the site runs from any static host.

## Project layout

```
index.html          the only page: form, result, card panel
css/styles.css      all styles: design tokens, layout, skeleton, animations
js/
  main.js           app start: form, ?date= parameter, rendering, card panel
  api.js            NASA + mirror requests, image link rewriting, cache, error codes
  dates.js          date checks and formatting (pure functions)
  text.js           text wrapping and fitting for the card (pure functions)
  card.js           canvas drawing of the card, PNG export
  stars.js          animated starry background
  config.example.js template for the local API key file
assets/
  fonts/            self-hosted Mona Sans and Geist Mono (woff2, Latin subset)
  favicon.svg, og-image.png
tests/              Vitest unit tests for dates, text and api
docs/               these guides and screenshots
```

`package.json` holds only dev tools (Vitest and a static server). Nothing from npm ships to the browser.

## Modules

- **`dates.js`** and **`text.js`** have no DOM or network code, so they're fully covered by unit tests.
- **`api.js`** gets `fetch` and `localStorage` as parameters (with browser defaults), so tests pass in fakes instead of hitting the network.
- **`card.js`** draws on a `<canvas>` it's given. It knows nothing about the page.
- **`main.js`** is the only module that touches the page. It wires everything together.

## Picking a date, step by step

1. The visitor picks a month, day and year and submits the form, presses **Or pick a random day**, or opens a link with `?date=YYYY-MM-DD`.
2. `checkDate` cleans the date up:
   - a date before June 16, 1995 becomes the first APOD with a friendly note;
   - a future date becomes today;
   - nonsense shows an error.
3. The URL is updated with `history.replaceState`, so the address is always a shareable link to the current day.
4. A skeleton appears, and `fetchApod` looks in the cache first, then asks NASA and the mirror (see [Data source](data-source.md)).
5. The result shows the picture (or a video preview), title, credit, explanation and a fun fact ("It was a Thursday: 883 days ago.").
6. Every lookup gets a number. If the visitor picks another date before the first answer arrives, the old answer is dropped, so a slow response can't overwrite a newer one.

## Errors

`api.js` throws an `ApodError` with a short code, and `main.js` turns each code into a message with a useful button:

| Code | When | What the visitor sees |
|---|---|---|
| `invalid-date`, `not-published` | NASA has no entry | "NASA has no picture for this date" + random day. For today: "not published yet" + yesterday, since APOD follows US Eastern time |
| `rate-limit` | HTTP 429 | Try again in a few minutes |
| `network` | No connection | Check your connection + try again |
| `unavailable` | Neither source has a real picture | Link to the day on NASA's site + random day |
| anything else | Unexpected | Generic message + try again |
