import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allSongsCalls,
  allSongsEntry,
  allSongsUris,
  artistDetails,
  artistIds,
  artistInfoFor,
  buildMeetup,
  chunks,
  findAllSongsPlaylist,
  hasScopes,
  latestAdded,
  makeDataset,
  normalizeEntry,
  parseDataset,
  parseDate,
  pickImages,
  planAllSongs,
  plainText,
  sameContent,
  selectMeetupPlaylists,
  serialize,
  Session,
  SpotifyError,
  updateAllSongs,
} from "./sync.mjs";
import { MusicBrainzError } from "./musicbrainz.mjs";

const track = (overrides = {}) => ({
  type: "track",
  id: "t1",
  uri: "spotify:track:t1",
  name: "Song",
  duration_ms: 200000,
  explicit: false,
  is_local: false,
  external_urls: { spotify: "https://open.spotify.com/track/t1" },
  artists: [{ id: "a1", name: "Artist", external_urls: { spotify: "https://open.spotify.com/artist/a1" } }],
  album: {
    id: "al1",
    name: "Album",
    release_date: "1999-05-01",
    external_urls: { spotify: "https://open.spotify.com/album/al1" },
    images: [
      { url: "https://i.scdn.co/image/640", width: 640, height: 640 },
      { url: "https://i.scdn.co/image/300", width: 300, height: 300 },
      { url: "https://i.scdn.co/image/64", width: 64, height: 64 },
    ],
  },
  ...overrides,
});

test("parseDate reads the usual ways of writing a date", () => {
  const day = (date) => ({ date, precision: "day" });
  assert.deepEqual(parseDate("!Höstmörker 2024-10-12"), day("2024-10-12"));
  assert.deepEqual(parseDate("!Träff 2024.10.12"), day("2024-10-12"));
  assert.deepEqual(parseDate("!Höstmörker 20231028"), day("2023-10-28"));
  assert.deepEqual(parseDate("!Covers 24.09.2022"), day("2022-09-24"));
  assert.deepEqual(parseDate("!Covers 1/2/2024"), day("2024-02-01"));
  assert.deepEqual(parseDate("!Sommarplågor 17 juni 2023"), day("2023-06-17"));
  assert.deepEqual(parseDate("!Fest 15:e juni 2024"), day("2024-06-15"));
  assert.deepEqual(parseDate("!Party October 12, 2024"), day("2024-10-12"));
  assert.deepEqual(parseDate("!Träff 241012"), day("2024-10-12"));
  assert.deepEqual(parseDate("!Träff 24-10-12"), day("2024-10-12"));
  assert.deepEqual(parseDate("!Höst oktober 2024"), { date: "2024-10-01", precision: "month" });
});

test("parseDate leaves numbers that aren't dates alone", () => {
  assert.equal(parseDate("!Julträffen 2023"), null);
  assert.equal(parseDate("!Topp 100"), null);
  assert.equal(parseDate("!Träff 7"), null);
  assert.equal(parseDate("!Fel 2024-02-31"), null);
  assert.equal(parseDate("!Marsch 2024"), null);
  assert.equal(parseDate(""), null);
  assert.equal(parseDate(null), null);
});

test("plainText decodes Spotify's escaped descriptions", () => {
  assert.equal(plainText("Glögg &amp; vinyl hos Klara"), "Glögg & vinyl hos Klara");
  assert.equal(plainText('Se <a href="spotify:playlist:x">listan</a> &#x2F; 2024'), "Se listan / 2024");
  assert.equal(plainText("It&#39;s &quot;fine&quot;"), 'It\'s "fine"');
  assert.equal(plainText(null), "");
});

test("pickImages keeps a small and a medium size", () => {
  assert.deepEqual(pickImages(track().album.images).map((image) => image.w), [64, 300]);
  assert.deepEqual(pickImages([{ url: "https://x/a", width: null }]), [{ url: "https://x/a", w: null }]);
  assert.deepEqual(pickImages(null), []);
});

test("normalizeEntry reads the current item field", () => {
  const out = normalizeEntry({ added_at: "2024-10-12T18:00:00Z", is_local: false, item: track({ explicit: true }) });
  assert.equal(out.name, "Song");
  assert.equal(out.uri, "spotify:track:t1");
  assert.equal(out.explicit, true);
  assert.equal(out.isLocal, undefined);
  assert.deepEqual(out.artists, [{ id: "a1", name: "Artist", url: "https://open.spotify.com/artist/a1" }]);
  assert.equal(out.album.releaseDate, "1999-05-01");
  assert.deepEqual(out.album.images.map((image) => image.w), [64, 300]);
});

test("normalizeEntry falls back to the deprecated track field", () => {
  assert.equal(normalizeEntry({ is_local: false, track: track({ name: "Old shape" }) }).name, "Old shape");
});

test("normalizeEntry skips entries without content", () => {
  assert.equal(normalizeEntry(null), null);
  assert.equal(normalizeEntry({ item: null }), null);
  assert.equal(normalizeEntry({ added_at: "2024-01-01T00:00:00Z" }), null);
});

test("normalizeEntry keeps local files, which have no ids", () => {
  const out = normalizeEntry({
    is_local: true,
    item: { type: "track", id: null, uri: "spotify:local:Band:Home:Demo:120", name: "Demo", duration_ms: 120000, is_local: true, artists: [{ id: null, name: "Band" }], album: { id: null, name: "Home", images: [] } },
  });
  assert.equal(out.isLocal, true);
  assert.equal(out.id, null);
  assert.deepEqual(out.artists, [{ id: null, name: "Band", url: null }]);
  assert.deepEqual(out.album.images, []);
});

test("normalizeEntry handles podcast episodes", () => {
  const out = normalizeEntry({ item: { type: "episode", id: "e1", uri: "spotify:episode:e1", name: "Ep", duration_ms: 1000, show: { id: "s1", name: "Show", images: [] } } });
  assert.equal(out.type, "episode");
  assert.equal(out.show.name, "Show");
  assert.equal(out.artists, undefined);
});

test("selectMeetupPlaylists keeps names that start with the prefix, once each", () => {
  const playlists = [
    { id: "1", name: "!Höst" },
    { id: "2", name: "Bilmusik" },
    { id: "3", name: "Mitt !favoriter" },
    { id: "4", name: " !Med mellanslag" },
    { id: "1", name: "!Höst" },
    null,
    { id: "5", name: null },
  ];
  assert.deepEqual(selectMeetupPlaylists(playlists, "!").map((p) => p.id), ["1", "4"]);
});

test("latestAdded returns the day of the most recently added song", () => {
  const entries = [{ added_at: "2024-10-05T12:00:00Z" }, null, { added_at: "2024-10-12T12:00:00Z" }, { added_at: null }];
  assert.equal(latestAdded(entries), "2024-10-12");
  assert.equal(latestAdded([]), null);
});

test("buildMeetup takes the date from the name, then the description, then the last added song", () => {
  const fromName = buildMeetup({ id: "a", name: "!Höst 2024-10-12", description: "" }, [], "2024-10-20");
  assert.equal(fromName.date, "2024-10-12");
  assert.equal(fromName.dateSource, "name");

  const fromDescription = buildMeetup({ id: "b", name: "!Julträffen", description: "Hos Klara 2023-12-09" }, [], "2023-12-10");
  assert.equal(fromDescription.date, "2023-12-09");
  assert.equal(fromDescription.dateSource, "description");

  const fromAdded = buildMeetup({ id: "c", name: "!Julträffen", description: "" }, [], "2022-12-10");
  assert.equal(fromAdded.date, "2022-12-10");
  assert.equal(fromAdded.dateSource, "added");

  const none = buildMeetup({ id: "d", name: "!Tom" }, [], null);
  assert.equal(none.date, null);
  assert.equal(none.uri, "spotify:playlist:d");
});

test("the dataset is sorted by date and survives a round trip through the file format", () => {
  const meetups = [
    { id: "b", name: "!B", date: "2024-01-01", tracks: [] },
    { id: "c", name: "!C", date: null, tracks: [] },
    { id: "a", name: "!A", date: "2023-01-01", tracks: [] },
  ];
  const data = makeDataset(meetups, { prefix: "!", generatedAt: "2026-01-01T00:00:00.000Z" });
  assert.deepEqual(data.meetups.map((m) => m.id), ["a", "b", "c"]);
  const text = serialize(data);
  assert.match(text, /^\/\/ Generated by scripts\/sync\.mjs/);
  assert.deepEqual(parseDataset(text), data);
  assert.ok(sameContent(parseDataset(text), { ...data, generatedAt: "2027-01-01T00:00:00.000Z" }));
  assert.ok(!sameContent(data, { ...data, meetups: data.meetups.slice(1) }));
  assert.equal(parseDataset("nothing here"), null);
});

test("hasScopes checks that every needed scope was granted", () => {
  assert.ok(hasScopes("playlist-read-private playlist-modify-public", ["playlist-modify-public"]));
  assert.ok(!hasScopes("playlist-read-private playlist-read-collaborative", ["playlist-read-private", "playlist-modify-public"]));
  assert.ok(!hasScopes("", ["playlist-read-private"]));
  assert.ok(hasScopes(undefined, []));
});

test("allSongsUris lists each song once, where it was first played, newest meetup first", () => {
  const t = (id) => ({ type: "track", uri: `spotify:track:${id}` });
  const meetups = [
    { id: "b", name: "!B", date: "2024-01-01", tracks: [t("3"), t("1"), t("4")] },
    { id: "a", name: "!A", date: "2023-01-01", tracks: [t("1"), t("2"), t("2")] },
    {
      id: "c",
      name: "!C",
      date: "2025-01-01",
      tracks: [t("5"), { type: "track", uri: "spotify:local:Band:Home:Demo:120", isLocal: true }, { type: "track", uri: null }, t("4")],
    },
  ];
  assert.deepEqual(allSongsUris(meetups), ["spotify:track:5", "spotify:track:3", "spotify:track:4", "spotify:track:1", "spotify:track:2"]);
  assert.deepEqual(allSongsUris([]), []);
});

test("planAllSongs adds new songs on top and rewrites the list for anything else", () => {
  assert.deepEqual(planAllSongs(["a", "b"], ["a", "b"]), { kind: "same", uris: [] });
  assert.deepEqual(planAllSongs([], []), { kind: "same", uris: [] });
  assert.deepEqual(planAllSongs(["a", "b"], ["x", "y", "a", "b"]), { kind: "prepend", uris: ["x", "y"] });
  assert.deepEqual(planAllSongs([], ["a"]), { kind: "prepend", uris: ["a"] });
  assert.deepEqual(planAllSongs(["a", "b"], ["b", "a"]), { kind: "replace", uris: ["b", "a"] });
  assert.deepEqual(planAllSongs(["a", "b"], ["a", "b", "c"]), { kind: "replace", uris: ["a", "b", "c"] });
  assert.deepEqual(planAllSongs(["a", "b", "c"], ["a", "b"]), { kind: "replace", uris: ["a", "b"] });
  assert.deepEqual(planAllSongs(["a"], []), { kind: "replace", uris: [] });
});

test("chunks splits a list into parts of 100", () => {
  assert.deepEqual(chunks(Array.from({ length: 250 }, (_, i) => i)).map((part) => part.length), [100, 100, 50]);
  assert.deepEqual(chunks([]), []);
});

test("allSongsCalls stays within 100 songs per call", () => {
  const uris = Array.from({ length: 230 }, (_, i) => `spotify:track:${i}`);
  const shape = (calls) => calls.map((call) => [call.method, call.body.uris.length, call.body.position]);
  assert.deepEqual(shape(allSongsCalls({ kind: "prepend", uris })), [["POST", 100, 0], ["POST", 100, 100], ["POST", 30, 200]]);
  assert.deepEqual(shape(allSongsCalls({ kind: "replace", uris })), [["PUT", 100, undefined], ["POST", 100, undefined], ["POST", 30, undefined]]);
  assert.deepEqual(allSongsCalls({ kind: "replace", uris: [] }), [{ method: "PUT", body: { uris: [] } }]);
  assert.deepEqual(allSongsCalls({ kind: "same", uris: [] }), []);
});

test("carrying out the calls leaves the playlist with exactly the wanted songs", () => {
  // Spotify's documented behaviour: PUT replaces, POST inserts at the position or appends without one.
  const apply = (list, calls) => {
    let out = list.slice();
    for (const { method, body } of calls) {
      if (method === "PUT") out = body.uris.slice();
      else if (body.position === undefined) out.push(...body.uris);
      else out.splice(body.position, 0, ...body.uris);
    }
    return out;
  };
  const songs = (from, n) => Array.from({ length: n }, (_, i) => `spotify:track:s${from + i}`);
  const cases = [
    [[], songs(0, 358)],
    [songs(0, 358), [...songs(1000, 35), ...songs(0, 358)]],
    [songs(0, 50), [...songs(1000, 230), ...songs(0, 50)]],
    [songs(0, 358), songs(0, 357)],
    [songs(0, 120), songs(0, 120).reverse()],
    [songs(0, 10), []],
  ];
  for (const [current, wanted] of cases) {
    assert.deepEqual(apply(current, allSongsCalls(planAllSongs(current, wanted))), wanted);
  }
});

test("findAllSongsPlaylist prefers the playlist from the last sync and only takes the user's own", () => {
  const name = "Musikträffar – alla låtar";
  const playlists = [
    { id: "x", name, owner: { id: "someone" } },
    { id: "y", name, owner: { id: "me" } },
    { id: "z", name: "Omdöpt", owner: { id: "me" } },
    null,
  ];
  assert.equal(findAllSongsPlaylist(playlists, { userId: "me", previousId: "z", name }).id, "z");
  assert.equal(findAllSongsPlaylist(playlists, { userId: "me", previousId: "gone", name }).id, "y");
  assert.equal(findAllSongsPlaylist(playlists, { userId: "me", name: "Annat" }), null);
  assert.equal(findAllSongsPlaylist(playlists, { userId: "you", name }), null);
});

test("the dataset carries the all-songs playlist, and a change to it counts as new content", () => {
  const entry = allSongsEntry(
    { id: "p1", name: "Alla", uri: "spotify:playlist:p1", public: true, external_urls: { spotify: "https://open.spotify.com/playlist/p1" } },
    3
  );
  assert.deepEqual(entry, { id: "p1", name: "Alla", url: "https://open.spotify.com/playlist/p1", uri: "spotify:playlist:p1", public: true, tracks: 3 });
  const meetups = [{ id: "a", name: "!A", date: "2023-01-01", tracks: [] }];
  const data = makeDataset(meetups, { generatedAt: "2026-01-01T00:00:00.000Z", allSongs: entry });
  assert.deepEqual(Object.keys(data), ["version", "generatedAt", "prefix", "allSongs", "meetups"]);
  assert.deepEqual(parseDataset(serialize(data)), data);
  assert.ok(!sameContent(data, { ...data, allSongs: { ...entry, tracks: 4 } }));
  assert.ok(!sameContent(data, makeDataset(meetups, { generatedAt: data.generatedAt })));
});

test("Session.request sends JSON bodies and reads Spotify's replies", async (t) => {
  const calls = [];
  const replies = [];
  const realFetch = globalThis.fetch;
  const realLog = console.log;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return replies.shift();
  };
  console.log = () => {};
  t.after(() => {
    globalThis.fetch = realFetch;
    console.log = realLog;
  });
  const json = (status, data, headers = {}) => new Response(JSON.stringify(data), { status, headers });
  const session = new Session({});
  session.token = "token";

  replies.push(json(201, { snapshot_id: "s1" }));
  assert.deepEqual(await session.request("POST", "/playlists/p/items", { uris: ["spotify:track:a"], position: 0 }), { snapshot_id: "s1" });
  assert.equal(calls[0].url, "https://api.spotify.com/v1/playlists/p/items");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer token");
  assert.equal(calls[0].init.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(calls[0].init.body), { uris: ["spotify:track:a"], position: 0 });

  replies.push(json(200, { id: "me" }));
  assert.deepEqual(await session.get("/me"), { id: "me" });
  assert.equal(calls[1].init.method, "GET");
  assert.equal(calls[1].init.body, undefined);
  assert.equal(calls[1].init.headers["Content-Type"], undefined);

  replies.push(new Response(null, { status: 204 }));
  assert.deepEqual(await session.request("PUT", "/playlists/p/items", { uris: [] }), {});

  replies.push(json(429, {}, { "retry-after": "0" }), json(200, { ok: true }));
  assert.deepEqual(await session.request("PUT", "/playlists/p/items", { uris: [] }), { ok: true });

  replies.push(json(403, { error: { status: 403, message: "Forbidden" } }));
  await assert.rejects(session.request("POST", "/me/playlists", { name: "x" }), (err) => err instanceof SpotifyError && err.status === 403 && /Forbidden/.test(err.message));
});

test("updateAllSongs creates the playlist, then only adds new songs on top", async (t) => {
  const realLog = console.log;
  console.log = () => {};
  t.after(() => {
    console.log = realLog;
  });
  const track = (id) => ({ type: "track", uri: `spotify:track:${id}` });
  const meetups = [
    { id: "a", name: "!A", date: "2023-01-01", tracks: [track("1"), track("2")] },
    { id: "b", name: "!B", date: "2024-01-01", tracks: [track("3")] },
  ];
  const config = { allSongsName: "Alla låtar" };
  const playlist = { id: "p1", name: "Alla låtar", uri: "spotify:playlist:p1", public: true, external_urls: { spotify: "https://open.spotify.com/playlist/p1" } };
  // A stand-in for Spotify that keeps one playlist in memory and follows the documented rules.
  let items = [];
  const calls = [];
  const session = {
    async request(method, path, body) {
      calls.push([method, path, body]);
      if (method === "POST" && path === "/me/playlists") return playlist;
      if (method === "PUT") items = body.uris.slice();
      else if (body.position === undefined) items.push(...body.uris);
      else items.splice(body.position, 0, ...body.uris);
      return { snapshot_id: "s" };
    },
    async playlistItems() {
      return items.map((uri) => ({ item: { uri } }));
    },
  };

  const created = await updateAllSongs(session, config, null, meetups, null);
  assert.deepEqual(calls[0], ["POST", "/me/playlists", { name: "Alla låtar", description: "Alla låtar från musikträffarna, med den senaste träffen först.", public: true }]);
  assert.deepEqual(items, ["spotify:track:3", "spotify:track:1", "spotify:track:2"]);
  assert.deepEqual(created, allSongsEntry(playlist, 3));

  calls.length = 0;
  assert.equal((await updateAllSongs(session, config, playlist, meetups, null)).tracks, 3);
  assert.deepEqual(calls, []);

  const later = [...meetups, { id: "c", name: "!C", date: "2025-01-01", tracks: [track("4"), track("1")] }];
  await updateAllSongs(session, config, playlist, later, null);
  assert.deepEqual(calls, [["POST", "/playlists/p1/items", { uris: ["spotify:track:4"], position: 0 }]]);
  assert.deepEqual(items, ["spotify:track:4", "spotify:track:3", "spotify:track:1", "spotify:track:2"]);
});

test("updateAllSongs keeps the last known playlist when Spotify refuses a change", async (t) => {
  const realLog = console.log;
  const realWarn = console.warn;
  console.log = () => {};
  console.warn = () => {};
  t.after(() => {
    console.log = realLog;
    console.warn = realWarn;
  });
  const previous = { allSongs: { id: "p1", name: "Alla låtar", url: "https://open.spotify.com/playlist/p1", uri: "spotify:playlist:p1", public: true, tracks: 2 } };
  const session = {
    async request() {
      throw new SpotifyError("Spotify answered 403 (Forbidden).", { status: 403 });
    },
    async playlistItems() {
      return [];
    },
  };
  const meetups = [{ id: "a", name: "!A", date: "2023-01-01", tracks: [{ type: "track", uri: "spotify:track:1" }] }];
  const config = { allSongsName: "Alla låtar" };
  assert.deepEqual(await updateAllSongs(session, config, { id: "p1", name: "Alla låtar" }, meetups, previous), previous.allSongs);
  assert.equal(await updateAllSongs(session, config, null, meetups, previous), null);
});

test("artistIds lists each Spotify artist once, and none for local files", () => {
  const meetups = [
    { tracks: [{ artists: [{ id: "b", name: "B" }, { id: "a", name: "A" }] }, { isLocal: true, artists: [{ id: null, name: "X" }] }] },
    { tracks: [{ artists: [{ id: "a", name: "A" }, { name: "No id" }] }, null, { type: "episode" }] },
  ];
  assert.deepEqual(artistIds(meetups), ["a", "b"]);
  assert.deepEqual(artistIds(undefined), []);
});

test("the dataset carries the artists' details, and a change to them counts as new content", () => {
  const meetups = [{ id: "a", name: "!A", date: "2023-01-01", tracks: [] }];
  const artistInfo = { b: { mb: "mb-b", country: "SE", genres: ["pop"] } };
  const data = makeDataset(meetups, { generatedAt: "2026-01-01T00:00:00.000Z", artistInfo });
  assert.deepEqual(Object.keys(data), ["version", "generatedAt", "prefix", "meetups", "artistInfo"]);
  assert.deepEqual(parseDataset(serialize(data)), data);
  assert.ok(!sameContent(data, makeDataset(meetups, { generatedAt: data.generatedAt })));
  assert.ok(!sameContent(data, { ...data, artistInfo: { b: { ...artistInfo.b, genres: ["rock"] } } }));
  assert.ok(sameContent(data, { ...data, generatedAt: "2026-02-01T00:00:00.000Z" }));
  assert.deepEqual(Object.keys(makeDataset(meetups, { artistInfo: {} })), ["version", "generatedAt", "prefix", "meetups"]);
  assert.deepEqual(artistInfoFor({ a: { mb: "1" }, b: { mb: "2" } }, ["b", "c"]), { b: { mb: "2" } });
  assert.equal(artistInfoFor({ a: { mb: "1" } }, ["c"]), null);
  assert.equal(artistInfoFor(null, ["a"]), null);
});

test("artistDetails looks up the artists, and keeps the last details when MusicBrainz fails", async (t) => {
  const realLog = console.log;
  const realWarn = console.warn;
  console.log = () => {};
  console.warn = () => {};
  t.after(() => {
    console.log = realLog;
    console.warn = realWarn;
  });
  const meetups = [{ id: "m", name: "!M", tracks: [{ artists: [{ id: "a", name: "A" }, { id: "b", name: "B" }] }] }];
  const previous = { artistInfo: { a: { mb: "mb-a", country: "SE" }, gone: { mb: "mb-gone" } } };
  const on = { musicbrainzContact: "https://example.org/contact" };

  assert.equal(await artistDetails({ musicbrainzContact: "" }, meetups, previous, false), null);

  const client = {
    async linked(ids) {
      return new Map(ids.includes("b") ? [["b", { mbid: "mb-b", country: "GB" }]] : []);
    },
    async genreNames() {
      return new Set(["pop"]);
    },
    async tags() {
      return new Map([["mb-b", [{ name: "pop", count: 1 }]]]);
    },
  };
  assert.deepEqual(await artistDetails(on, meetups, previous, false, { client }), {
    a: { mb: "mb-a", country: "SE" },
    b: { mb: "mb-b", country: "GB", genres: ["pop"] },
  });

  const down = {
    async linked() {
      throw new MusicBrainzError("Couldn't reach MusicBrainz (musicbrainz.org). Check the connection.");
    },
  };
  assert.deepEqual(await artistDetails(on, meetups, previous, false, { client: down }), { a: { mb: "mb-a", country: "SE" } });
  assert.equal(await artistDetails(on, meetups, null, false, { client: down }), null);

  const broken = {
    async linked() {
      throw new TypeError("boom");
    },
  };
  await assert.rejects(artistDetails(on, meetups, previous, false, { client: broken }), /boom/);
});
