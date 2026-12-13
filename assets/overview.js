// Dashboard overview: headline numbers and simple bar charts, drawn from the loaded rows.
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, text, attrs = {}) => {
    const el = Object.assign(document.createElement(tag), attrs);
    if (text !== '') el.textContent = text;
    return el;
  };
  // "S B CHERAN" and "CHERAN S B" are the same person: compare the words, not their order
  const person = name => name.toUpperCase().split(/[\s.]+/).filter(Boolean).sort().join(' ');
  const count = (rows, key) => {
    const groups = new Map();
    rows.forEach(r => {
      const k = key(r);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    });
    return [...groups.values()];
  };
  const golds = rows => rows.filter(r => r.medal === 'Gold').length;
  // most medals first, then most golds
  const rank = groups => groups.sort((a, b) => b.length - a.length || golds(b) - golds(a));

  function table(head, lines) {
    const box = make('details', '');
    const t = make('table', '');
    [head, ...lines].forEach((line, i) => {
      const tr = make('tr', '');
      line.forEach(v => tr.append(make(i ? 'td' : 'th', v)));
      t.append(tr);
    });
    box.append(make('summary', 'Show as a table'), t);
    return box;
  }
  function chart(id, title, hint, items, legend) {
    const holder = $(id);
    holder.replaceChildren(make('h2', title), make('p', hint, { className: 'hint' }));
    if (!items.length) return holder.append(make('p', 'No results yet.', { className: 'hint' }));
    if (legend) {
      const key = make('p', '', { className: 'legend' });
      legend.forEach(([text, css]) => key.append(make('span', text, { className: css })));
      holder.append(key);
    }
    const max = Math.max(...items.flatMap(i => i.bars.map(b => b.value)));
    const list = make('ul', '', { className: 'bars' });
    items.forEach(item => {
      const li = make('li', '');
      const name = make('div', '', { className: 'name' });
      name.append(make('span', item.name), make('small', item.note || ''));
      li.append(name);
      item.bars.forEach(b => {
        const row = make('div', '', { className: `meter ${b.css || ''}`, title: `${item.name}: ${b.label}` });
        const mark = make('i', '');
        mark.style.width = `${(b.value / max) * 85}%`;
        if (!b.value) mark.style.visibility = 'hidden';
        row.append(mark, make('span', b.value));
        li.append(row);
      });
      list.append(li);
    });
    holder.append(list);
  }

  let results = [], athletes = [];
  function draw() {
    const years = [...new Set(results.map(r => r.year))].sort((a, b) => b - a);
    const chosen = $('season').value;
    $('season').replaceChildren(make('option', 'All years', { value: '' }), ...years.map(y => make('option', y)));
    $('season').value = years.includes(Number(chosen)) ? chosen : '';
    const season = Number($('season').value);
    const rows = season ? results.filter(r => r.year === season) : results;

    const people = rank(count(rows, r => person(r.name)));
    const clubs = rank(count(rows, r => r.club));
    $('stat-medals').textContent = rows.length;
    $('stat-people').textContent = people.length;
    $('stat-clubs').textContent = clubs.length;
    $('stat-live').textContent = `${athletes.filter(a => a.published).length} of ${athletes.length}`;

    const medals = g => ['Gold', 'Silver', 'Bronze'].map(m => g.filter(r => r.medal === m).length);
    const summary = g => { const [a, b, c] = medals(g); return `${a} gold · ${b} silver · ${c} bronze`; };

    chart('chart-clubs', 'Medals by club', season ? `Season ${season}, top 8 clubs` : 'All years, top 8 clubs',
      clubs.slice(0, 8).map(g => ({ name: g[0].club, note: summary(g), bars: [{ value: g.length, label: `${g.length} medals` }] })));
    if (clubs.length) $('chart-clubs').append(table(['Club', 'Gold', 'Silver', 'Bronze', 'Total'], clubs.map(g => [g[0].club, ...medals(g), g.length])));

    // always compares the two most recent seasons, whatever the filter says
    const [now, before] = years;
    const pair = before ? rank(count(results.filter(r => r.year === now || r.year === before), r => r.club)).slice(0, 8) : [];
    const inYear = (g, y) => g.filter(r => r.year === y).length;
    $('chart-years').hidden = !before;
    if (before) {
      chart('chart-years', `${before} and ${now}`, 'Medals by club in the two latest seasons',
        pair.map(g => ({ name: g[0].club, bars: [
          { value: inYear(g, before), label: `${inYear(g, before)} medals in ${before}`, css: 'earlier' },
          { value: inYear(g, now), label: `${inYear(g, now)} medals in ${now}` }] })),
        [[String(before), 'earlier'], [String(now), '']]);
      $('chart-years').append(table(['Club', before, now], pair.map(g => [g[0].club, inYear(g, before), inYear(g, now)])));
    }

    chart('chart-people', 'Top medal winners', 'A name written in a different order counts as one person',
      people.slice(0, 8).map(g => ({ name: g[0].name, note: summary(g), bars: [{ value: g.length, label: `${g.length} medals` }] })));
  }
  $('season').addEventListener('change', draw);
  window.drawOverview = (r, a) => { results = r; athletes = a; draw(); };
})();
