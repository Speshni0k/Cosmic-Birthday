# Cosmic Birthday

**See the space photo NASA published on your birthday.** Pick a date, get that day's Astronomy Picture of the Day with its story, and turn it into a card you can download or share.

**Live site:** https://speshni0k.github.io/Cosmic-Birthday/

![Home page with the date picker over a starry sky](docs/images/home.png)

## How it works

Every day since June 16, 1995, NASA has published one picture of the universe with a short explanation written by an astronomer. Enter your birthday (or any date) and the site shows that day's entry: the photo, its title, who took it, and the story behind it, plus a small fun fact like "It was a Thursday: 883 days ago."

| The result | On a phone |
|---|---|
| ![Result for July 4, 2024: the Trifid Nebula with its explanation](docs/images/result.png) | ![The same page on a phone](docs/images/phone.png) |

Then press **Create card**. The site draws a card with the photo, your date and the title, in two sizes:

- **Square** (1080×1080) for a post;
- **Story** (1080×1920), which also has room for the start of the explanation.

Download it as a PNG, or share it straight from your phone.

| Square card | Story card |
|---|---|
| ![Square card](docs/images/card-square.png) | ![Story card](docs/images/card-story.png) |

More to try:

- **Or pick a random day** opens a random date from the whole archive.
- Every result has its own link (`?date=YYYY-MM-DD`), so you can send someone their cosmic birthday.
- Some days are videos. The site shows a preview with a link to watch it on NASA's site.
- A date before June 16, 1995 shows the very first APOD ("the universe was still loading").

## What makes it special

- **Light and fast.** Plain HTML, CSS and JavaScript with no framework, no build step and no backend. The home page scores 100 in all four Lighthouse categories on mobile.
- **Keeps working while NASA's API is broken.** Since October 2026 the official API returns a NASA logo instead of the picture for most dates. The site detects that and falls back to a community mirror of the same archive, and rewrites old image links to NASA's new asset server. See [Data source](docs/data-source.md).
- **Accessible:**
  - works with a keyboard and a screen reader;
  - colors meet WCAG AA;
  - the twinkling stars and all animations switch off with "reduce motion".
- **Private.** No trackers, analytics, cookies or ads. Fonts are self-hosted, and lookups are cached in your own browser.

## Built with

HTML, CSS and JavaScript ES modules. NASA APOD API, Canvas API for the card, Web Share API, Inter and Space Grotesk fonts. Hosted on GitHub Pages, deployed by GitHub Actions. Unit tests with Vitest.

## Run it yourself

1. Install the dev tools: `npm install`
2. Optional: copy `js/config.example.js` to `js/config.js` and put your free key from [api.nasa.gov](https://api.nasa.gov) there. Without it the site uses NASA's `DEMO_KEY`, which allows only a few lookups an hour. Never commit `config.js`; see [Environment](docs/environment.md).
3. Run: `npm run serve` and open http://localhost:3000

Tests: `npm test`

## Documentation

More in [`docs`](docs/README.md): [architecture](docs/architecture.md), [data source](docs/data-source.md), [the card](docs/card.md), [environment](docs/environment.md), [deployment](docs/deployment.md) and [performance and accessibility](docs/performance.md).

## Credits

Images and text: [NASA Astronomy Picture of the Day](https://science.nasa.gov/apod/). This project is not affiliated with NASA. Each image keeps its own copyright, shown under the picture.

MIT License.
