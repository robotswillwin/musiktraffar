# Musikträffar

The songs from our music meetups, as a plain static site. Every Spotify playlist whose name
starts with `!` is a meetup. A sync script on your computer reads those playlists and writes
them to `data/musiktraffar.js`. You commit and push that file, GitHub Pages serves the site, and
friends just open the link: no login, no Spotify account needed to browse.

The site has a page per meetup, an index of every artist, a search across songs, artists,
albums and meetups, Spotify's player for listening, and a link to Apple Music for every song.

## What's in the folder

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The site. No build step, no dependencies. |
| `config.js` | Site settings: language, Apple Music links, Spotify logo. |
| `data/musiktraffar.js` | The dataset the site shows. Written by the sync (sample data until your first sync). |
| `scripts/sync.mjs` | The Spotify sync. |
| `scripts/demo-data.mjs` | Writes made-up sample data. |
| `scripts/sync.test.mjs` | Tests for the sync. |
| `sync.config.json` | Sync settings: Client ID, redirect URI, prefix, output file. |
| `assets/spotify-logo-white.svg` | Spotify's logo, shown in the footer (see below). |

You need Node 20 or newer to run the sync (it was tested with Node 22).

## One-time setup in Spotify

The sync talks to Spotify through an app that you register yourself. Spotify requires
Premium on the account that owns the app.

1. Open <https://developer.spotify.com/dashboard> and click **Create app**.
2. Enter a name and a description. Under Redirect URIs add exactly
   `http://127.0.0.1:8888/callback`. Spotify doesn't accept `localhost` here.
3. Accept the terms and click **Save**.
4. Copy the app's **Client ID** into `clientId` in `sync.config.json`.

The sync logs in with PKCE and never uses the Client Secret. The Client ID isn't secret: it is
part of the login address the sync opens in your browser.

The app is on Spotify's Personal tier, which is for personal, non-commercial use and allows
up to five users under **User Management** in the dashboard. If the sync reports that Spotify
denied access, check that the account you log in with is allowed there.

If port 8888 is taken on your computer, change the port in `redirectUri` in
`sync.config.json`. For this kind of login Spotify accepts any port on `127.0.0.1`, as long as
the path (`/callback`) matches the one in the dashboard.

## Updating the site

```bash
npm run sync
```

The first time, a browser opens so you can log in to Spotify. The login is then saved in
`.spotify-token.json`, which git ignores. Treat that file like a password and never commit it.

The sync reads the playlists you own or follow, keeps the ones whose names start with `!`
and writes `data/musiktraffar.js`. Playlists that haven't changed since the last sync are
reused instead of fetched again. If nothing changed at all, the file is left alone.

Then publish the new data:

```bash
git add data/musiktraffar.js
git commit -m "Update meetup data"
git push
```

Other options:

```bash
npm run sync -- --full
```

fetches every playlist again, also the unchanged ones.

```bash
npm run sync -- --login
```

logs in to Spotify again, for example with another account.

```bash
npm run sync -- --logout
```

forgets the saved login.

### Dates

Each meetup gets its date from the playlist name, for example `!Höstmörker 2024-10-12`,
`!Covers 24.09.2022`, `!Sommarplågor 17 juni 2023` or `!Vårkänslor mars 2025`. Without a date
in the name, the sync looks in the playlist description, and after that it uses the day the
last song was added. The meetup page says when the date came from the songs.

## Publishing on GitHub Pages

1. Create a repository on GitHub and push this folder to it.
2. In the repository, open **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose the
   branch (for example `main`) and the folder `/ (root)`, and click **Save**.

Things to know:

- GitHub Pages works with public repositories on GitHub Free, and with private repositories
  on GitHub Pro, Team, Enterprise Cloud and Enterprise Server.
- The site is public on the internet even when the repository is private. Anyone with the
  link can open it. The page asks search engines not to index it, but that doesn't stop
  anyone who has the address.
- Everything in the repository is published, including `sync.config.json`. That's fine for
  the Client ID. `.spotify-token.json` stays out because git ignores it.
- After a push it can take up to 10 minutes before the site shows the change.
- The empty `.nojekyll` file makes GitHub Pages serve the files as they are, without Jekyll.

## Trying it on your computer

Open `index.html` in a browser. It works straight from the file, because the dataset is a
script rather than something the page has to download.

```bash
npm run demo
```

writes made-up sample data, so you can look at the site before your first sync. It refuses
to replace real data unless you add `-- --force`. The sample songs can't be played.

```bash
npm test
```

runs the sync's tests.

Playback through Spotify's player hasn't been checked from a local file. Check it on the
published site.

## Settings

`config.js` (the site):

- `language`: `"sv"` or `"en"`. Empty follows the visitor's browser. Visitors can switch in
  the footer.
- `appleMusicLinks`: `true` shows an Apple Music link for every song and artist.
- `appleMusicStorefront`: the Apple Music country, for example `"se"`.
- `spotifyLogo`: the path to Spotify's logo.

`sync.config.json` (the sync):

- `clientId`: your Spotify app's Client ID. The environment variable `SPOTIFY_CLIENT_ID`
  overrides it.
- `redirectUri`: must match the dashboard exactly, and must be a `127.0.0.1` or `[::1]`
  address with a port.
- `prefix`: playlists whose names start with this are meetups. Default `!`.
- `output`: where the dataset is written. Default `data/musiktraffar.js`.

## Spotify's rules for showing its content

Spotify's design guidelines apply to the site. In short:

- Content from Spotify has to be credited with Spotify's logo. The footer shows the white full
  logo, `Full_Logo_White_RGB.svg` from **Download Full Logo** on
  <https://developer.spotify.com/documentation/design>, saved as
  `assets/spotify-logo-white.svg`. Spotify's rules for it: the white logo on dark backgrounds,
  never smaller than 70 px (here it is about 88 px wide), clear space of half the icon's
  height around it, and never used in a sentence. That's why the logo stands on a line of its
  own above the credit sentence. If the file is missing, the footer shows only the sentence.
- Album artwork is shown whole: not cropped, nothing on top of it, corners rounded 4 px on
  phones and 8 px on larger screens.
- Song, artist, album and playlist names are shown as Spotify gives them (so meetups keep
  their `!`), and every song links back to Spotify.
- The guidelines also say Spotify content should never be seated next to content from similar
  services. That sentence sits in the part about showing content that Spotify recommends, so
  it may not be meant for a site like this one, but the Apple Music links do sit next to
  Spotify content. Set `appleMusicLinks` to `false` to remove them.

## Privacy

The site has no analytics and no cookies of its own. It saves only the visitor's language
choice in the browser. The typeface comes from Google Fonts and the album artwork from
Spotify. Spotify's player loads from open.spotify.com only when someone presses play, and
then Spotify's privacy policy and cookie policy apply. The About page says the same to
visitors.
