# Environment

The site has one setting: the NASA API key.

## The API key

| | Limit |
|---|---|
| `DEMO_KEY` | 30 requests an hour and 50 a day per IP address |
| Your own free key from [api.nasa.gov](https://api.nasa.gov) | 1,000 requests an hour |

The key lives in `js/config.js`:

```js
export const NASA_API_KEY = "your-key-here";
```

`main.js` loads it with a dynamic `import("./config.js")`. If the file is missing, the site quietly falls back to `DEMO_KEY`, so a fresh clone works without any setup.

## Locally

1. Copy `js/config.example.js` to `js/config.js`.
2. Put your key there.
3. Keep it out of Git. This repository has no committed `.gitignore`; ignore rules live in your local `.git/info/exclude`:

   ```
   node_modules/
   js/config.js
   ```

## On GitHub Pages

The key is stored as the repository secret `NASA_API_KEY` (**Settings → Secrets and variables → Actions**). The deploy workflow writes it into `js/config.js` inside the built site only, so it never enters the Git history. See [Deployment](deployment.md).

## What never goes into Git

- `js/config.js` with a real key
- `node_modules/`

The key is still visible to anyone who opens the site's JavaScript. That's normal for a browser-only app and fine for a free, rate-limited key. A secret that must stay hidden would need a backend, which this project deliberately doesn't have.
