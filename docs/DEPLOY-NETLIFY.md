# Publish the shareable demo on Netlify

The ordinary `npm run build` output needs the Express API. Publishing that output alone makes the initial `/api/config` request fail and displays “Jordy needs its API.” Netlify also needs a single-page-app rewrite for URLs such as `/app/leads`.

This repository now includes an explicit static demo build. It runs the entire sample workflow in the browser, with no API server, Clerk account, database, or provider keys. The real application still uses its Express API when built normally.

## If Netlify is connected to your Git repository

1. Commit and push these changes, including `netlify.toml`, `public/_redirects`, `scripts/build-demo.mjs`, `shared/demo.ts`, and `src/lib/browser-demo.ts`.
2. In the site's build settings, use **Build command: `npm run build:demo`** and **Publish directory: `dist`**. The included `netlify.toml` supplies these defaults.
3. Redeploy the latest commit. No environment secrets are needed for the demo.
4. Open the assigned Netlify URL and choose **Explore the demo**.

## If you uploaded a folder with Netlify Drop

Run locally:

```sh
npm run build:demo
```

Upload the newly generated **`dist` folder** to the existing site's deploy drop area. Do not upload the project source folder or an older `dist` build. The generated folder includes `_redirects` so page reloads and shared deep links work.

## Demo behavior

- The sample user is Hassan at Humain, with the Jordan Belfort platform icon.
- Research and outreach are illustrative; sending and booking are simulated.
- Changes are stored in this browser tab's session storage, survive page refreshes, and are separate from other tabs and visitors. Closing the tab ends that session. If storage is blocked, changes last only until refresh.
- Connections includes **Reset demo workspace**.
- The demo makes no `/api/*` requests. It never falls back to sample data when a live API is unavailable; the static mode is selected explicitly at build time.

To launch real accounts and live APIs later, use the ordinary build and a configured Node backend, or add a Netlify Functions adapter with durable storage. The static demo is intended only for sample data.

References: [Netlify Express integration](https://docs.netlify.com/build/frameworks/framework-setup-guides/express/) and [SPA history fallback](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/#history-pushstate-and-single-page-apps).
