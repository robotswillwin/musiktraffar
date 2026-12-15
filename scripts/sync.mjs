#!/usr/bin/env node
/*
 * Fetches the meetup playlists (names starting with "!") from your Spotify library and
 * writes them to data/musiktraffar.js, which the site reads. Run it on your computer:
 *
 *   npm run sync               fetch and write the dataset
 *   npm run sync -- --full     fetch every playlist again, also the unchanged ones
 *   npm run sync -- --login    log in to Spotify again
 *   npm run sync -- --logout   forget the saved Spotify login
 *
 * Settings live in sync.config.json. The Spotify login is saved in .spotify-token.json,
 * which git ignores. Treat that file like a password.
 */
import { createServer } from "node:http";
import { readFile, writeFile, rm, mkdir, chmod } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_FILE = path.join(ROOT, "sync.config.json");
const TOKEN_FILE = path.join(ROOT, ".spotify-token.json");

const SCOPES = "playlist-read-private playlist-read-collaborative";
const AUTH_URL = "https://accounts.spotify.com/authorize";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_BASE = "https://api.spotify.com/v1";
const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_RATE_LIMIT_RETRIES = 3;

export const FORMAT_VERSION = 1;
export const DATA_GLOBAL = "MUSIKTRAFFAR_DATA";

// Only the fields the site uses. If Spotify rejects the filter, the sync asks for everything.
const ITEM_FIELDS =
  "next,items(added_at,is_local," +
  "item(type,id,uri,name,duration_ms,explicit,is_local,external_urls.spotify," +
  "artists(id,name,external_urls.spotify)," +
  "album(id,name,release_date,images,external_urls.spotify)," +
  "show(id,name,images,external_urls.spotify)))";

export class SpotifyError extends Error {
  constructor(message, { status = null, code = null } = {}) {
    super(message);
    this.name = "SpotifyError";
    this.status = status;
    this.code = code;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const relative = (file) => path.relative(process.cwd(), file) || file;

/* ------------------------------------------------------------------------ *
 * Text and dates
 * ------------------------------------------------------------------------ */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Spotify returns playlist descriptions as escaped HTML. This turns them into plain text. */
export function plainText(html) {
  if (!html) return "";
  return String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === "#") {
        const hex = code[1] === "x" || code[1] === "X";
        const n = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const MONTHS = {
  januari: 1, january: 1, jan: 1,
  februari: 2, february: 2, feb: 2,
  mars: 3, march: 3, mar: 3,
  april: 4, apr: 4,
  maj: 5, may: 5,
  juni: 6, june: 6, jun: 6,
  juli: 7, july: 7, jul: 7,
  augusti: 8, august: 8, aug: 8,
  september: 9, sept: 9, sep: 9,
  oktober: 10, october: 10, okt: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};
const MONTH = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DAY_MONTH_YEAR = new RegExp(`(?<!\\d)(\\d{1,2})(?::e|e|st|nd|rd|th)?\\.?\\s+(${MONTH})\\.?,?\\s+((?:19|20)\\d{2})(?!\\d)`);
const MONTH_DAY_YEAR = new RegExp(`\\b(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d{2})(?!\\d)`);
const MONTH_YEAR = new RegExp(`\\b(${MONTH})\\.?\\s+((?:19|20)\\d{2})(?!\\d)`);

function isoDate(y, m, d) {
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Finds a date in a playlist name or description, for example "2024-10-12", "20241012",
 * "12.10.2024", "12 oktober 2024", "October 12, 2024", "oktober 2024" or "241012".
 * Returns { date: "YYYY-MM-DD", precision: "day" | "month" } or null.
 */
export function parseDate(text) {
  if (!text) return null;
  const s = fold(text);
  const day = (y, m, d) => {
    const date = isoDate(y, m, d);
    return date ? { date, precision: "day" } : null;
  };
  let m;
  let found;
  if ((m = s.match(/(?<!\d)((?:19|20)\d{2})[-./](\d{1,2})[-./](\d{1,2})(?!\d)/)) && (found = day(+m[1], +m[2], +m[3]))) return found;
  if ((m = s.match(/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/)) && (found = day(+m[1], +m[2], +m[3]))) return found;
  if ((m = s.match(/(?<!\d)(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})(?!\d)/)) && (found = day(+m[3], +m[2], +m[1]))) return found;
  if ((m = s.match(DAY_MONTH_YEAR)) && (found = day(+m[3], MONTHS[m[2]], +m[1]))) return found;
  if ((m = s.match(MONTH_DAY_YEAR)) && (found = day(+m[3], MONTHS[m[1]], +m[2]))) return found;
  if ((m = s.match(MONTH_YEAR))) {
    const date = isoDate(+m[2], MONTHS[m[1]], 1);
    if (date) return { date, precision: "month" };
  }
  if ((m = s.match(/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/)) && (found = day(2000 + +m[1], +m[2], +m[3]))) return found;
  if ((m = s.match(/(?<!\d)(\d{2})-(\d{2})-(\d{2})(?!\d)/)) && (found = day(2000 + +m[1], +m[2], +m[3]))) return found;
  return null;
}

/** The local calendar day of an ISO timestamp, as "YYYY-MM-DD". */
function localDay(timestamp) {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The day the most recent song was added to a playlist. */
export function latestAdded(entries) {
  let latest = null;
  for (const entry of entries || []) {
    if (entry && entry.added_at && (!latest || entry.added_at > latest)) latest = entry.added_at;
  }
  return latest ? localDay(latest) : null;
}

/** The meetup's date: from the name, else the description, else the day the last song was added. */
export function meetupDate(name, description, lastAdded) {
  const fromName = parseDate(name);
  if (fromName) return { ...fromName, source: "name" };
  const fromDescription = parseDate(description);
  if (fromDescription) return { ...fromDescription, source: "description" };
  if (lastAdded) return { date: lastAdded, precision: "day", source: "added" };
  return null;
}

/* ------------------------------------------------------------------------ *
 * Turning Spotify responses into the dataset
 * ------------------------------------------------------------------------ */

/** Keeps a small and a medium artwork size (the site shows 56 to 300 px). */
export function pickImages(images) {
  const list = (Array.isArray(images) ? images : [])
    .filter((image) => image && typeof image.url === "string")
    .map((image) => ({ url: image.url, w: Number(image.width) || null }));
  if (list.length <= 2) return list;
  const width = (image) => image.w || Infinity;
  list.sort((a, b) => width(a) - width(b));
  const small = list.find((image) => width(image) >= 64) || list[0];
  const medium = list.find((image) => width(image) >= 300) || list[list.length - 1];
  return small === medium ? [small] : [small, medium];
}

/**
 * One playlist entry from Get Playlist Items. Reads `item`, and `track` (its deprecated
 * name) as a fallback. Returns null for entries Spotify no longer has content for.
 */
export function normalizeEntry(entry) {
  if (!entry) return null;
  const item = entry.item || entry.track;
  if (!item) return null;
  const type = item.type === "episode" ? "episode" : "track";
  const out = {
    type,
    id: item.id || null,
    uri: item.uri || null,
    name: item.name || "",
    url: item.external_urls?.spotify || null,
    durationMs: Number(item.duration_ms) || 0,
  };
  if (item.explicit) out.explicit = true;
  if (entry.is_local || item.is_local) out.isLocal = true;
  if (type === "track") {
    out.artists = (item.artists || [])
      .filter((artist) => artist && artist.name)
      .map((artist) => ({ id: artist.id || null, name: artist.name, url: artist.external_urls?.spotify || null }));
    if (item.album) {
      out.album = {
        id: item.album.id || null,
        name: item.album.name || "",
        url: item.album.external_urls?.spotify || null,
        releaseDate: item.album.release_date || null,
        images: pickImages(item.album.images),
      };
    }
  } else if (item.show) {
    out.show = {
      id: item.show.id || null,
      name: item.show.name || "",
      url: item.show.external_urls?.spotify || null,
      images: pickImages(item.show.images),
    };
  }
  return out;
}

/** The playlists whose names start with the prefix, each once. */
export function selectMeetupPlaylists(playlists, prefix) {
  const seen = new Set();
  return (playlists || []).filter((playlist) => {
    if (!playlist || !playlist.id || typeof playlist.name !== "string") return false;
    if (!playlist.name.trimStart().startsWith(prefix)) return false;
    if (seen.has(playlist.id)) return false;
    seen.add(playlist.id);
    return true;
  });
}

/** One meetup in the dataset. Playlist cover URLs are left out: Spotify lets them expire within a day. */
export function buildMeetup(playlist, tracks, lastAdded) {
  const name = playlist.name || "";
  const description = plainText(playlist.description);
  const date = meetupDate(name, description, lastAdded);
  return {
    id: playlist.id,
    name,
    description,
    url: playlist.external_urls?.spotify || null,
    uri: playlist.uri || `spotify:playlist:${playlist.id}`,
    public: typeof playlist.public === "boolean" ? playlist.public : null,
    snapshotId: playlist.snapshot_id || null,
    date: date ? date.date : null,
    datePrecision: date ? date.precision : null,
    dateSource: date ? date.source : null,
    lastAdded: lastAdded || null,
    tracks,
  };
}

function byDateThenName(a, b) {
  if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (Boolean(a.date) !== Boolean(b.date)) return a.date ? -1 : 1;
  return a.name.localeCompare(b.name, "sv");
}

export function makeDataset(meetups, { prefix = "!", generatedAt = new Date().toISOString(), demo = false } = {}) {
  const data = { version: FORMAT_VERSION, generatedAt, prefix, meetups: meetups.slice().sort(byDateThenName) };
  if (demo) data.demo = true;
  return data;
}

export function serialize(data) {
  return (
    `// Generated by scripts/sync.mjs. Don't edit by hand: run "npm run sync" instead.\n` +
    `window.${DATA_GLOBAL} = ${JSON.stringify(data, null, 2)};\n`
  );
}

export function parseDataset(text) {
  const at = String(text || "").indexOf(`window.${DATA_GLOBAL}`);
  if (at < 0) return null;
  const start = text.indexOf("{", at);
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** True when two datasets hold the same meetups (the time of the sync is ignored). */
export function sameContent(a, b) {
  const strip = (data) => JSON.stringify({ version: data.version, prefix: data.prefix, demo: Boolean(data.demo), meetups: data.meetups });
  return strip(a) === strip(b);
}

/* ------------------------------------------------------------------------ *
 * Settings and the saved login
 * ------------------------------------------------------------------------ */

async function loadConfig() {
  let file = {};
  try {
    file = JSON.parse(await readFile(CONFIG_FILE, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") throw new Error(`Couldn't read ${relative(CONFIG_FILE)}: ${err.message}`);
  }
  const config = {
    clientId: String(process.env.SPOTIFY_CLIENT_ID || file.clientId || "").trim(),
    redirectUri: String(file.redirectUri || "http://127.0.0.1:8888/callback").trim(),
    prefix: String(file.prefix || "!"),
    output: path.resolve(ROOT, file.output || "data/musiktraffar.js"),
  };
  let redirect;
  try {
    redirect = new URL(config.redirectUri);
  } catch {
    throw new Error(`redirectUri in ${relative(CONFIG_FILE)} isn't a valid address.`);
  }
  if (redirect.protocol !== "http:" || !["127.0.0.1", "[::1]"].includes(redirect.hostname) || !redirect.port) {
    throw new Error(
      `redirectUri in ${relative(CONFIG_FILE)} must be a loopback address with a port, for example http://127.0.0.1:8888/callback. ` +
        `Spotify doesn't accept "localhost".`
    );
  }
  return config;
}

async function readTokens() {
  try {
    return JSON.parse(await readFile(TOKEN_FILE, "utf8"));
  } catch {
    return null;
  }
}

async function saveTokens(config, body, previousRefreshToken) {
  const tokens = {
    clientId: config.clientId,
    accessToken: body.access_token,
    // A refresh response doesn't always include a new refresh token; then the old one stays valid.
    refreshToken: body.refresh_token || previousRefreshToken || null,
    expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000,
    scope: body.scope || "",
  };
  await writeFile(TOKEN_FILE, JSON.stringify(tokens, null, 2) + "\n", { mode: 0o600 });
  await chmod(TOKEN_FILE, 0o600);
  return tokens;
}

async function tokenRequest(params) {
  let response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
    });
  } catch {
    throw new SpotifyError("Couldn't reach Spotify (accounts.spotify.com). Check the connection.");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = body.error_description || body.error || response.status;
    throw new SpotifyError(`Spotify refused the login (${detail}).`, { status: response.status, code: body.error || null });
  }
  return body;
}

async function accessToken(config, { forceLogin = false, forceRefresh = false } = {}) {
  let saved = forceLogin ? null : await readTokens();
  if (saved && saved.clientId !== config.clientId) saved = null;
  if (saved && !forceRefresh && saved.accessToken && saved.expiresAt - 60_000 > Date.now()) return saved.accessToken;
  if (saved && saved.refreshToken) {
    try {
      const body = await tokenRequest({ grant_type: "refresh_token", refresh_token: saved.refreshToken, client_id: config.clientId });
      return (await saveTokens(config, body, saved.refreshToken)).accessToken;
    } catch (err) {
      if (err.code === "invalid_grant") {
        console.log("The saved Spotify login has expired, so you need to log in again.");
        await rm(TOKEN_FILE, { force: true });
      } else if (err.code === "invalid_client") {
        throw new SpotifyError(`Spotify doesn't recognise the Client ID in ${relative(CONFIG_FILE)}.`);
      } else {
        throw err;
      }
    }
  }
  const body = await browserLogin(config);
  return (await saveTokens(config, body, null)).accessToken;
}

/* ------------------------------------------------------------------------ *
 * Logging in through the browser (Authorization Code with PKCE)
 * ------------------------------------------------------------------------ */

const base64url = (buffer) => buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function openBrowser(url) {
  const [command, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", '""', url.replace(/&/g, "^&")]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // The address is printed as well, so it can be opened by hand.
  }
}

function replyPage(title, text) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
<body style="font-family:system-ui,sans-serif;background:#2A0E14;color:#F6EEE3;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="max-width:32rem;padding:2rem"><h1 style="color:#F3A73B">${title}</h1><p>${text}</p></main></body></html>`;
}

async function browserLogin(config) {
  const redirect = new URL(config.redirectUri);
  const verifier = base64url(randomBytes(48));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  const state = base64url(randomBytes(16));
  const authorizeUrl =
    AUTH_URL +
    "?" +
    new URLSearchParams({
      client_id: config.clientId,
      response_type: "code",
      redirect_uri: config.redirectUri,
      state,
      scope: SCOPES,
      code_challenge_method: "S256",
      code_challenge: challenge,
    });

  // A short-lived listener on this computer only, to receive Spotify's redirect after login.
  const code = await new Promise((resolve, reject) => {
    let timer = null;
    const server = createServer((req, res) => {
      const url = new URL(req.url || "/", config.redirectUri);
      if (url.pathname !== redirect.pathname) {
        res.writeHead(404).end();
        return;
      }
      const error = url.searchParams.get("error");
      const gotCode = url.searchParams.get("code");
      if (!error && !gotCode) {
        res.writeHead(400).end();
        return;
      }
      const ok = !error && url.searchParams.get("state") === state;
      res.writeHead(ok ? 200 : 400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        ok
          ? replyPage("Logged in", "You can close this tab. The sync carries on in the terminal.")
          : replyPage("Login stopped", "Go back to the terminal to see what happened.")
      );
      clearTimeout(timer);
      server.close();
      if (error) reject(new SpotifyError(`Spotify stopped the login (${error}).`));
      else if (!ok) reject(new SpotifyError("The login reply didn't belong to this sync. Run the sync again."));
      else resolve(gotCode);
    });
    server.on("error", (err) => {
      clearTimeout(timer);
      reject(
        err.code === "EADDRINUSE"
          ? new Error(
              `Port ${redirect.port} is in use. Free it, or change the port in redirectUri in ${relative(CONFIG_FILE)}. ` +
                `Spotify accepts any port on 127.0.0.1 for this login, as long as the path stays the same.`
            )
          : err
      );
    });
    server.listen(Number(redirect.port), redirect.hostname.replace(/^\[|\]$/g, ""), () => {
      console.log("Opening Spotify in your browser so you can log in.");
      console.log(`If no browser opens, go to this address:\n${authorizeUrl}\n`);
      openBrowser(authorizeUrl);
    });
    timer = setTimeout(() => {
      server.close();
      reject(new Error("No login arrived within 5 minutes. Run the sync again."));
    }, LOGIN_TIMEOUT_MS);
  });

  return tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.redirectUri,
    client_id: config.clientId,
    code_verifier: verifier,
  });
}

/* ------------------------------------------------------------------------ *
 * Calling the Web API
 * ------------------------------------------------------------------------ */

class Session {
  constructor(config) {
    this.config = config;
    this.token = null;
    this.useFieldFilter = true;
  }

  async start({ forceLogin = false } = {}) {
    this.token = await accessToken(this.config, { forceLogin });
  }

  async get(pathOrUrl) {
    const url = pathOrUrl.startsWith("https://") ? pathOrUrl : API_BASE + pathOrUrl;
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(url, { headers: { Authorization: `Bearer ${this.token}` } });
      } catch {
        throw new SpotifyError("Couldn't reach Spotify (api.spotify.com). Check the connection.");
      }
      if (response.ok) return response.json();
      const body = await response.json().catch(() => ({}));
      const message = body?.error?.message || response.statusText;
      if (response.status === 401 && !refreshed) {
        refreshed = true;
        this.token = await accessToken(this.config, { forceRefresh: true });
        continue;
      }
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter : 1;
        if (body?.error?.reason === "QUOTA_EXCEEDED") {
          throw new SpotifyError(`Spotify's request quota is used up for now. Try again in about ${Math.max(1, Math.ceil(wait / 60))} minutes.`, { status: 429 });
        }
        if (attempt >= MAX_RATE_LIMIT_RETRIES) throw new SpotifyError("Spotify keeps asking the sync to slow down. Try again in a minute.", { status: 429 });
        console.log(`  Spotify asked the sync to wait ${wait} s.`);
        await sleep(wait * 1000);
        continue;
      }
      if (response.status === 403 && url.endsWith("/me")) {
        throw new SpotifyError(
          `Spotify denied access (${message}). The app owner needs Spotify Premium, and the account you log in with must be the owner or listed under User Management.`,
          { status: 403 }
        );
      }
      throw new SpotifyError(`Spotify answered ${response.status} (${message}).`, { status: response.status });
    }
  }

  async allPages(pathOrUrl) {
    const items = [];
    for (let next = pathOrUrl; next; ) {
      const page = await this.get(next);
      items.push(...(page.items || []));
      next = page.next;
    }
    return items;
  }

  async playlistItems(playlistId) {
    const base = `/playlists/${encodeURIComponent(playlistId)}/items?limit=100&additional_types=track,episode`;
    if (this.useFieldFilter) {
      try {
        const entries = await this.allPages(`${base}&fields=${encodeURIComponent(ITEM_FIELDS)}`);
        const shaped = entries.every((entry) => entry && ("item" in entry || "track" in entry));
        const real = entries.map((entry) => entry && (entry.item || entry.track)).filter(Boolean);
        if (shaped && (real.length === 0 || real.some((item) => item.uri))) return entries;
      } catch (err) {
        if (!(err instanceof SpotifyError) || err.status !== 400) throw err;
      }
      console.log("  Spotify didn't accept the field filter. Fetching complete responses instead.");
      this.useFieldFilter = false;
    }
    return this.allPages(base);
  }
}

/* ------------------------------------------------------------------------ *
 * The sync
 * ------------------------------------------------------------------------ */

async function readDataset(file) {
  try {
    return parseDataset(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function writeDataset(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, serialize(data), "utf8");
}

const HELP = `Fetches the meetup playlists from Spotify and writes the dataset for the site.

  npm run sync               fetch and write the dataset
  npm run sync -- --full     fetch every playlist again, also the unchanged ones
  npm run sync -- --login    log in to Spotify again
  npm run sync -- --logout   forget the saved Spotify login`;

function missingClientId(config) {
  return `No Spotify Client ID yet. One-time setup:

  1. Open https://developer.spotify.com/dashboard and click Create app (your account needs Spotify Premium).
  2. Enter a name and a description, and add this Redirect URI, exactly: ${config.redirectUri}
  3. Accept the terms and click Save.
  4. Copy the app's Client ID into "clientId" in ${relative(CONFIG_FILE)}.
  5. Run npm run sync again.`;
}

async function main(argv) {
  const flags = new Set(argv);
  if (flags.has("--help") || flags.has("-h")) {
    console.log(HELP);
    return;
  }
  const config = await loadConfig();
  if (flags.has("--logout")) {
    await rm(TOKEN_FILE, { force: true });
    console.log("Forgot the saved Spotify login.");
    return;
  }
  if (!config.clientId) {
    console.error(missingClientId(config));
    process.exitCode = 1;
    return;
  }

  const session = new Session(config);
  await session.start({ forceLogin: flags.has("--login") });
  const me = await session.get("/me");
  console.log(`Logged in to Spotify as ${me.display_name || me.id}.`);

  const previous = await readDataset(config.output);
  const reusable = previous && !previous.demo && !flags.has("--full") ? new Map(previous.meetups.map((m) => [m.id, m])) : new Map();

  const playlists = await session.allPages("/me/playlists?limit=50");
  const chosen = selectMeetupPlaylists(playlists, config.prefix);
  console.log(`Found ${chosen.length} meetup playlists (names starting with "${config.prefix}") among ${playlists.filter(Boolean).length} in your library.`);

  const meetups = [];
  const width = String(chosen.length).length;
  for (const [index, playlist] of chosen.entries()) {
    const label = `  ${String(index + 1).padStart(width)}/${chosen.length}  ${playlist.name}`;
    const old = reusable.get(playlist.id);
    if (old && playlist.snapshot_id && old.snapshotId === playlist.snapshot_id) {
      meetups.push(buildMeetup(playlist, old.tracks, old.lastAdded));
      console.log(`${label}: unchanged`);
      continue;
    }
    try {
      const entries = await session.playlistItems(playlist.id);
      const tracks = entries.map(normalizeEntry).filter(Boolean);
      meetups.push(buildMeetup(playlist, tracks, latestAdded(entries)));
      console.log(`${label}: ${tracks.length} songs`);
    } catch (err) {
      if (err instanceof SpotifyError && (err.status === 403 || err.status === 404)) {
        console.warn(`${label}: Spotify didn't let the sync read the songs (${err.status}). ${old ? "Kept the songs from the last sync." : "Left out."}`);
        if (old) meetups.push(buildMeetup(playlist, old.tracks, old.lastAdded));
        continue;
      }
      throw err;
    }
  }

  const dataset = makeDataset(meetups, { prefix: config.prefix });
  if (previous && !previous.demo && sameContent(previous, dataset)) {
    console.log("\nNothing has changed since the last sync, so the dataset was left as it was.");
    return;
  }
  await writeDataset(config.output, dataset);
  const songs = dataset.meetups.reduce((sum, meetup) => sum + meetup.tracks.length, 0);
  const out = relative(config.output);
  console.log(`\nWrote ${out}: ${dataset.meetups.length} meetups, ${songs} songs.`);
  console.log(`Publish it with:\n  git add ${out}\n  git commit -m "Update meetup data"\n  git push`);
}

const invokedDirectly = Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`\nThe sync stopped: ${err.message}`);
    process.exitCode = 1;
  });
}
