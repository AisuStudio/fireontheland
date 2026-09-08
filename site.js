/* =========================================================================
   site.js — the parts every page needs: language, chrome, post list.

   index.html loads this before app.js and keeps its own hand-written topbar,
   because app.js binds click handlers to those buttons. The standalone pages
   (/about/, /blog/…) carry an empty <div class="topbar" data-chrome></div>
   and let renderChrome() below fill it. If you change the navigation, change
   it in BOTH places — index.html's <div class="topbar"> and NAV here.

   Language works the same everywhere: one URL, both languages in the markup.
   Short strings use data-i18n, whole paragraphs sit in
   <div class="lang-block" lang="de|en"> and get toggled wholesale.
   ========================================================================= */
window.FOTL = (function () {
  'use strict';

  var slice = function (nl) { return Array.prototype.slice.call(nl); };

  var LANGS = [
    { code: 'de', label: 'DE', name: 'Deutsch' },
    { code: 'en', label: 'EN', name: 'English' }
  ];
  var STORE_KEY = 'fireontheland-lang';

  /* ---------------------------------------------------------
     Strings shared by every page. app.js adds its own on top.
     --------------------------------------------------------- */
  var T = {
    de: {
      'lang.aria': 'Sprache',
      'mainnav.aria': 'Bereiche',
      'section.novel': 'Graphic Novel',
      'section.font': 'Font',
      'section.app': 'Adoption Scenarios',
      'section.blog': 'Blog',
      'section.about': 'About',
      'blog.title': 'Blog',
      'blog.readmore': 'Weiterlesen',
      'blog.homeTitle': 'Aus dem Projekt',
      'blog.all': 'Alle Beiträge',
      'blog.back': '← Alle Beiträge',
      'post.aboutLink': 'Mehr über das Projekt',
      'exh.kicker': 'Ausstellung · Berlin & Seoul',
      'exh.title': 'Fire on the Land — die Ausstellung',
      'pfn.kicker': 'Skizzenbuch · Victoria, BC',
      'exh.arctic': 'Arctic Art & Science Day',
      'exh.video': 'Der Trailer zur Ausstellung — am besten mit Ton.',
      'exh.flyerNote': 'Die gedruckten Flyer nennen noch den 6. Mai — der Arctic Day wurde später auf Donnerstag, den 7. Mai verschoben.',
      'exh.dates': 'Termine',
      'exh.tripLink': 'Wie diese Reise war, steht im Reisebericht.',
      'trip.kicker': 'Reisebericht · Nordwest-Territorien',
      'trip.title': 'Zwei Wochen im Dehcho',
      'trip.cap.crew': 'Das Wiederaufbau-Team: Dominik, Gil, Matteo, Oliver, Kyle, Marco',
      'novel.kicker': 'Work in Progress · Graphic Novel',
      'novel.title': 'Fire on the Land',
      'novel.sub': 'Der Wissenschaftler Oliver Sonnentag verlor 2022 durch einen Waldbrand seinen Messturm an der Scotty-Creek-Forschungsstation — Kanadas erster indigen geführter Forschungsstation. Die Graphic Novel begleitet den Wiederaufbau vor der Schneeschmelze, mit Dieter Cazon von der Liidlii Kue First Nation als Begleiter und Ko-Autor.',
      'novel.status': 'Character Studies · 170/180 Skriptseiten (v.2) · 70 Storyboard-Seiten',
      'novel.teamTitle': 'Team',
      'novel.team.oliver.role': 'Wissenschaftlicher Berater, Protagonist',
      'novel.team.dom.role': 'Illustrator',
      'novel.team.dieter.role': 'Traditioneller Wissenshüter, Liidlii Kue First Nation',
      'novel.sampleTitle': 'Leseprobe — Kapitel 01',
      'novel.cta': 'Konzept + Leseprobe lesen (PDF)',
      'novel.notify': 'Bescheid sagen, wenn es fertig ist',
      'novel.photosTitle': 'Von der Forschungsreise, 2023',
      'novel.pressTitle': 'In der Presse',
      'novel.press.cabin': 'Über den Einstieg ins Wiederaufbau-Team',
      'novel.press.cbcArticle': 'Das Wer, Wie und Warum des Turm-Wiederaufbaus',
      'novel.press.cbcRadio': 'Interview zum Comic-Projekt',
      'novel.press.nasa': 'Erwähnt im ABoVE-Monatsbrief',
      'novel.aboutLink': 'Team, Leseprobe, Fotos der Forschungsreise, Presse und Leseliste stehen auf der About-Seite.',
      'novel.team.jonathan.role': 'Fotograf und Filmemacher, indigener Story-Berater — Liidlii Kue First Nation',
      'about.title': 'Über das Projekt',
      'about.tripLink': 'Der ganze Reisebericht steht im Blog.',
      'novel.press.aquilon': 'Über den Wiederaufbau des Turms (fr), S. 8/9',
      'read.title': 'Leseliste',
      'read.books': 'Bücher',
      'read.gn': 'Graphic Novels',
      'read.pod': 'Podcasts',
      'read.news': 'Nachrichten aus dem Norden',
      'read.papers': 'Wissenschaftliche Veröffentlichungen',
      'read.film': 'Filme und Dokumentationen',
      'nl.title': 'Newsletter',
      'nl.sub': 'Alle zwei Monate: kommende Ausstellungen, Freebies, Fortschritt, Veröffentlichungen.',
      'nl.load': 'Anmeldeformular laden',
      'nl.note': 'Das Formular liegt bei Brevo. Erst beim Klick stellt dein Browser eine Verbindung dorthin her — vorher lädt diese Seite nichts von fremden Servern.',
      'foot.legal': 'Impressum & Datenschutz'
    },
    en: {
      'lang.aria': 'Language',
      'mainnav.aria': 'Sections',
      'section.novel': 'Graphic Novel',
      'section.font': 'Font',
      'section.app': 'Adoption Scenarios',
      'section.blog': 'Blog',
      'section.about': 'About',
      'blog.title': 'Blog',
      'blog.readmore': 'Read on',
      'blog.homeTitle': 'From the project',
      'blog.all': 'All posts',
      'blog.back': '← All posts',
      'post.aboutLink': 'More about the project',
      'exh.kicker': 'Exhibition · Berlin & Seoul',
      'exh.title': 'Fire on the Land — the exhibition',
      'pfn.kicker': 'Sketchbook · Victoria, BC',
      'exh.arctic': 'Arctic Art & Science Day',
      'exh.video': 'The trailer for the show — best with sound.',
      'exh.flyerNote': 'The printed flyers still say 6 May — the Arctic Day was later moved to Thursday the 7th.',
      'exh.dates': 'Dates',
      'exh.tripLink': 'What that trip was like is in the field report.',
      'trip.kicker': 'Field report · Northwest Territories',
      'trip.title': 'Two weeks in the Dehcho',
      'trip.cap.crew': 'The rebuild team: Dominik, Gil, Matteo, Oliver, Kyle, Marco',
      'novel.kicker': 'Work in progress · Graphic novel',
      'novel.title': 'Fire on the Land',
      'novel.sub': 'Scientist Oliver Sonnentag lost his research tower to a 2022 wildfire at Scotty Creek — Canada’s first Indigenous-led research station. This graphic novel follows the race to rebuild it before snowmelt, with Dieter Cazon of the Liidlii Kue First Nation as guide and co-author.',
      'novel.status': 'Character studies · 170/180 script pages (v.2) · 70 storyboard pages',
      'novel.teamTitle': 'Team',
      'novel.team.oliver.role': 'Scientific advisor, protagonist',
      'novel.team.dom.role': 'Artist & illustrator',
      'novel.team.dieter.role': 'Traditional knowledge holder, Liidlii Kue First Nation',
      'novel.sampleTitle': 'Reading sample — Chapter 01',
      'novel.cta': 'Read the concept + sample chapter (PDF)',
      'novel.notify': 'Get notified when it’s out',
      'novel.photosTitle': 'From the research trip, 2023',
      'novel.pressTitle': 'In the press',
      'novel.press.cabin': 'On joining the team rebuilding the NWT research station',
      'novel.press.cbcArticle': 'The who, how and why of the tower rebuild',
      'novel.press.cbcRadio': 'Interview on the comic project',
      'novel.press.nasa': 'Featured in the ABoVE monthly newsletter',
      'novel.aboutLink': 'Team, reading sample, research-trip photographs, press and reading list are on the About page.',
      'novel.team.jonathan.role': 'Photographer and filmmaker, Indigenous story advisor — Liidlii Kue First Nation',
      'about.title': 'About the project',
      'about.tripLink': 'The full field report is in the blog.',
      'novel.press.aquilon': 'On the rebuild of the tower (fr), pp. 8–9',
      'read.title': 'Reading list',
      'read.books': 'Books',
      'read.gn': 'Graphic novels',
      'read.pod': 'Podcasts',
      'read.news': 'News from the North',
      'read.papers': 'Academic publications',
      'read.film': 'Films and documentaries',
      'nl.title': 'Newsletter',
      'nl.sub': 'Every two months: upcoming exhibitions, freebies, progress, publications.',
      'nl.load': 'Load the sign-up form',
      'nl.note': 'The form is hosted by Brevo. Your browser only connects there once you click — until then this page loads nothing from anyone else’s server.',
      'foot.legal': 'Legal notice & privacy'
    }
  };

  /* ---------------------------------------------------------
     The posts, newest first. The homepage shows the first three,
     /blog/ shows all of them.
     --------------------------------------------------------- */
  var POSTS = [
    {
      slug: 'ausstellung-cib26',
      date: '2026-03',
      cover: '/assets/img/exhibition/poster.jpg',
      title: {
        de: 'Fire on the Land — die Ausstellung',
        en: 'Fire on the Land — the exhibition'
      },
      kicker: { de: 'Ausstellung · Berlin & Seoul', en: 'Exhibition · Berlin & Seoul' },
      excerpt: {
        de: 'Studien, Zeichnungen, Seiten, Storyboards und Fotos der Forschungsreise — im Satellitenprogramm ' +
            'der Comic Invasion Berlin, dazu ein Arctic Art & Science Day mit Vortrag, Dokumentarfilmen und Livemusik.',
        en: 'Studies, drawings, pages, storyboards and photographs from the research trip — in the satellite ' +
            'programme of Comic Invasion Berlin, plus an Arctic Art & Science Day with a talk, documentaries and live music.'
      }
    },
    {
      slug: 'permafrostnet-2023',
      date: '2023-11',
      cover: '/assets/img/permafrostnet/pfn-01.jpg',
      title: {
        de: 'PermafrostNet 2023',
        en: 'PermafrostNet 2023'
      },
      kicker: { de: 'Skizzenbuch · Victoria, BC', en: 'Sketchbook · Victoria, BC' },
      excerpt: {
        de: 'Aquarelle vom Jahrestreffen des kanadischen Permafrost-Forschungsnetzwerks — ' +
            'Panels, Vorträge und die Menschen dahinter, in einem Sketchbook festgehalten.',
        en: 'Watercolours from the annual meeting of Canada’s permafrost research network — ' +
            'panels, talks and the people behind them, caught in a sketchbook.'
      }
    },
    {
      slug: 'reise-scotty-creek',
      date: '2023-04',
      cover: '/assets/img/trip/crew.jpg',
      title: {
        de: 'Zwei Wochen im Dehcho',
        en: 'Two weeks in the Dehcho'
      },
      kicker: { de: 'Reisebericht · Nordwest-Territorien', en: 'Field notes · Northwest Territories' },
      excerpt: {
        de: 'Von Montréal über Yellowknife und Fort Simpson zur Scotty Creek Research Station — ' +
            'und zurück mit einem Skizzenbuch, zwölf Kilo Ausrüstung und einem wieder stehenden Messturm.',
        en: 'From Montréal via Yellowknife and Fort Simpson to the Scotty Creek Research Station — ' +
            'and back with a sketchbook, twelve kilos of gear and a flux tower standing again.'
      }
    }
  ];

  /* ---------------------------------------------------------
     Language
     --------------------------------------------------------- */
  function supported(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return true;
    return false;
  }

  function initialLang() {
    try {
      var saved = localStorage.getItem(STORE_KEY);
      if (saved && supported(saved)) return saved;
    } catch (e) {}
    var nav = (navigator.language || 'de').toLowerCase().slice(0, 2);
    return supported(nav) ? nav : 'de';
  }

  var LANG = initialLang();
  var listeners = [];

  function addStrings(tbl) {
    LANGS.forEach(function (l) {
      if (!tbl[l.code]) return;
      T[l.code] = T[l.code] || {};
      Object.keys(tbl[l.code]).forEach(function (k) { T[l.code][k] = tbl[l.code][k]; });
    });
  }

  function t(key) {
    var tbl = T[LANG] || T.de;
    return (key in tbl) ? tbl[key] : T.de[key];
  }

  function pick(field) {
    return (field && (field[LANG] != null ? field[LANG] : field.de)) || '';
  }

  // Beiträge sind mal tag-, mal monatsgenau datiert: '2023-11' wird zu
  // "November 2023", '2023-11-20' zu "20. November 2023".
  function fmtDate(iso) {
    var monthOnly = iso.length === 7;
    var d = new Date((monthOnly ? iso + '-01' : iso) + 'T12:00:00');
    var opts = monthOnly
      ? { month: 'long', year: 'numeric' }
      : { day: 'numeric', month: 'long', year: 'numeric' };
    try {
      return d.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-GB', opts);
    } catch (e) { return iso; }
  }

  function applyI18n() {
    slice(document.querySelectorAll('[data-i18n]')).forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (v != null) el.textContent = v;
    });
    slice(document.querySelectorAll('[data-i18n-html]')).forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-html'));
      if (v != null) el.innerHTML = v;
    });
    slice(document.querySelectorAll('[data-i18n-aria]')).forEach(function (el) {
      var v = t(el.getAttribute('data-i18n-aria'));
      if (v != null) el.setAttribute('aria-label', v);
    });
    slice(document.querySelectorAll('.lang-block')).forEach(function (el) {
      el.hidden = (el.getAttribute('lang') !== LANG);
    });
    slice(document.querySelectorAll('[data-date]')).forEach(function (el) {
      el.textContent = fmtDate(el.getAttribute('data-date'));
    });
  }

  function buildSwitcher() {
    var box = document.getElementById('langsw');
    if (!box) return;
    box.textContent = '';
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lang-btn';
      b.setAttribute('data-lang', l.code);
      b.setAttribute('lang', l.code);
      b.setAttribute('title', l.name);
      b.textContent = l.label;
      b.addEventListener('click', function () { setLang(l.code); });
      box.appendChild(b);
    });
  }

  function setLang(code) {
    if (!supported(code)) return;
    LANG = code;
    try { localStorage.setItem(STORE_KEY, code); } catch (e) {}
    document.documentElement.lang = code;
    slice(document.querySelectorAll('#langsw .lang-btn')).forEach(function (b) {
      var on = b.getAttribute('data-lang') === code;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    applyI18n();
    listeners.forEach(function (fn) { fn(code); });
  }

  function onLang(fn) { listeners.push(fn); }

  /* ---------------------------------------------------------
     Chrome for the standalone pages
     --------------------------------------------------------- */
  var NAV = [
    { key: 'section.novel', href: '/graphic-novel', id: 'novel' },
    { key: 'section.blog', href: '/blog/', id: 'blog' },
    { key: 'section.font', href: '/font', id: 'font' },
    // { key: 'section.app', href: '/adoption-scenarios', id: 'app' },  // vorerst versteckt, s. index.html
    { key: 'section.about', href: '/about/', id: 'about' }
  ];

  function renderChrome() {
    var host = document.querySelector('.topbar[data-chrome]');
    if (!host) return;
    var here = document.body.getAttribute('data-page') || '';
    var nav = NAV.map(function (n) {
      var on = n.id === here ? ' is-active' : '';
      return '<a class="mainnav-btn' + on + '" href="' + n.href + '"' +
        (on ? ' aria-current="page"' : '') + ' data-i18n="' + n.key + '"></a>';
    }).join('');
    host.innerHTML =
      '<header class="appbar">' +
        '<div class="brand">' +
          '<a class="brand-link" href="/graphic-novel">' +
            '<span class="brand-mark" aria-hidden="true"></span>' +
            '<span class="brand-name">Fire on the Land</span>' +
          '</a>' +
        '</div>' +
        '<div class="appbar-end">' +
          '<div id="langsw" class="langsw" role="group" data-i18n-aria="lang.aria"></div>' +
        '</div>' +
      '</header>' +
      '<nav class="mainnav" aria-label="Bereiche" data-i18n-aria="mainnav.aria">' + nav + '</nav>';
  }

  /* ---------------------------------------------------------
     Newsletter — the form lives at Brevo. It is NOT embedded on
     load: legal.html promises that nothing is fetched from a third
     party, so the iframe only appears once someone asks for it.
     Height is fixed (Brevo does not resize its frame); tweak
     --nl-h in app.css if the form grows.
     --------------------------------------------------------- */
  var NL_SRC = 'https://b4bd4110.sibforms.com/v2/serve/MUIFAINf4licm-T5QvrxZ_CY-pVO_BB-R4-cFt-3gThtSnSjsybwaqLgk6y0_icI6hthoVFF_a9KKkVfQ_Dr3uvvdr2oDpmcFxTOqF8rxdN-Rz-3RUwjSwK2Qu5Q1fApimVHb2wNWggiSVPtbSqjcVZCVSmkijB2YYiuBEY4EdzYdCl9oPlRgMcup1LDGmp5DfPqgF65b4-_tm5PvA==';

  function renderNewsletter() {
    var host = document.querySelector('[data-newsletter]');
    if (!host || host.dataset.ready) return;
    host.dataset.ready = '1';
    host.innerHTML =
      '<h2 class="nl-title" data-i18n="nl.title"></h2>' +
      '<p class="nl-sub" data-i18n="nl.sub"></p>' +
      '<button type="button" class="novel-cta nl-btn" data-i18n="nl.load"></button>' +
      '<p class="note nl-note" data-i18n="nl.note"></p>';
    host.querySelector('.nl-btn').addEventListener('click', function () {
      var frame = document.createElement('iframe');
      frame.className = 'nl-frame';
      frame.src = NL_SRC;
      frame.title = t('nl.title');
      frame.loading = 'lazy';
      frame.setAttribute('scrolling', 'auto');
      frame.setAttribute('frameborder', '0');
      host.querySelector('.nl-btn').replaceWith(frame);
      host.querySelector('.nl-note').remove();
    });
  }

  /* ---------------------------------------------------------
     Post cards — same markup on the homepage and on /blog/
     --------------------------------------------------------- */
  function buildCard(p) {
    var a = document.createElement('a');
    a.className = 'postcard';
    a.href = '/blog/' + p.slug + '/';
    a.innerHTML =
      '<span class="postcard-fig"><img alt="" loading="lazy" decoding="async"></span>' +
      '<span class="postcard-body">' +
        '<span class="postcard-meta"><span class="postcard-kicker"></span>' +
        '<time class="postcard-date"></time></span>' +
        '<span class="postcard-title"></span>' +
        '<span class="postcard-excerpt"></span>' +
      '</span>';
    a.querySelector('img').src = p.cover;
    a.querySelector('.postcard-kicker').textContent = pick(p.kicker);
    var time = a.querySelector('.postcard-date');
    time.dateTime = p.date;
    time.textContent = fmtDate(p.date);
    a.querySelector('.postcard-title').textContent = pick(p.title);
    a.querySelector('.postcard-excerpt').textContent = pick(p.excerpt);
    return a;
  }

  function renderPosts() {
    slice(document.querySelectorAll('[data-posts]')).forEach(function (host) {
      var limit = Number(host.getAttribute('data-posts')) || POSTS.length;
      host.textContent = '';
      POSTS.slice(0, limit).forEach(function (p) { host.appendChild(buildCard(p)); });
    });
  }

  /* ---------------------------------------------------------
     Boot. app.js calls addStrings()/onLang() before this runs,
     so on index.html the app re-renders on every switch too.
     --------------------------------------------------------- */
  function init() {
    renderChrome();
    renderNewsletter();
    buildSwitcher();
    onLang(renderPosts);
    setLang(LANG);
  }

  return {
    LANGS: LANGS,
    POSTS: POSTS,
    get lang() { return LANG; },
    t: t,
    pick: pick,
    fmtDate: fmtDate,
    addStrings: addStrings,
    onLang: onLang,
    setLang: setLang,
    applyI18n: applyI18n,
    init: init
  };
})();
