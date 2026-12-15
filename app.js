/*
 * Musikträffar: a static site that shows the songs from our music meetups.
 * Reads window.MUSIKTRAFFAR_DATA (data/musiktraffar.js, written by scripts/sync.mjs) and
 * window.MUSIKTRAFFAR_CONFIG (config.js). No build step and no dependencies.
 */
(() => {
  "use strict";

  const CONFIG = Object.assign(
    { language: "sv", appleMusicLinks: true, appleMusicStorefront: "se", spotifyLogo: "" },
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
  const PRIVACY_URL = "https://www.spotify.com/legal/privacy-policy/";
  const COOKIES_URL = "https://www.spotify.com/legal/cookies-policy/";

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
      tabs: { home: "Träffar", artists: "Artister", search: "Sök", about: "Om" },
      searchLabel: "Sök",
      searchPlaceholder: "Sök låt, artist, album eller träff",
      searchShort: "Sök",
      songs: (n) => `${n} ${n === 1 ? "låt" : "låtar"}`,
      artistsN: (n) => `${n} ${n === 1 ? "artist" : "artister"}`,
      meetupsN: (n) => `${n} ${n === 1 ? "träff" : "träffar"}`,
      meetupWord: "Träff",
      latestNo: (n) => `Träff ${n}, den senaste`,
      summary: (meetups, since, songs, artists) => `${meetups} sedan ${since}, med ${songs} av ${artists}.`,
      allMeetups: "Alla träffar",
      undated: "Utan datum",
      playList: "Spela listan",
      pauseList: "Pausa listan",
      listenOnSpotify: "Lyssna på Spotify",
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
      letters: "Hoppa till bokstav",
      songsAt: (songs, meetups) => `${songs} på ${meetups}.`,
      searchTitle: "Sök",
      searchHint: (songs, artists, meetups) => `Sök bland ${songs}, ${artists} och ${meetups}.`,
      searchNone: (q) => `Inget hittades för ”${q}”.`,
      searchNoneHelp: "Prova ett kortare ord eller en annan stavning.",
      searchStatus: (songs, artists, meetups) => `${songs}, ${artists} och ${meetups}.`,
      resultArtists: "Artister",
      resultMeetups: "Träffar",
      resultSongs: "Låtar",
      moreSongs: "Visa fler låtar",
      aboutTitle: "Om Musikträffar",
      aboutIntro: (prefix) =>
        `Här samlas låtarna från våra musikträffar. Varje spellista i Spotify vars namn börjar med ”${prefix}” är en träff, med låtarna som valdes på den.`,
      aboutUpdated: (date) => `Sidan uppdateras när någon hämtar spellistorna från Spotify igen. Senast det hände var ${date}.`,
      aboutListenTitle: "Lyssna",
      aboutListen:
        "Tryck på spela för att lyssna i Spotifys spelare här på sidan. Ibland spelar den bara ett klipp på under 30 sekunder. Öppna då låten i Spotify för att höra hela.",
      aboutAppleTitle: "Apple Music",
      aboutApple: "Apple Music-länkarna söker efter låten i Apple Music. För låtar med vanliga namn kan sökningen visa fel låt först.",
      aboutPrivacyTitle: "Integritet",
      aboutPrivacy:
        "Sidan har ingen statistik och inga egna cookies. Den sparar bara ditt språkval i webbläsaren. Typsnittet hämtas från Google Fonts och omslagen från Spotify.",
      aboutSpotify: (privacy, cookies) =>
        `När du trycker på spela laddas Spotifys spelare från open.spotify.com. Då gäller Spotifys ${privacy} och ${cookies}.`,
      privacyPolicy: "integritetspolicy",
      cookiesPolicy: "cookiepolicy",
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
      updated: (date) => `Uppdaterad ${date}.`,
    },
    en: {
      locale: "en-GB",
      other: "sv",
      switchLanguage: "På svenska",
      skip: "Skip to content",
      homeLink: "Musikträffar, home",
      mainNav: "Main menu",
      tabs: { home: "Meetups", artists: "Artists", search: "Search", about: "About" },
      searchLabel: "Search",
      searchPlaceholder: "Search songs, artists, albums or meetups",
      searchShort: "Search",
      songs: (n) => `${n} ${n === 1 ? "song" : "songs"}`,
      artistsN: (n) => `${n} ${n === 1 ? "artist" : "artists"}`,
      meetupsN: (n) => `${n} ${n === 1 ? "meetup" : "meetups"}`,
      meetupWord: "Meetup",
      latestNo: (n) => `Meetup ${n}, the latest`,
      summary: (meetups, since, songs, artists) => `${meetups} since ${since}, with ${songs} by ${artists}.`,
      allMeetups: "All meetups",
      undated: "No date",
      playList: "Play the list",
      pauseList: "Pause the list",
      listenOnSpotify: "Listen on Spotify",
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
      letters: "Jump to letter",
      songsAt: (songs, meetups) => `${songs} at ${meetups}.`,
      searchTitle: "Search",
      searchHint: (songs, artists, meetups) => `Search ${songs}, ${artists} and ${meetups}.`,
      searchNone: (q) => `Nothing found for “${q}”.`,
      searchNoneHelp: "Try a shorter word or a different spelling.",
      searchStatus: (songs, artists, meetups) => `${songs}, ${artists} and ${meetups}.`,
      resultArtists: "Artists",
      resultMeetups: "Meetups",
      resultSongs: "Songs",
      moreSongs: "Show more songs",
      aboutTitle: "About Musikträffar",
      aboutIntro: (prefix) =>
        `This is where the songs from our music meetups live. Every Spotify playlist whose name starts with “${prefix}” is a meetup, with the songs chosen at it.`,
      aboutUpdated: (date) => `The site is updated when someone fetches the playlists from Spotify again. That last happened on ${date}.`,
      aboutListenTitle: "Listening",
      aboutListen:
        "Press play to listen in Spotify's player on this page. Sometimes it only plays a clip shorter than 30 seconds. Open the song in Spotify to hear all of it.",
      aboutAppleTitle: "Apple Music",
      aboutApple: "The Apple Music links search for the song in Apple Music. For songs with common names, the search may show the wrong song first.",
      aboutPrivacyTitle: "Privacy",
      aboutPrivacy:
        "The site has no analytics and no cookies of its own. It only saves your language choice in the browser. The typeface comes from Google Fonts and the artwork from Spotify.",
      aboutSpotify: (privacy, cookies) =>
        `When you press play, Spotify's player loads from open.spotify.com, and Spotify's ${privacy} and ${cookies} apply.`,
      privacyPolicy: "privacy policy",
      cookiesPolicy: "cookie policy",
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

  /* ---------------------------------------------------------------------- *
   * The data, indexed for the views
   * ---------------------------------------------------------------------- */

  function largestImage(images) {
    const list = (Array.isArray(images) ? images : []).filter((image) => image && safeImage(image.url));
    if (!list.length) return null;
    return list.slice().sort((a, b) => (Number(b.w) || 0) - (Number(a.w) || 0))[0];
  }

  function buildModel(raw) {
    const collator = new Intl.Collator("sv", { sensitivity: "base", numeric: true });
    const prefix = typeof raw.prefix === "string" ? raw.prefix : "!";
    const meetups = (Array.isArray(raw.meetups) ? raw.meetups : [])
      .filter((m) => m && m.id)
      .map((m) => ({
        id: String(m.id),
        name: String(m.name || ""),
        // Shown exactly as in Spotify, "!" included: Spotify's guidelines don't allow changing names.
        title: String(m.name || "").trim(),
        description: String(m.description || ""),
        url: safeUrl(m.url),
        uri: typeof m.uri === "string" ? m.uri : null,
        date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || "") ? m.date : null,
        datePrecision: m.datePrecision === "month" ? "month" : "day",
        dateSource: m.dateSource || null,
        tracks: (Array.isArray(m.tracks) ? m.tracks : []).filter((t) => t && typeof t.name === "string"),
      }));

    const dated = meetups
      .filter((m) => m.date)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : collator.compare(a.name, b.name)));
    dated.forEach((m, i) => {
      m.number = i + 1;
    });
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

    const songs = [];
    for (const m of newestFirst) {
      m.tracks.forEach((t, index) => {
        const names = t.type === "episode" ? [t.show && t.show.name] : (t.artists || []).map((a) => a && a.name);
        songs.push({ meetup: m, track: t, index, hay: fold([t.name, ...names, t.album && t.album.name].filter(Boolean).join("\n")) });
      });
    }

    return {
      prefix,
      collator,
      meetups,
      chronological,
      newestFirst,
      byId: new Map(meetups.map((m) => [m.id, m])),
      artists: artistList,
      artistByKey: new Map(artistList.map((a) => [a.key, a])),
      songs,
      songCount,
    };
  }

  const model = DATA && Array.isArray(DATA.meetups) ? buildModel(DATA) : null;
  const hasMeetups = Boolean(model && model.meetups.length);

  /* ---------------------------------------------------------------------- *
   * Pieces of markup
   * ---------------------------------------------------------------------- */

  const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    bang: '<svg class="bang" viewBox="0 0 10 28" aria-hidden="true"><rect x="0.5" width="9" height="18.5" rx="2.5"/><circle cx="5" cy="24" r="4"/></svg>',
    play: '<svg class="i i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>',
    pause: '<svg class="i i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1" fill="currentColor"/></svg>',
    bars: '<span class="bars" aria-hidden="true"><span></span><span></span><span></span></span>',
    record: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/></svg>`,
    mic: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>`,
    search: `<svg class="i-search" viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
    info: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.01"/></svg>`,
    close: `<svg viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>`,
    back: `<svg class="i-back" viewBox="0 0 24 24" aria-hidden="true" ${STROKE}><path d="M14.5 6 8.5 12l6 6"/></svg>`,
  };

  const hrefMeetup = (m) => `#/traff/${encodeURIComponent(m.id)}`;
  const hrefArtist = (a) => `#/artist/${encodeURIComponent(a.key)}`;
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
        ${context ? `<p class="track__context">${esc(T.at)} <a href="${hrefMeetup(meetup)}">${esc(meetup.title)}</a></p>` : ""}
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
      ${updated ? `<p>${esc(T.updated(updated))}</p>` : ""}
      <p><button class="linkish" type="button" data-action="language" lang="${T.other}">${esc(T.switchLanguage)}</button></p>
    </footer>`;
  }

  /* ---------------------------------------------------------------------- *
   * Views
   * ---------------------------------------------------------------------- */

  function viewHome() {
    const latest = model.newestFirst.find((m) => m.number && m.tracks.length) || model.newestFirst.find((m) => m.tracks.length);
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

  function viewArtists() {
    const groups = new Map();
    for (const a of model.artists) {
      const letter = letterOf(a.name);
      if (!groups.has(letter)) groups.set(letter, []);
      groups.get(letter).push(a);
    }
    const list = [...groups].map(([letter, artists], i) => ({ letter, artists, id: `letter-${i}` }));
    const html = `${demoBanner()}<header class="page-head">
        <h1 class="display page-title">${esc(T.artistsTitle)}</h1>
        <p class="meta">${esc(T.artistsIntro(T.artistsN(model.artists.length), T.meetupsN(model.meetups.length)))}</p>
      </header>
      <nav class="letters" aria-label="${esc(T.letters)}">${list
        .map((g) => `<button type="button" data-letter="${g.id}">${esc(g.letter)}</button>`)
        .join("")}</nav>
      <div class="letter-groups">${list
        .map(
          (g) => `<section class="letter-group" id="${g.id}" aria-labelledby="${g.id}-title">
        <h2 class="letter-group__title" id="${g.id}-title" tabindex="-1">${esc(g.letter)}</h2>
        <ul class="artist-list">${g.artists.map((a) => artistItem(a)).join("")}</ul>
      </section>`
        )
        .join("")}</div>`;
    return { title: T.artistsTitle, html };
  }

  function artistItem(a, terms) {
    return `<li><a href="${hrefArtist(a)}"><span class="artist-list__name">${highlight(a.name, terms)}</span><span class="artist-list__count">${esc(
      T.songs(a.songs)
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
    const html = `${demoBanner()}<article class="artist">
      <a class="back" href="#/artister">${ICON.back}${esc(T.artistsTitle)}</a>
      <header class="page-head">
        <h1 class="display page-title">${esc(a.name)}</h1>
        <p class="meta">${esc(T.songsAt(T.songs(a.songs), T.meetupsN(a.meetupCount)))}</p>
        ${
          a.url || apple
            ? `<div class="actions">${a.url ? `<a class="btn btn--ghost" href="${esc(a.url)}" target="_blank" rel="noopener">${esc(T.listenOnSpotify)}</a>` : ""}${
                apple ? `<a class="btn btn--ghost" href="${esc(apple)}" target="_blank" rel="noopener">Apple Music</a>` : ""
              }</div>`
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

  function viewAbout() {
    const link = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${esc(text)}</a>`;
    const updated = DATA && DATA.generatedAt ? formatTimestamp(DATA.generatedAt) : "";
    const html = `<article class="about">
      <header class="page-head"><h1 class="display page-title">${esc(T.aboutTitle)}</h1></header>
      <div class="prose">
        <p class="lede">${esc(T.aboutIntro((model && model.prefix) || "!"))}</p>
        ${updated ? `<p>${esc(T.aboutUpdated(updated))}</p>` : ""}
        <h2>${esc(T.aboutListenTitle)}</h2>
        <p>${esc(T.aboutListen)}</p>
        ${CONFIG.appleMusicLinks ? `<h2>${esc(T.aboutAppleTitle)}</h2><p>${esc(T.aboutApple)}</p>` : ""}
        <h2>${esc(T.aboutPrivacyTitle)}</h2>
        <p>${esc(T.aboutPrivacy)}</p>
        <p>${T.aboutSpotify(link(PRIVACY_URL, T.privacyPolicy), link(COOKIES_URL, T.cookiesPolicy))}</p>
      </div>
    </article>`;
    return { title: T.aboutTitle, html };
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
      <a class="wordmark" href="#/" aria-label="${esc(T.homeLink)}">${ICON.bang}<span>${SITE}</span></a>
      <nav class="topnav" aria-label="${esc(T.mainNav)}">
        <a href="#/" data-nav="home">${esc(T.tabs.home)}</a>
        <a href="#/artister" data-nav="artists">${esc(T.tabs.artists)}</a>
        <a href="#/om" data-nav="about">${esc(T.tabs.about)}</a>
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
      ["artists", "#/artister", ICON.mic],
      ["search", "#/sok", ICON.search],
      ["about", "#/om", ICON.info],
    ];
    el.tabbar.setAttribute("aria-label", T.mainNav);
    el.tabbar.innerHTML = tabs.map(([key, href, icon]) => `<a href="${href}" data-nav="${key}">${icon}<span>${esc(T.tabs[key])}</span></a>`).join("");
    el.close.setAttribute("aria-label", T.closePlayer);
    el.close.innerHTML = ICON.close;
    el.player.setAttribute("aria-label", T.playerTitle);
  }

  const SECTION = { home: "home", meetup: "home", artists: "artists", artist: "artists", search: "search", about: "about" };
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
    if (parts[0] === "artister") return { name: "artists" };
    if (parts[0] === "artist" && parts[1]) return { name: "artist", key: parts[1] };
    if (parts[0] === "sok") return { name: "search", q: params.get("q") || "" };
    if (parts[0] === "om") return { name: "about" };
    return { name: "notfound" };
  }

  let shownHash = null;
  let navigating = false; // true when the change came from a click on a link
  let keepFocus = false; // true when the change came from typing in the top search field
  const scrollMemory = new Map();

  function render({ keepScroll = false } = {}) {
    const route = parseRoute();
    let view;
    if (route.name === "about") view = viewAbout();
    else if (!hasMeetups) view = viewNoData();
    else if (route.name === "home") view = viewHome();
    else if (route.name === "meetup") view = viewMeetup(route.id);
    else if (route.name === "artists") view = viewArtists();
    else if (route.name === "artist") view = viewArtist(route.key);
    else if (route.name === "search") view = viewSearch(route.q);
    else view = viewNotFound();

    el.view.innerHTML = view.html + colophon();
    document.title = view.title ? `${view.title} – ${SITE}` : SITE;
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
      if (text) text.textContent = playing ? T.pauseList : T.playList;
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
    const letter = target.closest("[data-letter]");
    if (letter) {
      jumpTo(letter.dataset.letter);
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
