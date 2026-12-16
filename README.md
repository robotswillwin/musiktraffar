# Musikträffar

The songs from our music meetups, as a plain static site. Every Spotify playlist whose name
starts with `!` is a meetup. A sync script on your computer reads those playlists and writes
them to `data/musiktraffar.js`. You commit and push that file, GitHub Pages serves the site, and
friends just open the link: no login, no Spotify account needed to browse.

The site has a page per meetup, an index of every artist by name or by release year, as a list
or as album covers, statistics on the songs' genres, countries and release years, a search
across songs, artists, albums and meetups, Spotify's player for listening, a link to Apple
Music for every song, and a link to Songkick on every artist page to see who has concerts
coming up.
The sync can also keep a playlist with every song in your Spotify account, which friends can
save to get the new songs after each meetup.

A second command, `npm run saknade`, compares the playlists you work on before the meetups
(names starting with `+`) with the meetups, and shows the songs that haven't been played yet,
on your computer only.

## What's in the folder

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The site. No build step, no dependencies. |
| `config.js` | Site settings: language, Apple Music and Songkick links, Spotify logo. |
| `data/musiktraffar.js` | The dataset the site shows. Written by the sync (sample data until your first sync). |
| `scripts/sync.mjs` | The Spotify sync. |
| `scripts/musicbrainz.mjs` | Looks up the artists' genres and countries in MusicBrainz, for the sync. |
| `scripts/saknade.mjs` | Finds the songs on your work playlists that no meetup has played yet (see below). |
| `scripts/demo-data.mjs` | Writes made-up sample data. |
| `scripts/*.test.mjs` | Tests for the scripts. Run them with `npm test`. |
| `sync.config.json` | Settings for the scripts: Client ID, redirect URI, prefixes, output file, playlists, MusicBrainz contact. |
| `local/` | What `npm run saknade` writes. Git ignores it. |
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

The sync reads the playlists you own or follow, keeps the ones whose names start with `!`,
looks up the artists' genres and countries in MusicBrainz (see below) and writes
`data/musiktraffar.js`. Playlists that haven't changed since the last sync are reused instead
of fetched again. If nothing changed at all, the file is left alone.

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

fetches every playlist again, also the unchanged ones, and looks up every artist's genres and
country again.

```bash
npm run sync -- --login
```

logs in to Spotify again, for example with another account.

```bash
npm run sync -- --logout
```

forgets the saved login.

### Dates and numbers

Each meetup gets its date from the playlist name, for example `!Höstmörker 2024-10-12`,
`!Covers 24.09.2022`, `!Sommarplågor 17 juni 2023` or `!Vårkänslor mars 2025`. Without a date
in the name, the sync looks in the playlist description, and after that it uses the day the
last song was added. The meetup page says when the date came from the songs.

A meetup's number, as in *Träff 6*, comes from the number at the end of its name:
`!Musikträff 06` is meetup 6. A name without a number at the end gets no number, and a date
at the end doesn't count as one. The site shows the names without the `!`.

### The all-songs playlist

With `allSongsPlaylist` set in `sync.config.json`, the sync also keeps a playlist with every
song from the meetups in your Spotify account. The site links to it under **Alla träffar**, so
friends can save it in Spotify and get the new songs after each meetup.

- The first sync after you turn it on asks you to log in again, because the sync now needs
  permission to manage your public playlists. Then it creates the playlist. It's public, so it
  shows on your Spotify profile and friends can open and save it.
- Each song is in it once, where it was first played, with the newest meetup first. A new
  meetup's songs are added at the top.
- The sync decides which songs are in it: songs added or removed by hand are put back the way
  the sync wants them at the next sync. Renaming it or changing its description in Spotify is
  fine.
- Local files can't be added to a Spotify playlist, so they're left out.
- If you delete it in Spotify, the next sync creates a new one. To stop, remove
  `allSongsPlaylist` from `sync.config.json`.

### Genres and countries

Spotify's Web API doesn't give apps like this one the genres or countries of artists, so the
sync looks them up in [MusicBrainz](https://musicbrainz.org), the open music database. The
site shows them on the **Statistik** page, on a page per genre and country, and on the artist
pages.

- An artist is found through the link to their Spotify page that MusicBrainz keeps. Artists
  without that link stay unknown: nothing is guessed from names. The pages say how many
  artists and songs are known.
- The country is the one MusicBrainz gives for the artist. The genres are the artist's three
  most voted genre tags in MusicBrainz, at most. A song counts in every genre and country of
  its artists.
- The sync asks MusicBrainz only about artists it hasn't found before, so a later sync also
  finds artists who got a Spotify link in MusicBrainz since. `npm run sync -- --full` looks up
  every artist again.
- MusicBrainz asks every program that uses it to say how to reach whoever runs it, and turns
  away more than one request a second from the same address. The sync sends the contact with
  every request and waits between requests. The contact is `musicbrainzContact` in
  `sync.config.json`: the repository's address, or an email address if you prefer.
- If MusicBrainz can't be reached, the sync keeps the genres and countries from the last sync
  and says so.
- MusicBrainz shares the countries without restrictions (CC0) and the genres under
  [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/): non-commercial use,
  with credit to MusicBrainz, and anything built on them shared under the same license. The
  footer gives that credit when the site shows genres. MusicBrainz's terms are on
  <https://musicbrainz.org/doc/About/Data_License>.
- To turn it off, remove `musicbrainzContact` from `sync.config.json`. The next sync then drops
  the genres and countries, and the site leaves them out.

## Songs not played yet

The playlists you work on before a meetup, with names starting with `+`, always hold songs
that don't make it to the meetup. This command finds them:

```
npm run saknade
```

It reads your `+` playlists and the meetup playlists, and finds the songs on the `+` playlists
that no meetup has played yet. It keeps the playlist **Ännu inte spelade** in your Spotify
account up to date with those songs, and opens a page that lists them in your browser.

- A song counts as played when a meetup has the same Spotify track, or the same first artist
  and title from another release: a single instead of the album, a remaster, a radio edit. A
  live version, a remix or an acoustic version counts as another song.
- The page lists the songs under their artists, with the `+` playlists each one is on. Artists
  that no meetup song credits are marked **Ny**, and a checkbox shows only them.
- The page is `local/saknade.html`. Git ignores the `local/` folder, and the command doesn't
  touch the dataset, so nothing from your `+` playlists goes on the site.
- The command creates the playlist as a private playlist. It decides which songs are in it and
  puts it back the way it wants at the next run, so a song leaves it once a meetup has played
  it. Local files can't go in a playlist, so only the page lists them.
- It uses the same login as the sync. The first time either of them runs after
  `unplayedPlaylist` is set, Spotify asks you to log in again, because the command needs
  permission to manage your private playlists. After that one login covers both.
- `npm run saknade -- --login` logs in to Spotify again.
- If a meetup playlist can't be read and the last sync didn't have it either, the page says so
  and the playlist is left as it was, so no song that was played lands in it.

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
- `songkickLinks`: `true` shows a link to Songkick's search on every artist page. The search
  lists the artists with that name and how many concerts each has coming up.
- `spotifyLogo`: the path to Spotify's logo.

`sync.config.json` (the sync):

- `clientId`: your Spotify app's Client ID. The environment variable `SPOTIFY_CLIENT_ID`
  overrides it.
- `redirectUri`: must match the dashboard exactly, and must be a `127.0.0.1` or `[::1]`
  address with a port.
- `prefix`: playlists whose names start with this are meetups. Default `!`.
- `output`: where the dataset is written. Default `data/musiktraffar.js`.
- `allSongsPlaylist`: the name of the all-songs playlist (see above). It can't start with the
  prefix. Leave it out, or set it to `""`, to turn the playlist off.
- `musicbrainzContact`: how MusicBrainz can reach whoever runs the sync, sent with every
  request as MusicBrainz asks: a web address or an email address. Leave it out, or set it to
  `""`, to turn genres and countries off.
- `workPrefix`: playlists whose names start with this are the ones you work on before the
  meetups, for `npm run saknade`. Default `+`. It and `prefix` can't start the same way.
- `unplayedPlaylist`: the name of the private playlist of songs not played yet (see above). It
  can't start with either prefix. Leave it out, or set it to `""`, to turn the playlist off:
  the page still works.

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
- Song, artist and album names are shown as Spotify gives them, and every song links back to
  Spotify. Meetup names are shown without their `!`, which departs from the guidelines: they
  say playlist titles must be presented as Spotify provides them, and that content and
  metadata must not be manipulated.
- The guidelines also say Spotify content should never be seated next to content from similar
  services. That sentence sits in the part about showing content that Spotify recommends, so
  it may not be meant for a site like this one, but the Apple Music links do sit next to
  Spotify content. Set `appleMusicLinks` to `false` to remove them.

## Privacy

The site has no analytics and no cookies of its own. It saves only the visitor's language
choice in the browser. The typeface comes from Google Fonts and the album artwork from
Spotify. Spotify's player loads from open.spotify.com only when someone presses play, and
then Spotify's privacy policy and cookie policy apply. Genres and countries are looked up by
the sync on your computer: visitors' browsers never contact MusicBrainz. Your work playlists
stay on your computer too: `npm run saknade` writes only to the `local/` folder, which git
ignores, and to the private playlist in your Spotify account.
