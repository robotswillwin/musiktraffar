import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildMeetup,
  latestAdded,
  makeDataset,
  normalizeEntry,
  parseDataset,
  parseDate,
  pickImages,
  plainText,
  sameContent,
  selectMeetupPlaylists,
  serialize,
} from "./sync.mjs";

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
