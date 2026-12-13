// Staff area. Permissions are enforced by the database (supabase/schema.sql), not by this file.
(() => {
  const config = window.KFA_DB;
  const $ = id => document.getElementById(id);
  if (!config.url) return;
  $('setup').hidden = true;
  if (!window.supabase) {
    $('setup').textContent = 'The login library could not be loaded. Check the connection and reload.';
    $('setup').hidden = false;
    return;
  }
  const client = window.supabase.createClient(config.url, config.key);
  const bucket = () => client.storage.from('athlete-photos');
  const make = (tag, text, attrs = {}) => {
    const el = Object.assign(document.createElement(tag), attrs);
    if (text) el.textContent = text;
    return el;
  };
  let timer;
  const say = (text, bad) => {
    const box = $('message');
    box.textContent = text;
    box.classList.toggle('bad', !!bad);
    box.hidden = false;
    clearTimeout(timer);
    if (!bad) timer = setTimeout(() => { box.hidden = true; }, 6000);
  };
  // Supabase reports failures in the reply instead of throwing
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const explain = error => error.code === '23505' ? 'That result is already listed.' : error.message;
  // run a form or button action once, with errors shown to the user
  const run = async (button, action) => {
    if (button) button.disabled = true;
    try { await action(); } catch (error) { say(explain(error), true); }
    finally { if (button) button.disabled = false; }
  };
  const onSubmit = (id, action) => $(id).addEventListener('submit', e => {
    e.preventDefault();
    run(e.submitter, () => action($(id)));
  });
  // one line in a list: optional picture, title, small print, medal or status label, buttons
  const itemRow = ({ title, detail, tag, tone, picture }, edit, remove) => {
    const li = make('li');
    if (picture) li.append(picture);
    const text = make('div', '', { className: 'item-text' });
    text.append(make('strong', title), make('small', detail));
    const buttons = make('span', '', { className: 'actions' });
    const e = make('button', 'Edit', { type: 'button', className: 'plain' });
    const d = make('button', 'Delete', { type: 'button', className: 'danger' });
    e.onclick = edit;
    d.onclick = () => { if (confirm(`Delete "${title}"? This cannot be undone.`)) run(d, remove); };
    buttons.append(e, d);
    li.append(text, make('span', tag, { className: `tag ${tone}` }), buttons);
    return li;
  };
  document.querySelectorAll('.eye').forEach(eye => eye.addEventListener('click', () => {
    const input = eye.previousElementSibling;
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    eye.title = eye.ariaLabel = reveal ? 'Hide password' : 'Show password';
    eye.setAttribute('aria-pressed', String(reveal));
  }));

  // ---- sign up, sign in and out ----
  const only = id => ['login', 'signup', 'join'].forEach(f => { $(f).hidden = f !== id; });
  const show = async session => {
    $('panel').hidden = true;
    document.body.classList.remove('app');
    if (!session) return only('login');
    if (!check(await client.rpc('is_admin'))) return only('join');
    only();
    $('who').textContent = session.user.email;
    $('panel').hidden = false;
    // signed-in staff get the full-screen app, without the public menu and footer
    document.body.classList.add('app');
    $('message').hidden = true;
    await Promise.all([loadResults(), loadAthletes(),
      loadContent().catch(error => say(`Website content could not be loaded: ${error.message}`, true)),
      loadChampionships().catch(error => say(`Championship dates could not be loaded: ${error.message}`, true))]);
  };
  document.querySelectorAll('[data-form]').forEach(b => { b.onclick = () => only(b.dataset.form); });
  // the database checks the code and grants access; a used or expired code is refused
  const redeem = async code => check(await client.rpc('redeem_code', { invite: code }));
  const badCode = () => say('That code is not valid. It may be mistyped, already used or expired.', true);
  onSubmit('signup', async form => {
    const login = { email: form.email.value, password: form.password.value };
    let reply = await client.auth.signUp(login);
    // an account left over from an earlier try: sign in to it instead
    if (reply.error && /already registered/i.test(reply.error.message)) reply = await client.auth.signInWithPassword(login);
    const { session } = check(reply);
    if (!session) {
      say('Check your email to confirm the account, then sign in and enter your code.');
      return only('login');
    }
    const ok = await redeem(form.code.value);
    form.reset();
    await show(session);
    if (!ok) badCode();
  });
  onSubmit('join', async form => {
    if (!await redeem(form.code.value)) return badCode();
    form.reset();
    await show(check(await client.auth.getSession()).session);
  });
  onSubmit('login', async form => {
    const data = check(await client.auth.signInWithPassword({ email: form.email.value, password: form.password.value }));
    form.reset();
    await show(data.session);
  });
  const signOut = async () => { await client.auth.signOut(); show(null); };
  $('logout').onclick = signOut;
  $('leave').onclick = signOut;
  onSubmit('password', async form => {
    check(await client.auth.updateUser({ password: form.password.value }));
    form.reset();
    say('Password changed.');
  });
  // on phones the sidebar slides in from the menu button
  const drawer = open => {
    $('panel').classList.toggle('menu-open', open);
    $('menu').setAttribute('aria-expanded', String(open));
  };
  $('menu').onclick = () => drawer(true);
  $('shade').onclick = () => drawer(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') drawer(false); });
  const tabs = [...document.querySelectorAll('[data-tab]')];
  tabs.forEach(tab => tab.onclick = () => {
    tabs.forEach(t => {
      t.setAttribute('aria-pressed', String(t === tab));
      $(t.dataset.tab).hidden = t.dataset.tab !== tab.dataset.tab;
    });
    $('tab-title').textContent = tab.firstChild.textContent.trim();
    drawer(false);
    window.scrollTo(0, 0);
  });
  document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => tabs.find(t => t.dataset.tab === b.dataset.go).click(); });

  // ---- results ----
  let results = [];
  let athletes = [];
  const FIELDS = ['year', 'age_group', 'weapon', 'category', 'name', 'club', 'medal'];
  const describe = r => `${r.year} · ${r.age_group} ${r.category} ${r.weapon} · ${r.medal}: ${r.name} (${r.club})`;
  async function loadResults() {
    const all = [];
    let page;
    do {
      page = check(await client.from('results').select('*').order('year', { ascending: false }).order('id').range(all.length, all.length + 999));
      all.push(...page);
    } while (page.length === 1000);
    results = all;
    listResults();
    window.drawOverview(results, athletes);
  }
  function listResults() {
    const words = $('result-search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = results.filter(r => words.every(w => describe(r).toLowerCase().includes(w)));
    $('result-count').textContent = `${found.length} of ${results.length} results${found.length > 30 ? ', showing 30. Search to narrow down.' : ''}`;
    $('results-total').textContent = results.length;
    $('result-list').replaceChildren(...found.slice(0, 30).map(r => itemRow({
      title: r.name, detail: `${r.club} · ${r.year} ${r.age_group} ${r.category} ${r.weapon}`, tag: r.medal, tone: r.medal.toLowerCase()
    }, () => {
      const form = $('result');
      ['id', ...FIELDS].forEach(f => { form.elements[f].value = r[f]; });
      $('result-title').textContent = 'Edit result';
      form.scrollIntoView({ behavior: 'smooth' });
    }, async () => {
      check(await client.from('results').delete().eq('id', r.id));
      await loadResults();
      say('Result deleted.');
    })));
  }
  $('result-search').oninput = listResults;
  $('result').addEventListener('reset', e => {
    e.target.elements.id.value = '';
    $('result-title').textContent = 'Add one result';
  });
  onSubmit('result', async form => {
    const row = Object.fromEntries(FIELDS.map(f => [f, form.elements[f].value.trim()]));
    row.year = Number(row.year);
    const id = form.elements.id.value;
    check(await (id ? client.from('results').update(row).eq('id', id) : client.from('results').insert(row)));
    // keep year, event and club filled in: the next entry is usually from the same event
    form.elements.id.value = '';
    form.elements.name.value = '';
    $('result-title').textContent = 'Add one result';
    await loadResults();
    say('Result saved.');
  });

  // ---- CSV upload ----
  // Handles quoted cells, as written by Excel and Google Sheets
  function parseCsv(text) {
    const rows = [[]];
    let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows.filter(r => r.some(v => v.trim()));
  }
  const plain = v => v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_-]/g, '').toLowerCase();
  const CHOICES = {
    age_group: ['Sub Junior', 'Cadet', 'Junior', 'Senior'], weapon: ['Foil', 'Épée', 'Sabre'],
    category: ['Men', 'Women'], medal: ['Gold', 'Silver', 'Bronze']
  };
  function readResults(text) {
    const [head = [], ...lines] = parseCsv(text.replace(/^﻿/, ''));
    const at = FIELDS.map(f => head.findIndex(h => plain(h) === plain(f)));
    const missing = FIELDS.filter((f, i) => at[i] < 0);
    if (missing.length) return { rows: [], errors: [`Missing column: ${missing.join(', ').replace('_', ' ')}`] };
    const errors = [];
    const rows = lines.map((line, n) => {
      const row = {};
      FIELDS.forEach((f, i) => {
        let value = (line[at[i]] || '').trim();
        if (CHOICES[f]) value = CHOICES[f].find(c => plain(c) === plain(value)) || value;
        const ok = f === 'year' ? /^20\d\d$/.test(value) : CHOICES[f] ? CHOICES[f].includes(value) : value && value.length <= 100;
        if (!ok) errors.push(`Row ${n + 2}: ${f.replace('_', ' ')} "${value}" is not valid`);
        row[f] = f === 'year' ? Number(value) : value;
      });
      return row;
    });
    if (!rows.length) errors.push('The file has no results.');
    return { rows, errors };
  }
  let pending = [];
  // The Excel reader is large, so it is loaded only when an Excel file is chosen
  let excel;
  const loadExcel = () => excel || (excel = new Promise((done, fail) => {
    const script = make('script', '', {
      src: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
      integrity: 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT',
      crossOrigin: 'anonymous',
      onload: () => done(window.XLSX),
      onerror: () => { excel = null; script.remove(); fail(new Error('The Excel reader could not be loaded. Check the connection, or save the file as CSV.')); }
    });
    document.head.append(script);
  }));
  // Turn the first sheet of a workbook into the same text a CSV file would give
  async function fileText(file) {
    if (!/\.xlsx?$/i.test(file.name)) return file.text();
    const XLSX = await loadExcel();
    const book = XLSX.read(await file.arrayBuffer());
    return XLSX.utils.sheet_to_csv(book.Sheets[book.SheetNames[0]]);
  }
  $('csv').onchange = () => run(null, async () => {
    pending = [];
    $('publish').disabled = true;
    $('preview').textContent = '';
    const file = $('csv').files[0];
    if (!file) return;
    const text = await fileText(file);
    if (text.includes('�')) throw new Error('Save the file as "CSV UTF-8" and choose it again.');
    const { rows, errors } = readResults(text);
    if (errors.length) {
      $('preview').textContent = `Nothing can be published yet. ${errors.slice(0, 5).join('. ')}${errors.length > 5 ? ` and ${errors.length - 5} more.` : ''}`;
      return;
    }
    pending = rows;
    $('preview').textContent = `${rows.length} results ready. First: ${describe(rows[0])}`;
    $('publish').disabled = false;
  });
  $('upload').addEventListener('submit', async e => {
    e.preventDefault();
    if (!pending.length) return;
    $('publish').disabled = true;
    try {
      const added = check(await client.from('results')
        .upsert(pending, { onConflict: 'year,age_group,weapon,category,name,club', ignoreDuplicates: true }).select('id'));
      say(`${added.length} results published, ${pending.length - added.length} already listed.`);
      pending = [];
      $('upload').reset();
      $('preview').textContent = '';
      await loadResults();
    } catch (error) {
      say(explain(error), true);
      $('publish').disabled = false;
    }
  });

  // ---- championship dates ----
  const day = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  async function loadChampionships() {
    const list = check(await client.from('championships').select('*').order('starts_on', { ascending: false }));
    const today = new Date().toLocaleDateString('en-CA');
    $('dates-total').textContent = list.length;
    $('championship-empty').hidden = list.length > 0;
    $('championship-list').replaceChildren(...list.map(c => itemRow({
      title: c.name,
      detail: [c.starts_on === c.ends_on ? day(c.starts_on) : `${day(c.starts_on)} to ${day(c.ends_on)}`, c.venue].filter(Boolean).join(' · '),
      tag: c.ends_on >= today ? 'Upcoming' : 'Past',
      tone: c.ends_on >= today ? 'live' : ''
    }, () => {
      const form = $('championship');
      ['id', 'name', 'starts_on', 'ends_on', 'venue', 'details'].forEach(f => { form.elements[f].value = c[f]; });
      $('championship-title').textContent = 'Edit championship';
      form.scrollIntoView({ behavior: 'smooth' });
    }, async () => {
      check(await client.from('championships').delete().eq('id', c.id));
      $('championship').reset();
      await loadChampionships();
      say('Championship removed.');
    })));
  }
  $('championship').addEventListener('reset', e => {
    e.target.elements.id.value = '';
    $('championship-title').textContent = 'Announce a championship';
  });
  onSubmit('championship', async form => {
    const f = form.elements;
    const row = Object.fromEntries(['name', 'starts_on', 'ends_on', 'venue', 'details'].map(k => [k, f[k].value.trim()]));
    row.ends_on = row.ends_on || row.starts_on;
    if (row.ends_on < row.starts_on) throw new Error('The end date is before the start date.');
    const id = f.id.value;
    check(await (id ? client.from('championships').update(row).eq('id', id) : client.from('championships').insert(row)));
    form.reset();
    await loadChampionships();
    say('Championship date saved.');
  });

  // ---- athletes ----
  async function loadAthletes() {
    athletes = check(await client.from('athletes').select('*').order('name'));
    window.drawOverview(results, athletes);
    $('athletes-total').textContent = athletes.length;
    $('athlete-empty').hidden = athletes.length > 0;
    $('athlete-list').replaceChildren(...athletes.map(a => itemRow({
      title: a.name,
      detail: [a.club, a.weapon, a.category].filter(Boolean).join(' · '),
      tag: a.published ? 'Live' : 'Hidden',
      tone: a.published ? 'live' : '',
      picture: a.photo_path
        ? make('img', '', { src: bucket().getPublicUrl(a.photo_path).data.publicUrl, alt: '' })
        : make('span', a.name.trim()[0], { className: 'initial' })
    },
      () => {
        const form = $('athlete');
        form.reset();
        ['id', 'name', 'club', 'district', 'weapon', 'category', 'achievements'].forEach(f => { form.elements[f].value = a[f]; });
        form.elements.consent.checked = a.consent;
        form.elements.published.checked = a.published;
        $('athlete-title').textContent = a.photo_path ? 'Edit athlete (choose a photo only to replace it)' : 'Edit athlete';
        form.scrollIntoView({ behavior: 'smooth' });
      },
      async () => {
        // photo first: if this fails the profile stays listed and can be deleted again
        if (a.photo_path) check(await bucket().remove([a.photo_path]));
        check(await client.from('athletes').delete().eq('id', a.id));
        $('athlete').reset();
        await loadAthletes();
        say('Athlete deleted.');
      })));
  }
  // Redraw the photo smaller before upload. This also drops camera data such as GPS location.
  async function shrink(file, size = 800) {
    const image = await createImageBitmap(file).catch(() => { throw new Error('That photo format cannot be read. Use a JPG or PNG.'); });
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const canvas = make('canvas', '', { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    const draw = canvas.getContext('2d');
    draw.fillStyle = '#fff';
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.85));
  }
  $('athlete').addEventListener('reset', e => {
    e.target.elements.id.value = '';
    $('athlete-title').textContent = 'Add an athlete';
  });
  onSubmit('athlete', async form => {
    const f = form.elements;
    const row = Object.fromEntries(['name', 'club', 'district', 'weapon', 'category', 'achievements'].map(k => [k, f[k].value.trim()]));
    row.consent = f.consent.checked;
    row.published = f.published.checked;
    if (row.published && !row.consent) throw new Error('Tick the consent box before showing the profile on the website.');
    const old = athletes.find(a => a.id === f.id.value);
    const file = f.photo.files[0];
    if (file && !row.consent) throw new Error('Tick the consent box before uploading a photo.');
    if (file) {
      const path = `${crypto.randomUUID()}.jpg`;
      check(await bucket().upload(path, await shrink(file), { contentType: 'image/jpeg' }));
      row.photo_path = path;
    }
    const saved = await (old ? client.from('athletes').update(row).eq('id', old.id) : client.from('athletes').insert(row));
    if (saved.error) {
      if (row.photo_path) await bucket().remove([row.photo_path]);
      throw saved.error;
    }
    if (row.photo_path && old && old.photo_path) await bucket().remove([old.photo_path]);
    form.reset();
    await loadAthletes();
    say('Athlete saved.');
  });

  const loadContent = window.initContent({ client, $, make, check, say, run, onSubmit, itemRow, shrink });

  client.auth.getSession().then(({ data }) => show(data.session)).catch(error => say(explain(error), true));
})();
