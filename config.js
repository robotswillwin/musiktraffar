/*
 * Settings for the site. Edit, then reload the page.
 * The Spotify sync has its own settings in sync.config.json.
 */
window.MUSIKTRAFFAR_CONFIG = {
  // "sv" or "en". Empty follows the visitor's browser. Visitors can switch in the footer.
  language: "sv",

  // A link to Apple Music's search for every song and artist. Set to false to remove them.
  appleMusicLinks: true,

  // Apple Music storefront (two-letter country code) used in those links.
  appleMusicStorefront: "se",

  // A link to Songkick's search on every artist page, to see if the artist has concerts
  // coming up. Set to false to remove it.
  songkickLinks: true,

  // Spotify's logo, which credits Spotify wherever its content is shown. Until the file
  // exists the page shows the word "Spotify" instead. Use the white logo (dark background).
  spotifyLogo: "assets/spotify-logo-white.svg",
};
