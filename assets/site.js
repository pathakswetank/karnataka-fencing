// Menu and footer for every page. Edit the links here once.
const menu = [
  ['Home', 'index.html'],
  ['About', [['About Us', 'about.html'], ['Messages', 'messages.html'], ['Executive Committee', 'administration.html'], ['Coaches & Officials', 'officials.html']]],
  ['Network', [['Districts', 'districts.html'], ['Training Centres', 'training-centres.html']]],
  ['Competitions', [['Championships', 'championships.html'], ['Results & Rankings', 'results.html'], ['Athletes & Awards', 'athletes.html']]],
  ['Media', [['News & Events', 'news.html'], ['Gallery', 'gallery.html'], ['Circulars & Downloads', 'circulars.html']]],
  ['Contact', 'contact.html']
];
const here = location.pathname.split('/').pop() || 'index.html';
const link = ([label, url]) => `<a href="${url}"${url === here ? ' aria-current="page"' : ''}>${label}</a>`;
const items = menu.map(([label, target]) => Array.isArray(target)
  ? `<li class="drop"><details name="menu"><summary${target.some(t => t[1] === here) ? ' class="active"' : ''}>${label}</summary><ul>${target.map(t => `<li>${link(t)}</li>`).join('')}</ul></details></li>`
  : `<li>${link([label, target])}</li>`).join('');

document.getElementById('site-header').innerHTML = `<div class="wrap bar">
  <a class="brand" href="index.html"><img src="assets/logo.png" alt="" width="52" height="52"><span>Karnataka<br>Fencing Association</span></a>
  <button class="toggle" aria-expanded="false" aria-controls="nav">Menu</button>
  <nav id="nav"><ul>${items}</ul></nav></div>`;
document.getElementById('site-footer').innerHTML = `<div class="wrap"><p><strong>Karnataka Fencing Association (KFA)</strong></p>
  <p>Office: Koramangala Indoor Stadium, Bengaluru</p>
  <p>© ${new Date().getFullYear()} KFA. All rights reserved.</p></div>`;

const toggle = document.querySelector('.toggle');
toggle.addEventListener('click', () => {
  const open = document.getElementById('nav').classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
document.addEventListener('click', e => {
  document.querySelectorAll('.drop details[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; });
});

// Gallery: open photos in a full-screen viewer instead of leaving the page.
const links = document.querySelectorAll('a[data-lightbox]');
if (links.length) {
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

// Open the results year named in the address, e.g. results.html#y2025
const year = location.hash && document.querySelector('details.year' + location.hash);
if (year) { year.open = true; year.scrollIntoView(); }
