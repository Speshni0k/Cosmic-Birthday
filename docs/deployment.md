# Deployment

The site is hosted on GitHub Pages at https://speshni0k.github.io/Cosmic-Birthday/ and deployed by GitHub Actions from `.github/workflows/deploy.yml`.

## What the workflow does

On every push to `main` (or a manual run from the **Actions** tab):

1. Installs the dev tools and runs the unit tests. A failing test stops the deploy.
2. Copies `index.html`, `css`, `js` and `assets` into `_site`. Docs, tests and `package.json` are not published.
3. Writes `_site/js/config.js` from the `NASA_API_KEY` secret. Without the secret it copies `config.example.js` and shows a warning, and the site runs on `DEMO_KEY`.
4. Uploads `_site` and publishes it to Pages.

## First deploy

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
2. **Settings → Secrets and variables → Actions → New repository secret:** name `NASA_API_KEY`, value your key from [api.nasa.gov](https://api.nasa.gov).
3. Push to `main`, or run the workflow by hand from **Actions → Deploy to GitHub Pages → Run workflow**.

## Branches

Work happens on a feature branch. Merging into `main` deploys the site.

## Common problems

| Problem | Cause and fix |
|---|---|
| `configure-pages` fails with "Not Found" | Pages is not enabled, or the source is not set to **GitHub Actions** |
| The site shows "Too many lookups" a lot | The secret is missing and the site uses `DEMO_KEY`. Look for the warning in the workflow log |
| Changing the secret has no effect | The key is written at build time. Run the workflow again |
| Old files still show after a deploy | The browser or Pages CDN cache. Hard-refresh, or wait a few minutes |
