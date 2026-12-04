# Data source

Everything comes from NASA's [Astronomy Picture of the Day](https://science.nasa.gov/apod/) archive: one image or video per day since June 16, 1995.

## Two sources

| Source | URL | Used for |
|---|---|---|
| Official NASA API | `https://api.nasa.gov/planetary/apod?date=…&thumbs=true` | First choice whenever it returns a real picture |
| Community mirror | `https://apod.ellanan.com/api?date=…` | Fallback while NASA's API is broken |

Since October 2026 the NASA API has a known bug: for most dates it returns a "NASA Science" logo instead of the real picture, because APOD moved from `apod.nasa.gov` to `science.nasa.gov`. `isPlaceholder` spots these answers.

`fetchApod` sends **both requests at once**:

1. If NASA returns a real picture, it wins.
2. If NASA says the date doesn't exist (HTTP 400 or 404), that answer wins: the mirror wouldn't have it either.
3. Otherwise the mirror's answer is used.
4. If the mirror also returns a placeholder, the visitor gets the `unavailable` message with a link to the day on NASA's site.

Asking both at once saves a full round trip while NASA keeps sending placeholders. Once NASA fixes its API, the mirror request can be made lazy again (there's a `shortcut:` note in `api.js`).

## Image links

Old links like `https://apod.nasa.gov/apod/image/2407/Trifid_Carmona.jpg` now redirect to an HTML page. The files live on NASA's new asset server, grouped by publication month:

```
https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2024/july/Trifid_Carmona.jpg
```

`migrateImageUrl` rewrites every old link to that address. For JPEG and PNG it also builds a resized copy for the page:

```
https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/2024/july/Trifid_Carmona.jpg?w=1600
```

The page offers it in 800, 1200 and 1600 px widths through `srcset`, so phones download a smaller file. GIFs can't be resized and are used as they are.

The HD file is tried first, because it survived the migration more often. If an image fails to load, the next link is tried, then a placeholder with a link to NASA's page.

The asset server and YouTube thumbnails send `Access-Control-Allow-Origin: *`, which is what lets the [card](card.md) draw the photo on a canvas and still export it.

## Videos

For a video day the site shows its thumbnail (from the API, or built from the YouTube embed link) with a **▶ Watch on APOD** badge. Days with neither picture nor video thumbnail show a link to the APOD page.

## Cache

Each successful answer is stored in `localStorage` under `apod:v1:YYYY-MM-DD`. A repeat lookup of the same day doesn't hit either API, which matters with NASA's rate limits. If storage is full or blocked (private mode), the site simply works without the cache.

## Known gaps

Entries from about October 2026 onwards are broken in both sources. Those days show the `unavailable` message with a link to `https://apod.nasa.gov/apod/apYYMMDD.html`, which redirects to the entry on science.nasa.gov.
