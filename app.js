/*
 * Musikträffar: a static site that shows the songs from our music meetups.
 * Reads window.MUSIKTRAFFAR_DATA (data/musiktraffar.js, written by scripts/sync.mjs) and
 * window.MUSIKTRAFFAR_CONFIG (config.js). No build step and no dependencies.
 */
(() => {
  "use strict";

  const CONFIG = Object.assign(
    { language: "sv", appleMusicLinks: true, appleMusicStorefront: "se", songkickLinks: true, spotifyLogo: "" },
    window.MUSIKTRAFFAR_CONFIG || {}
  );
  const DATA = window.MUSIKTRAFFAR_DATA || null;
  const DEMO = Boolean(DATA && DATA.demo);
  const SITE = "Musikträffar";
  const LANGUAGE_KEY = "musiktraffar:language";
  const IFRAME_API = "https://open.spotify.com/embed/iframe-api/v1";
  const PLAYER_HEIGHT = 152;
  const HERO_TRACKS = 5;
  const SONGS_PER_PAGE = 50;
  const UNKNOWN_YEAR = "okant"; // The address of the page for songs without a release year.
  const TOP_ROWS = 10; // Rows in each list on the statistics page.

  /* ---------------------------------------------------------------------- *
   * Words
   * ---------------------------------------------------------------------- */

  const STRINGS = {
    sv: {
      locale: "sv-SE",
      other: "en",
      switchLanguage: "In English",
      skip: "Hoppa till innehållet",
      homeLink: "Musikträffar, till startsidan",
      mainNav: "Huvudmeny",
      tabs: { home: "Träffar", artists: "Artister", stats: "Statistik", search: "Sök" },
      searchLabel: "Sök",
      searchPlaceholder: "Sök låt, artist, album eller träff",
      searchShort: "Sök",
      songs: (n) => `${n} ${n === 1 ? "låt" : "låtar"}`,
      artistsN: (n) => `${n} ${n === 1 ? "artist" : "artister"}`,
      albumsN: (n) => `${n} album`,
      meetupsN: (n) => `${n} ${n === 1 ? "träff" : "träffar"}`,
      meetupWord: "Träff",
      latestNo: (n) => `Träff ${n}, den senaste`,
      summary: (meetups, since, songs, artists) => `${meetups} sedan ${since}, med ${songs} av ${artists}.`,
      allMeetups: "Alla träffar",
      undated: "Utan datum",
      playList: "Spela listan",
      pauseList: "Pausa listan",
      listenOnSpotify: "Lyssna på Spotify",
      concertsOnSongkick: "Sök konserter på Songkick",
      allSongsText: (songs) => `Alla ${songs} finns i en spellista. Spara den i Spotify så kommer nya låtar med efter varje träff.`,
      playAllSongs: "Spela alla låtar",
      pauseAllSongs: "Pausa alla låtar",
      openInSpotify: "Öppna i Spotify",
      showAll: (n) => `Visa alla ${n} låtar`,
      duration: (h, m) => (h ? `${h} tim ${m} min` : `${m} min`),
      dateFromAdded: "Datumet är dagen då den senaste låten lades till.",
      emptyMeetup: "Inga låtar i listan än.",
      previous: "Förra träffen",
      next: "Nästa träff",
      moreMeetups: "Fler träffar",
      play: (title) => `Spela ${title}`,
      pause: (title) => `Pausa ${title}`,
      openOnSpotify: (title) => `Öppna ${title} i Spotify`,
      findOnApple: (title) => `Sök efter ${title} i Apple Music`,
      explicit: "Explicit innehåll",
      localFile: "Lokal fil, finns inte på Spotify",
      episodeOf: (show) => `Avsnitt av ${show}`,
      at: "på",
      artistsTitle: "Artister",
      artistsIntro: (artists, meetups) => `${artists} från ${meetups}.`,
      artistsByYearTitle: "Artister efter utgivningsår",
      artistsByYearNote: "En artist med låtar från flera år står under vart och ett av dem. Året kommer från albumet på Spotify.",
      orderLabel: "Sortera artisterna",
      orderName: "A–Ö",
      orderYear: "Utgivningsår",
      albumsIntro: (albums, meetups) => `${albums} från ${meetups}.`,
      viewLabel: "Visa som",
      viewList: "Lista",
      viewAlbums: "Album",
      letters: "Hoppa till bokstav",
      yearJump: "Hoppa till år",
      songsAt: (songs, meetups) => `${songs} på ${meetups}.`,
      yearsTitle: "Utgivningsår",
      yearsIntro: (songs, from, to) => (from === to ? `${songs}, utgivna ${from}.` : `${songs}, utgivna mellan ${from} och ${to}.`),
      yearsNote: "Året kommer från albumet på Spotify. Nyutgåvor och samlingar kan ha ett senare år än låten.",
      decade: (start) => `${start}-talet`,
      unknownYear: "Okänt år",
      allYears: "Alla år",
      yearTitle: (year) => `Utgivningsår ${year}`,
      yearSongs: (songs, year, meetups) => `${songs} som kom ut ${year}, på ${meetups}.`,
      unknownYearSongs: (songs, meetups) => `${songs} utan utgivningsår, på ${meetups}.`,
      earlierYear: "Tidigare år",
      laterYear: "Senare år",
      moreYears: "Fler år",
      searchTitle: "Sök",
      searchHint: (songs, artists, meetups) => `Sök bland ${songs}, ${artists} och ${meetups}.`,
      searchNone: (q) => `Inget hittades för ”${q}”.`,
      searchNoneHelp: "Prova ett kortare ord eller en annan stavning.",
      searchStatus: (songs, artists, meetups) => `${songs}, ${artists} och ${meetups}.`,
      resultArtists: "Artister",
      resultMeetups: "Träffar",
      resultSongs: "Låtar",
      moreSongs: "Visa fler låtar",
      inNumbers: "Musikträffarna i siffror",
      statMeetups: (n) => (n === 1 ? "träff" : "träffar"),
      statSongs: (n) => (n === 1 ? "låt" : "låtar"),
      statHours: (n) => (n === 1 ? "timme musik" : "timmar musik"),
      statMinutes: (n) => (n === 1 ? "minut musik" : "minuter musik"),
      statArtists: (n) => (n === 1 ? "artist" : "artister"),
      statCountries: (n) => (n === 1 ? "land" : "länder"),
      statGenres: (n) => (n === 1 ? "genre" : "genrer"),
      statsTitle: "Statistik",
      genresTitle: "Genrer",
      genresIntro: (n) => (n === 1 ? "Låtarna hör till en genre." : `Låtarna hör till ${n} olika genrer.`),
      genresNote: (known, total) =>
        `Genrerna kommer från MusicBrainz och är kända för ${known} av ${total} artister. En låt räknas i varje genre som dess artister har.`,
      genresUnknown: (n, total) => `Genren är okänd för ${n} av ${total} låtar.`,
      allGenres: (n) => `Alla ${n} genrer`,
      allGenresShort: "Alla genrer",
      countriesTitle: "Länder",
      countriesIntro: (n) => (n === 1 ? "Artisterna kommer från minst ett land." : `Artisterna kommer från minst ${n} länder.`),
      countriesNote: (known, total) =>
        `Länderna kommer från MusicBrainz och är kända för ${known} av ${total} artister. En låt med artister från flera länder räknas i varje land.`,
      countriesUnknown: (n, total) => `Landet är okänt för ${n} av ${total} låtar.`,
      allCountries: (n) => `Alla ${n} länder`,
      allCountriesShort: "Alla länder",
      groupMeta: (songs, artists, meetups) => `${songs} av ${artists}, på ${meetups}.`,
      artistsHeading: "Artister",
      fromCountry: (link) => `Från ${link}.`,
      yearSpan: (from, to) => (from === to ? from : `${from}–${to}`),
      topArtistsTitle: "Flest låtar",
      repeatsTitle: "Spelade igen",
      repeatsNote: "Samma låt av samma artist, vald på mer än en träff.",
      recordsTitle: "Rekord",
      longest: "Längsta låten",
      shortest: "Kortaste låten",
      oldest: (year) => `Äldsta låten, från ${year}`,
      newest: (year) => `Nyaste låten, från ${year}`,
      noDataTitle: "Inga träffar än",
      noData: "Det finns ingen data än. Kör <code>npm run sync</code> på datorn och lägg upp <code>data/musiktraffar.js</code>.",
      noMeetups: (prefix) => `Den senaste synken hittade inga spellistor vars namn börjar med ”${prefix}”.`,
      notFoundTitle: "Sidan finns inte",
      notFound: "Länken kan vara gammal, eller så har träffen bytt namn eller tagits bort i Spotify.",
      toHome: "Till alla träffar",
      demo: "Det här är påhittad exempeldata. Kör <code>npm run sync</code> för att visa era riktiga träffar.",
      playerTitle: "Spotifys spelare",
      closePlayer: "Stäng spelaren",
      demoNoPlay: "Exempeldatan går inte att spela. Kör npm run sync för att hämta era riktiga låtar.",
      localNoPlay: "Låten är en lokal fil och finns inte på Spotify.",
      playerFailed: "Spotifys spelare gick inte att ladda. Öppna låten i Spotify i stället.",
      pressPlay: "Tryck på spela i Spotifys spelare.",
      credit: "Låtar, omslag och uppspelning kommer från Spotify.",
      creditInfo: (source, license) => `Genrer och länder kommer från ${source}. Genrerna är licensierade under ${license}.`,
      updated: (date) => `Uppdaterad ${date}.`,
    },
    en: {
      locale: "en-GB",
      other: "sv",
      switchLanguage: "På svenska",
      skip: "Skip to content",
      homeLink: "Musikträffar, home",
      mainNav: "Main menu",
      tabs: { home: "Meetups", artists: "Artists", stats: "Stats", search: "Search" },
      searchLabel: "Search",
      searchPlaceholder: "Search songs, artists, albums or meetups",
      searchShort: "Search",
      songs: (n) => `${n} ${n === 1 ? "song" : "songs"}`,
      artistsN: (n) => `${n} ${n === 1 ? "artist" : "artists"}`,
      albumsN: (n) => `${n} ${n === 1 ? "album" : "albums"}`,
      meetupsN: (n) => `${n} ${n === 1 ? "meetup" : "meetups"}`,
      meetupWord: "Meetup",
      latestNo: (n) => `Meetup ${n}, the latest`,
      summary: (meetups, since, songs, artists) => `${meetups} since ${since}, with ${songs} by ${artists}.`,
      allMeetups: "All meetups",
      undated: "No date",
      playList: "Play the list",
      pauseList: "Pause the list",
      listenOnSpotify: "Listen on Spotify",
      concertsOnSongkick: "Find concerts on Songkick",
      allSongsText: (songs) => `All ${songs} are in one playlist. Save it in Spotify to get the new songs after every meetup.`,
      playAllSongs: "Play all songs",
      pauseAllSongs: "Pause all songs",
      openInSpotify: "Open in Spotify",
      showAll: (n) => `Show all ${n} songs`,
      duration: (h, m) => (h ? `${h} h ${m} min` : `${m} min`),
      dateFromAdded: "The date is the day the last song was added.",
      emptyMeetup: "No songs in the list yet.",
      previous: "Previous meetup",
      next: "Next meetup",
      moreMeetups: "More meetups",
      play: (title) => `Play ${title}`,
      pause: (title) => `Pause ${title}`,
      openOnSpotify: (title) => `Open ${title} in Spotify`,
      findOnApple: (title) => `Search for ${title} in Apple Music`,
      explicit: "Explicit content",
      localFile: "Local file, not on Spotify",
      episodeOf: (show) => `Episode of ${show}`,
      at: "at",
      artistsTitle: "Artists",
      artistsIntro: (artists, meetups) => `${artists} from ${meetups}.`,
      artistsByYearTitle: "Artists by release year",
      artistsByYearNote: "An artist with songs from several years is listed under each of them. The year comes from the album on Spotify.",
      orderLabel: "Sort the artists",
      orderName: "A–Z",
      orderYear: "Release year",
      albumsIntro: (albums, meetups) => `${albums} from ${meetups}.`,
      viewLabel: "Show as",
      viewList: "List",
      viewAlbums: "Albums",
      letters: "Jump to letter",
      yearJump: "Jump to year",
      songsAt: (songs, meetups) => `${songs} at ${meetups}.`,
      yearsTitle: "Release years",
      yearsIntro: (songs, from, to) => (from === to ? `${songs}, released in ${from}.` : `${songs}, released between ${from} and ${to}.`),
      yearsNote: "The year comes from the album on Spotify. Reissues and collections can have a later year than the song.",
      decade: (start) => `${start}s`,
      unknownYear: "Unknown year",
      allYears: "All years",
      yearTitle: (year) => `Released in ${year}`,
      yearSongs: (songs, year, meetups) => `${songs} released in ${year}, at ${meetups}.`,
      unknownYearSongs: (songs, meetups) => `${songs} without a release year, at ${meetups}.`,
      earlierYear: "Earlier year",
      laterYear: "Later year",
      moreYears: "More years",
      searchTitle: "Search",
      searchHint: (songs, artists, meetups) => `Search ${songs}, ${artists} and ${meetups}.`,
      searchNone: (q) => `Nothing found for “${q}”.`,
      searchNoneHelp: "Try a shorter word or a different spelling.",
      searchStatus: (songs, artists, meetups) => `${songs}, ${artists} and ${meetups}.`,
      resultArtists: "Artists",
      resultMeetups: "Meetups",
      resultSongs: "Songs",
      moreSongs: "Show more songs",
      inNumbers: "The meetups in numbers",
      statMeetups: (n) => (n === 1 ? "meetup" : "meetups"),
      statSongs: (n) => (n === 1 ? "song" : "songs"),
      statHours: (n) => (n === 1 ? "hour of music" : "hours of music"),
      statMinutes: (n) => (n === 1 ? "minute of music" : "minutes of music"),
      statArtists: (n) => (n === 1 ? "artist" : "artists"),
      statCountries: (n) => (n === 1 ? "country" : "countries"),
      statGenres: (n) => (n === 1 ? "genre" : "genres"),
      statsTitle: "Stats",
      genresTitle: "Genres",
      genresIntro: (n) => (n === 1 ? "The songs belong to one genre." : `The songs belong to ${n} different genres.`),
      genresNote: (known, total) =>
        `The genres come from MusicBrainz and are known for ${known} of ${total} artists. A song counts in every genre its artists have.`,
      genresUnknown: (n, total) => `The genre is unknown for ${n} of ${total} songs.`,
      allGenres: (n) => `All ${n} genres`,
      allGenresShort: "All genres",
      countriesTitle: "Countries",
      countriesIntro: (n) => (n === 1 ? "The artists come from at least one country." : `The artists come from at least ${n} countries.`),
      countriesNote: (known, total) =>
        `The countries come from MusicBrainz and are known for ${known} of ${total} artists. A song by artists from several countries counts in each of them.`,
      countriesUnknown: (n, total) => `The country is unknown for ${n} of ${total} songs.`,
      allCountries: (n) => `All ${n} countries`,
      allCountriesShort: "All countries",
      groupMeta: (songs, artists, meetups) => `${songs} by ${artists}, at ${meetups}.`,
      artistsHeading: "Artists",
      // "Country:" instead of "From", which would need "the" before some names (the United Kingdom).
      fromCountry: (link) => `Country: ${link}.`,
      yearSpan: (from, to) => (from === to ? from : `${from}–${to}`),
      topArtistsTitle: "Most songs",
      repeatsTitle: "Played again",
      repeatsNote: "The same song by the same artist, chosen at more than one meetup.",
      recordsTitle: "Records",
      longest: "The longest song",
      shortest: "The shortest song",
      oldest: (year) => `The oldest song, from ${year}`,
      newest: (year) => `The newest song, from ${year}`,
      noDataTitle: "No meetups yet",
      noData: "There's no data yet. Run <code>npm run sync</code> on your computer and publish <code>data/musiktraffar.js</code>.",
      noMeetups: (prefix) => `The last sync found no playlists whose names start with “${prefix}”.`,
      notFoundTitle: "Page not found",
      notFound: "The link may be old, or the meetup was renamed or removed in Spotify.",
      toHome: "Go to all meetups",
      demo: "This is made-up sample data. Run <code>npm run sync</code> to show your real meetups.",
      playerTitle: "Spotify's player",
      closePlayer: "Close the player",
      demoNoPlay: "The sample data can't be played. Run npm run sync to fetch your real songs.",
      localNoPlay: "This song is a local file and isn't on Spotify.",
      playerFailed: "Spotify's player didn't load. Open the song in Spotify instead.",
      pressPlay: "Press play in Spotify's player.",
      credit: "Songs, artwork and playback come from Spotify.",
      creditInfo: (source, license) => `Genres and countries come from ${source}. The genres are licensed under ${license}.`,
      updated: (date) => `Updated ${date}.`,
    },
  };

  let lang = readLanguage();
  let T = STRINGS[lang];

  function readLanguage() {
    let saved = null;
    try {
      saved = localStorage.getItem(LANGUAGE_KEY);
    } catch {
      // Storage can be off; the configured language is used then.
    }
    if (saved && STRINGS[saved]) return saved;
    if (STRINGS[CONFIG.language]) return CONFIG.language;
    const browser = String(navigator.language || "").toLowerCase();
    return !browser || browser.startsWith("sv") ? "sv" : "en";
  }

  /* ---------------------------------------------------------------------- *
   * Helpers
   * ---------------------------------------------------------------------- */

  const ENTITY = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ENTITY[c]);

  function safeUrl(value) {
    if (typeof value !== "string") return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : null;
    } catch {
      return null;
    }
  }

  function safeImage(value) {
    if (typeof value === "string" && /^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(value)) return value;
    return safeUrl(value);
  }

  // Search ignores case and accents, so "angstrom" finds "Ångström" and "oystein" finds "Øystein".
  const SPECIAL = { ø: "o", æ: "ae", œ: "oe", ß: "ss", đ: "d", ł: "l", ı: "i", þ: "th", ð: "d" };
  function foldChar(ch) {
    const lower = ch.toLowerCase();
    return SPECIAL[lower] || lower.normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  /** The folded text plus, for each folded character, where it came from in the original. */
  function foldMap(text) {
    let folded = "";
    const starts = [];
    const ends = [];
    let i = 0;
    for (const ch of text) {
      const f = foldChar(ch);
      for (let k = 0; k < f.length; k++) {
        starts.push(i);
        ends.push(i + ch.length);
      }
      folded += f;
      i += ch.length;
    }
    return { folded, starts, ends };
  }

  const fold = (text) => foldMap(String(text ?? "")).folded;
  const searchTerms = (query) => [...new Set(fold(query).split(/\s+/).filter(Boolean))];

  /** Escaped text with every search term marked, found the same way the search finds it. */
  function highlight(text, terms) {
    const s = String(text ?? "");
    if (!terms || !terms.length || !s) return esc(s);
    const { folded, starts, ends } = foldMap(s);
    const ranges = [];
    for (const term of terms) {
      for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + term.length)) {
        ranges.push([starts[at], ends[at + term.length - 1]]);
      }
    }
    if (!ranges.length) return esc(s);
    ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range.slice());
    }
    let html = "";
    let pos = 0;
    for (const [from, to] of merged) {
      html += `${esc(s.slice(pos, from))}<mark>${esc(s.slice(from, to))}</mark>`;
      pos = to;
    }
    return html + esc(s.slice(pos));
  }

  function clock(ms) {
    const total = Math.round((Number(ms) || 0) / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
  }

  function totalTime(ms) {
    const minutes = Math.round((Number(ms) || 0) / 60000);
    return T.duration(Math.floor(minutes / 60), minutes % 60);
  }

  function formatDay(iso, precision) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return "";
    const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const options = precision === "month" ? { month: "long", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" };
    return new Intl.DateTimeFormat(T.locale, { ...options, timeZone: "UTC" }).format(date);
  }

  function formatTimestamp(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(T.locale, { day: "numeric", month: "long", year: "numeric" }).format(date);
  }

  const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  const storefront = /^[a-z]{2}$/i.test(CONFIG.appleMusicStorefront || "") ? CONFIG.appleMusicStorefront.toLowerCase() : "se";
  const appleSearch = (term) => `https://music.apple.com/${storefront}/search?term=${encodeURIComponent(term)}`;
  // Songkick's artist search lists each match with its number of upcoming concerts.
  const songkickSearch = (name) => `https://www.songkick.com/search?query=${encodeURIComponent(name)}&type=artists`;

  /* ---------------------------------------------------------------------- *
   * The data, indexed for the views
   * ---------------------------------------------------------------------- */

  function largestImage(images) {
    const list = (Array.isArray(images) ? images : []).filter((image) => image && safeImage(image.url));
    if (!list.length) return null;
    return list.slice().sort((a, b) => (Number(b.w) || 0) - (Number(a.w) || 0))[0];
  }

  /** The name without the prefix that marks meetup playlists in Spotify: "!Musikträff 06" becomes "Musikträff 06". */
  function withoutPrefix(name, prefix) {
    const trimmed = String(name || "").trim();
    if (!prefix || !trimmed.startsWith(prefix)) return trimmed;
    return trimmed.slice(prefix.length).trim() || trimmed;
  }

  /**
   * The meetup's number: a number of at most three digits at the end of its name, so
   * "Musikträff 06" is meetup 6. Dates such as "2024-10-12" don't count. No number gives null.
   */
  function numberFromName(title) {
    const match = /(?:^|[^\d.\-\/:])(\d{1,3})\s*$/.exec(title);
    const number = match ? Number(match[1]) : 0;
    return number > 0 ? number : null;
  }

  /** The year the song's album came out, or "" when Spotify doesn't say. */
  function releaseYear(track) {
    const match = /^(\d{4})/.exec((track.album && track.album.releaseDate) || "");
    return match && match[1] !== "0000" ? match[1] : "";
  }

  function buildModel(raw) {
    const collator = new Intl.Collator("sv", { sensitivity: "base", numeric: true });
    const prefix = typeof raw.prefix === "string" ? raw.prefix : "!";
    const meetups = (Array.isArray(raw.meetups) ? raw.meetups : [])
      .filter((m) => m && m.id)
      .map((m) => {
        const title = withoutPrefix(m.name, prefix);
        return {
          id: String(m.id),
          name: String(m.name || ""),
          title,
          number: numberFromName(title),
          description: String(m.description || ""),
          url: safeUrl(m.url),
          uri: typeof m.uri === "string" ? m.uri : null,
          date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || "") ? m.date : null,
          datePrecision: m.datePrecision === "month" ? "month" : "day",
          dateSource: m.dateSource || null,
          tracks: (Array.isArray(m.tracks) ? m.tracks : []).filter((t) => t && typeof t.name === "string"),
        };
      });

    const dated = meetups
      .filter((m) => m.date)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : collator.compare(a.name, b.name)));
    const undated = meetups.filter((m) => !m.date).sort((a, b) => collator.compare(a.name, b.name));
    const chronological = [...dated, ...undated];
    chronological.forEach((m, i) => {
      m.order = i;
      m.prev = chronological[i - 1] || null;
      m.next = chronological[i + 1] || null;
    });
    const newestFirst = [...dated].reverse().concat(undated);

    // Artists. A local file's artist has no Spotify id; it joins an artist with the same name.
    const artists = new Map();
    const keyByName = new Map();
    for (const m of chronological) {
      for (const t of m.tracks) {
        if (t.type === "episode") continue;
        for (const a of t.artists || []) {
          if (!a || !a.id || !a.name || artists.has(a.id)) continue;
          artists.set(a.id, { key: String(a.id), name: a.name, url: safeUrl(a.url), appearances: [] });
          if (!keyByName.has(fold(a.name))) keyByName.set(fold(a.name), String(a.id));
        }
      }
    }
    let songCount = 0;
    for (const m of chronological) {
      m.durationMs = 0;
      m.covers = [];
      const seenCovers = new Set();
      m.tracks.forEach((t, index) => {
        songCount += 1;
        m.durationMs += Number(t.durationMs) || 0;
        const cover = largestImage(t.type === "episode" ? t.show && t.show.images : t.album && t.album.images);
        if (cover && m.covers.length < 4 && !seenCovers.has(cover.url)) {
          seenCovers.add(cover.url);
          m.covers.push(t.type === "episode" ? t.show.images : t.album.images);
        }
        t.links = [];
        if (t.type === "episode") return;
        for (const a of t.artists || []) {
          if (!a || !a.name) continue;
          let key = a.id && artists.has(a.id) ? String(a.id) : keyByName.get(fold(a.name));
          if (!key) {
            key = `n:${fold(a.name)}`;
            artists.set(key, { key, name: a.name, url: null, appearances: [] });
            keyByName.set(fold(a.name), key);
          }
          const artist = artists.get(key);
          if (!artist.appearances.some((ap) => ap.track === t)) artist.appearances.push({ meetup: m, track: t, index });
          t.links.push({ name: a.name, key });
        }
      });
      m.hay = fold(`${m.title}\n${m.description}`);
    }
    const artistList = [...artists.values()]
      .filter((a) => a.appearances.length)
      .sort((a, b) => collator.compare(a.name, b.name));
    for (const a of artistList) {
      a.songs = a.appearances.length;
      a.meetupCount = new Set(a.appearances.map((ap) => ap.meetup.id)).size;
      a.hay = fold(a.name);
    }

    // The artists by the release years of their songs: an artist is under every year they have
    // songs from, in name order. The newest year comes first and songs without a year last.
    const artistsInYear = new Map();
    for (const a of artistList) {
      const counts = new Map();
      for (const ap of a.appearances) {
        const year = releaseYear(ap.track);
        counts.set(year, (counts.get(year) || 0) + 1);
      }
      for (const [year, songs] of counts) {
        if (!artistsInYear.has(year)) artistsInYear.set(year, []);
        artistsInYear.get(year).push({ artist: a, songs });
      }
    }
    const artistYears = [...artistsInYear]
      .map(([year, entries]) => ({ year, entries }))
      .sort((a, b) => (b.year || "0000").localeCompare(a.year || "0000"));

    // The albums of the songs, each once, with the artists who lead their songs on it, in the
    // order of the first artist's name.
    const albumByKey = new Map();
    for (const m of chronological) {
      for (const t of m.tracks) {
        if (t.type === "episode" || !t.album || !t.album.name || !t.links.length) continue;
        const lead = artists.get(t.links[0].key);
        const key = t.album.id ? String(t.album.id) : `n:${fold(t.album.name)}|${t.links[0].key}`;
        if (!albumByKey.has(key)) albumByKey.set(key, { key, name: String(t.album.name), images: t.album.images, year: releaseYear(t), artists: [] });
        const album = albumByKey.get(key);
        if (lead && !album.artists.includes(lead)) album.artists.push(lead);
      }
    }
    const albums = [...albumByKey.values()]
      .filter((album) => album.artists.length)
      .sort((x, y) => collator.compare(x.artists[0].name, y.artists[0].name) || collator.compare(x.name, y.name));

    // Genres and countries from MusicBrainz, which the sync stores by Spotify artist id.
    const info = raw.artistInfo && typeof raw.artistInfo === "object" ? raw.artistInfo : {};
    for (const a of artistList) {
      const entry = Object.prototype.hasOwnProperty.call(info, a.key) ? info[a.key] : null;
      if (!entry || typeof entry !== "object") continue;
      if (typeof entry.country === "string" && /^[A-Z]{2}$/.test(entry.country)) a.country = entry.country;
      const genres = (Array.isArray(entry.genres) ? entry.genres : [])
        .filter((g) => typeof g === "string" && g.trim() && g.length <= 60)
        .map((g) => g.trim().toLowerCase());
      if (genres.length) a.genres = [...new Set(genres)].slice(0, 5);
    }

    const songs = [];
    for (const m of newestFirst) {
      m.tracks.forEach((t, index) => {
        const names = t.type === "episode" ? [t.show && t.show.name] : (t.artists || []).map((a) => a && a.name);
        songs.push({ meetup: m, track: t, index, hay: fold([t.name, ...names, t.album && t.album.name].filter(Boolean).join("\n")) });
      });
    }

    // Songs by the year their album came out: the newest year first, songs without a year last.
    const byYear = new Map();
    for (const m of newestFirst) {
      m.tracks.forEach((t, index) => {
        if (t.type === "episode") return;
        const year = releaseYear(t);
        if (!byYear.has(year)) byYear.set(year, []);
        byYear.get(year).push({ meetup: m, track: t, index });
      });
    }
    const years = [...byYear]
      .map(([year, entries]) => ({ year, key: year || UNKNOWN_YEAR, entries, meetupCount: new Set(entries.map((e) => e.meetup)).size }))
      .sort((a, b) => (b.year || "0000").localeCompare(a.year || "0000"));
    const knownYears = years.filter((y) => y.year);
    knownYears.forEach((y, i) => {
      y.later = knownYears[i - 1] || null;
      y.earlier = knownYears[i + 1] || null;
    });

    // Songs by their artists' countries and genres. A song counts once in each of them.
    const byCountry = new Map();
    const byGenre = new Map();
    const addTo = (groups, key, entry, people) => {
      if (!groups.has(key)) groups.set(key, { key, entries: [], artists: new Set() });
      const group = groups.get(key);
      group.entries.push(entry);
      people.forEach((a) => group.artists.add(a));
    };
    let musicCount = 0;
    let withCountry = 0;
    let withGenre = 0;
    for (const m of newestFirst) {
      m.tracks.forEach((t, index) => {
        if (t.type === "episode") return;
        musicCount += 1;
        const people = (t.links || []).map((link) => artists.get(link.key)).filter(Boolean);
        const countryCodes = new Set(people.map((a) => a.country).filter(Boolean));
        const genreNames = new Set(people.flatMap((a) => a.genres || []));
        if (countryCodes.size) withCountry += 1;
        if (genreNames.size) withGenre += 1;
        const entry = { meetup: m, track: t, index };
        countryCodes.forEach((code) => addTo(byCountry, code, entry, people.filter((a) => a.country === code)));
        genreNames.forEach((g) => addTo(byGenre, g, entry, people.filter((a) => (a.genres || []).includes(g))));
      });
    }
    const summarize = (group) => ({
      key: group.key.toLowerCase(),
      entries: group.entries,
      artists: [...group.artists].sort((a, b) => collator.compare(a.name, b.name)),
      meetupCount: new Set(group.entries.map((e) => e.meetup)).size,
    });
    const countries = [...byCountry.values()].map((group) => ({ ...summarize(group), code: group.key }));
    const genres = [...byGenre.values()]
      .map((group) => ({ ...summarize(group), name: group.key }))
      .sort((a, b) => b.entries.length - a.entries.length || collator.compare(a.name, b.name));
    const lookedUp = artistList.filter((a) => !a.key.startsWith("n:"));
    const coverage = {
      artists: lookedUp.length,
      withCountry: lookedUp.filter((a) => a.country).length,
      withGenres: lookedUp.filter((a) => a.genres).length,
      songs: musicCount,
      songsWithCountry: withCountry,
      songsWithGenre: withGenre,
    };

    // Records, the artists with the most songs, and songs chosen at more than one meetup.
    const music = songs.filter((s) => s.track.type !== "episode");
    const best = (list, better) => list.reduce((found, s) => (!found || better(s, found) ? s : found), null);
    const timed = music.filter((s) => Number(s.track.durationMs) > 0);
    const released = music.filter((s) => releaseYear(s.track));
    const records = {
      longest: best(timed, (a, b) => a.track.durationMs > b.track.durationMs),
      shortest: best(timed, (a, b) => a.track.durationMs < b.track.durationMs),
      oldest: best(released, (a, b) => a.track.album.releaseDate < b.track.album.releaseDate),
      newest: best(released, (a, b) => a.track.album.releaseDate > b.track.album.releaseDate),
    };
    const topArtists = artistList
      .filter((a) => a.songs > 1)
      .sort((a, b) => b.songs - a.songs || b.meetupCount - a.meetupCount || collator.compare(a.name, b.name))
      .slice(0, TOP_ROWS);
    const byTune = new Map();
    for (const s of music.slice().reverse()) {
      const first = (s.track.artists || [])[0];
      const tune = `${fold(s.track.name)}|${fold(first ? first.name : "")}`;
      if (!byTune.has(tune)) byTune.set(tune, []);
      byTune.get(tune).push(s);
    }
    const repeats = [...byTune.values()]
      .filter((list) => new Set(list.map((s) => s.meetup)).size > 1)
      .sort((a, b) => b.length - a.length || b[b.length - 1].meetup.order - a[a.length - 1].meetup.order);
    const stats = {
      meetups: meetups.length,
      songs: songCount,
      durationMs: chronological.reduce((sum, m) => sum + m.durationMs, 0),
      artists: artistList.length,
      countries: countries.length,
      genres: genres.length,
    };

    // The playlist with every song, which the sync keeps up to date in Spotify.
    const all = raw.allSongs && typeof raw.allSongs === "object" ? raw.allSongs : null;
    const allSongs =
      all && safeUrl(all.url) && all.public !== false && Number(all.tracks) > 0
        ? {
            name: String(all.name || ""),
            url: safeUrl(all.url),
            uri: /^spotify:playlist:[A-Za-z0-9]+$/.test(all.uri || "") ? all.uri : null,
            tracks: Number(all.tracks),
          }
        : null;

    return {
      prefix,
      collator,
      meetups,
      chronological,
      newestFirst,
      byId: new Map(meetups.map((m) => [m.id, m])),
      artists: artistList,
      artistByKey: new Map(artistList.map((a) => [a.key, a])),
      artistYears,
      albums,
      songs,
      songCount,
      years,
      yearByKey: new Map(years.map((y) => [y.key, y])),
      allSongs,
      countries,
      countryByKey: new Map(countries.map((c) => [c.key, c])),
      genres,
      genreByKey: new Map(genres.map((g) => [g.key, g])),
      coverage,
      records,
      topArtists,
      repeats,
      stats,
      hasArtistInfo: countries.length > 0 || genres.length > 0,
    };
  }

  const model = DATA && Array.isArray(DATA.meetups) ? buildModel(DATA) : null;
  const hasMeetups = Boolean(model && model.meetups.length);

  /* ---------------------------------------------------------------------- *
   * Pieces of markup
   * ---------------------------------------------------------------------- */

  const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    play: '<svg class="i i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>',
    pause: '<svg class="i i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/></svg>',
    bars: '<span class="bars" aria-hidden="true"><span></span><span></span><span></span></span>',
    record: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>`,
    chart: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><path d="M6 19.5V13M12 19.5V4.5M18 19.5V9"/></svg>`,
    search: `<svg class="i-search" viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
    close: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>`,
    back: `<svg class="i-back" viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><path d="M14.5 6 8.5 12l6 6"/></svg>`,
  };

  const hrefMeetup = (m) => `#/traff/${encodeURIComponent(m.id)}`;
  const hrefArtist = (a) => `#/artist/${encodeURIComponent(a.key)}`;
  /** The artist index: by name or by release year ("year"), as a list or as album covers ("album"). */
  const hrefArtists = (order, view) => `#/artister${order === "year" ? "/ar" : ""}${view === "album" ? "?vy=album" : ""}`;
  const hrefYear = (y) => `#/ar/${encodeURIComponent(y.key)}`;
  const hrefGenre = (g) => `#/genre/${encodeURIComponent(g.key)}`;
  const hrefCountry = (c) => `#/land/${encodeURIComponent(c.key)}`;
  const dateText = (m) => (m.date ? formatDay(m.date, m.datePrecision) : T.undated);
  const external = (url, text, label) =>
    `<a class="ext" href="${esc(url)}" target="_blank" rel="noopener"${label ? ` aria-label="${esc(label)}"` : ""}>${esc(text)}</a>`;

  /** Artwork in its original form: square, rounded corners, nothing on top of it. */
  function art(images, px, className) {
    const list = (Array.isArray(images) ? images : [])
      .map((image) => ({ url: safeImage(image && image.url), w: Number(image && image.w) || 0 }))
      .filter((image) => image.url);
    if (!list.length) return `<span class="${className} art-none" aria-hidden="true"></span>`;
    list.sort((a, b) => (a.w || Infinity) - (b.w || Infinity));
    const src = list.find((image) => image.w >= px) || list[list.length - 1];
    const srcset =
      list.length > 1 && list.every((image) => image.w)
        ? ` srcset="${list.map((image) => `${esc(image.url)} ${image.w}w`).join(", ")}" sizes="${px}px"`
        : "";
    return `<img class="${className}" src="${esc(src.url)}"${srcset} width="${px}" height="${px}" alt="" loading="lazy" decoding="async">`;
  }

  function mosaic(meetup, px) {
    const covers = meetup.covers || [];
    if (covers.length >= 4) {
      return `<span class="mosaic">${covers.slice(0, 4).map((images) => art(images, Math.round(px / 2), "mosaic__img")).join("")}</span>`;
    }
    if (covers.length) return `<span class="mosaic mosaic--single">${art(covers[0], px, "mosaic__img")}</span>`;
    return '<span class="mosaic mosaic--empty"><span class="record"></span></span>';
  }

  function playButton(uri, label) {
    return `<button class="play" type="button" data-play="${esc(uri)}" data-label="${esc(label)}" aria-label="${esc(T.play(label))}">${ICON.play}${ICON.pause}${ICON.bars}</button>`;
  }

  function trackRow(t, { index, meetup, terms = null, showPosition = true, context = false }) {
    const episode = t.type === "episode";
    const hl = (text) => highlight(text, terms);
    const by = episode
      ? `<span>${hl(T.episodeOf(t.show && t.show.name ? t.show.name : ""))}</span>`
      : (t.links || []).map((link) => `<a href="#/artist/${encodeURIComponent(link.key)}">${hl(link.name)}</a>`).join(", ");
    const byText = episode ? (t.show && t.show.name) || "" : (t.artists || []).map((a) => a && a.name).filter(Boolean).join(", ");
    const label = byText ? `${t.name}, ${byText}` : t.name;
    const playable = !t.isLocal && /^spotify:(track|episode):[A-Za-z0-9]+$/.test(t.uri || "");
    const spotify = t.isLocal ? null : safeUrl(t.url);
    const apple = CONFIG.appleMusicLinks && !episode && !t.isLocal ? appleSearch(byText ? `${t.name} ${byText}` : t.name) : null;
    const links = t.isLocal
      ? `<span>${esc(T.localFile)}</span>`
      : `${spotify ? external(spotify, "Spotify", T.openOnSpotify(label)) : ""}${apple ? external(apple, "Apple Music", T.findOnApple(label)) : ""}`;
    return `<li class="track${showPosition ? "" : " track--bare"}${t.isLocal ? " is-local" : ""}">
      ${showPosition ? `<span class="track__pos">${index + 1}</span>` : ""}
      ${art(episode ? t.show && t.show.images : t.album && t.album.images, 48, "track__art")}
      <div class="track__body">
        <p class="track__title">${hl(t.name)}${t.explicit ? ` <span class="explicit" title="${esc(T.explicit)}"><span aria-hidden="true">E</span><span class="visually-hidden">${esc(T.explicit)}</span></span>` : ""}</p>
        <p class="track__by">${by}</p>
        ${
          context
            ? `<p class="track__context">${esc(T.at)} ${(Array.isArray(context) ? context : [meetup])
                .map((m) => `<a href="${hrefMeetup(m)}">${esc(m.title)}</a>`)
                .join(", ")}</p>`
            : ""
        }
      </div>
      <p class="track__album">${episode ? "" : hl(t.album && t.album.name)}</p>
      <div class="track__meta"><span class="track__time">${clock(t.durationMs)}</span>${links}</div>
      ${playable ? playButton(t.uri, label) : '<span class="play play--none" aria-hidden="true"></span>'}
    </li>`;
  }

  function meetupActions(m) {
    const playable = m.tracks.length && /^spotify:playlist:[A-Za-z0-9]+$/.test(m.uri || "");
    if (!playable && !m.url) return "";
    return `<div class="actions">
      ${playable ? `<button class="btn btn--primary" type="button" data-play="${esc(m.uri)}" data-label="${esc(m.title)}" data-list>${ICON.play}${ICON.pause}<span class="btn__label">${esc(T.playList)}</span></button>` : ""}
      ${m.url ? `<a class="btn btn--ghost" href="${esc(m.url)}" target="_blank" rel="noopener">${esc(T.listenOnSpotify)}</a>` : ""}
    </div>`;
  }

  /** The playlist with every song: play it here, or open it in Spotify and save it there. */
  function allSongsBlock() {
    const all = model.allSongs;
    if (!all) return "";
    const name = all.name || T.openInSpotify;
    return `<div class="allsongs">
      <p class="allsongs__text">${esc(T.allSongsText(T.songs(all.tracks)))}</p>
      <div class="actions">
        ${
          all.uri
            ? `<button class="btn btn--ghost" type="button" data-play="${esc(all.uri)}" data-label="${esc(name)}" data-list data-play-text="${esc(T.playAllSongs)}" data-pause-text="${esc(
                T.pauseAllSongs
              )}">${ICON.play}${ICON.pause}<span class="btn__label">${esc(T.playAllSongs)}</span></button>`
            : ""
        }
        <a class="btn btn--ghost" href="${esc(all.url)}" target="_blank" rel="noopener" aria-label="${esc(T.openOnSpotify(name))}">${esc(T.openInSpotify)}</a>
      </div>
    </div>`;
  }

  const demoBanner = () => (DEMO ? `<p class="demo">${T.demo}</p>` : "");

  let logoFailed = false;
  // Spotify's logo stands on a line of its own: its guidelines say not to use it in a sentence.
  function spotifyMark() {
    if (!CONFIG.spotifyLogo || logoFailed) return "";
    return `<a class="spotify-mark" href="https://open.spotify.com/" target="_blank" rel="noopener"><img class="spotify-logo" src="${esc(CONFIG.spotifyLogo)}" alt="Spotify" data-logo></a>`;
  }

  function colophon() {
    const updated = DATA && DATA.generatedAt ? formatTimestamp(DATA.generatedAt) : "";
    return `<footer class="colophon">
      ${spotifyMark()}
      <p>${esc(T.credit)}</p>
      ${
        model && model.hasArtistInfo
          ? `<p>${T.creditInfo(
              '<a href="https://musicbrainz.org/" target="_blank" rel="noopener">MusicBrainz</a>',
              // MusicBrainz shares genres (tags) under this license, and countries without one (CC0).
              '<a href="https://creativecommons.org/licenses/by-nc-sa/3.0/" target="_blank" rel="noopener">CC BY-NC-SA 3.0</a>'
            )}</p>`
          : ""
      }
      ${updated ? `<p>${esc(T.updated(updated))}</p>` : ""}
      <p><button class="linkish" type="button" data-action="language" lang="${T.other}">${esc(T.switchLanguage)}</button></p>
    </footer>`;
  }

  /* ---------------------------------------------------------------------- *
   * Views
   * ---------------------------------------------------------------------- */

  function viewHome() {
    const latest = model.newestFirst.find((m) => m.date && m.tracks.length) || model.newestFirst.find((m) => m.tracks.length);
    let html = `<h1 class="visually-hidden">${SITE}</h1>${demoBanner()}`;
    if (latest) {
      const shown = latest.tracks.slice(0, HERO_TRACKS);
      html += `<section class="hero" aria-labelledby="hero-title">
        <div class="hero__head">
          ${latest.number ? `<p class="kicker">${esc(T.latestNo(latest.number))}</p>` : ""}
          <h2 class="display hero__title" id="hero-title"><a href="${hrefMeetup(latest)}">${esc(latest.title)}</a></h2>
          <p class="meta">${esc(dateText(latest))}. ${esc(T.songs(latest.tracks.length))}, ${esc(totalTime(latest.durationMs))}.</p>
          ${meetupActions(latest)}
        </div>
        <a class="hero__art" href="${hrefMeetup(latest)}" tabindex="-1" aria-hidden="true">${mosaic(latest, 420)}</a>
        <div class="hero__tracks">
          <ol class="tracks">${shown.map((t, i) => trackRow(t, { index: i, meetup: latest })).join("")}</ol>
          ${latest.tracks.length > shown.length ? `<a class="more" href="${hrefMeetup(latest)}">${esc(T.showAll(latest.tracks.length))}</a>` : ""}
        </div>
      </section>`;
    }
    const years = new Map();
    for (const m of model.newestFirst) {
      const year = m.date ? m.date.slice(0, 4) : "";
      if (!years.has(year)) years.set(year, []);
      years.get(year).push(m);
    }
    const first = model.chronological.find((m) => m.date);
    const summary = first
      ? T.summary(T.meetupsN(model.meetups.length), formatDay(first.date, "month"), T.songs(model.songCount), T.artistsN(model.artists.length))
      : "";
    html += `<section class="archive" aria-labelledby="archive-title">
      <div class="archive__head">
        <h2 class="display section-title" id="archive-title">${esc(T.allMeetups)}</h2>
        ${summary ? `<p class="meta">${esc(summary)}</p>` : ""}
        ${allSongsBlock()}
      </div>
      ${[...years]
        .map(
          ([year, list]) => `<section class="year">
        <h3 class="year__label${year ? "" : " year__label--text"}">${esc(year || T.undated)}</h3>
        <ul class="sleeves">${list.map(sleeve).join("")}</ul>
      </section>`
        )
        .join("")}
    </section>`;
    return { title: null, html };
  }

  function sleeve(m) {
    return `<li><a class="sleeve" href="${hrefMeetup(m)}">
      ${mosaic(m, 280)}
      <span class="sleeve__name">${esc(m.title)}</span>
      <span class="sleeve__line"><span>${esc(dateText(m))}</span>${m.number ? `<span class="sleeve__no"><span class="visually-hidden">${esc(T.meetupWord)} </span>${m.number}</span>` : ""}</span>
      <span class="sleeve__count">${esc(T.songs(m.tracks.length))}</span>
    </a></li>`;
  }

  function viewMeetup(id) {
    const m = model.byId.get(id);
    if (!m) return viewNotFound();
    const pagerLink = (x, label, className) =>
      x
        ? `<a class="pager__link ${className}" href="${hrefMeetup(x)}"><span class="pager__label">${esc(label)}</span><span class="pager__name">${esc(x.title)}</span></a>`
        : "<span></span>";
    const html = `${demoBanner()}<article class="meetup">
      <a class="back" href="#/">${ICON.back}${esc(T.allMeetups)}</a>
      <div class="meetup__layout">
        <div class="meetup__aside">${mosaic(m, 320)}</div>
        <div class="meetup__main">
          <header class="page-head">
            ${m.number ? `<p class="kicker">${esc(T.meetupWord)} ${m.number}</p>` : ""}
            <h1 class="display page-title">${esc(m.title)}</h1>
            <p class="meta">${esc(dateText(m))}${m.tracks.length ? `. ${esc(T.songs(m.tracks.length))}, ${esc(totalTime(m.durationMs))}` : ""}.</p>
            ${m.dateSource === "added" ? `<p class="note">${esc(T.dateFromAdded)}</p>` : ""}
            ${m.description ? `<p class="lede">${esc(m.description)}</p>` : ""}
            ${meetupActions(m)}
          </header>
          ${
            m.tracks.length
              ? `<ol class="tracks">${m.tracks.map((t, i) => trackRow(t, { index: i, meetup: m })).join("")}</ol>`
              : `<p class="empty">${esc(T.emptyMeetup)}</p>`
          }
          ${
            m.prev || m.next
              ? `<nav class="pager" aria-label="${esc(T.moreMeetups)}">${pagerLink(m.prev, T.previous, "pager__prev")}${pagerLink(m.next, T.next, "pager__next")}</nav>`
              : ""
          }
        </div>
      </div>
    </article>`;
    return { title: m.title, html };
  }

  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ";
  function letterOf(name) {
    const first = [...String(name).trim()][0] || "";
    for (const letter of ALPHABET) if (model.collator.compare(first, letter) === 0) return letter;
    return "#";
  }

  /** The artists under their first letters, each with all their songs. */
  function artistsByLetter() {
    const groups = new Map();
    for (const a of model.artists) {
      const letter = letterOf(a.name);
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter).push({ artist: a, songs: a.songs });
    }
    return [...groups].map(([label, entries], i) => ({ label, entries, id: `letter-${i}` }));
  }

  /** The artists under the release years of their songs, each with the songs from that year. */
  function artistsByYear() {
    return model.artistYears.map((y, i) => ({ label: y.year || T.unknownYear, entries: y.entries, id: `year-${i}` }));
  }

  /** The albums under the first letters of their first artists' names. */
  function albumsByLetter() {
    const groups = new Map();
    for (const album of model.albums) {
      const letter = letterOf(album.artists[0].name);
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter).push(album);
    }
    return [...groups].map(([label, entries], i) => ({ label, entries, id: `letter-${i}` }));
  }

  /** The albums under the years they came out: the newest year first and an unknown year last. */
  function albumsByYear() {
    const groups = new Map();
    for (const album of model.albums) {
      if (!groups.has(album.year)) groups.set(album.year, []);
      groups.get(album.year).push(album);
    }
    return [...groups]
      .sort(([a], [b]) => (b || "0000").localeCompare(a || "0000"))
      .map(([year, entries], i) => ({ label: year || T.unknownYear, entries, id: `year-${i}` }));
  }

  /** An album as its cover, its name and its artists. It leads to the first artist's page. */
  function albumCard(album) {
    return `<li><a class="album-card" href="${hrefArtist(album.artists[0])}">${art(album.images, 150, "album-card__art")}<span class="album-card__name">${esc(
      album.name
    )}</span><span class="album-card__by">${esc(album.artists.map((a) => a.name).join(", "))}</span></a></li>`;
  }

  /**
   * The artist index: by name or by release year, as a list of artists or as album covers. The
   * jump row, then one group per letter or year.
   */
  function viewArtists(order, view) {
    const byYear = order === "year";
    const asAlbums = view === "album";
    const list = asAlbums ? (byYear ? albumsByYear() : albumsByLetter()) : byYear ? artistsByYear() : artistsByLetter();
    const choice = (href, label, current) => `<a href="${href}"${current ? ' aria-current="page"' : ""}>${esc(label)}</a>`;
    const intro = asAlbums
      ? T.albumsIntro(T.albumsN(model.albums.length), T.meetupsN(model.meetups.length))
      : T.artistsIntro(T.artistsN(model.artists.length), T.meetupsN(model.meetups.length));
    const html = `${demoBanner()}<header class="page-head">
        <h1 class="display page-title">${esc(T.artistsTitle)}</h1>
        <p class="meta">${esc(intro)}</p>
        ${byYear && !asAlbums ? `<p class="note">${esc(T.artistsByYearNote)}</p>` : ""}
      </header>
      <div class="view-options">
        <nav class="choice" aria-label="${esc(T.orderLabel)}">${choice(hrefArtists("name", view), T.orderName, !byYear)}${choice(hrefArtists("year", view), T.orderYear, byYear)}</nav>
        <nav class="choice" aria-label="${esc(T.viewLabel)}">${choice(hrefArtists(order, "list"), T.viewList, !asAlbums)}${choice(hrefArtists(order, "album"), T.viewAlbums, asAlbums)}</nav>
      </div>
      <nav class="letters${byYear ? " letters--years" : ""}" aria-label="${esc(byYear ? T.yearJump : T.letters)}">${list
        .map((g) => `<button type="button" data-jump="${g.id}">${esc(g.label)}</button>`)
        .join("")}</nav>
      <div class="letter-groups${asAlbums ? " letter-groups--albums" : ""}">${list
        .map(
          (g) => `<section class="letter-group" id="${g.id}" aria-labelledby="${g.id}-title">
        <h2 class="letter-group__title" id="${g.id}-title" tabindex="-1">${esc(g.label)}</h2>
        ${
          asAlbums
            ? `<ul class="albums">${g.entries.map(albumCard).join("")}</ul>`
            : `<ul class="artist-list">${g.entries.map((entry) => artistItem(entry.artist, null, entry.songs)).join("")}</ul>`
        }
      </section>`
        )
        .join("")}</div>`;
    return { title: byYear ? T.artistsByYearTitle : T.artistsTitle, html };
  }

  function artistItem(a, terms, songs = a.songs) {
    return `<li><a href="${hrefArtist(a)}"><span class="artist-list__name">${highlight(a.name, terms)}</span><span class="artist-list__count">${esc(
      T.songs(songs)
    )}</span></a></li>`;
  }

  function viewArtist(key) {
    const a = model.artistByKey.get(key);
    if (!a) return viewNotFound();
    const byMeetup = new Map();
    for (const ap of a.appearances) {
      if (!byMeetup.has(ap.meetup)) byMeetup.set(ap.meetup, []);
      byMeetup.get(ap.meetup).push(ap);
    }
    const order = [...byMeetup.keys()].sort((x, y) => y.order - x.order);
    const apple = CONFIG.appleMusicLinks ? appleSearch(a.name) : null;
    const songkick = CONFIG.songkickLinks ? songkickSearch(a.name) : null;
    const html = `${demoBanner()}<article class="artist">
      <a class="back" href="${artistsHref}">${ICON.back}${esc(T.artistsTitle)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(a.name)}</h1>
        <p class="meta">${esc(T.songsAt(T.songs(a.songs), T.meetupsN(a.meetupCount)))}</p>
        ${artistFacts(a)}
        ${
          a.url || apple || songkick
            ? `<div class="actions">${a.url ? `<a class="btn btn--ghost" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(T.listenOnSpotify)}</a>` : ""}${
                apple ? `<a class="btn btn--ghost" href="${esc(apple)}" target="_blank" rel="noopener">Apple Music</a>` : ""
              }${songkick ? `<a class="btn btn--ghost" href="${esc(songkick)}" target="_blank" rel="noopener">${esc(T.concertsOnSongkick)}</a>` : ""}</div>`
            : ""
        }
      </header>
      ${order
        .map(
          (m) => `<section class="appearances">
        <h2 class="appearances__title"><a href="${hrefMeetup(m)}">${esc(m.title)}</a> <span class="appearances__date">${esc(dateText(m))}</span></h2>
        <ul class="tracks">${byMeetup
          .get(m)
          .map((ap) => trackRow(ap.track, { index: ap.index, meetup: m, showPosition: false }))
          .join("")}</ul>
      </section>`
        )
        .join("")}
    </article>`;
    return { title: a.name, html };
  }

  /** Every release year as a bar, grouped by decade. All bars share one scale. */
  function viewYears() {
    const known = model.years.filter((y) => y.year);
    const unknown = model.yearByKey.get(UNKNOWN_YEAR);
    const total = model.years.reduce((sum, y) => sum + y.entries.length, 0);
    const most = Math.max(1, ...known.map((y) => y.entries.length));
    const decades = new Map();
    for (const y of known) {
      const decade = `${y.year.slice(0, 3)}0`;
      if (!decades.has(decade)) decades.set(decade, []);
      decades.get(decade).push(y);
    }
    const intro = known.length ? T.yearsIntro(T.songs(total), known[known.length - 1].year, known[0].year) : `${T.songs(total)}.`;
    const bar = (y) => {
      const n = y.entries.length;
      return `<li><a class="yearbar" href="${hrefYear(y)}" aria-label="${esc(`${y.year}, ${T.songs(n)}`)}">
        <span class="yearbar__year">${esc(y.year)}</span>
        <span class="yearbar__track"><span class="yearbar__bar" style="--share: ${(n / most).toFixed(3)}"></span><span class="yearbar__count">${n}</span></span>
      </a></li>`;
    };
    const html = `${demoBanner()}<a class="back" href="#/statistik">${ICON.back}${esc(T.statsTitle)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(T.yearsTitle)}</h1>
        <p class="meta">${esc(intro)}</p>
        <p class="note">${esc(T.yearsNote)}</p>
      </header>
      ${[...decades]
        .map(
          ([decade, list], i) => `<section class="decade" aria-labelledby="decade-${i}">
        <h2 class="decade__title" id="decade-${i}"><span class="decade__name">${esc(T.decade(decade))}</span> <span class="decade__count">${esc(
            T.songs(list.reduce((sum, y) => sum + y.entries.length, 0))
          )}</span></h2>
        <ol class="yearbars">${list.map(bar).join("")}</ol>
      </section>`
        )
        .join("")}
      ${
        unknown
          ? `<section class="decade" aria-labelledby="decade-unknown">
        <h2 class="decade__title" id="decade-unknown"><span class="decade__name">${esc(T.unknownYear)}</span></h2>
        <p class="decade__more"><a class="more" href="${hrefYear(unknown)}">${esc(T.showAll(unknown.entries.length))}</a></p>
      </section>`
          : ""
      }`;
    return { title: T.yearsTitle, html };
  }

  function viewYear(key) {
    const y = model.yearByKey.get(key);
    if (!y) return viewNotFound();
    const byMeetup = new Map();
    for (const entry of y.entries) {
      if (!byMeetup.has(entry.meetup)) byMeetup.set(entry.meetup, []);
      byMeetup.get(entry.meetup).push(entry);
    }
    const songs = T.songs(y.entries.length);
    const meetups = T.meetupsN(y.meetupCount);
    const pagerLink = (x, label, className) =>
      x
        ? `<a class="pager__link ${className}" href="${hrefYear(x)}"><span class="pager__label">${esc(label)}</span><span class="pager__name">${esc(x.year)}</span></a>`
        : "<span></span>";
    const html = `${demoBanner()}<article class="year-page">
      <a class="back" href="#/ar">${ICON.back}${esc(T.allYears)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(y.year || T.unknownYear)}</h1>
        <p class="meta">${esc(y.year ? T.yearSongs(songs, y.year, meetups) : T.unknownYearSongs(songs, meetups))}</p>
      </header>
      ${[...byMeetup]
        .map(
          ([m, list]) => `<section class="appearances">
        <h2 class="appearances__title"><a href="${hrefMeetup(m)}">${esc(m.title)}</a> <span class="appearances__date">${esc(dateText(m))}</span></h2>
        <ul class="tracks">${list.map((entry) => trackRow(entry.track, { index: entry.index, meetup: m, showPosition: false })).join("")}</ul>
      </section>`
        )
        .join("")}
      ${
        y.earlier || y.later
          ? `<nav class="pager" aria-label="${esc(T.moreYears)}">${pagerLink(y.earlier, T.earlierYear, "pager__prev")}${pagerLink(y.later, T.laterYear, "pager__next")}</nav>`
          : ""
      }
    </article>`;
    return { title: y.year ? T.yearTitle(y.year) : T.unknownYear, html };
  }

  function search(query) {
    const terms = searchTerms(query);
    if (!terms.length) return null;
    const hit = (hay) => terms.every((term) => hay.includes(term));
    const artists = model.artists.filter((a) => hit(a.hay));
    artists.sort((a, b) => Number(b.hay.startsWith(terms[0])) - Number(a.hay.startsWith(terms[0])) || model.collator.compare(a.name, b.name));
    return {
      terms,
      artists,
      meetups: model.newestFirst.filter((m) => hit(m.hay)),
      songs: model.songs.filter((s) => hit(s.hay)),
    };
  }

  function resultsHtml(query, limit) {
    const r = search(query);
    if (!r) {
      return `<p class="hint">${esc(T.searchHint(T.songs(model.songCount), T.artistsN(model.artists.length), T.meetupsN(model.meetups.length)))}</p>`;
    }
    if (!r.artists.length && !r.meetups.length && !r.songs.length) {
      return `<div class="empty"><p class="empty__title">${esc(T.searchNone(query.trim()))}</p><p>${esc(T.searchNoneHelp)}</p></div>`;
    }
    const heading = (text, n) => `<h2 class="results__title">${esc(text)} <span class="results__count">${n}</span></h2>`;
    let html = "";
    if (r.artists.length) {
      html += `<section>${heading(T.resultArtists, r.artists.length)}<ul class="artist-list artist-list--results">${r.artists
        .map((a) => artistItem(a, r.terms))
        .join("")}</ul></section>`;
    }
    if (r.meetups.length) {
      html += `<section>${heading(T.resultMeetups, r.meetups.length)}<ul class="meetup-list">${r.meetups
        .map((m) => {
          const inDescription = m.description && r.terms.some((term) => fold(m.description).includes(term));
          return `<li><a href="${hrefMeetup(m)}"><span class="meetup-list__name">${highlight(m.title, r.terms)}</span><span class="meetup-list__date">${esc(
            dateText(m)
          )}</span>${inDescription ? `<span class="meetup-list__description">${highlight(m.description, r.terms)}</span>` : ""}</a></li>`;
        })
        .join("")}</ul></section>`;
    }
    if (r.songs.length) {
      html += `<section>${heading(T.resultSongs, r.songs.length)}<ul class="tracks">${r.songs
        .slice(0, limit)
        .map((s) => trackRow(s.track, { index: s.index, meetup: s.meetup, terms: r.terms, showPosition: false, context: true }))
        .join("")}</ul>${
        r.songs.length > limit
          ? `<button class="btn btn--ghost more-songs" type="button" data-more="${limit + SONGS_PER_PAGE}">${esc(T.moreSongs)}</button>`
          : ""
      }</section>`;
    }
    return html;
  }

  function statusText(query) {
    const r = search(query);
    if (!r) return "";
    if (!r.artists.length && !r.meetups.length && !r.songs.length) return T.searchNone(query.trim());
    return T.searchStatus(T.songs(r.songs.length), T.artistsN(r.artists.length), T.meetupsN(r.meetups.length));
  }

  function viewSearch(query) {
    const html = `${demoBanner()}<section class="search-page">
      <h1 class="visually-hidden">${esc(T.searchTitle)}</h1>
      <form class="search-field" role="search" data-search-form>
        <label class="visually-hidden" for="q-page">${esc(T.searchLabel)}</label>
        ${ICON.search}
        <input id="q-page" type="search" data-search value="${esc(query)}" placeholder="${esc(T.searchPlaceholder)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
      </form>
      <p class="visually-hidden" id="search-status" role="status">${esc(statusText(query))}</p>
      <div class="results" id="results">${resultsHtml(query, SONGS_PER_PAGE)}</div>
    </section>`;
    return { title: query.trim() ? `${T.searchTitle}: ${query.trim()}` : T.searchTitle, html };
  }

  /* ---------------------------------------------------------------------- *
   * Statistics: the numbers, genres and countries
   * ---------------------------------------------------------------------- */

  const number = (n) => new Intl.NumberFormat(T.locale).format(n);

  const regionNames = new Map();
  /** A country's name in the visitor's language, from its two-letter code. */
  function countryName(code) {
    if (!regionNames.has(lang)) {
      let names = null;
      try {
        names = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames([T.locale], { type: "region" }) : null;
      } catch {
        names = null;
      }
      regionNames.set(lang, names);
    }
    const names = regionNames.get(lang);
    try {
      return (names && names.of(code)) || code;
    } catch {
      return code;
    }
  }

  /** MusicBrainz writes genres in lower case. On their own they start with a capital letter. */
  const genreLabel = (name) => name.charAt(0).toLocaleUpperCase(T.locale) + name.slice(1);

  /** The countries with the most songs first, then by name in the visitor's language. */
  function sortedCountries() {
    return model.countries
      .slice()
      .sort((a, b) => b.entries.length - a.entries.length || model.collator.compare(countryName(a.code), countryName(b.code)));
  }

  /** Bars on one shared scale, with the count at the tip. A row with an address is a link. */
  function rankList(rows) {
    const most = Math.max(1, ...rows.map((row) => row.count));
    return `<ol class="rankbars">${rows
      .map((row) => {
        const share = (row.count / most).toFixed(3);
        const inner = `<span class="rankbar__label">${esc(row.label)}</span> <span class="rankbar__track"><span class="rankbar__bar" style="--share: ${share}"></span><span class="rankbar__count">${number(
          row.count
        )}<span class="visually-hidden"> ${esc(T.statSongs(row.count))}</span></span></span>`;
        return row.href ? `<li><a class="rankbar" href="${row.href}">${inner}</a></li>` : `<li><div class="rankbar">${inner}</div></li>`;
      })
      .join("")}</ol>`;
  }

  /** The meetups in numbers, at the top of the statistics page. */
  function dashboard() {
    const s = model.stats;
    const hours = Math.round(s.durationMs / 3600000);
    const minutes = Math.round(s.durationMs / 60000);
    const items = [
      [s.meetups, T.statMeetups(s.meetups)],
      [s.songs, T.statSongs(s.songs)],
      hours >= 1 ? [hours, T.statHours(hours)] : [minutes, T.statMinutes(minutes)],
      [s.artists, T.statArtists(s.artists), "#/artister"],
      s.countries ? [s.countries, T.statCountries(s.countries), "#/lander"] : null,
      s.genres ? [s.genres, T.statGenres(s.genres), "#/genrer"] : null,
    ].filter(Boolean);
    return `<section class="dashboard" aria-label="${esc(T.inNumbers)}">
      <ul class="dashboard__list" data-count="${items.length}" style="--count: ${items.length}">${items
      .map(([value, label, href]) => {
        const inner = `<span class="stat__value">${number(value)}</span> <span class="stat__label">${esc(label)}</span>`;
        return `<li>${href ? `<a class="stat" href="${href}">${inner}</a>` : `<span class="stat">${inner}</span>`}</li>`;
      })
      .join("")}</ul>
    </section>`;
  }

  /** A section of the statistics page: a heading with a small count, then its content. */
  function statSection(id, title, sub, body) {
    return `<section class="stat-section" aria-labelledby="${id}">
      <h2 class="stat-section__title" id="${id}"><span class="stat-section__name">${esc(title)}</span>${
      sub ? ` <span class="stat-section__sub">${esc(sub)}</span>` : ""
    }</h2>
      <div class="stat-section__body">${body}</div>
    </section>`;
  }

  /** One song under a label, for the records. */
  function labelledSong(label, entry) {
    return `<li class="record-item"><p class="record-item__label">${esc(label)}</p><ul class="tracks">${trackRow(entry.track, {
      index: entry.index,
      meetup: entry.meetup,
      showPosition: false,
      context: true,
    })}</ul></li>`;
  }

  function viewStats() {
    const c = model.coverage;
    const sections = [];
    if (model.genres.length) {
      const n = model.genres.length;
      sections.push(
        statSection(
          "stats-genres",
          T.genresTitle,
          `${number(n)} ${T.statGenres(n)}`,
          `${rankList(model.genres.slice(0, TOP_ROWS).map((g) => ({ label: genreLabel(g.name), count: g.entries.length, href: hrefGenre(g) })))}
          <p class="note">${esc(T.genresNote(c.withGenres, c.artists))}</p>
          <a class="more" href="#/genrer">${esc(n > TOP_ROWS ? T.allGenres(n) : T.allGenresShort)}</a>`
        )
      );
    }
    if (model.countries.length) {
      const list = sortedCountries();
      sections.push(
        statSection(
          "stats-countries",
          T.countriesTitle,
          `${number(list.length)} ${T.statCountries(list.length)}`,
          `${rankList(list.slice(0, TOP_ROWS).map((x) => ({ label: countryName(x.code), count: x.entries.length, href: hrefCountry(x) })))}
          <p class="note">${esc(T.countriesNote(c.withCountry, c.artists))}</p>
          <a class="more" href="#/lander">${esc(list.length > TOP_ROWS ? T.allCountries(list.length) : T.allCountriesShort)}</a>`
        )
      );
    }
    const known = model.years.filter((y) => y.year);
    if (known.length) {
      const decades = new Map();
      for (const y of known) {
        const decade = `${y.year.slice(0, 3)}0`;
        decades.set(decade, (decades.get(decade) || 0) + y.entries.length);
      }
      sections.push(
        statSection(
          "stats-years",
          T.yearsTitle,
          T.yearSpan(known[known.length - 1].year, known[0].year),
          `${rankList([...decades].map(([decade, count]) => ({ label: T.decade(decade), count })))}
          <a class="more" href="#/ar">${esc(T.allYears)}</a>`
        )
      );
    }
    if (model.topArtists.length) {
      sections.push(
        statSection("stats-artists", T.topArtistsTitle, null, rankList(model.topArtists.map((a) => ({ label: a.name, count: a.songs, href: hrefArtist(a) }))))
      );
    }
    if (model.repeats.length) {
      sections.push(
        statSection(
          "stats-repeats",
          T.repeatsTitle,
          T.songs(model.repeats.length),
          `<p class="note stat-section__lede">${esc(T.repeatsNote)}</p>
          <ul class="tracks">${model.repeats
            .map((list) => trackRow(list[0].track, { index: list[0].index, meetup: list[0].meetup, showPosition: false, context: [...new Set(list.map((e) => e.meetup))] }))
            .join("")}</ul>`
        )
      );
    }
    const r = model.records;
    const records = [
      r.longest && labelledSong(T.longest, r.longest),
      r.shortest && r.shortest !== r.longest && labelledSong(T.shortest, r.shortest),
      r.oldest && labelledSong(T.oldest(releaseYear(r.oldest.track)), r.oldest),
      r.newest && r.newest !== r.oldest && labelledSong(T.newest(releaseYear(r.newest.track)), r.newest),
    ].filter(Boolean);
    if (records.length) sections.push(statSection("stats-records", T.recordsTitle, null, `<ul class="records">${records.join("")}</ul>`));
    const html = `${demoBanner()}<article class="stats-page">
      <header class="page-head"><h1 class="display page-title">${esc(T.statsTitle)}</h1></header>
      ${dashboard()}
      ${sections.join("")}
    </article>`;
    return { title: T.statsTitle, html };
  }

  function viewGenres() {
    if (!model.genres.length) return viewNotFound();
    const c = model.coverage;
    const html = `${demoBanner()}<a class="back" href="#/statistik">${ICON.back}${esc(T.statsTitle)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(T.genresTitle)}</h1>
        <p class="meta">${esc(T.genresIntro(model.genres.length))}</p>
        <p class="note">${esc(T.genresNote(c.withGenres, c.artists))}</p>
      </header>
      ${rankList(model.genres.map((g) => ({ label: genreLabel(g.name), count: g.entries.length, href: hrefGenre(g) })))}
      <p class="note rank-foot">${esc(T.genresUnknown(c.songs - c.songsWithGenre, c.songs))}</p>`;
    return { title: T.genresTitle, html };
  }

  function viewCountries() {
    if (!model.countries.length) return viewNotFound();
    const c = model.coverage;
    const list = sortedCountries();
    const html = `${demoBanner()}<a class="back" href="#/statistik">${ICON.back}${esc(T.statsTitle)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(T.countriesTitle)}</h1>
        <p class="meta">${esc(T.countriesIntro(list.length))}</p>
        <p class="note">${esc(T.countriesNote(c.withCountry, c.artists))}</p>
      </header>
      ${rankList(list.map((x) => ({ label: countryName(x.code), count: x.entries.length, href: hrefCountry(x) })))}
      <p class="note rank-foot">${esc(T.countriesUnknown(c.songs - c.songsWithCountry, c.songs))}</p>`;
    return { title: T.countriesTitle, html };
  }

  /** Songs under the meetups where they were played, the newest meetup first. */
  function songsByMeetup(entries) {
    const byMeetup = new Map();
    for (const entry of entries) {
      if (!byMeetup.has(entry.meetup)) byMeetup.set(entry.meetup, []);
      byMeetup.get(entry.meetup).push(entry);
    }
    return [...byMeetup]
      .map(
        ([m, list]) => `<section class="appearances">
        <h2 class="appearances__title"><a href="${hrefMeetup(m)}">${esc(m.title)}</a> <span class="appearances__date">${esc(dateText(m))}</span></h2>
        <ul class="tracks">${list.map((entry) => trackRow(entry.track, { index: entry.index, meetup: m, showPosition: false })).join("")}</ul>
      </section>`
      )
      .join("");
  }

  /** A genre's or a country's page: its artists, then its songs by meetup. */
  function groupPage(group, title, back, backLabel) {
    return `${demoBanner()}<article class="group-page">
      <a class="back" href="${back}">${ICON.back}${esc(backLabel)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(title)}</h1>
        <p class="meta">${esc(T.groupMeta(T.songs(group.entries.length), T.artistsN(group.artists.length), T.meetupsN(group.meetupCount)))}</p>
      </header>
      <section class="related" aria-labelledby="related-title">
        <h2 class="related__title" id="related-title">${esc(T.artistsHeading)}</h2>
        <ul class="namelist">${group.artists.map((a) => `<li><a href="${hrefArtist(a)}">${esc(a.name)}</a></li>`).join("")}</ul>
      </section>
      ${songsByMeetup(group.entries)}
    </article>`;
  }

  function viewGenre(key) {
    const g = model.genreByKey.get(String(key).toLowerCase());
    if (!g) return viewNotFound();
    const title = genreLabel(g.name);
    return { title, html: groupPage(g, title, "#/genrer", T.allGenresShort) };
  }

  function viewCountry(key) {
    const c = model.countryByKey.get(String(key).toLowerCase());
    if (!c) return viewNotFound();
    const title = countryName(c.code);
    return { title, html: groupPage(c, title, "#/lander", T.allCountriesShort) };
  }

  /** An artist's country and genres, each a link to its page. */
  function artistFacts(a) {
    const parts = [];
    const country = a.country ? model.countryByKey.get(a.country.toLowerCase()) : null;
    if (country) parts.push(T.fromCountry(`<a href="${hrefCountry(country)}">${esc(countryName(country.code))}</a>`));
    const genres = (a.genres || []).map((g) => model.genreByKey.get(g)).filter(Boolean);
    if (genres.length) parts.push(`${genres.map((g, i) => `<a href="${hrefGenre(g)}">${esc(i ? g.name : genreLabel(g.name))}</a>`).join(", ")}.`);
    return parts.length ? `<p class="meta artist__facts">${parts.join(" ")}</p>` : "";
  }

  function viewNoData() {
    const text = DATA && Array.isArray(DATA.meetups) ? esc(T.noMeetups(DATA.prefix || "!")) : T.noData;
    return {
      title: T.noDataTitle,
      html: `<section class="page-head notice"><h1 class="display page-title">${esc(T.noDataTitle)}</h1><p class="lede">${text}</p></section>`,
    };
  }

  function viewNotFound() {
    return {
      title: T.notFoundTitle,
      html: `<section class="page-head notice"><h1 class="display page-title">${esc(T.notFoundTitle)}</h1><p class="lede">${esc(T.notFound)}</p>
        <div class="actions"><a class="btn btn--ghost" href="#/">${esc(T.toHome)}</a></div></section>`,
    };
  }

  /* ---------------------------------------------------------------------- *
   * Page chrome
   * ---------------------------------------------------------------------- */

  const el = {
    skip: document.getElementById("skip"),
    masthead: document.getElementById("masthead"),
    view: document.getElementById("view"),
    dock: document.getElementById("dock"),
    player: document.getElementById("player"),
    frame: document.getElementById("player-frame"),
    close: document.getElementById("player-close"),
    tabbar: document.getElementById("tabbar"),
    toast: document.getElementById("toast"),
  };

  function renderChrome() {
    document.documentElement.lang = lang;
    el.skip.textContent = T.skip;
    el.masthead.innerHTML = `<div class="masthead__inner">
      <a class="wordmark" href="#/" aria-label="${esc(T.homeLink)}"><span>${SITE}</span></a>
      <nav class="topnav" aria-label="${esc(T.mainNav)}">
        <a href="#/" data-nav="home">${esc(T.tabs.home)}</a>
        <a href="${artistsHref}" data-nav="artists">${esc(T.tabs.artists)}</a>
        <a href="#/statistik" data-nav="stats">${esc(T.tabs.stats)}</a>
      </nav>
      ${
        hasMeetups
          ? `<form class="topsearch" role="search" data-search-form>
        <label class="visually-hidden" for="q-top">${esc(T.searchLabel)}</label>
        ${ICON.search}
        <input id="q-top" type="search" data-search placeholder="${esc(T.searchShort)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
        <kbd aria-hidden="true">/</kbd>
      </form>`
          : ""
      }
    </div>`;
    const tabs = [
      ["home", "#/", ICON.record],
      ["artists", artistsHref, ICON.mic],
      ["stats", "#/statistik", ICON.chart],
      ["search", "#/sok", ICON.search],
    ];
    el.tabbar.setAttribute("aria-label", T.mainNav);
    el.tabbar.innerHTML = tabs.map(([key, href, icon]) => `<a href="${href}" data-nav="${key}">${icon}<span>${esc(T.tabs[key])}</span></a>`).join("");
    el.close.setAttribute("aria-label", T.closePlayer);
    el.close.innerHTML = ICON.close;
    el.player.setAttribute("aria-label", T.playerTitle);
  }

  const SECTION = {
    home: "home",
    meetup: "home",
    artists: "artists",
    artist: "artists",
    stats: "stats",
    years: "stats",
    year: "stats",
    genres: "stats",
    genre: "stats",
    countries: "stats",
    country: "stats",
    search: "search",
  };
  function updateNav(name) {
    const section = SECTION[name];
    document.querySelectorAll("[data-nav]").forEach((link) => {
      if (link.dataset.nav !== section) link.removeAttribute("aria-current");
      else link.setAttribute("aria-current", name === section ? "page" : "true");
    });
  }

  function fixLogos() {
    document.querySelectorAll("img[data-logo]").forEach((img) => {
      // Without the logo file the footer keeps only the sentence, which names Spotify in words.
      const fail = () => {
        logoFailed = true;
        document.querySelectorAll(".spotify-mark").forEach((mark) => mark.remove());
      };
      if (img.complete && img.naturalWidth === 0) fail();
      else img.addEventListener("error", fail, { once: true });
    });
  }

  let toastTimer = 0;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("is-visible"), 4500);
  }

  function observeSizes() {
    const root = document.documentElement.style;
    const update = () => {
      root.setProperty("--dock-h", `${Math.ceil(el.dock.getBoundingClientRect().height)}px`);
      root.setProperty("--masthead-h", `${Math.ceil(el.masthead.getBoundingClientRect().height)}px`);
    };
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(update);
      observer.observe(el.dock);
      observer.observe(el.masthead);
    }
    window.addEventListener("resize", update);
    update();
  }

  /* ---------------------------------------------------------------------- *
   * Routing
   * ---------------------------------------------------------------------- */

  const currentHash = () => location.hash || "#/";

  function parseRoute() {
    const raw = currentHash().replace(/^#\/?/, "");
    const at = raw.indexOf("?");
    const path = at < 0 ? raw : raw.slice(0, at);
    const params = new URLSearchParams(at < 0 ? "" : raw.slice(at + 1));
    const parts = path
      .split("/")
      .filter(Boolean)
      .map((part) => {
        try {
          return decodeURIComponent(part);
        } catch {
          return part;
        }
      });
    if (!parts.length) return { name: "home" };
    if (parts[0] === "traff" && parts[1]) return { name: "meetup", id: parts[1] };
    if (parts[0] === "artister") return { name: "artists", order: parts[1] === "ar" ? "year" : "name", view: params.get("vy") === "album" ? "album" : "list" };
    if (parts[0] === "artist" && parts[1]) return { name: "artist", key: parts[1] };
    if (parts[0] === "statistik") return { name: "stats" };
    if (parts[0] === "ar") return parts[1] ? { name: "year", key: parts[1] } : { name: "years" };
    if (parts[0] === "genrer") return { name: "genres" };
    if (parts[0] === "genre" && parts[1]) return { name: "genre", key: parts[1] };
    if (parts[0] === "lander") return { name: "countries" };
    if (parts[0] === "land" && parts[1]) return { name: "country", key: parts[1] };
    if (parts[0] === "sok") return { name: "search", q: params.get("q") || "" };
    return { name: "notfound" };
  }

  let shownHash = null;
  let artistsHref = hrefArtists("name", "list"); // How the artists were last shown, for the links back to them.
  let navigating = false; // true when the change came from a click on a link
  let keepFocus = false; // true when the change came from typing in the top search field
  const scrollMemory = new Map();

  function render({ keepScroll = false } = {}) {
    const route = parseRoute();
    let view;
    if (!hasMeetups) view = viewNoData();
    else if (route.name === "home") view = viewHome();
    else if (route.name === "meetup") view = viewMeetup(route.id);
    else if (route.name === "artists") view = viewArtists(route.order, route.view);
    else if (route.name === "artist") view = viewArtist(route.key);
    else if (route.name === "stats") view = viewStats();
    else if (route.name === "years") view = viewYears();
    else if (route.name === "year") view = viewYear(route.key);
    else if (route.name === "genres") view = viewGenres();
    else if (route.name === "genre") view = viewGenre(route.key);
    else if (route.name === "countries") view = viewCountries();
    else if (route.name === "country") view = viewCountry(route.key);
    else if (route.name === "search") view = viewSearch(route.q);
    else view = viewNotFound();

    el.view.innerHTML = view.html + colophon();
    document.title = view.title ? `${view.title} – ${SITE}` : SITE;
    if (hasMeetups && route.name === "artists") {
      // The tabs and the artist pages' back links lead to the artists as they were last shown.
      artistsHref = hrefArtists(route.order, route.view);
      document.querySelectorAll("a[data-nav='artists']").forEach((link) => link.setAttribute("href", artistsHref));
    }
    updateNav(route.name);
    document.querySelectorAll("[data-search]").forEach((input) => {
      if (input !== document.activeElement) input.value = route.name === "search" ? route.q : "";
    });
    fixLogos();
    refreshPlayingUi();

    if (!keepScroll) {
      const saved = scrollMemory.get(currentHash());
      window.scrollTo(0, navigating || saved === undefined ? 0 : saved);
    }
    if (navigating && !keepFocus) {
      const pageInput = route.name === "search" ? document.getElementById("q-page") : null;
      if (pageInput && pageInput.offsetParent !== null) pageInput.focus({ preventScroll: true });
      else el.view.focus({ preventScroll: true });
    }
    navigating = false;
    keepFocus = false;
    shownHash = currentHash();
  }

  /* ---------------------------------------------------------------------- *
   * Search
   * ---------------------------------------------------------------------- */

  let searchTimer = 0;

  function runSearch(query) {
    const trimmed = query.trim();
    const hash = trimmed ? `#/sok?q=${encodeURIComponent(trimmed)}` : "#/sok";
    if (parseRoute().name === "search") {
      if (hash !== currentHash()) history.replaceState(history.state, "", hash);
      shownHash = currentHash();
      updateResults(query, SONGS_PER_PAGE);
    } else if (trimmed) {
      navigating = true;
      keepFocus = true;
      location.hash = hash;
    }
  }

  function updateResults(query, limit) {
    const results = document.getElementById("results");
    if (!results) return;
    results.innerHTML = resultsHtml(query, limit);
    const status = document.getElementById("search-status");
    if (status) status.textContent = statusText(query);
    document.title = query.trim() ? `${T.searchTitle}: ${query.trim()} – ${SITE}` : `${T.searchTitle} – ${SITE}`;
    refreshPlayingUi();
  }

  function focusSearch() {
    const top = document.getElementById("q-top");
    if (top && top.offsetParent !== null) {
      top.focus();
      top.select();
      return;
    }
    const page = document.getElementById("q-page");
    if (page) {
      page.focus();
      return;
    }
    navigating = true;
    location.hash = "#/sok";
  }

  /* ---------------------------------------------------------------------- *
   * The player (Spotify's embed, through its iFrame API)
   * ---------------------------------------------------------------------- */

  const player = { controller: null, creating: false, uri: null, playingUri: null, paused: true, fallback: false, hintTimer: 0, startedFor: null };
  let apiPromise = null;

  function loadApi() {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 12000);
      window.onSpotifyIframeApiReady = (api) => {
        clearTimeout(timer);
        resolve(api);
      };
      const script = document.createElement("script");
      script.src = IFRAME_API;
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error("load"));
      };
      document.head.append(script);
    });
    return apiPromise;
  }

  function openPlayer() {
    el.player.hidden = false;
  }

  function closePlayer() {
    if (player.controller) {
      try {
        player.controller.destroy();
      } catch {
        // The embed may already be gone.
      }
    }
    clearTimeout(player.hintTimer);
    Object.assign(player, { controller: null, creating: false, uri: null, playingUri: null, paused: true, startedFor: null });
    el.frame.replaceChildren();
    el.player.hidden = true;
    refreshPlayingUi();
  }

  function onPlay(uri) {
    if (DEMO) {
      toast(T.demoNoPlay);
      return;
    }
    if (!/^spotify:(track|episode|playlist|album):[A-Za-z0-9]+$/.test(uri)) {
      toast(T.localNoPlay);
      return;
    }
    if ((uri === player.uri || uri === player.playingUri) && player.controller) {
      player.controller.togglePlay();
      return;
    }
    load(uri);
  }

  function watchForStart(uri) {
    clearTimeout(player.hintTimer);
    player.hintTimer = setTimeout(() => {
      if (player.uri === uri && player.startedFor !== uri) toast(T.pressPlay);
    }, 2500);
  }

  async function load(uri) {
    openPlayer();
    player.uri = uri;
    player.playingUri = null;
    player.paused = true;
    player.startedFor = null;
    refreshPlayingUi();
    if (player.fallback) {
      fallbackEmbed(uri);
      return;
    }
    let api;
    try {
      api = await loadApi();
    } catch {
      player.fallback = true;
      fallbackEmbed(uri);
      return;
    }
    if (player.uri !== uri) return; // Another song was chosen while the API loaded.
    if (player.controller) {
      player.controller.loadEntity(uri);
      player.controller.play();
      watchForStart(uri);
      return;
    }
    if (player.creating) return;
    player.creating = true;
    const host = document.createElement("div");
    el.frame.replaceChildren(host);
    api.createController(host, { uri, width: "100%", height: PLAYER_HEIGHT }, (controller) => {
      player.creating = false;
      player.controller = controller;
      const iframe = el.frame.querySelector("iframe");
      if (iframe) iframe.title = T.playerTitle;
      controller.addListener("ready", () => {
        if (player.uri && player.startedFor !== player.uri) controller.play();
      });
      controller.addListener("playback_started", (event) => {
        player.startedFor = player.uri;
        player.playingUri = (event && event.data && event.data.playingURI) || player.uri;
        player.paused = false;
        refreshPlayingUi();
      });
      controller.addListener("playback_update", (event) => {
        const data = (event && event.data) || {};
        if (data.playingURI) player.playingUri = data.playingURI;
        player.paused = Boolean(data.isPaused);
        refreshPlayingUi();
      });
      if (player.uri && player.uri !== uri) controller.loadEntity(player.uri);
    });
    watchForStart(uri);
  }

  /** Without the iFrame API (blocked or offline), a plain embed still lets people press play. */
  function fallbackEmbed(uri) {
    const m = /^spotify:(track|episode|playlist|album):([A-Za-z0-9]+)$/.exec(uri);
    if (!m) {
      closePlayer();
      toast(T.playerFailed);
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.src = `https://open.spotify.com/embed/${m[1]}/${m[2]}`;
    iframe.title = T.playerTitle;
    iframe.width = "100%";
    iframe.height = String(PLAYER_HEIGHT);
    iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    iframe.loading = "lazy";
    iframe.addEventListener("error", () => toast(T.playerFailed));
    el.frame.replaceChildren(iframe);
  }

  function refreshPlayingUi() {
    document.querySelectorAll("[data-play]").forEach((button) => {
      const uri = button.dataset.play;
      // A list button follows the loaded list; a song button follows the song that is playing.
      const current = button.hasAttribute("data-list") ? uri === player.uri : uri === (player.playingUri || player.uri);
      const playing = current && !player.paused;
      button.classList.toggle("is-current", current);
      button.classList.toggle("is-playing", playing);
      const label = button.dataset.label || "";
      button.setAttribute("aria-label", playing ? T.pause(label) : T.play(label));
      const text = button.querySelector(".btn__label");
      if (text) text.textContent = playing ? button.dataset.pauseText || T.pauseList : button.dataset.playText || T.playList;
      const row = button.closest(".track");
      if (row) row.classList.toggle("is-current", current);
    });
  }

  /* ---------------------------------------------------------------------- *
   * Events
   * ---------------------------------------------------------------------- */

  function switchLanguage() {
    lang = T.other;
    T = STRINGS[lang];
    try {
      localStorage.setItem(LANGUAGE_KEY, lang);
    } catch {
      // Without storage the choice lasts until the page is reloaded.
    }
    renderChrome();
    render({ keepScroll: true });
    const toggle = document.querySelector("[data-action='language']");
    if (toggle) toggle.focus({ preventScroll: true });
  }

  function jumpTo(id) {
    const section = document.getElementById(id);
    if (!section) return;
    const heading = section.querySelector("h2");
    if (heading) heading.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: smooth(), block: "start" });
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const play = target.closest("[data-play]");
    if (play) {
      onPlay(play.dataset.play);
      return;
    }
    const jump = target.closest("[data-jump]");
    if (jump) {
      jumpTo(jump.dataset.jump);
      return;
    }
    const more = target.closest("[data-more]");
    if (more) {
      const route = parseRoute();
      updateResults(route.q || "", Number(more.dataset.more) || SONGS_PER_PAGE);
      return;
    }
    if (target.closest("[data-action='language']")) {
      switchLanguage();
      return;
    }
    const link = target.closest("a[href^='#']");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.getAttribute("href") === currentHash()) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: smooth() });
      if (parseRoute().name === "search") focusSearch();
    } else {
      navigating = true;
    }
  });

  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches("[data-search]")) return;
    document.querySelectorAll("[data-search]").forEach((other) => {
      if (other !== input) other.value = input.value;
    });
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(input.value), 140);
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-search-form]")) return;
    event.preventDefault();
    const input = form.querySelector("input");
    clearTimeout(searchTimer);
    runSearch(input.value);
    if (input.id === "q-page") input.blur(); // Hides the keyboard on phones.
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const typing = target && target.closest("input, textarea, select, [contenteditable='true']");
    const slash = event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
    const commandK = (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k";
    if (hasMeetups && (slash || commandK)) {
      event.preventDefault();
      focusSearch();
    } else if (event.key === "Escape" && target && target.matches("[data-search]")) {
      if (target.value) {
        target.value = "";
        target.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        target.blur();
      }
    }
  });

  window.addEventListener("hashchange", () => {
    if (shownHash) scrollMemory.set(shownHash, window.scrollY);
    render();
  });

  el.skip.addEventListener("click", () => {
    el.view.focus();
    el.view.scrollIntoView({ block: "start" });
  });
  el.close.addEventListener("click", closePlayer);

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  renderChrome();
  observeSizes();
  render();
})();
