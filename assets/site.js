// Menu and footer for every page. Edit the links here once.

// Loading screen: fades away once the page content is in, shown at least briefly so it does not flicker
const shownAt = performance.now();
function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  setTimeout(() => {
    splash.classList.add('gone');
    setTimeout(() => splash.remove(), 500);
  }, Math.max(0, 700 - (performance.now() - shownAt)));
}
// never keep a visitor waiting on a slow database
setTimeout(hideSplash, 2500);
const menu = [
  ['Home', 'index.html'],
  ['About', [['About Us', 'about.html'], ['Messages', 'messages.html'], ['Executive Committee', 'administration.html'], ['Coaches & Officials', 'officials.html']]],
  ['Network', [['Districts', 'districts.html'], ['Training Centres', 'training-centres.html']]],
  ['Competitions', [['Championships', 'championships.html'], ['Results & Rankings', 'results.html'], ['Athletes & Awards', 'athletes.html']]],
  ['Media', [['News & Events', 'news.html'], ['Gallery', 'gallery.html'], ['Circulars & Downloads', 'circulars.html']]],
  ['Contact', 'contact.html'],
  ['Staff Login', 'admin.html']
];
// Some hosts (Cloudflare Pages) drop ".html" from addresses, so put it back before comparing with the menu
const here = (location.pathname.split('/').pop().replace('.html', '') || 'index') + '.html';
const link = ([label, url]) => `<a href="${url}"${url === 'admin.html' ? ' class="login"' : ''}${url === here ? ' aria-current="page"' : ''}>${label}</a>`;
const items = menu.map(([label, target]) => Array.isArray(target)
  ? `<li class="drop"><details name="menu"><summary${target.some(t => t[1] === here) ? ' class="active"' : ''}>${label}</summary><ul>${target.map(t => `<li>${link(t)}</li>`).join('')}</ul></details></li>`
  : `<li>${link([label, target])}</li>`).join('');

document.getElementById('site-header').innerHTML = `<div class="wrap bar">
  <a class="brand" href="index.html"><img src="assets/logo.png" alt="" width="52" height="52"><span>Karnataka<br>Fencing Association</span></a>
  <button class="toggle" aria-expanded="false" aria-controls="nav" aria-label="Menu"><span></span><span></span><span></span></button>
  <nav id="nav"><ul>${items}</ul></nav></div>`;
const list = links => `<ul>${links.map(([label, url]) => `<li><a href="${url}">${label}</a></li>`).join('')}</ul>`;
document.getElementById('site-footer').innerHTML = `<div class="wrap"><div class="foot">
  <div class="foot-brand"><img src="assets/logo.png" alt="" width="64" height="64"><p><strong>Karnataka Fencing Association (KFA)</strong></p>
    <p>Promoting, developing and strengthening the sport of fencing across Karnataka.</p></div>
  <div><h4>Association</h4>${list([['About Us', 'about.html'], ['Executive Committee', 'administration.html'], ['Districts', 'districts.html'], ['Training Centres', 'training-centres.html']])}</div>
  <div><h4>Competitions</h4>${list([['Championships', 'championships.html'], ['Results', 'results.html'], ['Gallery', 'gallery.html'], ['News & Events', 'news.html']])}</div>
  <div><h4>Office</h4><p>Koramangala Indoor Stadium, Bengaluru</p><p><a href="contact.html">Contact us and map →</a></p></div>
</div><p class="copy">© ${new Date().getFullYear()} Karnataka Fencing Association. All rights reserved.</p></div>`;

const toggle = document.querySelector('.toggle');
toggle.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
document.addEventListener('click', e => {
  document.querySelectorAll('.drop details[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; });
});

// Gallery: open photos in a full-screen viewer instead of leaving the page.
function initLightbox() {
  const links = document.querySelectorAll('a[data-lightbox]');
  if (!links.length) return;
  document.querySelectorAll('dialog.lightbox').forEach(d => d.remove());
  const box = document.createElement('dialog');
  box.className = 'lightbox';
  box.innerHTML = '<button aria-label="Close">×</button><img alt="">';
  document.body.append(box);
  const img = box.querySelector('img');
  box.querySelector('button').onclick = () => box.close();
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  links.forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    img.src = a.href;
    img.alt = a.querySelector('img').alt;
    box.showModal();
  }));
}
initLightbox();

// Read every row of a table through Supabase's web API (it returns at most 1000 at a time)
const db = window.KFA_DB && window.KFA_DB.url ? window.KFA_DB : null;
async function readAll(query) {
  const all = [];
  for (;;) {
    const res = await fetch(`${db.url}/rest/v1/${query}&limit=1000&offset=${all.length}`,
      { headers: { apikey: db.key }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Database answered ${res.status}`);
    const page = await res.json();
    all.push(...page);
    if (page.length < 1000) return all;
  }
}
// Build elements with text, never HTML, so nothing typed into the database can run as code
const make = (tag, text, attrs = {}) => {
  const el = Object.assign(document.createElement(tag), attrs);
  if (text) el.textContent = text;
  return el;
};

// Results table: rows from the database (or those written in the page), search box and filters
const table = document.getElementById('results');
if (table) {
  const form = document.getElementById('filters');
  const search = document.getElementById('q');
  const selects = [...form.querySelectorAll('select')];
  let rows = [...table.tBodies[0].rows];
  // ignore case and accents, so "epee" finds "Épée"
  const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const STEP = 30;
  const more = document.getElementById('more');
  let limit = STEP;
  const apply = () => {
    const words = plain(search.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    rows.forEach(row => {
      const cells = [...row.cells].map(c => c.textContent);
      const text = plain(cells.join(' '));
      const match = selects.every(s => !s.value || cells[s.dataset.filter] === s.value)
        && words.every(w => text.includes(w));
      if (match) shown++;
      row.hidden = !match || shown > limit;
    });
    document.getElementById('count').textContent = `${shown} result${shown === 1 ? '' : 's'}`;
    document.getElementById('none').hidden = shown > 0;
    table.hidden = shown === 0;
    more.hidden = shown <= limit;
  };
  form.addEventListener('input', () => { limit = STEP; apply(); });
  more.addEventListener('click', () => { limit += STEP; apply(); });
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('reset', () => { limit = STEP; setTimeout(apply); });
  // results.html#y2025 (linked from Championships) pre-selects that year
  const year = location.hash.match(/^#y(\d{4})$/);
  const start = () => { if (year) selects[0].value = year[1]; apply(); };
  start();

  if (db) readAll('results?select=year,age_group,weapon,category,name,club,medal&order=id').then(data => {
    if (!data.length) return;
    const order = (list, v) => list.indexOf(v);
    data.sort((a, b) => b.year - a.year
      || order(['Sub Junior', 'Cadet', 'Junior', 'Senior'], a.age_group) - order(['Sub Junior', 'Cadet', 'Junior', 'Senior'], b.age_group)
      || order(['Men', 'Women'], a.category) - order(['Men', 'Women'], b.category)
      || order(['Foil', 'Épée', 'Sabre'], a.weapon) - order(['Foil', 'Épée', 'Sabre'], b.weapon)
      || order(['Gold', 'Silver', 'Bronze'], a.medal) - order(['Gold', 'Silver', 'Bronze'], b.medal));
    const heads = [...table.tHead.rows[0].cells].map(c => c.textContent);
    rows = data.map(r => {
      const tr = make('tr');
      [r.year, r.age_group, r.weapon, r.category, r.name, r.club, r.medal].forEach((value, i) => {
        const td = make('td', String(value));
        td.dataset.label = heads[i];
        tr.append(td);
      });
      return tr;
    });
    table.tBodies[0].replaceChildren(...rows);
    // a new season appears in the Year filter by itself
    const chosen = selects[0].value;
    selects[0].replaceChildren(make('option', 'All', { value: '' }),
      ...[...new Set(data.map(r => r.year))].map(y => make('option', String(y))));
    selects[0].value = chosen;
    start();
  }).catch(err => {
    console.error(err);
    document.getElementById('stale').hidden = false;
  });
}

// Championships page: announced dates that have not passed yet
const upcoming = document.getElementById('upcoming');
if (upcoming && db) readAll(`championships?select=name,starts_on,ends_on,venue,details&ends_on=gte.${new Date().toLocaleDateString('en-CA')}&order=starts_on,id`).then(data => {
  if (!data.length) return;
  const day = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  upcoming.className = 'grid';
  upcoming.replaceChildren(...data.map(c => {
    const card = make('article', '', { className: 'card upcoming' });
    card.append(make('p', c.starts_on === c.ends_on ? day(c.starts_on) : `${day(c.starts_on)} – ${day(c.ends_on)}`, { className: 'when' }), make('h3', c.name));
    if (c.venue) card.append(make('p', c.venue));
    if (c.details) card.append(make('p', c.details, { className: 'more-info' }));
    return card;
  }));
}).catch(err => console.error(err));

// Athletes page: published profiles
const athletes = document.getElementById('athletes');
if (athletes && db) readAll('athletes?select=name,club,district,weapon,category,achievements,photo_path&published=is.true&order=name,id').then(data => {
  if (!data.length) return;
  athletes.className = 'athlete-grid';
  athletes.replaceChildren(...data.map(a => {
    const card = make('article', '', { className: 'athlete' });
    card.append(a.photo_path
      ? make('img', '', { src: `${db.url}/storage/v1/object/public/athlete-photos/${encodeURIComponent(a.photo_path)}`, alt: a.name, loading: 'lazy' })
      : make('div', a.name.trim()[0], { className: 'initial' }));
    card.append(make('h3', a.name), make('p', `${a.weapon} · ${a.category}`, { className: 'tag' }));
    const where = [a.club, a.district].filter(Boolean).join(', ');
    if (where) card.append(make('p', where));
    if (a.achievements) card.append(make('p', a.achievements, { className: 'wins' }));
    return card;
  }));
}).catch(err => console.error(err));

// Contact page: switch the map between addresses
const map = document.getElementById('map');
if (map) {
  const buttons = [...document.querySelectorAll('button[data-map]')];
  const mark = chosen => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen));
  mark(buttons[0]);
  buttons.forEach(button => button.addEventListener('click', () => {
    map.src = button.dataset.map;
    map.title = button.dataset.title;
    mark(button);
    if (window.innerWidth <= 820) map.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
}

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Home: photos behind the headline change every few seconds
let slideTimer;
function initSlides() {
  clearInterval(slideTimer);
  const slides = [...document.querySelectorAll('.slides img')];
  if (slides.length < 2 || still) return;
  let current = 0;
  slideTimer = setInterval(() => {
    slides[current].classList.remove('on');
    current = (current + 1) % slides.length;
    slides[current].classList.add('on');
  }, 5000);
}
initSlides();

// Home: gold medal winners by age group
const tabList = [...document.querySelectorAll('.tabs [role="tab"]')];
tabList.forEach(tab => tab.addEventListener('click', () => tabList.forEach(t => {
  t.setAttribute('aria-selected', t === tab);
  document.getElementById(t.getAttribute('aria-controls')).hidden = t !== tab;
})));

// Sections fade in as they scroll into view
if (!still && 'IntersectionObserver' in window) {
  const watcher = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('seen'); watcher.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.band > .wrap').forEach(el => {
    if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add('reveal'); watcher.observe(el); }
  });
}

// Districts and Training Centres: numbered pins (map by Leaflet and OpenStreetMap)
let pinMap;
function initPins() {
  const holder = document.getElementById('pin-map');
  if (!holder || !window.L) return;
  if (pinMap) pinMap.remove();
  const buttons = [...document.querySelectorAll('.pin-list button[data-lat]')];
  const map = pinMap = L.map(holder, { scrollWheelZoom: false, minZoom: 6, maxBounds: [[9.5, 71.5], [20.5, 81]] });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  const points = buttons.map(b => [Number(b.dataset.lat), Number(b.dataset.lng)]);
  const names = buttons.map(b => b.dataset.name || b.lastChild.textContent);
  const showAll = () => {
    map.closePopup();
    if (points.length) map.fitBounds(points, { padding: [30, 30] });
    else map.setView([14.5, 76], 6);
    buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
  };
  // data-shift moves a pin sideways so two places in the same town stay visible
  const markers = buttons.map((button, i) => L.marker(points[i], {
    title: names[i],
    icon: L.divIcon({ className: 'pin', html: i + 1, iconSize: [28, 28], iconAnchor: [14 - Number(button.dataset.shift || 0), 14] })
  }).addTo(map).bindPopup(names[i]));
  const select = i => {
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    map.setView(points[i], buttons[i].dataset.name ? 13 : 10);
    markers[i].openPopup();
  };
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    select(i);
    if (window.innerWidth <= 820) holder.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  markers.forEach((marker, i) => marker.on('click', () => select(i)));
  document.getElementById('map-reset').onclick = showAll;
  showAll();
}
initPins();
