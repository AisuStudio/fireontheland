/* ==========================================================================
   Inhalt der Wortkarte · getrennt von der Technik
   --------------------------------------------------------------------------
   Diese Datei ist das Inhaltsmodell. Die Welt (world.js) liest nur von hier.
   Alles, was Sprache, Stimmen, Orte und Geschichten betrifft, entscheidet die
   Gemeinschaft (OCAP®). Bis zur Freigabe stehen überall Platzhalter.

   Regeln
   - Keine Dene-Wörter erfinden oder aus Wörterbüchern/dem Netz übernehmen.
   - Ortsnamen immer indigen. Belegte Schreibweise mit Quelle, sonst Platzhalter.
   - Jede Aufnahme: sprechende Person, Einverständnis, Speicherort, Löschrecht.

   Koordinaten: Meter um den Kartenmittelpunkt (x nach Osten, y nach Süden),
   gleiche Projektion wie map-data.js.
   ========================================================================== */
window.CONTENT = {
  version: 1,
  status: "prototype · placeholders only",

  /* Sprache und Schreibweise: Entscheidungen der Kuratorin */
  language: {
    name: "Dene Zhatıé",
    glottal: "ɂ",          // ɂ (U+0242) oder ʔ (U+0294), entscheidet die Kuratorin
    dotlessI: true,        // Tastatur schreibt ı statt i
    approvedBy: null       // Name der Kuratorin, wenn freigegeben
  },

  /* Ortsnamen auf der Karte. Nur indigene Namen. */
  placeNames: [
    { id: "dehcho-w", text: "Dehcho", x: -2550, y: -2800, source: "OpenStreetMap name:xsl", verified: false },
    { id: "dehcho-e", text: "Dehcho", x: 2830, y: -1200, source: "OpenStreetMap name:xsl", verified: false },
    { id: "liidlii-kue", text: "Łı́ı́dlı̨ı̨ Kų́ę́", x: 150, y: -450, source: "Schreibweise wie im Fire-on-the-Land-Blog", verified: false },
    { id: "liard", text: null, x: 3700, y: 4700, source: null, verified: false } // Dene-Name des Liard: offen
  ],

  /* Orte, an denen ein Wort wohnt.
     label: Arbeitsname auf Englisch (kein Ortsname)
     tags: wofür Aufträge zählen (water, land, camp …)
     letter: Schreibübung, solange es kein freigegebenes Wort gibt ("G" = Glottalverschluss nach language.glottal)
     word: kommt von der Gemeinschaft */
  places: [
    { id: 1, label: "Riverbank", x: -760, y: -1080, tags: ["water"],
      letter: "ą", what: "Nasal vowel",
      teach: "The little hook under a vowel (ogonek) shows the vowel is nasal: air also flows through the nose.",
      word: null },
    { id: 2, label: "Where the rivers meet", x: 1720, y: 650, tags: ["water"],
      letter: "á", what: "High tone",
      teach: "The accent above a vowel marks a high tone. The same letters with a different tone can be a different word.",
      word: null },
    { id: 3, label: "Sandbar", x: 2280, y: 1950, tags: ["water"],
      letter: "ą́", what: "Nasal and high tone",
      teach: "Both marks together: a nasal vowel with a high tone. Hook below, accent above.",
      word: null },
    { id: 4, label: "Back channel", x: -1450, y: -610, tags: ["water"],
      letter: "ł", what: "The barred l",
      teach: "ł is a breathy l: the tongue is in the l position, but air hisses past its sides.",
      word: null },
    { id: 5, label: "Spruce", x: 2700, y: -2700, tags: ["land"],
      letter: "G", what: "Glottal stop",
      teach: "A short catch in the throat, like the break in “uh-oh”. It is a letter of its own.",
      word: null },
    { id: 6, label: "Far shore", x: 4500, y: 4300, tags: ["water"],
      letter: "ı́", what: "Dotless ı",
      teach: "This prototype writes i without a dot (ı), as in the name Dene Zhatıé. The language team decides the spelling.",
      word: null },
    { id: 7, label: "Camp", x: -350, y: -520, tags: ["land", "camp"],
      letter: "ǫ", what: "Nasal o",
      teach: "The hook works on every vowel: ą ę į ǫ ų.",
      word: null },
    { id: 8, label: "Trail", x: 4300, y: -1500, tags: ["land"],
      letter: "ę́", what: "Nasal e with high tone",
      teach: "Practise both marks on another vowel.",
      word: null }
  ],

  /* Menschen, die um etwas bitten. Name, Stimme und Text kommen von der Gemeinschaft. */
  people: [
    { id: "elder", label: "An Elder", x: 780, y: 260, look: { coat: "#b5432f", hat: "#2b2622" } },
    { id: "fisher", label: "A fisher", x: 2050, y: 1650, look: { coat: "#2f5f86", hat: "#f2d43a" } },
    { id: "child", label: "A child", x: 2350, y: -2350, look: { coat: "#f2d43a", hat: "#4f7a5c" } }
  ],

  /* Mini-Aufträge. type:
     collect  · n Wörter mit tag finden, dann zurückbringen
     visit    · einen bestimmten Ort finden und das Wort schreiben, dann zurückbringen */
  quests: [
    { id: "q-water", giver: "elder", type: "collect", tag: "water", n: 3,
      ask: "Bring me three words from the water’s edge. Write each one down so we don’t forget it.",
      progress: "Three words from the water’s edge",
      thanks: null },
    { id: "q-sandbar", giver: "fisher", type: "visit", place: 3,
      ask: "My nets are out by the sandbar. Go there, listen, and write the word for me.",
      progress: "The word at the sandbar",
      thanks: null },
    { id: "q-land", giver: "child", type: "collect", tag: "land", n: 2,
      ask: "Can you find two words away from the river? I want to learn them too.",
      progress: "Two words from the land",
      thanks: null }
  ]
};
