# Cosmic Birthday

Pick your birthday and see the space photo NASA published on that day. Then turn it into a card you can download or share.

**Live site:** https://speshni0k.github.io/Cosmic-Birthday/

![Cosmic Birthday showing the APOD for July 4, 2024](docs/screenshot.png)

The site uses NASA's Astronomy Picture of the Day (APOD) archive, which has a new image or video for every day since June 16, 1995.

## Features

- Choose any date and get the APOD entry for that day: the image, its title, the explanation, and the photographer credit.
- Generate a birthday card on a `<canvas>` with the photo, your date, and the title, and download it as a PNG. Square (1080×1080) and story (1080×1920) sizes.
- Share the card from your phone through the Web Share API, with a download fallback on browsers that don't support it.
- Some days have a video instead of a photo. The site shows a preview with a link to watch it.
- Dates before June 16, 1995 get their own message and show the first picture in the archive.
- Shareable links: `?date=YYYY-MM-DD` opens that day directly.
- "Random day" button and a small fun fact under each result.
- Animated starry background that respects `prefers-reduced-motion`.
- Works on phones, tablets, and desktops.

## Tech stack

- HTML, CSS, and JavaScript (ES modules) with no frameworks or build step
- NASA APOD API
- Canvas API for the card
- Web Share API
- Inter and Space Grotesk fonts, self-hosted in `assets/fonts` (SIL Open Font License)
- GitHub Pages for hosting, deployed by GitHub Actions
- Vitest for unit tests (dev only, nothing from npm ships to the browser)

## Where the data comes from

The app asks the official [NASA APOD API](https://github.com/nasa/apod-api) first.

Since October 2026 that API has a known bug: for most dates it returns a NASA logo instead of the real picture, because APOD moved from `apod.nasa.gov` to `science.nasa.gov`. When the app detects that placeholder (or NASA's rate limit), it falls back to [apod.ellanan.com](https://apod.ellanan.com), a free community mirror of the same archive. Old `apod.nasa.gov/apod/image/...` links are rewritten to NASA's new asset server, `assets.science.nasa.gov`, which also allows the images to be drawn on a canvas (it sends CORS headers).

When NASA fixes its API, the app uses it again automatically. Days that neither source can return show a link to the entry on NASA's site.

Results are cached in `localStorage` by date, so repeat lookups don't hit either API.

## Run it locally

```sh
npm install
npm run serve     # http://localhost:3000
npm test          # unit tests
```

### API key

- `js/config.example.js` is committed and exports `NASA_API_KEY = "DEMO_KEY"`.
- Copy it to `js/config.js` and put your own free key from [api.nasa.gov](https://api.nasa.gov) there. Never commit `js/config.js`: add it to your local `.git/info/exclude` (or a `.gitignore`).
- Without `config.js` the app falls back to `DEMO_KEY`, which allows very few requests per hour.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`: it runs the tests, copies the site into a Pages artifact, writes `js/config.js` from the repository secret `NASA_API_KEY`, and deploys to GitHub Pages. The key never enters git history. It is still visible in the browser, which is fine for a free, rate-limited key.

## Project structure

```
index.html
css/styles.css
js/main.js     app start, form, URL params, rendering
js/api.js      NASA + mirror fetch, cache, error mapping
js/dates.js    date validation and formatting (pure)
js/text.js     text wrapping for the card (pure)
js/card.js     canvas card drawing
js/stars.js    background animation
tests/         unit tests
```

## Credits

Images and text: [NASA Astronomy Picture of the Day](https://science.nasa.gov/apod/). This project is not affiliated with NASA. Each image keeps its own copyright, shown under the picture.

MIT License.
