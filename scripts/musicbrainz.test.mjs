import { test } from "node:test";
import assert from "node:assert/strict";
import {
  API,
  MusicBrainz,
  MusicBrainzError,
  isCountryCode,
  lookUpArtists,
  parseLinks,
  pickGenres,
  spotifyArtistUrl,
  userAgent,
} from "./musicbrainz.mjs";

/** A stand-in for fetch's Response. */
const reply = (status, body = null, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: async () => body,
  text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
});

/** A client with a fake network and a fake clock: each request takes the next answer. */
function fakeClient(answers) {
  const requests = [];
  const slept = [];
  let clock = 1_000_000;
  const client = new MusicBrainz({
    contact: "https://example.org/contact",
    fetch: async (url, init) => {
      requests.push({ url, headers: init.headers, at: clock });
      const next = answers.shift();
      if (next instanceof Error) throw next;
      if (!next) throw new Error(`Unexpected request: ${url}`);
      return next;
    },
    sleep: async (ms) => {
      slept.push(ms);
      clock += ms;
    },
    now: () => clock,
  });
  return { client, requests, slept };
}

const artistLink = (spotifyId, mbid, country) => ({
  resource: spotifyArtistUrl(spotifyId),
  relations: [{ "target-type": "artist", artist: { id: mbid, ...(country ? { country } : {}) } }],
});

test("isCountryCode keeps countries and drops MusicBrainz's wider areas", () => {
  for (const code of ["SE", "GB", "US", "NE"]) assert.ok(isCountryCode(code), code);
  for (const code of ["XW", "XE", "ZZ", "EU", "QO", "se", "SWE", "", null, undefined, 46]) assert.ok(!isCountryCode(code), String(code));
});

test("parseLinks reads one or many URLs and finds the artist linked to each", () => {
  const many = {
    urls: [
      artistLink("AAA", "mb-a", "SE"),
      { ...artistLink("BBB", "mb-b", "XW"), resource: "https://open.spotify.com/intl-de/artist/BBB" },
      { resource: spotifyArtistUrl("CCC"), relations: [{ "target-type": "release", release: { id: "r1" } }] },
      { resource: "https://example.org/artist/DDD", relations: [{ "target-type": "artist", artist: { id: "mb-d" } }] },
    ],
  };
  assert.deepEqual(
    [...parseLinks(many)],
    [
      ["AAA", { mbid: "mb-a", country: "SE" }],
      ["BBB", { mbid: "mb-b", country: null }],
    ]
  );
  assert.deepEqual([...parseLinks(artistLink("EEE", "mb-e"))], [["EEE", { mbid: "mb-e", country: null }]]);
  assert.equal(parseLinks(null).size, 0);
  assert.equal(parseLinks({}).size, 0);
});

test("pickGenres keeps the most voted tags that are genres", () => {
  const names = new Set(["indie rock", "dream pop", "shoegaze", "pop", "rock"]);
  const tags = [
    { name: "swedish", count: 9 },
    { name: "shoegaze", count: 2 },
    { name: "indie rock", count: 5 },
    { name: "dream pop", count: 5 },
    { name: "pop", count: 1 },
    { name: "rock", count: 0 },
    null,
  ];
  assert.deepEqual(pickGenres(tags, names), ["dream pop", "indie rock", "shoegaze"]);
  assert.deepEqual(pickGenres(tags, names, 5), ["dream pop", "indie rock", "shoegaze", "pop"]);
  assert.deepEqual(pickGenres(undefined, names), []);
});

test("the client says how to reach whoever runs it, and won't start without that", () => {
  assert.equal(userAgent("https://example.org/contact"), "musiktraffar-sync/1.0 ( https://example.org/contact )");
  assert.throws(() => new MusicBrainz({ contact: "" }), /contact/);
  assert.throws(() => new MusicBrainz(), /contact/);
});

test("requests go out at most once a second and carry the User-Agent", async () => {
  const { client, requests, slept } = fakeClient([reply(200, { a: 1 }), reply(200, "rock\npop\n")]);
  assert.deepEqual(await client.get("one?fmt=json"), { a: 1 });
  assert.equal(await client.get("genre/all?fmt=txt", { accept: "text/plain" }), "rock\npop\n");
  assert.equal(requests[0].url, `${API}one?fmt=json`);
  assert.equal(requests[0].headers["User-Agent"], "musiktraffar-sync/1.0 ( https://example.org/contact )");
  assert.equal(requests[0].headers.Accept, "application/json");
  assert.equal(requests[1].headers.Accept, "text/plain");
  assert.ok(requests[1].at - requests[0].at >= 1000);
  assert.deepEqual(slept, [1100]);
});

test("a busy MusicBrainz is asked again after the wait it gives", async () => {
  const { client, requests, slept } = fakeClient([reply(503, null, { "retry-after": "2" }), reply(429), reply(200, { ok: true })]);
  assert.deepEqual(await client.get("x"), { ok: true });
  assert.equal(requests.length, 3);
  assert.deepEqual(slept, [2500, 2000]);
});

test("MusicBrainz errors say what happened", async () => {
  let { client } = fakeClient([reply(404), reply(404)]);
  assert.equal(await client.get("url?resource=x", { missingOk: true }), null);
  await assert.rejects(client.get("artist/x"), (err) => err instanceof MusicBrainzError && err.status === 404);

  ({ client } = fakeClient([new TypeError("fetch failed")]));
  await assert.rejects(client.get("x"), (err) => err instanceof MusicBrainzError && /Couldn't reach MusicBrainz/.test(err.message));

  ({ client } = fakeClient(Array.from({ length: 8 }, () => reply(503))));
  await assert.rejects(client.get("x"), (err) => err instanceof MusicBrainzError && err.status === 503 && /busy/.test(err.message));
});

test("linked looks up 100 Spotify links per request", async () => {
  const ids = Array.from({ length: 150 }, (_, i) => `id${i}`);
  const { client, requests } = fakeClient([reply(200, { urls: [artistLink("id0", "mb0", "SE"), artistLink("id50", "mb50")] }), reply(404)]);
  const found = await client.linked(ids);
  const params = (url) => new URL(url).searchParams;
  assert.equal(requests.length, 2);
  assert.deepEqual(params(requests[0].url).getAll("resource"), ids.slice(0, 100).map(spotifyArtistUrl));
  assert.deepEqual(params(requests[1].url).getAll("resource"), ids.slice(100).map(spotifyArtistUrl));
  assert.equal(params(requests[0].url).get("inc"), "artist-rels");
  assert.deepEqual(
    [...found],
    [
      ["id0", { mbid: "mb0", country: "SE" }],
      ["id50", { mbid: "mb50", country: null }],
    ]
  );
});

test("tags searches for 50 artists at a time", async () => {
  const mbids = Array.from({ length: 60 }, (_, i) => `mb${i}`);
  const { client, requests } = fakeClient([
    reply(200, { artists: [{ id: "mb0", tags: [{ name: "rock", count: 2 }] }, { id: "mb1" }] }),
    reply(200, { artists: [] }),
  ]);
  const tags = await client.tags(mbids);
  const first = new URL(requests[0].url).searchParams;
  assert.equal(requests.length, 2);
  assert.equal(first.get("query"), `arid:(${mbids.slice(0, 50).join(" OR ")})`);
  assert.equal(first.get("limit"), "50");
  assert.equal(new URL(requests[1].url).searchParams.get("limit"), "10");
  assert.deepEqual(tags.get("mb0"), [{ name: "rock", count: 2 }]);
  assert.deepEqual(tags.get("mb1"), []);
});

test("lookUpArtists keeps what the last sync found and looks up the rest", async () => {
  const calls = [];
  const links = new Map([
    ["B", { mbid: "mb-b", country: "GB" }],
    ["C", { mbid: "mb-c", country: null }],
  ]);
  const client = {
    async linked(ids) {
      calls.push(["linked", ids]);
      return new Map([...links].filter(([id]) => ids.includes(id)));
    },
    async genreNames() {
      calls.push(["genreNames"]);
      return new Set(["dream pop", "indie rock"]);
    },
    async tags(mbids) {
      calls.push(["tags", mbids]);
      return new Map([["mb-b", [{ name: "dream pop", count: 3 }, { name: "british", count: 5 }]]]);
    },
  };
  const previous = { A: { mb: "mb-a", country: "SE", genres: ["indie rock"] }, D: { country: "US" }, Z: { mb: "mb-z" } };
  const result = await lookUpArtists(client, ["C", "B", "A", "D", "A", "not an id!"], previous);
  assert.deepEqual(calls, [["linked", ["B", "C", "D"]], ["genreNames"], ["tags", ["mb-b", "mb-c"]]]);
  assert.deepEqual(result, {
    info: { A: { mb: "mb-a", country: "SE", genres: ["indie rock"] }, B: { mb: "mb-b", country: "GB", genres: ["dream pop"] }, C: { mb: "mb-c" } },
    checked: 3,
    found: 2,
  });
  assert.deepEqual(Object.keys(result.info), ["A", "B", "C"]);

  // With --full every artist is looked up again, and one MusicBrainz no longer links is dropped.
  calls.length = 0;
  assert.deepEqual(await lookUpArtists(client, ["A"], previous, { full: true }), { info: {}, checked: 1, found: 0 });
  assert.deepEqual(calls, [["linked", ["A"]]]);
});
