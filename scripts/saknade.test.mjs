import { test } from "node:test";
import assert from "node:assert/strict";
import { byArtist, findUnplayed, reportHtml, songKey, titleKey, unplayedUris, updateUnplayedPlaylist } from "./saknade.mjs";
import { SpotifyError, makeConfig } from "./sync.mjs";

const artist = (name, id = `id-${name}`) => ({ id, name, url: null });
const track = (name, artists, overrides = {}) => {
  const id = overrides.id || "x";
  return {
    type: "track",
    id,
    uri: `spotify:track:${id}`,
    name,
    url: `https://open.spotify.com/track/${id}`,
    durationMs: 200000,
    artists,
    album: { id: `album-${id}`, name: "Albumet", url: null, releaseDate: "2019-05-01", images: [{ url: "https://i.scdn.co/image/small", w: 64 }, { url: "https://i.scdn.co/image/big", w: 300 }] },
    ...overrides,
  };
};

function silence(t) {
  const { log, warn } = console;
  console.log = () => {};
  console.warn = () => {};
  t.after(() => {
    console.log = log;
    console.warn = warn;
  });
}

test("titleKey ignores release notes and credits, but keeps live versions and remixes apart", () => {
  const same = [
    "Hey Jude",
    "Hey Jude - Remastered 2015",
    "Hey Jude - 2015 Remaster",
    "Hey Jude (Remastered)",
    "Hey Jude - Single Version",
    "Hey Jude - Radio Edit",
    "Hey Jude [Mono / Remastered]",
    "Hey Jude (feat. Billy Preston)",
    "Hey Jude (with Billy Preston) - Remastered 2009",
    "HEY JUDE!",
    "Hey Jüde",
  ];
  for (const title of same) assert.equal(titleKey(title), "heyjude", title);
  const other = ["Hey Jude - Live", "Hey Jude (Live at Wembley)", "Hey Jude - Remix", "Hey Jude (Acoustic)", "Hey Jude - Extended Mix", "Hey Jude - Live - 2011 Remaster"];
  for (const title of other) assert.notEqual(titleKey(title), "heyjude", title);
  assert.equal(titleKey("Hi-Fi"), "hifi");
  assert.equal(titleKey("(Remastered)"), "remastered");
});

test("songKey is the first artist and the title", () => {
  assert.equal(songKey(track("Hey Jude - Remastered 2015", [artist("The Beatles")])), "thebeatles|heyjude");
  assert.equal(songKey({ name: "Utan artist", artists: [] }), "|utanartist");
});

test("findUnplayed lists each song not played yet once, in artist order, with the playlists it's on", () => {
  const beatles = artist("The Beatles");
  const bowie = artist("David Bowie");
  const meetups = [
    { name: "!Musikträff 01", tracks: [track("Hey Jude - Remastered 2015", [beatles], { id: "a1" }), track("Under Pressure", [artist("Queen"), bowie], { id: "q1" })] },
    { name: "!Musikträff 02", tracks: [{ type: "episode", uri: "spotify:episode:e1", name: "Ett avsnitt" }] },
  ];
  const work = [
    {
      id: "w1",
      name: "+Höst",
      url: "https://open.spotify.com/playlist/w1",
      tracks: [
        track("Hey Jude - Remastered 2015", [beatles], { id: "a1" }), // The same track as at the meetup: played.
        track("Hey Jude", [beatles], { id: "a2" }), // The same song from another release: played.
        track("Hey Jude - Live", [beatles], { id: "a3" }), // A live version: another song.
        track("Starman", [bowie], { id: "b1" }), // Bowie has been played, with Queen.
        track("Dancing Queen", [artist("ABBA")], { id: "c1" }), // ABBA never has.
        { type: "episode", uri: "spotify:episode:e2", name: "Ett annat avsnitt" },
        track("Lokal låt", [{ id: null, name: "Bandet", url: null }], { id: "l1", uri: "spotify:local:Bandet::Lokal+l%C3%A5t:200", url: null, isLocal: true }),
      ],
    },
    {
      id: "w2",
      name: "+Vinter",
      url: null,
      tracks: [track("Dancing Queen", [artist("ABBA")], { id: "c1" }), track("Gå upp och pröva dina vingar", [artist("Östen med Resten")], { id: "d1" }), null],
    },
  ];
  const result = findUnplayed(work, meetups);
  assert.equal(result.total, 6);
  assert.equal(result.episodes, 1);
  assert.deepEqual(
    result.songs.map((song) => [song.artists[0].name, song.name, song.newArtist, song.lists.join(" ")]),
    [
      ["ABBA", "Dancing Queen", true, "+Höst +Vinter"],
      ["Bandet", "Lokal låt", true, "+Höst"],
      ["David Bowie", "Starman", false, "+Höst"],
      ["The Beatles", "Hey Jude - Live", false, "+Höst"],
      ["Östen med Resten", "Gå upp och pröva dina vingar", true, "+Vinter"],
    ]
  );
  assert.deepEqual(result.lists, [
    { id: "w1", name: "+Höst", url: "https://open.spotify.com/playlist/w1", songs: 5, unplayed: 4 },
    { id: "w2", name: "+Vinter", url: null, songs: 2, unplayed: 2 },
  ]);
  assert.deepEqual(unplayedUris(result.songs), ["spotify:track:c1", "spotify:track:b1", "spotify:track:a3", "spotify:track:d1"]);
  assert.deepEqual(
    byArtist(result.songs).map((group) => `${group.name}${group.isNew ? " (ny)" : ""}: ${group.songs.length}`),
    ["ABBA (ny): 1", "Bandet (ny): 1", "David Bowie: 1", "The Beatles: 1", "Östen med Resten (ny): 1"]
  );
});

test("reportHtml escapes what comes from Spotify and links only to Spotify", () => {
  const result = findUnplayed(
    [
      {
        id: "w",
        name: "+<b>Lista</b>",
        url: "javascript:alert(1)",
        tracks: [track("<script>alert(1)</script>", [artist("Ny & Okänd")], { id: "x1", url: "javascript:alert(2)" }), track("Vanlig", [artist("Känd")], { id: "x2" })],
      },
    ],
    [{ name: "!Träff", tracks: [track("Annan", [artist("Känd")], { id: "y1" })] }]
  );
  const playlist = { name: "Ännu inte spelade", external_urls: { spotify: "https://open.spotify.com/playlist/p1" } };
  const html = reportHtml(result, { meetups: 1, generatedAt: new Date("2026-12-16T09:12:00"), playlist });
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(html.includes("+&lt;b&gt;Lista&lt;/b&gt;"));
  assert.ok(html.includes("Ny &amp; Okänd"));
  assert.match(html, /2 låtar av 2 på din plus-lista har inte spelats på någon musikträff än\. De är av 2 artister\. 1 av dem har aldrig varit med på en träff och är märkt Ny\./);
  assert.match(html, /Jämfört med 1 musikträff\./);
  assert.ok(html.includes('href="https://open.spotify.com/playlist/p1"'));
  assert.ok(html.includes('href="https://open.spotify.com/track/x2"'));
  assert.equal((html.match(/class="new"/g) || []).length, 1);
  assert.ok(html.includes('id="only-new"'));

  const played = track("Annan", [artist("Känd")], { id: "y1" });
  const none = reportHtml(findUnplayed([{ name: "+A", tracks: [played] }], [{ tracks: [played] }]), { meetups: 1 });
  assert.match(none, /Alla låtar på din plus-lista har spelats på någon musikträff\./);
  assert.ok(!none.includes('id="only-new"'));
});

test("updateUnplayedPlaylist creates a private playlist, then keeps it to exactly the songs", async (t) => {
  silence(t);
  const playlist = { id: "p1", name: "Ännu inte spelade", external_urls: { spotify: "https://open.spotify.com/playlist/p1" } };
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
  const name = "Ännu inte spelade";
  const uris = Array.from({ length: 150 }, (_, i) => `spotify:track:t${i}`);

  assert.equal(await updateUnplayedPlaylist(session, { name, found: null, uris }), playlist);
  assert.deepEqual(calls[0], ["POST", "/me/playlists", { name, description: "Låtar från plus-listorna som inte har spelats på någon musikträff än.", public: false }]);
  assert.deepEqual(items, uris);

  calls.length = 0;
  await updateUnplayedPlaylist(session, { name, found: playlist, uris });
  assert.deepEqual(calls, []);

  const fewer = uris.slice(10); // Ten of the songs were played at a meetup.
  await updateUnplayedPlaylist(session, { name, found: playlist, uris: fewer });
  assert.deepEqual(items, fewer);

  await updateUnplayedPlaylist(session, { name, found: playlist, uris: [] });
  assert.deepEqual(items, []);
});

test("updateUnplayedPlaylist returns null when Spotify refuses", async (t) => {
  silence(t);
  const session = {
    async request() {
      throw new SpotifyError("Spotify answered 403 (Forbidden).", { status: 403 });
    },
    async playlistItems() {
      return [];
    },
  };
  assert.equal(await updateUnplayedPlaylist(session, { name: "Ännu inte spelade", found: null, uris: ["spotify:track:a"] }), null);
});

test("makeConfig reads the work prefix and the playlist, checks them, and asks for one login for both commands", () => {
  const env = {};
  const plain = makeConfig({ clientId: "abc" }, env);
  assert.equal(plain.workPrefix, "+");
  assert.equal(plain.unplayedName, "");
  assert.deepEqual(plain.scopes, ["playlist-read-private", "playlist-read-collaborative"]);

  const both = makeConfig({ clientId: "abc", allSongsPlaylist: "Alla låtar", unplayedPlaylist: " Ännu inte spelade " }, env);
  assert.equal(both.unplayedName, "Ännu inte spelade");
  assert.deepEqual(both.scopes, ["playlist-read-private", "playlist-read-collaborative", "playlist-modify-public", "playlist-modify-private"]);

  assert.throws(() => makeConfig({ workPrefix: "!" }, env), /can't start the same way/);
  assert.throws(() => makeConfig({ prefix: "!!", workPrefix: "!" }, env), /can't start the same way/);
  assert.throws(() => makeConfig({ unplayedPlaylist: "+Ännu inte spelade" }, env), /can't start with "\+"/);
  assert.throws(() => makeConfig({ unplayedPlaylist: "!Ännu inte spelade" }, env), /can't start with "!"/);
});
