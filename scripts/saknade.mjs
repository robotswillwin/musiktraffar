#!/usr/bin/env node
/*
 * Compares the playlists you work on before the meetups (names starting with "+") with the
 * meetup playlists (names starting with "!") and finds the songs no meetup has played yet. It
 * keeps a private playlist in your Spotify account with those songs, and writes a page that lists
 * them to local/saknade.html. Git ignores local/, so nothing from the work playlists goes on the
 * site. Run it on your computer:
 *
 *   npm run saknade              compare, update the playlist and open the page
 *   npm run saknade -- --login   log in to Spotify again
 *
 * It uses the settings in sync.config.json (workPrefix, and unplayedPlaylist for the playlist's
 * name) and the same Spotify login as npm run sync.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  Session,
  SpotifyError,
  allSongsCalls,
  findAllSongsPlaylist,
  loadConfig,
  missingClientId,
  normalizeEntry,
  openBrowser,
  parseDataset,
  planAllSongs,
  selectMeetupPlaylists,
} from "./sync.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOCAL_DIR = path.join(ROOT, "local");
const REPORT_FILE = path.join(LOCAL_DIR, "saknade.html");
const STATE_FILE = path.join(LOCAL_DIR, "saknade.json");
const PLAYLIST_DESCRIPTION = "Låtar från plus-listorna som inte har spelats på någon musikträff än.";
const PLAYABLE_TRACK = /^spotify:track:[A-Za-z0-9]+$/;

const relative = (file) => path.relative(process.cwd(), file) || file;
const fold = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const collator = new Intl.Collator("sv", { sensitivity: "base", numeric: true });

/* ------------------------------------------------------------------------ *
 * Telling songs apart
 * ------------------------------------------------------------------------ */

/** Words that only say which release a recording comes from, as in "- Remastered 2011" or "(Radio Edit)". */
const RELEASE_WORDS = new Set([
  "remaster", "remastered", "version", "single", "album", "radio", "edit", "mono", "stereo",
  "bonus", "track", "deluxe", "edition", "explicit", "clean", "digital", "original", "mix",
]);

/** A name without case, accents, spaces or punctuation, for comparing. */
export function nameKey(name) {
  return fold(name).replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * A song title for comparing. Credits like "(feat. X)" go, and so do notes that only say which
 * release the recording comes from: "- Remastered 2011", "(Radio Edit)", "- Single Version".
 * Other notes stay, so "- Live" or "(Remix)" makes it another song.
 */
export function titleKey(title) {
  let s = fold(title)
    .replace(/[([]\s*(?:(?:feat|ft)\.\s*|(?:feat|ft|featuring|with)\s)[^)\]]*[)\]]/g, " ")
    .replace(/\s[-–—]\s*(?:(?:feat|ft)\.\s*|(?:feat|ft|featuring)\s).*$/, "")
    .trim();
  for (;;) {
    const note = s.match(/(?:\s[-–—]\s*([^-–—]+)|[([]([^()[\]]*)[)\]])$/);
    if (!note) break;
    const words = (note[1] ?? note[2]).split(/[\s/,.]+/).filter(Boolean);
    if (!words.length || !words.every((word) => RELEASE_WORDS.has(word) || /^\d{4}$/.test(word))) break;
    s = s.slice(0, note.index).trim();
  }
  return nameKey(s) || nameKey(title) || fold(title).trim();
}

/** What makes two entries the same song: the first artist and the title, compared as above. */
export function songKey(track) {
  const first = (track.artists || [])[0];
  return `${nameKey(first && first.name)}|${titleKey(track.name)}`;
}

/**
 * The songs on the work playlists that no meetup has played, each once, in the order of their
 * first artists' names and then their titles. A song counts as played when a meetup has the same
 * Spotify track, or the same first artist and title from another release. `newArtist` is true
 * when no meetup song credits the song's first artist at all. Podcast episodes are left out.
 */
export function findUnplayed(workLists, meetups) {
  const playedUris = new Set();
  const playedKeys = new Set();
  const artistIds = new Set();
  const artistNames = new Set();
  for (const meetup of meetups || []) {
    for (const track of meetup.tracks || []) {
      if (!track || track.type === "episode") continue;
      if (track.uri && !track.isLocal) playedUris.add(track.uri);
      playedKeys.add(songKey(track));
      for (const artist of track.artists || []) {
        if (artist.id) artistIds.add(artist.id);
        artistNames.add(nameKey(artist.name));
      }
    }
  }

  const known = new Map(); // Every song on the work playlists, by its key.
  const lists = [];
  let episodes = 0;
  for (const list of workLists || []) {
    const keys = new Set();
    for (const track of list.tracks || []) {
      if (!track) continue;
      if (track.type === "episode") {
        episodes++;
        continue;
      }
      const key = songKey(track);
      keys.add(key);
      if (!known.has(key)) known.set(key, { key, track, lists: [], played: false });
      const song = known.get(key);
      song.played ||= playedKeys.has(key) || Boolean(track.uri && !track.isLocal && playedUris.has(track.uri));
      if (!song.lists.includes(list.name)) song.lists.push(list.name);
    }
    lists.push({ id: list.id || null, name: list.name, url: list.url || null, keys });
  }

  const songs = [...known.values()]
    .filter((song) => !song.played)
    .map(({ key, track, lists: on }) => {
      const first = (track.artists || [])[0];
      return {
        key,
        name: track.name,
        uri: track.uri || null,
        url: track.url || null,
        isLocal: Boolean(track.isLocal),
        artists: track.artists || [],
        album: track.album || null,
        lists: on,
        newArtist: Boolean(first && first.name) && !((first.id && artistIds.has(first.id)) || artistNames.has(nameKey(first.name))),
      };
    })
    .sort((a, b) => collator.compare(a.artists[0]?.name || "", b.artists[0]?.name || "") || collator.compare(a.name, b.name));

  return {
    lists: lists.map(({ keys, ...list }) => ({ ...list, songs: keys.size, unplayed: [...keys].filter((key) => !known.get(key).played).length })),
    total: known.size,
    songs,
    episodes,
  };
}

/** The songs under their first artists, in the order of the songs. */
export function byArtist(songs) {
  const groups = new Map();
  for (const song of songs) {
    const first = song.artists[0];
    const key = first ? first.id || `name:${first.name.toLowerCase()}` : "";
    if (!groups.has(key)) groups.set(key, { name: first ? first.name : "", isNew: song.newArtist, songs: [] });
    groups.get(key).songs.push(song);
  }
  return [...groups.values()];
}

/** The songs that can go in the playlist: local files can't. */
export function unplayedUris(songs) {
  return songs.filter((song) => !song.isLocal && PLAYABLE_TRACK.test(song.uri || "")).map((song) => song.uri);
}

/* ------------------------------------------------------------------------ *
 * The page
 * ------------------------------------------------------------------------ */

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
const spotifyLink = (url) => (typeof url === "string" && /^https:\/\/open\.spotify\.com\//.test(url) ? url : null);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const andList = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} och ${items[items.length - 1]}`);
const external = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;

const STYLE = `
:root {
  color-scheme: dark;
  --bg: #121212;
  --surface: #1f1f1f;
  --surface-high: #2a2a2a;
  --accent: #1ed760;
  --text: #fff;
  --text-subdued: #b3b3b3;
  --line: rgba(255, 255, 255, 0.1);
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 40px 16px 80px; }
h1 { margin: 0 0 14px; font-size: clamp(2.25rem, 8vw, 3.5rem); line-height: 1; letter-spacing: -0.03em; }
p { margin: 0; }
a { color: inherit; }
a:hover { color: var(--accent); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.lead { max-width: 62ch; font-size: 1.125rem; }
.meta { max-width: 62ch; margin-top: 8px; color: var(--text-subdued); }
.warning { max-width: 62ch; margin-top: 14px; padding: 10px 14px; border-radius: 8px; background: #3a2c00; color: #ffd66b; }
.lists { margin-top: 18px; color: var(--text-subdued); }
.lists summary { color: var(--text); font-weight: 600; cursor: pointer; }
.lists ul { margin: 8px 0 0; padding-left: 20px; }
.filter { display: inline-flex; align-items: center; gap: 10px; margin-top: 22px; padding: 10px 16px; border-radius: 999px; background: var(--surface-high); font-weight: 600; cursor: pointer; }
.filter input { width: 18px; height: 18px; margin: 0; accent-color: var(--accent); }
.groups { margin-top: 20px; }
.artist { margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--line); }
.artist:first-child { margin-top: 0; }
h2 { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 0 0 4px; font-size: 1.25rem; line-height: 1.25; }
.new { padding: 2px 8px; border-radius: 999px; background: var(--accent); color: #000; font-size: 0.75rem; font-weight: 700; }
.songs { margin: 0; padding: 0; list-style: none; }
.song { display: grid; grid-template-columns: 48px 1fr; gap: 14px; align-items: center; padding: 6px 0; }
.song img, .no-cover { display: block; width: 48px; height: 48px; border-radius: 4px; background: var(--surface); object-fit: cover; }
.song__title { font-weight: 600; }
.song__title a { text-decoration: none; }
.song__meta { color: var(--text-subdued); font-size: 0.875rem; }
body:has(#only-new:checked) .artist:not(.is-new) { display: none; }
/* Most artists have a song or two, so on a wide screen they go in two columns. */
@media (min-width: 1000px) {
  main { max-width: 1120px; }
  header { max-width: 760px; }
  .groups { columns: 2; column-gap: 56px; }
  .artist { break-inside: avoid; }
}
`;

/** The album cover, in a size that stays sharp at 48 px on a sharp screen. */
function cover(album) {
  const images = (album?.images || [])
    .filter((image) => image && typeof image.url === "string" && image.url.startsWith("https://"))
    .sort((a, b) => (Number(a.w) || 0) - (Number(b.w) || 0));
  const image = images.find((img) => Number(img.w) >= 96) || images[images.length - 1];
  return image ? `<img src="${esc(image.url)}" width="48" height="48" alt="" loading="lazy" decoding="async">` : '<span class="no-cover"></span>';
}

function songRow(song) {
  const link = song.isLocal ? null : spotifyLink(song.url);
  const date = song.album?.releaseDate || "";
  const year = /^\d{4}/.test(date) && !date.startsWith("0000") ? ` (${date.slice(0, 4)})` : "";
  const from = [song.album?.name ? `${song.album.name}${year}` : "", song.isLocal ? "Lokal fil" : ""].filter(Boolean).join(". ");
  return `<li class="song">${cover(song.album)}<div>
          <p class="song__title">${link ? external(link, song.name) : esc(song.name)}</p>
          ${from ? `<p class="song__meta">${esc(from)}</p>` : ""}
          <p class="song__meta">På ${esc(andList(song.lists))}</p>
        </div></li>`;
}

/** What the page says about the artists of the songs not played yet. */
function artistsLine(groups, fresh) {
  const by = `De är av ${count(groups.length, "artist", "artister")}`;
  if (!fresh) return `${by}, som alla har varit med på en träff förut.`;
  if (fresh === groups.length) {
    return groups.length === 1 ? `${by}, som aldrig har varit med på en träff och är märkt Ny.` : `${by}. Ingen av dem har varit med på en träff, så alla är märkta Ny.`;
  }
  return `${by}. ${fresh} av dem har aldrig varit med på en träff och är ${fresh === 1 ? "märkt" : "märkta"} Ny.`;
}

/** The page that lists the songs not played yet. Everything that comes from Spotify is escaped. */
export function reportHtml(result, { meetups = 0, generatedAt = new Date(), playlist = null, unread = [] } = {}) {
  const { lists, total, songs } = result;
  const groups = byArtist(songs);
  const fresh = groups.filter((group) => group.isNew).length;
  const local = songs.filter((song) => song.isLocal).length;
  const where = lists.length === 1 ? "på din plus-lista" : `på dina ${lists.length} plus-listor`;
  const lead = songs.length
    ? `${count(songs.length, "låt", "låtar")} av ${total} ${where} har inte spelats på någon musikträff än. ${artistsLine(groups, fresh)}`
    : `Alla låtar ${where} har spelats på någon musikträff.`;
  const when = new Intl.DateTimeFormat("sv-SE", { dateStyle: "long", timeStyle: "short" }).format(generatedAt);
  const playlistLink = playlist && spotifyLink(playlist.external_urls?.spotify);
  const meta = [
    esc(`Jämfört med ${count(meetups, "musikträff", "musikträffar")}. Uppdaterad ${when}.`),
    playlistLink ? `Spellistan ${external(playlistLink, playlist.name)} i Spotify har samma låtar${local ? ", utom de lokala filerna" : ""}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const warning = unread.length
    ? `<p class="warning">${esc(`${andList(unread)} gick inte att läsa, så några av låtarna här kan redan ha spelats.`)}</p>`
    : "";
  const listItems = lists
    .map((list) => {
      const link = spotifyLink(list.url);
      const status = `${count(list.songs, "låt", "låtar")}, ${list.unplayed} inte ${list.unplayed === 1 ? "spelad" : "spelade"}`;
      return `<li>${link ? external(link, list.name) : esc(list.name)}: ${esc(status)}</li>`;
    })
    .join("");
  const filter =
    fresh && fresh < groups.length
      ? '<label class="filter"><input type="checkbox" id="only-new"> Visa bara artister som aldrig har varit med</label>'
      : "";
  const sections = groups
    .map(
      (group) => `
    <section class="artist${group.isNew ? " is-new" : ""}">
      <h2>${esc(group.name || "Okänd artist")}${group.isNew ? ' <span class="new">Ny</span>' : ""}</h2>
      <ul class="songs">${group.songs.map(songRow).join("")}</ul>
    </section>`
    )
    .join("");
  return `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ännu inte spelade – Musikträffar</title>
<style>${STYLE}</style>
</head>
<body>
<main>
  <header>
    <h1>Ännu inte spelade</h1>
    <p class="lead">${esc(lead)}</p>
    <p class="meta">${meta}</p>
    ${warning}
    ${lists.length ? `<details class="lists"><summary>Plus-listorna</summary><ul>${listItems}</ul></details>` : ""}
    ${filter}
  </header>
  <div class="groups">${sections}
  </div>
</main>
</body>
</html>
`;
}

/* ------------------------------------------------------------------------ *
 * The playlist
 * ------------------------------------------------------------------------ */

/**
 * Creates the playlist of songs not played yet when it's missing, as a private playlist, and makes
 * it hold exactly these songs. Returns the playlist, or null when Spotify refused.
 */
export async function updateUnplayedPlaylist(session, { name, found, uris }) {
  let playlist = found;
  try {
    if (!playlist) {
      playlist = await session.request("POST", "/me/playlists", { name, description: PLAYLIST_DESCRIPTION, public: false });
      if (!playlist || !playlist.id) throw new SpotifyError("Spotify didn't return the new playlist.");
    }
    const current = found
      ? (await session.playlistItems(playlist.id)).map((entry) => entry && (entry.item || entry.track)).map((item) => item && item.uri).filter(Boolean)
      : [];
    const plan = planAllSongs(current, uris);
    const items = `/playlists/${encodeURIComponent(playlist.id)}/items`;
    for (const call of allSongsCalls(plan)) await session.request(call.method, items, call.body);
    const shown = playlist.name || name;
    if (!found) console.log(`Created the private playlist "${shown}" in your Spotify account, with ${uris.length} songs.`);
    else if (plan.kind === "same") console.log(`"${shown}" is up to date: ${uris.length} songs.`);
    else console.log(`Updated "${shown}": ${uris.length} songs.`);
    return playlist;
  } catch (err) {
    if (!(err instanceof SpotifyError)) throw err;
    console.warn(`The playlist "${name}" couldn't be updated. ${err.message}`);
    if (err.status === 403) console.warn("The command can only change a playlist that the account you log in with owns.");
    return null;
  }
}

/* ------------------------------------------------------------------------ *
 * The command
 * ------------------------------------------------------------------------ */

async function readState() {
  try {
    return JSON.parse(await readFile(STATE_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

async function writeState(state) {
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2) + "\n", "utf8");
}

/** The meetups as the last sync saw them: unchanged ones needn't be read again. */
async function lastSync(file) {
  try {
    const data = parseDataset(await readFile(file, "utf8"));
    return data && !data.demo && Array.isArray(data.meetups) ? data.meetups : [];
  } catch {
    return [];
  }
}

const HELP = `Compares your work playlists (names starting with "+") with the meetup playlists, keeps a
private playlist in your Spotify account with the songs no meetup has played yet, and opens a page
that lists them. The page stays on your computer, in local/saknade.html.

  npm run saknade              compare, update the playlist and open the page
  npm run saknade -- --login   log in to Spotify again`;

const unreadable = (err) => err instanceof SpotifyError && (err.status === 403 || err.status === 404);

async function main(argv) {
  const flags = new Set(argv);
  if (flags.has("--help") || flags.has("-h")) {
    console.log(HELP);
    return;
  }
  const config = await loadConfig();
  if (!config.clientId) {
    console.error(missingClientId(config));
    process.exitCode = 1;
    return;
  }

  const session = new Session(config);
  await session.start({ forceLogin: flags.has("--login") });
  const me = await session.get("/me");
  console.log(`Logged in to Spotify as ${me.display_name || me.id}.`);

  const state = await readState();
  const playlists = await session.allPages("/me/playlists?limit=50");
  const owned = (name, previousId = null) => findAllSongsPlaylist(playlists, { userId: me.id, previousId, name });
  const unplayedPlaylist = config.unplayedName ? owned(config.unplayedName, state.playlistId || null) : null;
  // This command's playlist and the all-songs playlist are never work playlists or meetups.
  const ours = new Set([unplayedPlaylist?.id, config.allSongsName ? owned(config.allSongsName)?.id : null].filter(Boolean));
  const workPlaylists = selectMeetupPlaylists(playlists, config.workPrefix)
    .filter((playlist) => !ours.has(playlist.id))
    .sort((a, b) => collator.compare(a.name, b.name));
  const meetupPlaylists = selectMeetupPlaylists(playlists, config.prefix).filter((playlist) => !ours.has(playlist.id));
  console.log(
    `Found ${workPlaylists.length} work playlists (names starting with "${config.workPrefix}") and ${meetupPlaylists.length} meetup ` +
      `playlists (names starting with "${config.prefix}") among ${playlists.filter(Boolean).length} in your library.`
  );
  if (!workPlaylists.length) {
    console.log(`Nothing to compare. Give the playlists you work on names starting with "${config.workPrefix}", or set workPrefix in sync.config.json.`);
    return;
  }

  // The meetups as the last sync saw them when they haven't changed since, else as they are now.
  const synced = new Map((await lastSync(config.output)).map((meetup) => [meetup.id, meetup]));
  const meetups = [];
  const unread = [];
  for (const playlist of meetupPlaylists) {
    const old = synced.get(playlist.id);
    if (old && playlist.snapshot_id && old.snapshotId === playlist.snapshot_id) {
      meetups.push(old);
      continue;
    }
    try {
      const tracks = (await session.playlistItems(playlist.id)).map(normalizeEntry).filter(Boolean);
      meetups.push({ id: playlist.id, name: playlist.name, tracks });
    } catch (err) {
      if (!unreadable(err)) throw err;
      if (old) meetups.push(old);
      else unread.push(playlist.name);
      console.warn(`  ${playlist.name}: Spotify didn't let the command read the songs (${err.status}).${old ? " The songs from the last sync count instead." : ""}`);
    }
  }
  console.log(`Compared with the songs of ${meetups.length} meetups.\n`);

  const work = [];
  const width = String(workPlaylists.length).length;
  for (const [index, playlist] of workPlaylists.entries()) {
    const label = `  ${String(index + 1).padStart(width)}/${workPlaylists.length}  ${playlist.name}`;
    try {
      const tracks = (await session.playlistItems(playlist.id)).map(normalizeEntry).filter(Boolean);
      work.push({ id: playlist.id, name: playlist.name, url: playlist.external_urls?.spotify || null, tracks });
      console.log(`${label}: ${tracks.length} songs`);
    } catch (err) {
      if (!unreadable(err)) throw err;
      console.warn(`${label}: Spotify didn't let the command read the songs (${err.status}). Left out.`);
    }
  }

  const result = findUnplayed(work, meetups);
  const groups = byArtist(result.songs);
  const fresh = groups.filter((group) => group.isNew).length;
  console.log(`\nOf the ${result.total} songs on the work playlists, ${result.total - result.songs.length} have been played at a meetup and ${result.songs.length} haven't yet.`);
  if (result.songs.length) console.log(`They are by ${groups.length} artists, and ${fresh} of those artists have never been played at a meetup.`);
  if (result.episodes) console.log(`Left out ${result.episodes} podcast episodes.`);

  let playlist = null;
  console.log("");
  if (!config.unplayedName) {
    console.log("The playlist is off. To get one, set unplayedPlaylist in sync.config.json.");
  } else if (unread.length) {
    console.warn(`Left "${config.unplayedName}" as it was, because ${unread.length} meetup playlists couldn't be read.`);
  } else {
    const uris = unplayedUris(result.songs);
    playlist = await updateUnplayedPlaylist(session, { name: config.unplayedName, found: unplayedPlaylist, uris });
    const local = result.songs.length - uris.length;
    if (local) console.log(`${local} of the songs are local files, which can't go in a playlist. The page lists them.`);
    if (playlist) await writeState({ playlistId: playlist.id });
  }

  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(REPORT_FILE, reportHtml(result, { meetups: meetups.length, playlist, unread }), "utf8");
  console.log(`\nWrote ${relative(REPORT_FILE)}, which stays on your computer. Opening it in your browser.`);
  openBrowser(pathToFileURL(REPORT_FILE).href);
}

const invokedDirectly = Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`\nThe command stopped: ${err.message}`);
    process.exitCode = 1;
  });
}
