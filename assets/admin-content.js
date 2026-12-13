// Dashboard editor for everything on the website. One form and list, described by SECTIONS.
// Field types: text, area, date, number, list (fixed choices), photo, photos, file, place.
window.initContent = ({ client, $, make, check, say, run, onSubmit, itemRow, shrink }) => {
  const field = (key, label, type = 'text', more = {}) => ({ key, label, type, ...more });
  const req = { required: true };
  const SECTIONS = {
    announcement: { title: 'Announcement bar', one: 'announcement', fields: [field('message', 'Announcement (one short sentence)', 'text', req),
      field('link', 'Link for “Read more” (optional: a page such as championships.html, or https://…)'), field('until', 'Show until (optional)', 'date')] },
    banner: { title: 'Home photos', one: 'Home photo', fields: [field('photo', 'Photos (wide ones look best; you can choose several)', 'photos', req)] },
    bannertext: { title: 'Home text', one: 'Home text', single: true, hint: 'Shown over the photos at the top of the Home page.',
      fields: [field('eyebrow', 'Small line above the name'), field('tagline', 'Text under the name', 'area', req)] },
    committee: { title: 'Committee members', one: 'member', fields: [field('name', 'Name', 'text', req),
      field('designation', 'Designation', 'list', { options: ['President', 'Vice President', 'Secretary', 'Treasurer', 'Joint Secretary', 'Executive Committee Member'] }),
      field('photo', 'Photo', 'photo')] },
    officials: { title: 'Coaches and officials', one: 'official', fields: [field('name', 'Name', 'text', req),
      field('role', 'Role', 'list', { options: ['Coach', 'Referee', 'Technical Official'] }), field('district', 'District'), field('photo', 'Photo', 'photo')] },
    messages: { title: 'Messages', one: 'message', fields: [field('role', 'From', 'list', { options: ['President', 'Secretary'] }),
      field('name', 'Name', 'text', req), field('quote', 'Short quote for the Home page', 'area'),
      field('body', 'Message (leave a blank line between paragraphs)', 'area', { required: true, rows: 12 }), field('photo', 'Photo', 'photo')] },
    districts: { title: 'Districts', one: 'district', fields: [field('name', 'District name', 'text', req), field('location', 'Map location', 'place')] },
    centres: { title: 'Training centres', one: 'centre', fields: [field('name', 'Centre name', 'text', req), field('town', 'Town or area', 'text', req),
      field('location', 'Map location', 'place'), field('note', 'Note (for example, pin is approximate)')] },
    news: { title: 'News and events', one: 'announcement', fields: [field('date', 'Date', 'date', req), field('title', 'Headline', 'text', req),
      field('body', 'Details', 'area', { required: true, rows: 6 }), field('attachment', 'Attachment (PDF or photo, optional)', 'file')] },
    circulars: { title: 'Circulars and downloads', one: 'file', fields: [field('kind', 'Type', 'list', { options: ['Circular', 'Download'] }),
      field('title', 'Title', 'text', req), field('date', 'Date', 'date'), field('file', 'PDF file', 'file', req)] },
    gallery: { title: 'Gallery', one: 'photo', fields: [field('photo', 'Photos (you can choose several)', 'photos', req),
      field('album', 'Album heading', 'text', req), field('caption', 'What the photo shows')] },
    past: { title: 'Past championships', one: 'championship', fields: [field('title', 'Name', 'text', req),
      field('year', 'Year of its results', 'number', req), field('details', 'Venue and dates')] },
    affiliations: { title: 'Affiliations', one: 'affiliation', fields: [field('name', 'Organisation', 'text', req), field('description', 'Description')] },
    about: { title: 'About page text', one: 'text', fields: [field('heading', 'Section', 'list', { options: ['History', 'Vision', 'Mission'] }),
      field('body', 'Text (for Mission, one point per line)', 'area', { required: true, rows: 10 })] },
    contact: { title: 'Contact details', one: 'contact details', single: true, hint: 'Shown on the Contact page and at the foot of every page.', fields: [field('office', 'Office address', 'area', req),
      field('registered', 'Registered address', 'area', req), field('email', 'Email'), field('phone', 'Telephone')] }
  };
  const bucket = () => client.storage.from('site');
  const url = file => file.startsWith('assets/') ? file : bucket().getPublicUrl(file).data.publicUrl;
  const form = $('content');
  let rows = [], name = 'committee', editing = null;
  const section = () => SECTIONS[name];
  const mine = () => rows.filter(r => r.section === name);

  async function load() {
    rows = check(await client.from('content').select('*').order('position').order('id'));
    window.updateOverview({ content: rows });
    show();
  }

  // accepts "12.97, 77.59" or a long Google Maps address
  function place(text) {
    if (!text) return '';
    const found = [/!3d(-?[\d.]+)!4d(-?[\d.]+)/, /@(-?[\d.]+),(-?[\d.]+)/, /[?&](?:q|query)=(-?[\d.]+)(?:,|%2C)\+?(-?[\d.]+)/, /^(-?[\d.]+)\s*,\s*(-?[\d.]+)$/]
      .map(rule => text.match(rule)).find(Boolean);
    const [lat, lng] = found ? [Number(found[1]), Number(found[2])] : [];
    if (!(lat > 6 && lat < 37 && lng > 68 && lng < 98)) throw new Error('Map location not recognised. In Google Maps, right-click the place, click the numbers at the top to copy them, and paste them here.');
    return `${lat}, ${lng}`;
  }

  function buildForm() {
    const s = section();
    form.replaceChildren(make('h2', `${editing || s.single && mine().length ? 'Edit' : 'Add'} ${s.one}`));
    s.fields.forEach(f => {
      const label = make('label', f.label, { className: 'wide' });
      let input;
      if (f.type === 'area') input = make('textarea', '', { rows: f.rows || 3, maxLength: 8000 });
      else if (f.type === 'list') { input = make('select', ''); input.append(...f.options.map(o => make('option', o))); }
      else if (['photo', 'photos', 'file'].includes(f.type)) {
        label.classList.add('drop-file');
        input = make('input', '', { type: 'file', accept: f.type === 'file' ? 'application/pdf,image/*' : 'image/*', multiple: f.type === 'photos' });
      } else input = make('input', '', { type: f.type === 'place' ? 'text' : f.type, maxLength: 1000 });
      input.name = f.key;
      const has = editing && editing.data[f.key];
      if (input.type !== 'file') input.value = editing ? editing.data[f.key] || '' : input.value;
      // a file already saved stays unless another is chosen
      input.required = !!f.required && !(input.type === 'file' && has);
      label.append(input);
      if (input.type === 'file' && has) label.append(make('small', 'A file is saved. Choose another only to replace it.'));
      if (f.type === 'place') label.append(make('small', 'In Google Maps, right-click the place and click the numbers to copy them.'));
      form.append(label);
    });
    if (name === 'gallery' || name === 'officials') form.append(make('p', 'Photos are public. For children, get a parent or guardian’s consent first.', { className: 'wide note' }));
    const actions = make('div', '', { className: 'wide row' });
    actions.append(make('button', 'Save and publish'));
    if (!s.single) actions.append(make('button', 'Clear', { type: 'button', className: 'plain', onclick: () => { editing = null; buildForm(); } }));
    form.append(actions);
  }

  const label = d => d.title || d.name || d.heading || d.caption || d.office || d.message || 'Photo';
  const detail = d => [d.designation || d.role, d.town, d.album, d.date, d.kind, d.year, d.location, d.until && `until ${d.until}`, (d.body || d.description || d.details || '').slice(0, 70)].filter(Boolean).join(' · ');

  async function move(index, step) {
    const list = mine();
    [list[index], list[index + step]] = [list[index + step], list[index]];
    for (let i = 0; i < list.length; i++) {
      if (list[i].position !== i + 1) check(await client.from('content').update({ position: i + 1 }).eq('id', list[i].id));
    }
    await load();
  }
  // uploaded files nothing else uses any more
  async function discard(files) {
    const unused = files.filter(f => f && !f.startsWith('assets/') && !rows.some(r => Object.values(r.data).includes(f)));
    if (unused.length) check(await bucket().remove(unused));
  }
  const filesOf = d => [d.photo, d.thumb, d.file, d.attachment];

  function show() {
    const s = section(), list = mine();
    editing = s.single ? list[0] || null : editing && rows.find(r => r.id === editing.id) || null;
    $('content-hint').textContent = s.single ? s.hint : `${list.length} on the website, in the order shown here.`;
    $('content-list').replaceChildren(...(s.single ? [] : list.map((r, i) => {
      const d = r.data;
      const row = itemRow({
        title: label(d), detail: detail(d), tag: '', tone: '',
        picture: d.thumb || d.photo ? make('img', '', { src: url(d.thumb || d.photo), alt: '' })
          : ['committee', 'officials', 'messages'].includes(name) ? make('span', label(d).replace(/^(Mr|Ms|Mrs|Dr)\.?\s+/i, '')[0], { className: 'initial' }) : null
      }, () => { editing = r; buildForm(); form.scrollIntoView({ behavior: 'smooth' }); }, async () => {
        check(await client.from('content').delete().eq('id', r.id));
        editing = null;
        await load();
        await discard(filesOf(d));
        say('Deleted.');
      });
      const arrows = make('span', '', { className: 'arrows' });
      [['↑', -1, 'Move up', i === 0], ['↓', 1, 'Move down', i === list.length - 1]].forEach(([text, step, title, off]) => {
        const b = make('button', text, { type: 'button', className: 'plain', title, ariaLabel: title, disabled: off });
        b.onclick = () => run(b, () => move(i, step));
        arrows.append(b);
      });
      row.prepend(arrows);
      return row;
    })));
    buildForm();
  }

  async function upload(file, size) {
    const pdf = file.type === 'application/pdf';
    if (!pdf && !file.type.startsWith('image/')) throw new Error('Choose a photo or a PDF file.');
    if (file.size > 10 * 1024 * 1024 && pdf) throw new Error('The PDF is larger than 10 MB.');
    const path = `${crypto.randomUUID()}.${pdf ? 'pdf' : 'jpg'}`;
    check(await bucket().upload(path, pdf ? file : await shrink(file, size), { contentType: pdf ? 'application/pdf' : 'image/jpeg' }));
    return path;
  }

  onSubmit('content', async () => {
    const s = section(), old = editing;
    const data = old ? { ...old.data } : {};
    // check typed values before uploading anything
    s.fields.filter(f => !['photo', 'photos', 'file'].includes(f.type)).forEach(f => {
      const value = form.elements[f.key].value.trim();
      data[f.key] = f.type === 'place' ? place(value) : value;
      if (f.required && !data[f.key]) throw new Error(`${f.label} is required.`);
    });
    if (data.link && !/^(https?:\/\/\S+|[\w-]+\.html(#[\w-]+)?)$/.test(data.link)) throw new Error('The link must start with https:// or be a page such as championships.html.');
    const picker = s.fields.find(f => ['photo', 'photos', 'file'].includes(f.type));
    const chosen = picker ? [...form.elements[picker.key].files] : [];
    let position = Math.max(0, ...mine().map(r => r.position));
    const save = async d => check(await (old ? client.from('content').update({ data: d }).eq('id', old.id)
      : client.from('content').insert({ section: name, position: ++position, data: d })));
    // each chosen photo in a new gallery entry becomes its own item
    const several = name === 'gallery' || name === 'banner';
    const batches = several && !old ? chosen.map(f => [f]) : [chosen.slice(0, 1)];
    for (const [file] of batches) {
      const item = { ...data }, added = [];
      try {
        if (file) {
          item[picker.key] = await upload(file, name === 'banner' ? 1920 : name === 'gallery' ? 1600 : 800);
          added.push(item[picker.key]);
          if (name === 'gallery') { item.thumb = await upload(file, 640); added.push(item.thumb); }
        }
        await save(item);
      } catch (error) {
        if (added.length) await bucket().remove(added);
        throw error;
      }
    }
    editing = null;
    await load();
    if (old && chosen.length) await discard(filesOf(old.data));
    say('Saved. It is on the website now.');
  });

  document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => {
    name = button.dataset.section;
    editing = null;
    show();
  }));
  return load;
};
