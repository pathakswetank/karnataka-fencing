// Fills the pages with what staff entered in the dashboard. The content written in the
// HTML stays as a saved copy, shown if the database cannot be reached.
(() => {
  if (!db) return hideSplash();
  const page = here.replace('.html', '') || 'index';
  const src = file => file.startsWith('assets/') ? file : `${db.url}/storage/v1/object/public/site/${encodeURIComponent(file)}`;
  const el = (tag, attrs, ...children) => {
    const node = Object.assign(document.createElement(tag), attrs);
    node.append(...children.filter(c => c !== null && c !== undefined && c !== ''));
    return node;
  };
  const paragraphs = text => String(text || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => el('p', { className: 'keep-lines' }, p));
  const lines = text => String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
  const initials = name => name.replace(/^(Mr|Ms|Mrs|Dr)\.?\s+/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const avatar = p => p.photo
    ? el('img', { className: 'avatar', src: src(p.photo), alt: p.name, loading: 'lazy' })
    : el('span', { className: 'avatar', ariaHidden: 'true' }, initials(p.name));
  const person = (p, ...more) => el('article', { className: 'card person' }, avatar(p), el('h3', {}, p.name), ...more.map(m => m && el('p', {}, m)));
  const none = text => el('div', { className: 'empty' }, text);
  const day = d => d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  // "12.97, 77.59", as saved by the dashboard
  const point = p => {
    const m = String(p.location || '').match(/^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/);
    return m ? [m[1], m[2]] : null;
  };
  const mapLink = c => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point(c) && !c.note ? point(c).join(',') : `${c.name}, ${c.town}`)}`;
  const outside = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
  const DESIGNATIONS = ['President', 'Vice President', 'Secretary', 'Treasurer', 'Joint Secretary', 'Executive Committee Member'];
  const wrap = () => document.querySelector('main .band .wrap');

  // the list beside a map: the numbers on the pins follow the list
  function pinList(list, items, makeItem) {
    let n = 0;
    list.replaceChildren(...items.map(item => {
      const at = point(item);
      const button = el('button', { type: 'button', disabled: !at });
      if (at) [button.dataset.lat, button.dataset.lng] = at;
      return makeItem(item, button, el('span', {}, at ? String(++n) : '–'), at);
    }));
    initPins();
  }

  const views = {
    administration(all) {
      wrap().replaceChildren(...DESIGNATIONS.flatMap(role => {
        const group = all.committee.filter(p => p.designation === role);
        return group.length ? [el('h2', {}, role), el('div', { className: 'grid people' }, ...group.map(p => person(p, p.designation)))] : [];
      }));
      if (!all.committee.length) wrap().append(none('The committee list will be added here.'));
    },
    officials(all) {
      wrap().replaceChildren(all.officials.length
        ? el('div', { className: 'grid people' }, ...all.officials.map(p => person(p, p.role, p.district)))
        : none('The list of coaches, referees and technical officials will be added here.'));
    },
    messages(all) {
      const sections = all.messages.map((m, i) => el('section', { className: i % 2 ? 'band alt' : 'band' }, el('div', { className: 'wrap' },
        el('article', { className: 'letter', id: m.role.toLowerCase() },
          el('h2', {}, `Message from the ${m.role}`),
          m.photo ? el('img', { className: 'portrait', src: src(m.photo), alt: m.name }) : null,
          ...paragraphs(m.body),
          el('p', { className: 'sign' }, 'With best wishes,', el('br', {}), el('strong', {}, m.name), el('br', {}), `${m.role}, Karnataka Fencing Association`)))));
      document.querySelector('main').replaceChildren(document.querySelector('.page-head'), ...sections);
    },
    districts(all) {
      pinList(document.querySelector('.district-list'), all.districts, (d, button, number) => {
        button.append(number, d.name);
        return el('li', {}, button);
      });
    },
    'training-centres'(all) {
      const seen = {};
      pinList(document.querySelector('.centre-list'), all.centres, (c, button, number, at) => {
        button.dataset.name = c.name;
        // two centres in one town: move the pins apart so both stay visible
        const key = at && at.join();
        if (key) button.dataset.shift = all.centres.filter(x => (point(x) || []).join() === key).length > 1 ? (seen[key] = (seen[key] || 0) + 1) * 30 - 45 : 0;
        button.append(number, el('b', {}, c.name, el('em', {}, c.town), c.note ? el('small', {}, c.note) : null));
        return el('li', { className: 'centre' }, button, outside(mapLink(c), 'Open in Google Maps →'));
      });
    },
    news(all) {
      const list = [...all.news].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      wrap().replaceChildren(...(list.length ? list.map(n => el('article', { className: 'card news' },
        el('p', { className: 'when' }, day(n.date)), el('h3', {}, n.title), ...paragraphs(n.body),
        n.attachment ? outside(src(n.attachment), 'Open attachment →') : null)) : [none('No announcements yet. Please check back soon.')]));
    },
    circulars(all) {
      wrap().replaceChildren(...[['Circular', 'Circulars', 'No circulars published yet.'], ['Download', 'Downloads', 'No downloads available yet.']].flatMap(([kind, title, empty]) => {
        const list = all.circulars.filter(c => c.kind === kind).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        return [el('h2', {}, title), list.length
          ? el('ul', { className: 'files' }, ...list.map(c => el('li', {}, outside(src(c.file), c.title), el('small', {}, day(c.date)))))
          : none(empty)];
      }));
    },
    gallery(all) {
      const albums = [...new Set(all.gallery.map(g => g.album))];
      wrap().replaceChildren(...(albums.length ? albums.flatMap(album => [el('h2', {}, album),
        el('ul', { className: 'gallery' }, ...all.gallery.filter(g => g.album === album).map(g => {
          const link = el('a', { href: src(g.photo) }, el('img', { src: src(g.thumb || g.photo), alt: g.caption || album, loading: 'lazy' }));
          link.dataset.lightbox = '';
          return el('li', {}, link);
        }))]) : [none('Photos will be added here.')]));
      initLightbox();
    },
    about(all) {
      const text = heading => (all.about.find(a => a.heading === heading) || {}).body;
      const bands = [...document.querySelectorAll('main .band .wrap')];
      bands[0].replaceChildren(el('h2', {}, 'History'), ...paragraphs(text('History')));
      bands[1].replaceChildren(el('h2', {}, 'Affiliations'), el('p', {}, 'KFA is affiliated with and recognised by:'),
        el('div', { className: 'grid' }, ...all.affiliations.map(a => el('article', { className: 'card' }, el('h3', {}, a.name), el('p', {}, a.description || '')))));
      bands[2].replaceChildren(el('h2', {}, 'Vision'), el('blockquote', {}, text('Vision') || ''),
        el('h2', {}, 'Mission'), el('ul', { className: 'ticks' }, ...lines(text('Mission')).map(l => el('li', {}, l))));
    },
    championships(all) {
      const grid = document.querySelector('main .band .wrap > .grid');
      grid.replaceChildren(...[...all.past].sort((a, b) => b.year - a.year).map(p => el('a', { className: 'card link', href: `results.html#y${Number(p.year)}` },
        el('h3', {}, p.title), el('p', {}, p.details || ''), el('p', {}, 'View results →'))));
    },
    results(all) {
      const note = wrap().querySelector('h2 + p');
      note.replaceChildren(...[...all.past].sort((a, b) => b.year - a.year).flatMap(p => [p.details ? `${p.title}: ${p.details}.` : p.title, el('br', {})]));
    },
    contact(all) {
      const c = all.contact[0];
      if (!c) return;
      const cards = [...document.querySelectorAll('.info')];
      [c.office, c.registered].forEach((address, i) => {
        const card = cards[i], button = card.querySelector('button');
        card.querySelector('h3 + p').textContent = address;
        button.dataset.map = `https://www.google.com/maps?q=${encodeURIComponent(address)}&z=16&output=embed`;
        card.querySelector('a').href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
        if (button.getAttribute('aria-pressed') === 'true') document.getElementById('map').src = button.dataset.map;
      });
      const set = (card, value, scheme) => card.querySelector('h3 + p').replaceChildren(
        value ? el('a', { href: scheme + value.replace(/[^\w@.+-]/g, '') }, value) : 'To be announced');
      set(cards[2], c.email, 'mailto:');
      set(cards[3], c.phone, 'tel:');
    },
    index(all) {
      // banner: keep what is written in the page until there is something to replace it with
      if (all.banner.length) {
        document.querySelector('.slides').replaceChildren(...all.banner.map((b, i) =>
          el('img', { src: src(b.photo), alt: '', className: i ? '' : 'on', loading: i ? 'lazy' : 'eager' })));
        initSlides();
      }
      const words = all.bannertext[0];
      if (words) {
        document.querySelector('.hero .eyebrow').textContent = words.eyebrow || '';
        document.querySelector('.hero h1 + p').textContent = words.tagline;
      }
      const counts = document.querySelectorAll('.stats strong');
      counts[0].textContent = all.districts.length;
      counts[1].textContent = all.centres.length;
      document.querySelector('.rail').replaceChildren(...all.centres.map(c => el('li', {}, el('h3', {}, c.name), el('p', {}, c.town), outside(mapLink(c), 'Find on map →'))));
      document.querySelector('.leaders').replaceChildren(...all.messages.map(m => el('article', { className: 'leader' },
        m.photo ? el('img', { src: src(m.photo), alt: m.name, loading: 'lazy' }) : null,
        el('div', {}, m.quote ? el('blockquote', {}, m.quote) : null, el('p', {}, el('strong', {}, m.name), el('br', {}), m.role),
          el('a', { href: `messages.html#${m.role.toLowerCase()}` }, 'Read the message →')))));
      document.querySelector('.affil ul').replaceChildren(...all.affiliations.map(a => el('li', {}, a.name.replace(/\s*\(.*\)$/, ''))));
      if (all.gallery.length) document.querySelector('.mosaic').replaceChildren(...all.gallery.slice(-5).map(g =>
        el('li', {}, el('a', { href: 'gallery.html' }, el('img', { src: src(g.thumb || g.photo), alt: g.caption || g.album, loading: 'lazy' })))));
    }
  };

  // Announcement strips above the menu on every page, until their date passes or the visitor closes them
  function announce(list) {
    const today = new Date().toLocaleDateString('en-CA');
    let closed = [];
    try { closed = JSON.parse(sessionStorage.getItem('kfa-closed')) || []; } catch (e) { /* storage may be blocked */ }
    const bars = list.filter(a => a.message && !(a.until && a.until < today) && !closed.includes(a.message)).map(a => {
      const link = /^(https?:\/\/|[\w-]+\.html)/.test(a.link || '') ? el('a', { href: a.link }, 'Read more →') : null;
      const close = el('button', { type: 'button', ariaLabel: 'Close announcement' }, '×');
      const bar = el('div', { className: 'announce' }, el('div', { className: 'wrap' }, el('p', {}, a.message, ' ', link), close));
      close.onclick = () => {
        bar.remove();
        closed.push(a.message);
        try { sessionStorage.setItem('kfa-closed', JSON.stringify(closed)); } catch (e) { /* shown again next page */ }
      };
      return bar;
    });
    document.getElementById('site-header').before(...bars);
  }

  // Home page: gold medal winners and event count from the latest season in the results
  function champions(results) {
    if (!results.length) return;
    const year = Math.max(...results.map(r => r.year));
    const season = results.filter(r => r.year === year);
    const title = name => name.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, m => m.toUpperCase()).replace(/\b(Sak|Dyes)\b/g, m => m.toUpperCase());
    document.querySelectorAll('.stats strong')[3].textContent = new Set(season.map(r => `${r.age_group}|${r.weapon}|${r.category}`)).size;
    document.querySelector('.stats li:nth-child(4) span').textContent = `Events in the ${year} season`;
    const band = document.querySelector('.band.dark');
    band.querySelector('.kicker').textContent = `State Championship ${year}`;
    band.querySelector('.more').href = `results.html#y${year}`;
    const order = ['Men', 'Women'].flatMap(c => ['Foil', 'Épée', 'Sabre'].map(w => `${w} · ${c}`));
    ['Senior', 'Junior', 'Cadet', 'Sub Junior'].forEach((age, i) => {
      const winners = season.filter(r => r.age_group === age && r.medal === 'Gold')
        .sort((a, b) => order.indexOf(`${a.weapon} · ${a.category}`) - order.indexOf(`${b.weapon} · ${b.category}`));
      document.getElementById(`panel${i}`).replaceChildren(...winners.map(r => el('li', {},
        el('span', { className: 'medal', ariaHidden: 'true' }, '1'),
        el('div', {}, el('small', {}, `${r.weapon} · ${r.category}`), el('strong', {}, title(r.name)), el('em', {}, title(r.club))))));
    });
  }

  readAll('content?select=section,data&order=position,id').then(rows => {
    const all = Object.fromEntries(['committee', 'officials', 'messages', 'districts', 'centres', 'news', 'circulars', 'gallery', 'past', 'affiliations', 'about', 'contact', 'banner', 'bannertext', 'announcement']
      .map(s => [s, rows.filter(r => r.section === s).map(r => r.data)]));
    // the office address in the footer of every page
    if (all.contact[0]) document.querySelector('#site-footer .foot > div:last-child p').textContent = all.contact[0].office;
    announce(all.announcement);
    if (views[page]) views[page](all);
  }).catch(err => console.error(err)).finally(hideSplash);
  if (page === 'index') readAll('results?select=year,age_group,weapon,category,name,club,medal&order=id').then(champions).catch(err => console.error(err));
})();
