/*
 * Genres and countries for the meetups' artists, from MusicBrainz (https://musicbrainz.org),
 * the open music database. Spotify's Web API doesn't give them to apps like this one.
 *
 * An artist is found through the link to their Spotify page that MusicBrainz keeps. Artists
 * without that link stay unknown: nothing is guessed from names. MusicBrainz turns away more
 * than one request a second from the same address, and asks every client to say in its
 * User-Agent how to reach whoever runs it: the musicbrainzContact setting in sync.config.json.
 * See https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting.
 */

export const API = "https://musicbrainz.org/ws/2/";
export const MAX_LINKS_PER_LOOKUP = 100; // MusicBrainz takes up to 100 resource URLs in one lookup.
export const MAX_IDS_PER_SEARCH = 50;
export const MAX_GENRES = 3; // An artist's most voted genres; the rest are often one person's tag.
const MIN_INTERVAL_MS = 1100; // A little over a second, the most MusicBrainz takes from one address.
const MAX_ATTEMPTS = 8;

export class MusicBrainzError extends Error {
  constructor(message, { status = null } = {}) {
    super(message);
    this.name = "MusicBrainzError";
    this.status = status;
  }
}

export const spotifyArtistUrl = (id) => `https://open.spotify.com/artist/${id}`;
export const userAgent = (contact) => `musiktraffar-sync/1.0 ( ${contact} )`;

function chunk(list, size) {
  const parts = [];
  for (let i = 0; i < list.length; i += size) parts.push(list.slice(i, i + size));
  return parts;
}

/** True for the two-letter code of a country. MusicBrainz also uses codes such as XW (worldwide) and XE (Europe). */
export function isCountryCode(code) {
  return typeof code === "string" && /^[A-Z]{2}$/.test(code) && !/^(X[A-Z]|Q[M-Z]|AA|ZZ|EU|UN)$/.test(code);
}

/** The artist MusicBrainz links to each Spotify artist page in a URL lookup: Spotify ID -> { mbid, country }. */
export function parseLinks(answer) {
  const found = new Map();
  const list = Array.isArray(answer?.urls) ? answer.urls : answer?.resource ? [answer] : [];
  for (const url of list) {
    const match = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?artist\/([A-Za-z0-9]+)/.exec(url?.resource || "");
    if (!match) continue;
    const artist = (url.relations || []).find((r) => r && r["target-type"] === "artist" && r.artist && r.artist.id)?.artist;
    if (!artist) continue;
    found.set(match[1], { mbid: artist.id, country: isCountryCode(artist.country) ? artist.country : null });
  }
  return found;
}

/** Up to `max` genres from an artist's tags: the most voted ones that are in MusicBrainz's list of genres. */
export function pickGenres(tags, genreNames, max = MAX_GENRES) {
  return (Array.isArray(tags) ? tags : [])
    .filter((tag) => tag && typeof tag.name === "string" && Number(tag.count) > 0 && genreNames.has(tag.name))
    .sort((a, b) => Number(b.count) - Number(a.count) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, max)
    .map((tag) => tag.name);
}

export class MusicBrainz {
  constructor({ contact = "", agent = contact ? userAgent(contact) : "", fetch = globalThis.fetch, sleep, now } = {}) {
    if (!agent) throw new Error("MusicBrainz needs contact details in the User-Agent.");
    this.agent = agent;
    this.fetch = fetch;
    this.sleep = sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.now = now || (() => Date.now());
    this.last = -Infinity;
    this.requests = 0;
  }

  /** One request, at most one per second. A busy answer (503) is tried again after the wait MusicBrainz asks for. */
  async get(path, { accept = "application/json", missingOk = false } = {}) {
    for (let attempt = 1; ; attempt++) {
      const wait = this.last + MIN_INTERVAL_MS - this.now();
      if (wait > 0) await this.sleep(wait);
      this.last = this.now();
      this.requests += 1;
      let response;
      try {
        response = await this.fetch(API + path, { headers: { Accept: accept, "User-Agent": this.agent } });
      } catch {
        throw new MusicBrainzError("Couldn't reach MusicBrainz (musicbrainz.org). Check the connection.");
      }
      if (response.ok) return accept === "application/json" ? response.json() : response.text();
      if (response.status === 404 && missingOk) return null;
      if ((response.status === 503 || response.status === 429) && attempt < MAX_ATTEMPTS) {
        const retryAfter = Number(response.headers.get("retry-after"));
        await this.sleep((Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000) + attempt * 500);
        continue;
      }
      throw new MusicBrainzError(`MusicBrainz answered ${response.status}${response.status === 503 ? " (busy)" : ""}.`, { status: response.status });
    }
  }

  /** Spotify artist ID -> { mbid, country }, for the artists MusicBrainz links to their Spotify page. */
  async linked(spotifyIds) {
    const found = new Map();
    for (const part of chunk(spotifyIds, MAX_LINKS_PER_LOOKUP)) {
      const query = part.map((id) => `resource=${encodeURIComponent(spotifyArtistUrl(id))}`).join("&");
      // With a single URL MusicBrainz answers 404 when it doesn't know it.
      const answer = await this.get(`url?${query}&inc=artist-rels&fmt=json`, { missingOk: true });
      for (const [id, artist] of parseLinks(answer)) found.set(id, artist);
    }
    return found;
  }

  /** The names in MusicBrainz's list of genres, which sorts genres from other tags. */
  async genreNames() {
    const text = await this.get("genre/all?fmt=txt", { accept: "text/plain" });
    return new Set(String(text || "").split("\n").map((line) => line.trim()).filter(Boolean));
  }

  /** MusicBrainz artist ID -> its tags, fetched for many artists in each search. */
  async tags(mbids) {
    const found = new Map();
    for (const part of chunk(mbids, MAX_IDS_PER_SEARCH)) {
      const query = encodeURIComponent(`arid:(${part.join(" OR ")})`);
      const answer = await this.get(`artist?query=${query}&limit=${part.length}&fmt=json`);
      for (const artist of answer?.artists || []) if (artist && artist.id) found.set(artist.id, artist.tags || []);
    }
    return found;
  }
}

/**
 * What the dataset stores about the artists, keyed by Spotify artist ID: { mb, country?, genres? }.
 * Artists that MusicBrainz knew at the last sync keep what was found then, unless `full` is set;
 * the others are looked up, so an artist who gets a Spotify link in MusicBrainz is found later.
 */
export async function lookUpArtists(client, spotifyIds, previous = null, { full = false } = {}) {
  const ids = [...new Set((spotifyIds || []).filter((id) => typeof id === "string" && /^[A-Za-z0-9]+$/.test(id)))].sort();
  const known = previous && typeof previous === "object" ? previous : {};
  const info = {};
  const toFind = [];
  for (const id of ids) {
    if (!full && known[id] && known[id].mb) info[id] = known[id];
    else toFind.push(id);
  }
  const links = toFind.length ? await client.linked(toFind) : new Map();
  if (links.size) {
    const names = await client.genreNames();
    const tags = await client.tags([...new Set([...links.values()].map((artist) => artist.mbid))]);
    for (const [id, artist] of links) {
      const entry = { mb: artist.mbid };
      if (artist.country) entry.country = artist.country;
      const genres = pickGenres(tags.get(artist.mbid), names);
      if (genres.length) entry.genres = genres;
      info[id] = entry;
    }
  }
  const sorted = {};
  for (const id of Object.keys(info).sort()) sorted[id] = info[id];
  return { info: sorted, checked: toFind.length, found: links.size };
}
