# Performance and accessibility

The goal: a light page that loads fast on a phone, doesn't jump around, and works with a keyboard and a screen reader.

## Lighthouse (mobile)

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 100 | 100 | 100 | 100 |
| A date (`?date=…`) | ~85 | 100 | 100 | 100 |

A date page has to wait for the API answer before it even knows which photo to load, so its Largest Contentful Paint is bound by that chain. On desktop the date pages score 93–98.

## Loading

- **No build, no framework.** The JavaScript is a handful of small ES modules, preloaded with `<link rel="modulepreload">`, so the browser fetches them in parallel instead of one import at a time.
- **Self-hosted fonts.** Mona Sans (weights 400–600) and Geist Mono are single variable woff2 files cut to the Latin alphabet, preloaded in `<head>`. No request to Google Fonts and no late font swap.
- **Preconnect** to `api.nasa.gov`, `apod.ellanan.com` and `assets.science.nasa.gov`, so the connections are ready before the first lookup.
- **Responsive images.** NASA's resizer gives 800, 1200 and 1600 px copies, and `srcset` lets a phone pick the small one. The result photo has `fetchpriority="high"`.
- **Parallel requests** to NASA and the mirror, and the first real picture wins, so a slow NASA API doesn't hold the page (see [Data source](data-source.md)). Plus a `localStorage` cache for repeat visits.

## No layout jumps

- The loading message is for screen readers only. A visible box appearing and disappearing used to push the page down.
- An inline script in `<head>` adds a `has-date` class when the URL has `?date=`, and the content area reserves the screen height from the first paint, so the footer doesn't jump when the result arrives.
- A skeleton with the same shape as the result fills the space while loading.
- Entrance animations start at opacity 0.01 rather than 0, so the browser still counts the content for LCP.

## Background stars

One canvas, at most 320 dots, pixel ratio capped at 2. Drawing stops while the tab is hidden, and the address bar hiding on a phone doesn't trigger a redraw.

## Accessibility

- Every control has a label. The date is picked with three native `<select>` lists (Month, Day, Year) in a `<fieldset>`, which work with a keyboard, a screen reader and a phone's own picker. Days a month doesn't have (like February 30) are hidden.
- Status and error messages are in an `aria-live` region, and the result is marked `aria-busy` while loading.
- When the card panel opens, focus moves to its heading. The card canvas has an `aria-label` with the date and title.
- Colors meet WCAG AA. Links on the dark panel use a lighter violet, because the brand violet is too dark there.
- **`prefers-reduced-motion`** freezes the drifting stars and turns off the entrance animations, the card fade and the skeleton shimmer.
