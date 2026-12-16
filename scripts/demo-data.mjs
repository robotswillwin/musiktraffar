#!/usr/bin/env node
/*
 * Writes made-up sample data to data/musiktraffar.js, so the site can be tried before the
 * first real sync. Every artist, song and meetup below is invented. The data is shaped like
 * Spotify's responses and goes through the same functions as the real sync.
 *
 *   npm run demo              write the sample data (refuses to replace real data)
 *   npm run demo -- --force   replace real data as well
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  allSongsEntry,
  allSongsUris,
  artistIds,
  buildMeetup,
  latestAdded,
  makeDataset,
  normalizeEntry,
  parseDataset,
  selectMeetupPlaylists,
  serialize,
} from "./sync.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// A small seeded random generator, so the sample data is the same every run.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(20220319);
const int = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[Math.floor(random() * list.length)];

const ARTISTS = [
  "Bastuklubben", "Saltstänk", "Neonfjäril", "Kråkslottet", "Hyreshusets Hjältar", "Gummibåten",
  "Vinterhamn", "Ödlorna", "Øresund Østra", "Éloïse et les Fantômes", "Ümlaut & Ödla", "50 Kronor",
  "The Ångström Brothers", "Åskväder", "Ängsljus", "Örnnästet", "Mörkermusiken", "Kaffe & Krut",
  "Lilla Lysrör", "Fjärilsbröllop", "Grannens Garage", "Snöstorm i Juli", "Halvvägs Hem", "Pappersbåtar",
  "Rostiga Ringar", "Sommarstugans Sjömän", "Vågbrytarna", "Yxskaftet", "Zinkbaletten", "Cykelkedjan",
  "Dimbanken", "Elektriska Ekorrar", "Glasverandan", "Isbitarna", "Jordgubbslandet", "Kvarteret Kometen",
  "Ljusblå Lastbil", "Nattfjärilarna", "Oktoberljus", "Paraplyfabriken", "Velvet Turnpike", "Paper Satellites",
  "Lantern Hollow", "Static Orchard", "Copper Valley Union", "Northbound Freight", "Ceramic Owls", "Wildflower Radio",
];

const TITLE_START = [
  "Sista bussen", "Neon över", "Kall kaffe i", "Midnattssol över", "Regn mot", "Dansa i", "Spöken på",
  "Brev från", "Paper lanterns over", "Slow burn in", "Static on", "Last train to", "Ghosts of", "Dancing in",
  "Hela vägen till", "Vinter i", "Ljus från", "Tyst i", "Heartbeat in", "Summer in",
];
const TITLE_END = [
  "Norrland", "Södermalm", "köket", "garaget", "havet", "staden", "hamnen", "skogen", "Göteborg", "Malmö",
  "the valley", "the city", "Berlin", "the harbour", "July", "December", "the kitchen", "your street",
  "balkongen", "tunnelbanan",
];
const SHORT_TITLES = [
  "Ingenting", "Tillsammans", "Glöm mig inte", "Hallonbåtar", "Lyktor", "Snö", "Kometen", "Feber",
  "Underground", "Monday", "Satellite", "Fireworks", "Ångest & glass", "Sånt är livet", "Öppna fönstret",
  "Älska mig nu", "Hej då", "Ja!", "100 dagar", "Över bron",
];
const ALBUMS = [
  "Söndagsbarn", "Nattbuss", "Live på Mejeriet", "Greatest Hits 1998–2008", "Garagedemos", "Stora salen",
  "Night Drive", "Northern Lights", "Paper Moon", "Static", "B-sidor", "Hemma", "Vinyl", "Under ytan",
];

const PALETTE = ["#C2452D", "#2F5D62", "#E2B43C", "#5B3A70", "#1F3B57", "#8A9A5B", "#D9825B", "#3E6E4E", "#A33B5A", "#E8D8B0", "#20263A", "#B56A2C"];

// Made-up square cover art as a small inline SVG.
function cover() {
  const [bg, a, b] = [pick(PALETTE), pick(PALETTE), pick(PALETTE)];
  const shapes = [
    `<circle cx='${int(80, 220)}' cy='${int(80, 220)}' r='${int(50, 120)}' fill='${a}'/>`,
    `<rect x='${int(0, 150)}' y='${int(0, 150)}' width='${int(80, 220)}' height='${int(30, 90)}' fill='${b}'/>`,
    `<path d='M0 ${int(160, 300)} L300 ${int(100, 260)} L300 300 L0 300Z' fill='${a}' opacity='.85'/>`,
    `<circle cx='150' cy='150' r='${int(20, 60)}' fill='none' stroke='${b}' stroke-width='${int(6, 18)}'/>`,
  ];
  const chosen = shapes.filter(() => random() < 0.6);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 300'><rect width='300' height='300' fill='${bg}'/>${(chosen.length ? chosen : shapes.slice(0, 1)).join("")}</svg>`;
  return [{ url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: 300, height: 300 }];
}

const searchUrl = (text) => `https://open.spotify.com/search/${encodeURIComponent(text)}`;
let counter = 0;
const demoId = (kind) => `demo${kind}${String(++counter).padStart(5, "0")}`;

const artistObjects = new Map();
function artist(name) {
  if (!artistObjects.has(name)) {
    artistObjects.set(name, { id: demoId("ar"), name, type: "artist", uri: null, external_urls: { spotify: searchUrl(name) } });
  }
  const a = artistObjects.get(name);
  return { ...a, uri: `spotify:artist:${a.id}` };
}

const usedTitles = new Set();
function title() {
  for (;;) {
    const t = random() < 0.35 ? pick(SHORT_TITLES) : `${pick(TITLE_START)} ${pick(TITLE_END)}`;
    if (!usedTitles.has(t) || usedTitles.size > 380) {
      usedTitles.add(t);
      return t;
    }
  }
}

function makeTrack() {
  const name = title();
  const main = pick(ARTISTS);
  const names = random() < 0.15 ? [main, pick(ARTISTS.filter((n) => n !== main))] : [main];
  const id = demoId("tr");
  const single = random() < 0.3;
  const year = int(1966, 2025);
  const albumName = single ? name : pick(ALBUMS);
  return {
    type: "track",
    id,
    uri: `spotify:track:${id}`,
    name,
    duration_ms: int(150, 390) * 1000 + int(0, 999),
    explicit: random() < 0.08,
    is_local: false,
    external_urls: { spotify: searchUrl(`${name} ${names.join(" ")}`) },
    artists: names.map(artist),
    album: {
      id: demoId("al"),
      name: albumName,
      release_date: random() < 0.2 ? String(year) : `${year}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
      images: cover(),
      external_urls: { spotify: searchUrl(`${albumName} ${main}`) },
    },
  };
}

// The meetup playlists, plus a few ordinary playlists the sync must skip.
const PLAYLISTS = [
  { name: "!Första träffen 2022-03-19", description: "Hos Jonas. Alla tog med tre låtar.", day: "2022-03-19", songs: 12 },
  { name: "!Vårkänslor 20220514", description: "", day: "2022-05-14", songs: 14 },
  { name: "!Covers 24.09.2022", description: "Bara covers &amp; tolkningar. Originalet fick inte spelas.", day: "2022-09-24", songs: 10 },
  { name: "!Julträffen", description: "Glögg &amp; vinyl hos Klara 2022-12-10", day: "2022-12-10", songs: 16 },
  { name: "!Ny start 2023-02-04", description: "", day: "2023-02-04", songs: 11 },
  { name: "!Sommarplågor 17 juni 2023", description: "Somriga låtar på balkongen hos Sara.", day: "2023-06-17", songs: 15 },
  { name: "!Höstmörker 20231028", description: "Tema: mörker. Se <a href=\"spotify:playlist:demo\">förra listan</a> för fler.", day: "2023-10-28", songs: 13 },
  { name: "!Julträffen 2023", description: "", day: "2023-12-16", songs: 18 },
  { name: "!Tema 80-tal 2024-02-24", description: "Bara låtar från 1980-talet. Nästan.", day: "2024-02-24", songs: 12 },
  { name: "!Vårträffen 13 april 2024", description: "", day: "2024-04-13", songs: 14 },
  { name: "!Kräftskivan 2024-08-24", description: "Snapsvisor förbjudna.", day: "2024-08-24", songs: 9 },
  { name: "!Höst 241012", description: "", day: "2024-10-12", songs: 13 },
  { name: "!Julträffen 2024", description: "Hos Sara &lt;3 14/12/2024", day: "2024-12-14", songs: 17 },
  { name: "!Vårkänslor mars 2025", description: "Den första riktigt varma kvällen.", day: "2025-03-22", songs: 15 },
  { name: "!Nästa träff", description: "Lägg till dina låtar här.", day: null, songs: 0 },
  { name: "Bilmusik", day: "2024-06-01", songs: 5 },
  { name: "Mitt !favoriter", day: "2024-06-01", songs: 5 },
  { name: "Träning", day: "2024-06-01", songs: 5 },
];

function addedAt(day, index) {
  // Songs get added during the evening of the meetup, a few the days before.
  const base = new Date(`${day}T17:00:00Z`).getTime();
  const daysBefore = index < 3 ? int(1, 4) : 0;
  return new Date(base - daysBefore * 86400000 + index * int(4, 9) * 60000).toISOString();
}

const repeated = makeTrack(); // One song gets picked at two different meetups.
const playlists = [];
const itemsByPlaylist = new Map();

for (const [p, spec] of PLAYLISTS.entries()) {
  const id = demoId("pl");
  playlists.push({
    id,
    name: spec.name,
    description: spec.description ?? "",
    public: p % 3 !== 0,
    snapshot_id: `snapshot-${id}`,
    uri: `spotify:playlist:${id}`,
    external_urls: { spotify: searchUrl(spec.name.replace(/^!/, "")) },
    images: [],
  });
  const entries = [];
  for (let i = 0; i < spec.songs; i++) entries.push({ added_at: addedAt(spec.day, i), is_local: false, item: makeTrack() });
  itemsByPlaylist.set(id, entries);
}

const entriesOf = (name) => itemsByPlaylist.get(playlists.find((p) => p.name === name).id);

// Edge cases the real sync has to handle as well.
entriesOf("!Covers 24.09.2022").splice(4, 0, { added_at: addedAt("2022-09-24", 4), is_local: false, item: repeated });
entriesOf("!Julträffen 2024").splice(2, 0, { added_at: addedAt("2024-12-14", 2), is_local: false, item: repeated });
{
  // The older response shape, where the content sits under `track`.
  const old = entriesOf("!Vårkänslor 20220514");
  const { item, ...rest } = old[3];
  old[3] = { ...rest, track: item };
}
entriesOf("!Julträffen 2023").splice(6, 0, {
  added_at: addedAt("2023-12-16", 6),
  is_local: true,
  item: {
    type: "track",
    id: null,
    uri: "spotify:local:Bastuklubben:Garagedemos:Repetition+3:184",
    name: "Repetition 3",
    duration_ms: 184000,
    is_local: true,
    external_urls: {},
    artists: [{ id: null, name: "Bastuklubben", external_urls: {} }],
    album: { id: null, name: "Garagedemos", images: [], external_urls: {} },
  },
});
entriesOf("!Höst 241012").splice(5, 0, { added_at: addedAt("2024-10-12", 5), is_local: false, item: null });
entriesOf("!Sommarplågor 17 juni 2023").splice(9, 0, {
  added_at: addedAt("2023-06-17", 9),
  is_local: false,
  item: {
    type: "episode",
    id: "demoep00001",
    uri: "spotify:episode:demoep00001",
    name: "Avsnitt 12: Världens bästa sommarlåt",
    duration_ms: 2412000,
    explicit: false,
    external_urls: { spotify: searchUrl("Kvällspodden") },
    show: { id: "demosh00001", name: "Kvällspodden", images: cover(), external_urls: { spotify: searchUrl("Kvällspodden") } },
  },
});
entriesOf("!Kräftskivan 2024-08-24").push({
  added_at: addedAt("2024-08-24", 9),
  is_local: false,
  item: {
    ...makeTrack(),
    name: "Ett namn som är så långt att det inte får plats på en rad i en vanlig mobil (Live på Mejeriet, remastrad)",
  },
});

const meetups = selectMeetupPlaylists(playlists, "!").map((playlist) => {
  const entries = itemsByPlaylist.get(playlist.id);
  return buildMeetup(playlist, entries.map(normalizeEntry).filter(Boolean), latestAdded(entries));
});

// The playlist with every song, which the real sync keeps up to date in Spotify.
const allSongsId = demoId("pl");
const allSongs = allSongsEntry(
  {
    id: allSongsId,
    name: "Musikträffar – alla låtar",
    public: true,
    uri: `spotify:playlist:${allSongsId}`,
    external_urls: { spotify: searchUrl("Musikträffar alla låtar") },
  },
  allSongsUris(meetups).length
);

// Made-up genres and countries, shaped like what the sync finds in MusicBrainz. About a third
// of the artists stay unknown, as many do there. A hash of the name picks them, so adding them
// leaves the rest of the sample data as it was.
const GENRES = [
  "indie pop", "indie rock", "dream pop", "synth-pop", "folk", "post-punk",
  "shoegaze", "pop", "electronic", "singer-songwriter", "garage rock", "alternative rock",
];
const COUNTRY_BY_NAME = { "Øresund Østra": "DK", "Éloïse et les Fantômes": "FR", "Ümlaut & Ödla": "DE" };
const ENGLISH_NAMES = /^(The |Velvet |Paper |Lantern |Static |Copper |Northbound |Ceramic |Wildflower )/;
const ENGLISH_COUNTRIES = ["GB", "US", "US", "CA", "AU", "IE"];
const NORDIC_COUNTRIES = ["SE", "SE", "SE", "SE", "SE", "NO", "FI", "IS"];

function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

function sampleArtistInfo(ids) {
  const info = {};
  for (const a of artistObjects.values()) {
    if (!ids.includes(a.id)) continue;
    const h = hash(a.name);
    if (h % 10 < 3) continue;
    const countries = ENGLISH_NAMES.test(a.name) ? ENGLISH_COUNTRIES : NORDIC_COUNTRIES;
    const entry = { mb: `sample-${a.id}`, country: COUNTRY_BY_NAME[a.name] || countries[(h >>> 4) % countries.length] };
    const count = (h >>> 8) % 4;
    const genres = [...new Set(Array.from({ length: count }, (_, i) => GENRES[(h >>> (11 + i * 5)) % GENRES.length]))];
    if (genres.length) entry.genres = genres;
    info[a.id] = entry;
  }
  return info;
}

async function main(argv) {
  let output = path.join(ROOT, "data/musiktraffar.js");
  try {
    const config = JSON.parse(await readFile(path.join(ROOT, "sync.config.json"), "utf8"));
    if (config.output) output = path.resolve(ROOT, config.output);
  } catch {
    // Without a config file the default place is used.
  }
  let existing = null;
  try {
    existing = parseDataset(await readFile(output, "utf8"));
  } catch {
    // No dataset yet.
  }
  if (existing && !existing.demo && !argv.includes("--force")) {
    console.error(`${path.relative(process.cwd(), output)} holds real data from Spotify, so the sample data wasn't written. Use --force to replace it.`);
    process.exitCode = 1;
    return;
  }
  const artistInfo = sampleArtistInfo(artistIds(meetups));
  const dataset = makeDataset(meetups, { prefix: "!", demo: true, allSongs, artistInfo });
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, serialize(dataset), "utf8");
  const songs = dataset.meetups.reduce((sum, meetup) => sum + meetup.tracks.length, 0);
  console.log(`Wrote sample data to ${path.relative(process.cwd(), output)}: ${dataset.meetups.length} meetups, ${songs} songs. Run "npm run sync" to replace it with your real playlists.`);
}

main(process.argv.slice(2)).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
