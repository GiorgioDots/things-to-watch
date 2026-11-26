# things to watch

Giulia & Giorgio's list of films, series and anime to watch. It's a tiny installable web app (PWA): no build step, no backend, no dependencies.

## Features
- Search as you type: pick a match to save its poster, year, synopsis and a link
  - Anime: AniList (GraphQL API)
  - Series: Cinemeta, with TVmaze as backup
  - Films: Stremio's Cinemeta (IMDb data), with Wikipedia as backup
  - Optional: paste a free [TMDB](https://www.themoviedb.org/settings/api) key in **⋯ → TMDB key** for better film and series results. The key stays on the phone.
- Add a title, mark it as Film, Series or Anime, and note who suggested it (Giulia, Giorgio or both)
- Tabs for To watch, Watching and Watched, plus type filters and search
- Tap ✓ to mark something watched, then rate it from 1 to 5 stars
- 🎲 "What do we watch tonight?" picks a random title from the current filter
- Export and import a backup (the share sheet lets you send it over WhatsApp or Telegram, for example)
- Works offline (search needs a connection)
- Optional shared list between two phones (see below)

## Deploy (Cloudflare, free)
The app is static files plus a tiny Worker (`src/worker.js`) that syncs the list through a D1 database.

**First time:**
```bash
npx wrangler login
npx wrangler d1 create things-to-watch
#   copy the database_id it prints into wrangler.jsonc
npx wrangler d1 migrations apply things-to-watch --remote
npx wrangler secret put LIST_SECRET
#   type a passphrase; you'll both enter it in the app
npx wrangler deploy
```

**After changes:** `npx wrangler deploy`

It goes live at `https://things-to-watch.<your-subdomain>.workers.dev`. For your own domain, uncomment the `routes` line in `wrangler.jsonc`.
`.assetsignore` keeps the Worker code, migrations, README and config out of the public site.

## Sharing the list
On each phone: **⋯ → Shared list**, enter the passphrase, and pick whose phone it is. That's it.
- Each phone keeps a full copy and works offline. Changes sync on open, after every edit and every 30 seconds while the app is open.
- The first connect merges the phone's existing list into the shared one (duplicates are combined, keeping the furthest status, rating and note).
- If you both edit the same title, the latest edit wins. Deletes sync too.
- A pulsing dot on ⋯ means changes are waiting to sync. A red dot means the server couldn't be reached or the passphrase is wrong.

To change the passphrase: `npx wrangler secret put LIST_SECRET`, then enter the new one on both phones.

## Try it locally
```bash
echo "LIST_SECRET=dev" > .dev.vars
npx wrangler d1 migrations apply things-to-watch --local
npx wrangler dev
```
Then open http://localhost:8787 (the passphrase is `dev`).

## Put it on your phone
Open the URL on your phone:
- **iPhone (Safari):** tap Share, then **Add to Home Screen**
- **Android (Chrome):** tap ⋮, then **Install app** (or **Add to Home screen**)

## Updating
After changing any file, bump `CACHE` in `sw.js` (`v1` → `v2`) so installed copies fetch the new version.

## Notes
- Without the shared list, data lives only on the phone. **⋯ → Export backup** saves a copy either way.
- Importing merges files: new titles get added, and any title that's further along in the backup (watched vs to-watch) gets updated.
